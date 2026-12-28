/**
 * Runs eval cases headless through `pi --mode rpc`, compares them against the committed
 * evals/results.json, and merges them into the working copy. Exits 1 on a regression.
 *
 *   bin/evals [--case 'question-*'] [--runs 3] [--jobs 8]
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, matchesGlob } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { aggregate, mergeResults, type EvalResults, type RunResult } from "../src/evals/aggregate.ts";
import { loadCase, type EvalCase } from "../src/evals/case.ts";
import { compareResults } from "../src/evals/compare.ts";
import { extensionArgs } from "../src/evals/extensions.ts";
import { JUDGE_ARGS } from "../src/evals/judge.ts";
import { runPool } from "../src/evals/pool.ts";
import { comparisonReport } from "../src/evals/report.ts";
import { runCase, type CasePorts, type CaseRun } from "../src/evals/run-case.ts";
import { RpcSession, type ChildPort } from "../src/evals/rpc-session.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const CASES_DIR = join(ROOT, "evals/cases");
const RESULTS_FILE = "evals/results.json";
const RUNS_DIR = join(ROOT, "evals/runs");
const EXTENSION = join(ROOT, "extensions/index.ts");
const AGENT_DIR = process.env.PI_CODING_AGENT_DIR ?? join(homedir(), ".pi/agent");
const JUDGE_TIMEOUT_MS = 5 * 60 * 1000;
const MAX_STDERR_CHARS = 20_000;

const { values: options } = parseArgs({
	options: {
		case: { type: "string", default: "*" },
		runs: { type: "string" },
		jobs: { type: "string", default: "8" },
	},
});

await main();

async function main() {
	const cases = selectedCases();
	if (cases.length === 0) fail(`No case matches "${options.case}"`);
	const latest = await runAll(cases);
	printSummary(latest);
	saveResults(latest);
	process.exit(regressedFromCommitted(latest) ? 1 : 0);
}

function selectedCases(): EvalCase[] {
	return readdirSync(CASES_DIR)
		.filter((name) => matchesGlob(name, options.case!))
		.sort()
		.map((name) => loadCase(join(CASES_DIR, name)));
}

async function runAll(cases: EvalCase[]): Promise<EvalResults> {
	const environment = { model: "unknown" };
	cases.forEach(clearRunLogs);
	const tasks = cases.flatMap((evalCase) => runNumbers(evalCase).map((n) => () => runOnce(evalCase, n, environment)));
	const runs = await runPool(tasks, Number(options.jobs));
	return aggregate(runs, { date: new Date().toISOString(), pi: piVersion(), model: environment.model });
}

function runNumbers(evalCase: EvalCase): number[] {
	return Array.from({ length: Number(options.runs ?? evalCase.runs) }, (_, index) => index + 1);
}

async function runOnce(evalCase: EvalCase, n: number, environment: { model: string }): Promise<RunResult> {
	const run = await runCase(evalCase, realPorts(environment));
	saveRunLog(`${evalCase.name}-${n}`, run);
	const passed = Object.values(run.result.graders).filter((g) => g.passed).length;
	console.log(`${evalCase.name} #${n} … ${passed}/${evalCase.graders.length} graders, $${run.result.cost.toFixed(2)}, ${Math.round(run.result.wallSeconds)}s${run.result.errors.length ? `, errors: ${run.result.errors.join("; ")}` : ""}`);
	return run.result;
}

function realPorts(environment: { model: string }): CasePorts {
	return {
		prepareWorkdir,
		startSession: (workdir) => startSession(workdir, environment),
		runCommand: (workdir, command) => runProcess("bash", ["-c", command], { cwd: workdir }),
		judge: async (workdir, prompt) => (await runProcess("pi", JUDGE_ARGS, { cwd: workdir, stdin: prompt, timeoutMs: JUDGE_TIMEOUT_MS })).output,
		now: () => Date.now(),
	};
}

function prepareWorkdir(evalCase: EvalCase): string {
	const workdir = mkdtempSync(join(tmpdir(), `qrspi-eval-${evalCase.name}-`));
	const [command, args] = evalCase.fixture ? ["bash", [evalCase.fixture]] : ["git", ["init", "-q"]];
	const setup = spawnSync(command, args, { cwd: workdir, encoding: "utf8" });
	if (setup.status !== 0) throw new Error(`${evalCase.name}: setup failed: ${setup.stderr}`);
	return workdir;
}

function startSession(workdir: string, environment: { model: string }) {
	const session = new RpcSession(nodeSpawn);
	session.start({ cwd: workdir, extensionArgs: extensionArgs(AGENT_DIR, EXTENSION) });
	session.state().then((state) => (environment.model = modelName(state)), () => {});
	return session;
}

function modelName(state: Record<string, unknown>): string {
	const model = state.model as { provider?: string; id?: string } | undefined;
	return model ? `${model.provider}/${model.id}:${state.thinkingLevel}` : "unknown";
}

function nodeSpawn(command: string, args: string[], spawnOptions: { cwd: string }): ChildPort {
	const child = spawn(command, args, { cwd: spawnOptions.cwd, stdio: ["pipe", "pipe", "pipe"] });
	let stderr = "";
	child.stdout.setEncoding("utf8");
	child.stderr.setEncoding("utf8");
	child.stderr.on("data", (chunk: string) => (stderr = (stderr + chunk).slice(-MAX_STDERR_CHARS)));
	return {
		write: (line) => child.stdin.write(line),
		end: () => child.stdin.end(),
		kill: () => child.kill("SIGTERM"),
		onStdout: (listener) => child.stdout.on("data", listener),
		onExit: (listener) => child.on("exit", listener),
		stderr: () => stderr,
	};
}

function runProcess(command: string, args: string[], spawnOptions: { cwd: string; stdin?: string; timeoutMs?: number }): Promise<{ code: number; output: string }> {
	return new Promise((resolve) => {
		const child = spawn(command, args, { cwd: spawnOptions.cwd, timeout: spawnOptions.timeoutMs });
		let output = "";
		child.stdout.on("data", (chunk) => (output += chunk));
		child.stderr.on("data", (chunk) => (output += chunk));
		child.on("close", (code) => resolve({ code: code ?? 1, output }));
		child.stdin.end(spawnOptions.stdin ?? "");
	});
}

function piVersion(): string {
	return spawnSync("pi", ["--version"], { encoding: "utf8" }).stdout.trim();
}

/** Each case keeps only its latest run logs. */
function clearRunLogs(evalCase: EvalCase) {
	if (!existsSync(RUNS_DIR)) return;
	const log = new RegExp(`^${RegExp.escape(evalCase.name)}-\\d+\\.txt$`);
	for (const file of readdirSync(RUNS_DIR).filter((name) => log.test(name))) rmSync(join(RUNS_DIR, file));
}

