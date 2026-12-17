import { test } from "node:test";
import assert from "node:assert/strict";
import { scriptedUser } from "../../src/evals/user.ts";

test("hands out replies in order, then nothing", () => {
	const user = scriptedUser({ replies: ["first", "second"] });
	assert.equal(user.nextReply(), "first");
	assert.equal(user.nextReply(), "second");
	assert.equal(user.nextReply(), undefined);
});

test("a user with no script never replies", () => {
	assert.equal(scriptedUser({}).nextReply(), undefined);
});

test("each user keeps its own place in the script", () => {
	const script = { replies: ["only"] };
	scriptedUser(script).nextReply();
	assert.equal(scriptedUser(script).nextReply(), "only");
});

const select = (title: string, options: string[]) => ({ id: "u", method: "select" as const, title, options });

test("a select is answered by the first rule whose title matches, choosing the first matching option", () => {
	const user = scriptedUser({ dialogs: [{ title: "^Deferred", choose: "manual" }, { title: "What next", choose: "^Continue" }] });
	assert.deepEqual(user.answerDialog(select("Phase complete. What next?", ["Continue to /qrspi-research", "Revise…", "Stop here for now"])), { value: "Continue to /qrspi-research" });
	assert.deepEqual(user.answerDialog(select("Deferred: parsing", ["getopts", "manual parsing", "Leave unresolved"])), { value: "manual parsing" });
	assert.deepEqual(user.errors, []);
});

test("an editor is answered with its rule's text", () => {
	const user = scriptedUser({ dialogs: [{ title: "revision", text: "Make D2 firm." }] });
	assert.deepEqual(user.answerDialog({ id: "u", method: "editor", title: "Describe your revision" }), { value: "Make D2 firm." });
});

test("a dialog no rule answers is cancelled and recorded as a harness error", () => {
	const user = scriptedUser({ dialogs: [{ title: "What next", choose: "^Nothing matches" }] });
	assert.deepEqual(user.answerDialog(select("Phase complete. What next?", ["Stop here for now"])), { cancelled: true });
	assert.deepEqual(user.answerDialog({ id: "u", method: "editor", title: "Describe" }), { cancelled: true });
	assert.deepEqual(user.errors, ["No dialog rule answers select: Phase complete. What next?", "No dialog rule answers editor: Describe"]);
});

test("a once rule answers one dialog, then later rules take over", () => {
	const user = scriptedUser({ dialogs: [{ title: "What next", choose: "^Revise", once: true }, { title: "What next", choose: "^Stop" }] });
	const gate = select("Phase complete. What next?", ["Continue to /qrspi-research", "Revise…", "Stop here for now"]);
	assert.deepEqual(user.answerDialog(gate), { value: "Revise…" });
	assert.deepEqual(user.answerDialog(gate), { value: "Stop here for now" });
});
