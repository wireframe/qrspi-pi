import { test } from "node:test";
import assert from "node:assert/strict";
import { revisionPrompt, runGate } from "../src/gate.ts";
import { fakeDialogs } from "./support/fake-dialogs.ts";

const continueLabel = "Continue to /qrspi-research";

test("the gate offers Continue to the next phase, Revise and Stop", async () => {
	const dialogs = fakeDialogs([continueLabel]);
	await runGate(dialogs, "qrspi-research");
	assert.deepEqual(dialogs.calls[0].options, [continueLabel, "Revise…", "Stop here for now"]);
});

test("without a next phase there is no Continue", async () => {
	const dialogs = fakeDialogs(["Stop here for now"]);
	await runGate(dialogs);
	assert.deepEqual(dialogs.calls[0].options, ["Revise…", "Stop here for now"]);
});

test("Continue continues", async () => {
	assert.deepEqual(await runGate(fakeDialogs([continueLabel]), "qrspi-research"), { kind: "continue" });
});

test("Stop stops, and so does dismissing the dialog", async () => {
	assert.deepEqual(await runGate(fakeDialogs(["Stop here for now"]), "qrspi-research"), { kind: "stop" });
	assert.deepEqual(await runGate(fakeDialogs([undefined]), "qrspi-research"), { kind: "stop" });
});

test("Revise asks for the revision in an editor", async () => {
	const dialogs = fakeDialogs(["Revise…", "  Make D2 firm.  "]);
	assert.deepEqual(await runGate(dialogs, "qrspi-research"), { kind: "revise", text: "Make D2 firm." });
	assert.equal(dialogs.calls[1].title, "Describe your revision");
});

test("a blank or dismissed revision shows the gate again", async () => {
	const dialogs = fakeDialogs(["Revise…", "   ", "Revise…", undefined, continueLabel]);
	assert.deepEqual(await runGate(dialogs, "qrspi-research"), { kind: "continue" });
	assert.equal(dialogs.calls.length, 5);
});

test("the revision prompt edits the artifact in place, then ends the phase again", () => {
	const prompt = revisionPrompt("question", "docs/plans/x/decisions.md", "Make D2 firm.");
	assert.match(prompt, /Make D2 firm\./);
	assert.match(prompt, /docs\/plans\/x\/decisions\.md/);
	assert.match(prompt, /in place/);
	assert.match(prompt, /qrspi_phase_done/);
	assert.match(prompt, /"question"/);
});
