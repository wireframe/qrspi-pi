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
