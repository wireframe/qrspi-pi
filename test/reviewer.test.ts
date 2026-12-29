import { test } from "node:test";
import assert from "node:assert/strict";
import { runReviewer, type ReviewerEvent, type ReviewerMessage, type ReviewerSession } from "../src/reviewer.ts";

const usage = (total: number) => ({ input: 1, output: 2, cacheRead: 3, cacheWrite: 4, totalTokens: 10, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total } });
const reply = (text: string, fields: Partial<ReviewerMessage> = {}): ReviewerMessage => ({ role: "assistant", content: [{ type: "text", text }], stopReason: "stop", usage: usage(0.5), ...fields });

type Script = { messages?: ReviewerMessage[]; events?: ReviewerEvent[]; onPrompt?: () => void };

function fakeSession({ messages = [reply("**Verdict:** approve.")], events = [], onPrompt = () => {} }: Script = {}) {
	const calls: string[] = [];
	const listeners: ((event: ReviewerEvent) => void)[] = [];
	const session: ReviewerSession = {
		messages,
		prompt: async (text) => {
			calls.push(`prompt ${text}`);
			for (const event of events) for (const listener of listeners) listener(event);
			onPrompt();
		},
		subscribe: (listener) => listeners.push(listener),
		abort: async () => void calls.push("abort"),
		dispose: () => void calls.push("dispose"),
	};
	return { session, calls };
}

const run = (session: ReviewerSession, signal?: AbortSignal, onProgress: (text: string) => void = () => {}) => runReviewer(session, "review it", { signal, onProgress });

test("returns the reviewer's last reply and disposes its session", async () => {
	const { session, calls } = fakeSession({ messages: [reply("Let me look."), reply("**Verdict:** approve.")] });
	assert.equal((await run(session)).text, "**Verdict:** approve.");
	assert.deepEqual(calls, ["prompt review it", "dispose"]);
});

test("totals the usage of every reply", async () => {
	const { session } = fakeSession({ messages: [reply("a"), { role: "toolResult" }, reply("b")] });
	const { usage: total } = await run(session);
	assert.equal(total.cost.total, 1);
	assert.equal(total.totalTokens, 20);
	assert.equal(total.cacheRead, 6);
});

test("reports what the reviewer is doing as it works", async () => {
	const progress: string[] = [];
	const events = [
		{ type: "tool_execution_start", toolName: "bash", args: { command: "git diff\ngit status" } },
		{ type: "tool_execution_end", toolName: "bash" },
		{ type: "tool_execution_start", toolName: "read", args: { path: "src/a.ts" } },
		{ type: "tool_execution_start", toolName: "grep", args: { pattern: "shout" } },
		{ type: "tool_execution_start", toolName: "ls", args: {} },
	];
	await run(fakeSession({ events }).session, undefined, (text) => progress.push(text));
	assert.deepEqual(progress, ["Reviewer: bash git diff", "Reviewer: read src/a.ts", "Reviewer: grep shout", "Reviewer: ls"]);
});

test("aborting the signal aborts the reviewer", async () => {
	const controller = new AbortController();
	const { session, calls } = fakeSession({ messages: [reply("", { stopReason: "aborted" })], onPrompt: () => controller.abort() });
	await assert.rejects(run(session, controller.signal), /didn't finish: aborted/);
	assert.deepEqual(calls, ["prompt review it", "abort", "dispose"]);
});

test("a signal aborted before the review starts never prompts the reviewer", async () => {
	const { session, calls } = fakeSession();
	await assert.rejects(run(session, AbortSignal.abort()));
	assert.deepEqual(calls, ["dispose"]);
});

test("a provider error fails the review instead of passing for a verdict", async () => {
	const { session, calls } = fakeSession({ messages: [reply("partial", { stopReason: "error", errorMessage: "overloaded" })] });
	await assert.rejects(run(session), /didn't finish: overloaded/);
	assert.equal(calls.at(-1), "dispose");
});

test("an empty reply fails the review", async () => {
	await assert.rejects(run(fakeSession({ messages: [reply(" ")] }).session), /replied with nothing/);
});
