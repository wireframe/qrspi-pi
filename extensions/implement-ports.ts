import { createAgentSession, SessionManager, type ExtensionAPI, type ExtensionCommandContext } from "@earendil-works/pi-coding-agent";
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ImplementerSession, ImplementPorts } from "../src/implement.ts";
import type { Verification } from "../src/task-loop.ts";

const TEST_TIMEOUT_MS = 10 * 60 * 1000;
const REVIEWER_TOOLS = ["read", "grep", "find", "ls", "bash"];

/** Real ports for runImplement, which runs in the current session. */
export function implementPorts(ctx: ExtensionCommandContext, folder: string, session: ImplementerSession): ImplementPorts & { notifyError(message: string): void; setStatus(text: string | undefined): void } {
	const cwd = ctx.cwd;
	const planPath = join(cwd, folder, "plan.md");
	return {
		notifyError: (message) => ctx.ui.notify(message, "error"),
		setStatus: (text) => ctx.ui.setStatus("qrspi", text),
		readPlan: () => readFileSync(planPath, "utf8"),
		writePlan: (markdown) => writeFileSync(planPath, markdown),
		verify: (command) => runTest(cwd, command),
		runReviewer: (prompt) => runReviewer(ctx, prompt),
		appendReviews: (text) => appendReviews(join(cwd, folder, "reviews.md"), text),
		session,
	};
}

/** Sends to the current session and waits for the run it starts to settle; `nextSettled` comes from settledRuns. */
export function implementerSession(pi: ExtensionAPI, ctx: ExtensionCommandContext, nextSettled: () => Promise<void>): ImplementerSession {
	return {
		post: async (content, details) => pi.sendMessage({ customType: "qrspi-review", content, display: true, details }),
		send: async (message) => {
			const settled = nextSettled();
			pi.sendUserMessage(message);
			await settled;
			return lastAssistantText(ctx);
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

/** A reviewer session on the current model, with `bash` to read the change through the repository's version control; read-only by its prompt. Its cost is reported back since it emits no events of its own. */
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

function appendReviews(path: string, text: string): void {
	if (!existsSync(path)) writeFileSync(path, "# Reviews\n");
	appendFileSync(path, `\n${text}\n`);
}

function runTest(cwd: string, command: string): Promise<Verification> {
	return new Promise((resolve, reject) => {
		const child = spawn("bash", ["-c", command], { cwd, timeout: TEST_TIMEOUT_MS });
		let output = "";
		child.stdout.on("data", (chunk) => (output += chunk));
		child.stderr.on("data", (chunk) => (output += chunk));
		child.on("error", reject);
		child.on("close", (code) => resolve({ code: code ?? 1, output }));
	});
}
