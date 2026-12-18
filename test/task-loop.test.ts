import { test } from "node:test";
import assert from "node:assert/strict";
import { runTask, sendUntilGreen, type TaskPorts } from "../src/task-loop.ts";
import type { PlanTask } from "../src/plan-parser.ts";

const TASK: PlanTask = { id: "1.1", title: "Add --shout", text: "- [ ] Task 1.1: Add --shout\n  - Test: bash test.sh", test: "bash test.sh", done: false };

function ports(replies: string[], exitCodes: number[]): TaskPorts & { sent: string[]; ran: string[] } {
	const sent: string[] = [];
	const ran: string[] = [];
	return {
		sent,
		ran,
		send: async (message) => (sent.push(message), replies.shift() ?? "done"),
		verify: async (command) => (ran.push(command), { code: exitCodes.shift()!, output: "line\n".repeat(40) + "FAIL: expected HELLO" }),
	};
}

test("a task whose Test passes first time passes in one attempt", async () => {
	const fake = ports([], [0]);
	assert.deepEqual(await runTask(TASK, "Start here.", fake), { status: "passed", attempts: 1 });
	assert.match(fake.sent[0], /^Start here\.[\s\S]*Task 1\.1: Add --shout/);
	assert.deepEqual(fake.ran, ["bash test.sh"]);
});

test("red output goes back to the session until the Test passes", async () => {
	const fake = ports([], [1, 1, 0]);
	assert.deepEqual(await runTask(TASK, "", fake), { status: "passed", attempts: 3 });
	assert.equal(fake.sent.length, 3);
	assert.match(fake.sent[1], /`bash test\.sh` failed \(run 1 of 3\)[\s\S]*FAIL: expected HELLO/);
});

test("fix messages carry only the last 30 lines of output", async () => {
	const fake = ports([], [1, 0]);
	await runTask(TASK, "", fake);
	assert.equal(fake.sent[1].split("\n").filter((line) => line === "line").length, 29);
});

test("three red runs block the task with the last output", async () => {
	const fake = ports([], [1, 1, 1]);
	const result = await runTask(TASK, "", fake);
	assert.equal(result.status, "blocked");
	assert.match(result.status === "blocked" ? result.reason : "", /still fails after 3 runs[\s\S]*FAIL: expected HELLO/);
	assert.equal(fake.sent.length, 3);
});

test("a reply starting BLOCKED: blocks at once, without running the Test", async () => {
	const fake = ports(["BLOCKED: greet.sh doesn't exist"], []);
	assert.deepEqual(await runTask(TASK, "", fake), { status: "blocked", reason: "BLOCKED: greet.sh doesn't exist" });
	assert.deepEqual(fake.ran, []);
});

test("a message checked by several Tests runs each one, and sends back the first red one's output", async () => {
	const fake = ports([], [0, 1, 0, 0]);
	assert.deepEqual(await sendUntilGreen("Fix the findings.", ["t1", "t2"], fake), { status: "passed", attempts: 2 });
	assert.deepEqual(fake.ran, ["t1", "t2", "t1", "t2"]);
	assert.equal(fake.sent[0], "Fix the findings.");
	assert.match(fake.sent[1], /^`t2` failed \(run 1 of 3\)/);
});
