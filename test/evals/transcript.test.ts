import { test } from "node:test";
import assert from "node:assert/strict";
import { finalTextOf, renderTranscript } from "../../src/evals/transcript.ts";

const assistant = (text: string) => ({ type: "message_end", message: { role: "assistant", content: [{ type: "thinking", thinking: "hmm" }, { type: "text", text }] } });

const turns = [
	{
		userMessage: "/qrspi-question add caching",
		events: [
			{ type: "agent_start" },
			assistant("Q1 - which store?"),
			{ type: "tool_execution_start", toolName: "write", args: { path: "docs/plans/x/decisions.md", content: "x".repeat(500) } },
			{ type: "extension_ui_request", id: "1", method: "select", title: "Continue?" },
			{ type: "message_end", message: { role: "user", content: [{ type: "text", text: "ignored" }] } },
		],
	},
	{ userMessage: "1", events: [assistant("Written.")] },
];

test("renders user messages, agent text, tool calls and dialogs in order", () => {
	const transcript = renderTranscript(turns);
	const lines = transcript.split("\n").filter(Boolean);
	assert.equal(lines[0], "User: /qrspi-question add caching");
	assert.equal(lines[1], "Agent: Q1 - which store?");
	assert.match(lines[2], /^\[write\] \{"path":"docs\/plans\/x\/decisions\.md"/);
	assert.equal(lines[3], "[select dialog] Continue?");
	assert.equal(lines[4], "User: 1");
	assert.equal(lines[5], "Agent: Written.");
});

test("truncates long tool arguments", () => {
	assert.ok(renderTranscript(turns).split("\n")[2].length < 320);
});

test("the final text is the last assistant message's text", () => {
	assert.equal(finalTextOf(turns), "Written.");
});

test("the final text is empty when the agent never spoke", () => {
	assert.equal(finalTextOf([{ userMessage: "x", events: [] }]), "");
});

test("renders the answer given to a dialog", () => {
	const turns = [{ userMessage: "go", events: [{ type: "dialog_answer", title: "Pick", answer: { value: "B" } }, { type: "dialog_answer", title: "Other", answer: { cancelled: true } }] }];
	assert.deepEqual(renderTranscript(turns).split("\n").slice(1), ["  → B", "  → (cancelled)"]);
});

test("displayed custom messages render with their type", () => {
	const reviewTurns = [{ userMessage: "/qrspi-implement x", events: [{ type: "message_end", message: { role: "custom", customType: "qrspi-review", display: true, content: "**Phase 1 review:** approve. Clean." } }] }];
	assert.equal(renderTranscript(reviewTurns).split("\n")[1], "[qrspi-review] **Phase 1 review:** approve. Clean.");
});

test("notifications render with their message", () => {
	const notifyTurns = [{ userMessage: "/qrspi-implement x", events: [{ type: "extension_ui_request", id: "1", method: "notify", message: "qrspi-implement failed: Task 1.5 has no Test line" }] }];
	assert.equal(renderTranscript(notifyTurns).split("\n")[1], "[notify] qrspi-implement failed: Task 1.5 has no Test line");
});

test("a review's verdict is part of the transcript; other tools' results aren't", () => {
	const ended = (toolName: string, text: string) => ({ type: "tool_execution_end", toolName, result: { content: [{ type: "text", text }] } });
	const transcript = renderTranscript([{ userMessage: "go", events: [ended("bash", "noise"), ended("qrspi_review", "**Verdict:** approve.")] }]);
	assert.equal(transcript, "User: go\n  → **Verdict:** approve.");
});
