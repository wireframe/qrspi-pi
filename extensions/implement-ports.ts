import type { ExtensionCommandContext, ReplacedSessionContext } from "@earendil-works/pi-coding-agent";
import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parsePorcelain } from "../src/git.ts";
import type { ImplementPorts, PhaseSession } from "../src/implement.ts";
import type { Verification } from "../src/task-loop.ts";

const TEST_TIMEOUT_MS = 10 * 60 * 1000;

/**
 * Real ports for runImplement. Commands run through node, not `pi.exec`: the `pi` handle goes
 * stale once a phase starts its own session. Sessions chain, so each new one starts from the latest.
 */
export function implementPorts(ctx: ExtensionCommandContext, folder: string): ImplementPorts {
	const cwd = ctx.cwd;
	const planPath = join(cwd, folder, "plan.md");
	let current: ExtensionCommandContext = ctx;
	const changedPaths = async () => parsePorcelain((await run(cwd, "git", ["status", "--porcelain", "-z", "--untracked-files=all"])).output);
	return {
		readPlan: () => readFileSync(planPath, "utf8"),
		writePlan: (markdown) => writeFileSync(planPath, markdown),
		changedPaths,
		stage: async (paths) => stage(cwd, paths, await changedPaths()),
		commit: async (message) => void (await mustRun(cwd, "git", ["commit", "-q", "-m", message])),
		verify: (command) => run(cwd, "bash", ["-c", command], TEST_TIMEOUT_MS),
		startSession: async (body) => {
			await current.newSession({
				parentSession: current.sessionManager.getSessionFile(),
				withSession: async (fresh) => {
					current = fresh;
					await body(phaseSession(fresh));
				},
			});
		},
	};
}

function phaseSession(context: ReplacedSessionContext): PhaseSession {
	return {
		send: async (message) => {
			await context.sendUserMessage(message);
			await context.waitForIdle();
			return lastAssistantText(context);
		},
	};
}

function lastAssistantText(context: ExtensionCommandContext): string {
	const entry = context.sessionManager
		.getBranch()
		.findLast((candidate) => candidate.type === "message" && candidate.message.role === "assistant");
	if (entry?.type !== "message" || entry.message.role !== "assistant") return "";
	return entry.message.content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n");
}

/** Listed files that don't exist and were never tracked are skipped: `git add` refuses unknown paths. */
async function stage(cwd: string, paths: string[], changed: string[]): Promise<void> {
	const known = paths.filter((path) => existsSync(join(cwd, path)) || changed.includes(path));
	if (known.length > 0) await mustRun(cwd, "git", ["add", "--", ...known]);
}

async function mustRun(cwd: string, command: string, args: string[]): Promise<Verification> {
	const result = await run(cwd, command, args);
	if (result.code !== 0) throw new Error(`${command} ${args.join(" ")} failed:\n${result.output}`);
	return result;
}

function run(cwd: string, command: string, args: string[], timeout?: number): Promise<Verification> {
	return new Promise((resolve, reject) => {
		const child = spawn(command, args, { cwd, timeout });
		let output = "";
		child.stdout.on("data", (chunk) => (output += chunk));
		child.stderr.on("data", (chunk) => (output += chunk));
		child.on("error", reject);
		child.on("close", (code) => resolve({ code: code ?? 1, output }));
	});
}
