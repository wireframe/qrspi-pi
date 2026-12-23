import { test } from "node:test";
import assert from "node:assert/strict";
import { lastReply, replyTo } from "../src/replies.ts";
import type { BranchEntry } from "../src/session-folder.ts";

const user = (content: unknown): BranchEntry => ({ type: "message", message: { role: "user", content } });
const agent = (text: string): BranchEntry => ({ type: "message", message: { role: "assistant", content: [{ type: "thinking", thinking: "hm" }, { type: "text", text }] } });
const toolCall: BranchEntry = { type: "message", message: { role: "assistant", content: [{ type: "toolCall", name: "bash", arguments: {} }] } };

test("the reply to a message is the agent's last text after it", () => {
	const branch = [user("Task 1.1"), agent("Working."), toolCall, agent("Task 1.1 is done.")];
	assert.equal(replyTo(branch, "Task 1.1", 0), "Task 1.1 is done.");
});

test("a message not in the branch yet has no reply", () => {
	assert.equal(replyTo([user("continue!"), agent("On it.")], "Task 1.2", 0), undefined);
});

test("only the copy sent at or after the given position counts, so a resent message isn't matched to its old reply", () => {
	const branch = [user("Task 1.1"), agent("Old reply."), user("Task 1.1")];
	assert.equal(replyTo(branch, "Task 1.1", 2), "");
});

test("a user's message in the middle of a run doesn't hide the reply that follows it", () => {
	const branch = [user("Task 1.1"), agent("Halfway."), user("how's it going?"), agent("Done with Task 1.1.")];
	assert.equal(replyTo(branch, "Task 1.1", 0), "Done with Task 1.1.");
});

test("a message stored as text parts matches its text", () => {
	assert.equal(replyTo([user([{ type: "text", text: "Task 1.1" }]), agent("Done.")], "Task 1.1", 0), "Done.");
});

test("the last reply after a position ignores earlier ones", () => {
	assert.equal(lastReply([agent("Before."), user("approved"), agent("Applied it.")], 1), "Applied it.");
	assert.equal(lastReply([agent("Before."), user("approved")], 1), "");
});
