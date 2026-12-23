import { test } from "node:test";
import assert from "node:assert/strict";
import { ImplementRun, RunReplaced } from "../src/implement-run.ts";

test("a run that isn't waiting for the user is working", () => {
	const run = new ImplementRun("docs/plans/x");
	assert.equal(run.waiting, false);
	run.nextUserMessage();
	assert.equal(run.waiting, true);
});

test("the user's next message ends the wait", async () => {
	const run = new ImplementRun("docs/plans/x");
	const answered = run.nextUserMessage();
	run.userSent();
	await answered;
	assert.equal(run.waiting, false);
});

test("a message from the user while the run works ends no wait", () => {
	const run = new ImplementRun("docs/plans/x");
	run.userSent();
	assert.equal(run.waiting, false);
});

test("replacing a waiting run rejects its wait, so the old loop ends quietly", async () => {
	const run = new ImplementRun("docs/plans/x");
	const answered = run.nextUserMessage();
	run.replace();
	await assert.rejects(answered, RunReplaced);
	assert.equal(run.waiting, false);
});

test("while the run works, the user's message reaches the agent with a note not to take over the plan", () => {
	const run = new ImplementRun("docs/plans/x");
	assert.match(run.noted("how's it going?"), /^how's it going\?\n\n\(qrspi: \/qrspi-implement is running docs\/plans\/x and sends you each task itself\. Answer this message, but don't start other tasks, tick plan\.md or checkpoint on your own\.\)$/);
});
