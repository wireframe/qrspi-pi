import { test } from "node:test";
import assert from "node:assert/strict";
import { applyPicks, askPicks, type Pick } from "../src/picks.ts";
import { fakeDialogs } from "./support/fake-dialogs.ts";

const picks: Pick[] = [
	{ kind: "open", id: "D2", title: "Default name", options: ["world", "there"], details: "world: conventional. there: friendlier." },
	{ kind: "deferred", bullet: "Whether options use getopts", options: ["getopts", "manual"], details: "getopts: short flags only. manual: any flag." },
];

test("asks one select per pick, with Leave unresolved last", async () => {
	const dialogs = fakeDialogs(["world", "manual"]);
	await askPicks(dialogs, picks);
	assert.deepEqual(dialogs.calls, [
		{ method: "select", title: "D2: Default name\n\nworld: conventional. there: friendlier.", options: ["world", "there", "Leave unresolved"] },
		{ method: "select", title: "Deferred: Whether options use getopts\n\ngetopts: short flags only. manual: any flag.", options: ["getopts", "manual", "Leave unresolved"] },
	]);
});

test("returns only the picks the user resolved", async () => {
	const answered = await askPicks(fakeDialogs(["Leave unresolved", "manual"]), picks);
	assert.deepEqual(answered, [{ pick: picks[1], chosen: "manual" }]);
});

test("a dismissed select leaves that pick unresolved", async () => {
	assert.deepEqual(await askPicks(fakeDialogs([undefined, undefined]), picks), []);
});

test("applying picks records each into decisions.md", () => {
	const markdown = "## D1: A\n**Firmness:** Preference\n\n## D2: Default name\n**Firmness:** Open\n**Chosen:** unresolved\n**Rationale:** r\n\n## Deferred\n- Whether options use getopts\n";
	const { markdown: updated, unrecorded } = applyPicks(markdown, [{ pick: picks[0], chosen: "world" }, { pick: picks[1], chosen: "manual" }]);
	assert.deepEqual(unrecorded, []);
	assert.match(updated, /## D2: Default name\n\*\*Firmness:\*\* Preference\n\*\*Chosen:\*\* world/);
	assert.match(updated, /## D3: Whether options use getopts\n/);
	assert.match(updated, /- Whether options use getopts → resolved as D3/);
});

test("a pick that can't be recorded is returned with its reason, and the rest are still recorded", () => {
	const markdown = "## D1: A\n**Firmness:** Preference\n\n## D2: Default name\n**Firmness:** Open\n**Chosen:** unresolved\n**Rationale:** r\n\n## Deferred\n- Something else entirely\n";
	const { markdown: updated, unrecorded } = applyPicks(markdown, [{ pick: picks[1], chosen: "manual" }, { pick: picks[0], chosen: "world" }]);
	assert.match(updated, /\*\*Chosen:\*\* world/);
	assert.equal(unrecorded.length, 1);
	assert.equal(unrecorded[0].chosen, "manual");
	assert.match(unrecorded[0].reason, /Whether options use getopts/);
});
