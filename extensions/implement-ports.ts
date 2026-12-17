import { createAgentSession, SessionManager, type ExtensionCommandContext, type ReplacedSessionContext } from "@earendil-works/pi-coding-agent";
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parsePorcelain } from "../src/git.ts";
import type { ImplementPorts, PhaseSession } from "../src/implement.ts";
import type { Verification } from "../src/task-loop.ts";

const TEST_TIMEOUT_MS = 10 * 60 * 1000;
const REVIEWER_TOOLS = ["read", "grep", "find", "ls"];

/**
 * Real ports for runImplement. Commands run through node, not `pi.exec`: the `pi` handle goes
 * stale once a phase starts its own session. Sessions chain, so each new one starts from the latest.
 */
export function implementPorts(ctx: ExtensionCommandContext, folder: string): ImplementPorts & { notifyError(message: string): void; setStatus(text: string | undefined): void } {
	const cwd = ctx.cwd;
	const planPath = join(cwd, folder, "plan.md");
	let current: ExtensionCommandContext = ctx;
	const changedPaths = async () => parsePorcelain((await run(cwd, "git", ["status", "--porcelain", "-z", "--untracked-files=all"])).output);
	return {
		notifyError: (message) => current.ui.notify(message, "error"),
		setStatus: (text) => current.ui.setStatus("qrspi", text),
		readPlan: () => readFileSync(planPath, "utf8"),
		writePlan: (markdown) => writeFileSync(planPath, markdown),
		changedPaths,
		stage: async (paths) => stage(cwd, paths, await changedPaths()),
		commit: async (message) => void (await mustRun(cwd, "git", ["commit", "-q", "-m", message])),
		verify: (command) => run(cwd, "bash", ["-c", command], TEST_TIMEOUT_MS),
		diff: async (range) => (await mustRun(cwd, "git", ["diff", range, "--", ".", `:(exclude)${folder}`])).output,
		baseCommit: () => baseCommit(cwd),
		runReviewer: (prompt) => runReviewer(current, prompt),
		snapshot: () => takeSnapshot(cwd),
		restore: (snapshot) => restoreSnapshot(cwd, snapshot),
		appendReviews: (text) => appendReviews(join(cwd, folder, "reviews.md"), text),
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
		post: (content, details) => context.sendMessage({ customType: "qrspi-review", content, display: true, details }),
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

/** The commit before Phase 1's, so the final review sees the whole change even after a resume. */
async function baseCommit(cwd: string): Promise<string> {
	const phaseOne = (await mustRun(cwd, "git", ["log", "-n", "1", "--format=%H", "-E", "--grep=^Phase 1: "])).output.trim();
	return phaseOne ? `${phaseOne}^` : "HEAD";
}

/** A read-only session on the current model; its cost is reported back since it emits no events of its own. */
async function runReviewer(context: ExtensionCommandContext, prompt: string): Promise<{ text: string; cost: number }> {
	const { session } = await createAgentSession({ cwd: context.cwd, model: context.model, tools: REVIEWER_TOOLS, sessionManager: SessionManager.inMemory(context.cwd) });
	try {
		await session.prompt(prompt);
		const replies = session.messages.filter((message) => message.role === "assistant");
		const text = replies.at(-1)?.content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n") ?? "";
		return { text, cost: replies.reduce((sum, message) => sum + (message.usage?.cost?.total ?? 0), 0) };
	} finally {
		session.dispose();
	}
}

type Snapshot = { tree: string; untracked: string[] };

/** `git stash create` records the tree without touching the index or the stash list. */
async function takeSnapshot(cwd: string): Promise<string> {
	const tree = (await mustRun(cwd, "git", ["stash", "create"])).output.trim() || "HEAD";
	return JSON.stringify({ tree, untracked: await untrackedFiles(cwd) } satisfies Snapshot);
}

async function restoreSnapshot(cwd: string, serialized: string): Promise<void> {
	const snapshot = JSON.parse(serialized) as Snapshot;
	await mustRun(cwd, "git", ["restore", `--source=${snapshot.tree}`, "--worktree", "--", ":/"]);
	for (const path of await untrackedFiles(cwd)) if (!snapshot.untracked.includes(path)) rmSync(join(cwd, path));
}

async function untrackedFiles(cwd: string): Promise<string[]> {
	return (await mustRun(cwd, "git", ["ls-files", "--others", "--exclude-standard", "-z"])).output.split("\0").filter(Boolean);
}

function appendReviews(path: string, text: string): void {
	if (!existsSync(path)) writeFileSync(path, "# Reviews\n");
	appendFileSync(path, `\n${text}\n`);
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
