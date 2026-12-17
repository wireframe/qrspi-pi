import { test } from "node:test";
import type { UiAnswer, UiRequest } from "../../src/evals/rpc-session.ts";
import assert from "node:assert/strict";
import type { EvalCase } from "../../src/evals/case.ts";
import { runCase, type CasePorts, type SessionPort } from "../../src/evals/run-case.ts";

const baseCase: EvalCase = {
	name: "demo",
	dir: "/cases/demo",
	description: "",
	prompt: "/qrspi-question add caching",
	replies: ["go with your recommendations", "1"],
	dialogs: [],
	maxTurns: 5,
	timeoutSeconds: 60,
	runs: 1,
	graders: [],
};

const assistant = (text: string) => ({ type: "message_end", message: { role: "assistant", content: [{ type: "text", text }] } });

function fakeSession(overrides: Partial<SessionPort> = {}) {
	const prompts: string[] = [];
	const session: SessionPort & { prompts: string[]; stopped: boolean; killed: boolean } = {
		prompts,
		stopped: false,
		killed: false,
		harnessErrors: [],
		onUiRequest: () => {},
		prompt: async (message) => {
			prompts.push(message);
			return [assistant(`reply to ${message}`)];
		},
		stop: async () => {
			session.stopped = true;
			return 0;
		},
		kill: () => {
			session.killed = true;
		},
		...overrides,
	};
	return session;
}

function ports(session: SessionPort, overrides: Partial<CasePorts> = {}): CasePorts {
	let clock = 0;
	return {
		prepareWorkdir: () => "/tmp/work",
		startSession: () => session,
		runCommand: async () => ({ code: 0, output: "" }),
		judge: async () => "PASS\nfine",
		now: () => (clock += 1000),
		...overrides,
	};
}

test("sends the prompt, then each scripted reply", async () => {
	const session = fakeSession();
	const { result } = await runCase(baseCase, ports(session));
	assert.deepEqual(session.prompts, ["/qrspi-question add caching", "go with your recommendations", "1"]);
	assert.equal(result.turns, 3);
	assert.equal(session.stopped, true);
});

test("stops at maxTurns even with replies left", async () => {
	const session = fakeSession();
	await runCase({ ...baseCase, maxTurns: 2 }, ports(session));
	assert.equal(session.prompts.length, 2);
});

test("records cost and tool calls from every turn's events, and wall time", async () => {
	const priced = { type: "message_end", message: { role: "assistant", content: [], usage: { cost: { total: 0.25 } } } };
	const session = fakeSession({ prompt: async () => [{ type: "tool_execution_start", toolName: "bash", args: {} }, priced] });
	const { result } = await runCase(baseCase, ports(session));
	assert.equal(result.cost, 0.75);
	assert.equal(result.toolCalls, 3);
	assert.ok(result.wallSeconds > 0);
});

test("an errored run still records the cost it spent", async () => {
	const priced = { type: "message_end", message: { role: "assistant", content: [], usage: { cost: { total: 0.4 } } } };
	const timeout = Object.assign(new Error("Run timed out after 1ms"), { events: [priced] });
	const { result } = await runCase(baseCase, ports(fakeSession({ prompt: async () => Promise.reject(timeout) })));
	assert.equal(result.cost, 0.4);
});

test("grades with the transcript and final text", async () => {
	const evalCase: EvalCase = { ...baseCase, replies: [], graders: [{ name: "said", type: "regex", transcript: true, pattern: "reply to /qrspi-question" }] };
	const { result, transcript } = await runCase(evalCase, ports(fakeSession()));
	assert.equal(result.graders.said.passed, true);
	assert.match(transcript, /^User: \/qrspi-question add caching/);
});

test("judges llm graders from the judge's reply", async () => {
	let judgePrompt = "";
	const evalCase: EvalCase = { ...baseCase, replies: [], graders: [{ name: "j", type: "llm", focus: "output", rubric: "PASS if replied" }] };
	const { result } = await runCase(evalCase, ports(fakeSession(), { judge: async (_workdir, prompt) => ((judgePrompt = prompt), "FAIL\nno") }));
	assert.deepEqual(result.graders.j, { passed: false, detail: "no" });
	assert.match(judgePrompt, /reply to \/qrspi-question add caching/);
});

test("a judge that can't give a verdict fails that grader", async () => {
	const evalCase: EvalCase = { ...baseCase, replies: [], graders: [{ name: "j", type: "llm", focus: "output", rubric: "r" }] };
	const { result } = await runCase(evalCase, ports(fakeSession(), { judge: async () => "dunno" }));
	assert.equal(result.graders.j.passed, false);
	assert.match(result.graders.j.detail, /verdict/);
});

test("a run that times out is recorded as an error, killed, and still graded", async () => {
	const session = fakeSession({ prompt: async () => Promise.reject(new Error("Run timed out after 1ms")) });
	const evalCase: EvalCase = { ...baseCase, graders: [{ name: "f", type: "file_exists", file: "nope.md" }] };
	const { result } = await runCase(evalCase, ports(session));
	assert.deepEqual(result.errors, ["Run timed out after 1ms"]);
	assert.equal(session.killed, true);
	assert.equal(result.graders.f.passed, false);
});

test("a timed-out turn keeps its partial events in the transcript", async () => {
	const timeout = Object.assign(new Error("Run timed out after 1ms"), { events: [assistant("still thinking about it")] });
	const session = fakeSession({ prompt: async () => Promise.reject(timeout) });
	const { transcript, result } = await runCase(baseCase, ports(session));
	assert.match(transcript, /User: \/qrspi-question add caching\nAgent: still thinking about it/);
	assert.equal(result.turns, 1);
});

test("the case's dialog rules answer the session's dialogs, and misses are errors", async () => {
	let handler: ((request: UiRequest) => UiAnswer) | undefined;
	const session = fakeSession({ onUiRequest: (h) => (handler = h) });
	session.prompt = async () => {
		assert.deepEqual(handler!({ id: "u", method: "select", title: "What next?", options: ["Stop here for now"] }), { value: "Stop here for now" });
		handler!({ id: "u", method: "editor", title: "Unscripted" });
		return [];
	};
	const { result } = await runCase({ ...baseCase, replies: [], dialogs: [{ title: "What next", choose: "^Stop" }] }, ports(session));
	assert.deepEqual(result.errors, ["No dialog rule answers editor: Unscripted"]);
});

test("harness errors from the session are recorded", async () => {
	const session = fakeSession({ harnessErrors: ["Unanswered select dialog: Continue?"] });
	const { result } = await runCase(baseCase, ports(session));
	assert.deepEqual(result.errors, ["Unanswered select dialog: Continue?"]);
});
