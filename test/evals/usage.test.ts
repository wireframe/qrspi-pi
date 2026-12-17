import { test } from "node:test";
import assert from "node:assert/strict";
import { usageOf } from "../../src/evals/usage.ts";

const assistantEnd = (cost: number) => ({ type: "message_end", message: { role: "assistant", usage: { cost: { total: cost } } } });

test("cost sums every assistant message, across sessions", () => {
	const events = [{ type: "agent_start" }, assistantEnd(0.25), { type: "agent_settled" }, { type: "agent_start" }, assistantEnd(0.5)];
	assert.equal(usageOf(events).cost, 0.75);
});

test("user and tool-result messages carry no cost", () => {
	const events = [{ type: "message_end", message: { role: "user" } }, { type: "message_end", message: { role: "toolResult" } }, assistantEnd(0.1)];
	assert.equal(usageOf(events).cost, 0.1);
});

test("tool calls count tool executions", () => {
	const events = [{ type: "tool_execution_start", toolName: "bash" }, { type: "tool_execution_end" }, { type: "tool_execution_start", toolName: "write" }];
	assert.equal(usageOf(events).toolCalls, 2);
});

test("a displayed custom message's details.cost counts: extensions report their own sessions' cost that way", () => {
	const events = [{ type: "message_end", message: { role: "custom", customType: "qrspi-review", details: { cost: 0.2 } } }, assistantEnd(0.1)];
	assert.equal(usageOf(events).cost, 0.3);
});
