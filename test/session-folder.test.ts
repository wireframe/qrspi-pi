import { test } from "node:test";
import assert from "node:assert/strict";
import { sessionPlansFolder, type BranchEntry } from "../src/session-folder.ts";

const stepDone = (artifact: string): BranchEntry => ({
	type: "message",
	message: { role: "assistant", content: [{ type: "text", text: "Done." }, { type: "toolCall", name: "qrspi_step_done", arguments: { step: "question", artifact } }] },
});
const userSays = (text: string): BranchEntry => ({ type: "message", message: { role: "user", content: text } });
const bash: BranchEntry = { type: "message", message: { role: "assistant", content: [{ type: "toolCall", name: "bash", arguments: { command: "ls docs/plans/other" } }] } };

test("the session's plans folder is the folder of the last step it finished", () => {
	const branch = [userSays("go"), stepDone("docs/plans/a/decisions.md"), stepDone("docs/plans/b/research.md"), bash, { type: "model_change" }];
	assert.equal(sessionPlansFolder(branch), "docs/plans/b");
});

test("a session that hasn't finished a step has no plans folder", () => {
	assert.equal(sessionPlansFolder([userSays("/qrspi-research docs/plans/a"), bash]), undefined);
});
