import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeDialogs } from "./support/fake-dialogs.ts";

test("answers in order and records each call", async () => {
	const dialogs = fakeDialogs(["b", "my text"]);
	assert.equal(await dialogs.select("Pick", ["a", "b"]), "b");
	assert.equal(await dialogs.editor("Describe"), "my text");
	assert.deepEqual(dialogs.calls, [{ method: "select", title: "Pick", options: ["a", "b"] }, { method: "editor", title: "Describe" }]);
});

test("throws on a dialog with no answer left", () => {
	assert.throws(() => fakeDialogs([]).select("Pick", ["a"]), /Unexpected select: Pick/);
});
