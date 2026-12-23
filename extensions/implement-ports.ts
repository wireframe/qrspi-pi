import { createAgentSession, SessionManager, type ExtensionAPI, type ExtensionCommandContext } from "@earendil-works/pi-coding-agent";
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ImplementerSession, ImplementPorts } from "../src/implement.ts";
import type { ImplementRun } from "../src/implement-run.ts";
import { lastReply, replyTo } from "../src/replies.ts";
import type { Verification } from "../src/task-loop.ts";
import type { Settled } from "./settled-runs.ts";

const TEST_TIMEOUT_MS = 10 * 60 * 1000;
const REVIEWER_TOOLS = ["read", "grep", "find", "ls", "bash"];

/** The user stopped a run qrspi was waiting on, which stops `/qrspi-implement` too. */
export class RunInterrupted extends Error {
	constructor() {
		super("you stopped the agent's run.");
	}
}

/** Real ports for runImplement, which runs in the current session. */
export function implementPorts(ctx: ExtensionCommandContext, folder: string, session: ImplementerSession): ImplementPorts {
	const cwd = ctx.cwd;
	const planPath = join(cwd, folder, "plan.md");
	return {
		readPlan: () => readFileSync(planPath, "utf8"),
		writePlan: (markdown) => writeFileSync(planPath, markdown),
		verify: (command) => runTest(cwd, command),
		runReviewer: (prompt) => runReviewer(ctx, prompt),
		session,
	};
}

/** What the implementer session needs: `nextSettled` comes from settledRuns, and `setStatus` is cleared while the run waits for the user. */
export type SessionWiring = { pi: ExtensionAPI; ctx: ExtensionCommandContext; run: ImplementRun; nextSettled: () => Promise<Settled>; setStatus(text: string | undefined): void };

/**
 * The current session as the implementer. qrspi's messages queue behind any run the user started, and each
 * waits for its own reply. Notices are appended without starting or steering a run.
 */
export function implementerSession({ pi, ctx, run, nextSettled, setStatus }: SessionWiring): ImplementerSession {
	const branch = () => ctx.sessionManager.getBranch();
	return {
		post: async (content, details) => pi.sendMessage({ customType: "qrspi-review", content, display: true, details }, { triggerTurn: false }),
		notify: (text) => postNotice(pi, text),
		send: async (message) => {
			const from = branch().length;
			pi.sendUserMessage(message, { deliverAs: "followUp" });
			return settledReply(nextSettled, () => replyTo(branch(), message, from));
		},
		awaitUser: async () => {
			setStatus(undefined);
			await run.nextUserMessage();
			setStatus(`implementing ${run.folder}`);
			const from = branch().length;
			return settledReply(nextSettled, () => lastReply(branch(), from));
		},
	};
}

/** Posts qrspi's own messages into the session, since bb drops pi's notification toasts and status line. */
export function postNotice(pi: ExtensionAPI, text: string): void {
	pi.sendMessage({ customType: "qrspi-notice", content: text, display: true }, { triggerTurn: false });
}

/** Waits for runs to settle until `reply` finds the reply qrspi waits for. */
async function settledReply(nextSettled: () => Promise<Settled>, reply: () => string | undefined): Promise<string> {
	for (;;) {
		const { aborted } = await nextSettled();
		if (aborted) throw new RunInterrupted();
		const text = reply();
		if (text !== undefined) return text;
	}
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