function saveRunLog(name: string, run: CaseRun) {
	mkdirSync(RUNS_DIR, { recursive: true });
	const graders = Object.entries(run.result.graders).map(([grader, r]) => `${r.passed ? "PASS" : "FAIL"} ${grader}: ${r.detail}`);
	const header = [`workdir: ${run.workdir}`, `errors: ${run.result.errors.join("; ") || "none"}`, ...graders];
	writeFileSync(join(RUNS_DIR, `${name}.txt`), `${header.join("\n")}\n\n${run.transcript}\n`);
}

function saveResults(latest: EvalResults) {
	const path = join(ROOT, RESULTS_FILE);
	const current: EvalResults = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : { cases: {} };
	writeFileSync(path, `${JSON.stringify(mergeResults(current, latest), null, 2)}\n`);
	console.log(`\nUpdated ${RESULTS_FILE}`);
}

function regressedFromCommitted(latest: EvalResults): boolean {
	const committed = committedResults();
	if (!committed) return (console.log(`\nNo committed ${RESULTS_FILE} to compare against.`), false);
	const comparison = compareResults(committed, mergeResults(committed, latest));
	console.log(`\n${comparisonReport(comparison, Object.keys(latest.cases)).join("\n")}`);
	return comparison.regressions.length > 0;
}

function committedResults(): EvalResults | undefined {
	const show = spawnSync("git", ["show", `HEAD:${RESULTS_FILE}`], { cwd: ROOT, encoding: "utf8" });
	return show.status === 0 ? JSON.parse(show.stdout) : undefined;
}

function printSummary(results: EvalResults) {
	for (const [name, summary] of Object.entries(results.cases)) {
		console.log(`\n${name}: ${summary.runs} run(s), $${summary.meanCost} mean, ${summary.meanWallSeconds}s, ${summary.meanTurns} turns, ${summary.errorRuns} errored`);
		for (const [grader, rate] of Object.entries(summary.graders)) console.log(`  ${(rate * 100).toFixed(0).padStart(3)}%  ${grader}`);
	}
}

function fail(message: string): never {
	console.error(message);
	process.exit(1);
}
