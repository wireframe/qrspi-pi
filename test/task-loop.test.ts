import { test } from "node:test";
import assert from "node:assert/strict";
import { runTask, sendUntilGreen, type TaskPorts } from "../src/task-loop.ts";
import type { PlanTask } from "../src/plan-parser.ts";

const TASK: PlanTask = { id: "1.1", title: "Add --shout", text: "- [ ] Task 1.1: Add --shout\n  - Test: bash test.sh", test: "bash test.sh", done: false };

/** `replies` answer qrspi's messages, `afterUser` the agent's replies once the user answers; the log records every port call in order. */
function ports(exitCodes: number[], replies: string[] = [], afterUser: string[] = []): TaskPorts & { sent: string[]; log: string[] } {
	const sent: string[] = [];
	const log: string[] = [];
	return {
		sent,
		log,
		label: "Task 1.1",
		send: async (message) => (sent.push(message), log.push(`send ${message.split("\n")[0]}`), replies.shift() ?? "done"),
		verify: async (command) => (log.push(`verify ${command}`), { code: exitCodes.shift()!, output: "line\n".repeat(40) + "FAIL: expected HELLO" }),
		notify: (text) => void log.push(`notify ${text}`),
		awaitUser: async () => (log.push("await user"), afterUser.shift() ?? "done"),
	};
}

test("a task whose Test passes first time is sent once, and qrspi says it's running the Test", async () => {
	const fake = ports([0]);
	await runTask(TASK, fake);
	assert.match(fake.sent[0], /^Implement this task:[\s\S]*Task 1\.1: Add --shout/);
	assert.deepEqual(fake.log.slice(1), ["notify Task 1.1: qrspi is running `bash test.sh`.", "verify bash test.sh"]);
});

test("red output goes back to the session until the Test passes", async () => {
	const fake = ports([1, 1, 0]);
	await runTask(TASK, fake);
	assert.equal(fake.sent.length, 3);
	assert.match(fake.sent[1], /`bash test\.sh` failed \(run 1 of 3\)[\s\S]*FAIL: expected HELLO/);
});

test("fix messages carry only the last 30 lines of output", async () => {
	const fake = ports([1, 0]);
	await runTask(TASK, fake);
	assert.equal(fake.sent[1].split("\n").filter((line) => line === "line").length, 29);
});

test("three red runs ask the agent to report to the user, then wait for the user before running the Test again", async () => {
	const fake = ports([1, 1, 1, 0]);
	await runTask(TASK, fake);
	assert.match(fake.sent[3], /^`bash test\.sh` still fails after 3 runs[\s\S]*FAIL: expected HELLO[\s\S]*Report this to the user/);
	const report = fake.log.findIndex((line) => line.startsWith("send `bash test.sh` still fails"));
	assert.deepEqual(fake.log.slice(report + 1, report + 4).map((line) => line.split(" ")[0]), ["notify", "await", "notify"]);
	assert.equal(fake.log.at(-1), "verify bash test.sh");
});

test("after the user answers, a red Test gets three fresh runs", async () => {
	const fake = ports([1, 1, 1, 1, 0]);
	await runTask(TASK, fake);
	assert.match(fake.sent.at(-1)!, /^`bash test\.sh` failed \(run 1 of 3\)/);
});

test("a reply starting BLOCKED: waits for the user without running the Test", async () => {
	const fake = ports([0], ["BLOCKED: greet.sh doesn't exist"]);
	await runTask(TASK, fake);
	assert.deepEqual(fake.log.slice(1, 3), ["notify ⏸ Task 1.1 is waiting on you. Your next message goes to the agent as your answer; after it replies, qrspi runs `bash test.sh` again and carries on.", "await user"]);
	assert.equal(fake.log.filter((line) => line.startsWith("verify")).length, 1);
});

test("a reply that's still BLOCKED: after the user answers waits for the user again", async () => {
	const fake = ports([0], ["BLOCKED: which flag?"], ["BLOCKED: still unclear", "Done, using --shout."]);
	await runTask(TASK, fake);
	assert.equal(fake.log.filter((line) => line === "await user").length, 2);
	assert.equal(fake.sent.length, 1);
});

test("a message checked by several Tests runs each one, and sends back the first red one's output", async () => {
	const fake = ports([0, 1, 0, 0]);
	await sendUntilGreen("Fix the findings.", ["t1", "t2"], fake);
	assert.deepEqual(fake.log.filter((line) => line.startsWith("verify")), ["verify t1", "verify t2", "verify t1", "verify t2"]);
	assert.equal(fake.sent[0], "Fix the findings.");
	assert.match(fake.sent[1], /^`t2` failed \(run 1 of 3\)/);
	assert.equal(fake.log[1], "notify Task 1.1: qrspi is running `t1`, `t2`.");
});
