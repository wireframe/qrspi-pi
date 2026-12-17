/**
 * Runs eval cases headless through `pi --mode rpc` and writes evals/results/<label>.json.
 *
 *   npm run evals -- --label iteration-1 [--case 'question-*'] [--runs 3] [--jobs 8] [--force]
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, matchesGlob } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { aggregate, type EvalResults, type RunResult } from "../src/evals/aggregate.ts";
import { loadCase, type EvalCase } from "../src/evals/case.ts";
import { JUDGE_ARGS } from "../src/evals/judge.ts";
import { runPool } from "../src/evals/pool.ts";
import { runCase, type CasePorts, type CaseRun } from "../src/evals/run-case.ts";
import { RpcSession, type ChildPort } from "../src/evals/rpc-session.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const CASES_DIR = join(ROOT, "evals/cases");
const RESULTS_DIR = join(ROOT, "evals/results");
const RUNS_DIR = join(ROOT, "evals/runs");
const EXTENSION = join(ROOT, "extensions/index.ts");
const JUDGE_TIMEOUT_MS = 5 * 60 * 1000;
const MAX_STDERR_CHARS = 20_000;

const { values: options } = parseArgs({
	options: {
		label: { type: "string" },
		case: { type: "string", default: "*" },
		runs: { type: "string" },
		force: { type: "boolean", default: false },
		jobs: { type: "string", default: "8" },
	},
});

await main();

async function main() {
	const label = requireLabel();
	const resultsPath = join(RESULTS_DIR, `${label}.json`);
	if (existsSync(resultsPath) && !options.force) fail(`${resultsPath} exists; pass --force to overwrite`);
	const cases = selectedCases();
	if (cases.length === 0) fail(`No case matches "${options.case}"`);
	const environment = { pi: piVersion(), model: "unknown" };
	const runs = await runAll(cases, label, environment);
	const results = { ...aggregate(label, new Date().toISOString(), runs), environment };
	writeResults(resultsPath, results);
	printSummary(results);
}

function requireLabel(): string {
	if (!options.label) fail("Usage: npm run evals -- --label <name> [--case <glob>] [--runs <n>] [--jobs <n>] [--force]");
	return options.label!;
}

function selectedCases(): EvalCase[] {
	return readdirSync(CASES_DIR)
		.filter((name) => matchesGlob(name, options.case!))
		.sort()
		.map((name) => loadCase(join(CASES_DIR, name)));
}

async function runAll(cases: EvalCase[], label: string, environment: { model: string }): Promise<RunResult[]> {
	const tasks = cases.flatMap((evalCase) => runNumbers(evalCase).map((n) => () => runOnce(evalCase, n, label, environment)));
	return runPool(tasks, Number(options.jobs));
}

function runNumbers(evalCase: EvalCase): number[] {
	return Array.from({ length: Number(options.runs ?? evalCase.runs) }, (_, index) => index + 1);
}

async function runOnce(evalCase: EvalCase, n: number, label: string, environment: { model: string }): Promise<RunResult> {
	const run = await runCase(evalCase, realPorts(environment));
	saveRunLog(label, `${evalCase.name}-${n}`, run);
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
	session.start({ cwd: workdir, extensionPath: EXTENSION });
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

function saveRunLog(label: string, name: string, run: CaseRun) {
	const dir = join(RUNS_DIR, label);
	mkdirSync(dir, { recursive: true });
	const graders = Object.entries(run.result.graders).map(([grader, r]) => `${r.passed ? "PASS" : "FAIL"} ${grader}: ${r.detail}`);
	const header = [`workdir: ${run.workdir}`, `errors: ${run.result.errors.join("; ") || "none"}`, ...graders];
	writeFileSync(join(dir, `${name}.txt`), `${header.join("\n")}\n\n${run.transcript}\n`);
}

function writeResults(path: string, results: EvalResults) {
	mkdirSync(RESULTS_DIR, { recursive: true });
	writeFileSync(path, `${JSON.stringify(results, null, 2)}\n`);
	console.log(`\nWrote ${path}`);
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
