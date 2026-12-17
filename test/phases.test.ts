import { test } from "node:test";
import assert from "node:assert/strict";
import { folderArgument, nextPhase, PHASES, phaseNamed, prerequisiteError } from "../src/phases.ts";

test("phases run question, research, structure, plan, implement", () => {
	assert.deepEqual(PHASES.map((phase) => phase.name), ["question", "research", "structure", "plan", "implement"]);
});

test("each phase is the qrspi-<name> command", () => {
	assert.deepEqual(PHASES.map((phase) => phase.command), ["qrspi-question", "qrspi-research", "qrspi-structure", "qrspi-plan", "qrspi-implement"]);
});

test("a phase requires the previous phase's artifact", () => {
	assert.equal(prerequisiteError(phaseNamed("research"), "docs/plans/x", []), "No decisions.md found in docs/plans/x/. Run /qrspi-question first.");
	assert.equal(prerequisiteError(phaseNamed("implement"), "docs/plans/x", ["decisions.md"]), "No plan.md found in docs/plans/x/. Run /qrspi-plan first.");
});

test("a phase whose prerequisite exists has no error", () => {
	assert.equal(prerequisiteError(phaseNamed("structure"), "docs/plans/x", ["decisions.md", "research.md"]), undefined);
});

test("question has no prerequisite", () => {
	assert.equal(prerequisiteError(phaseNamed("question"), "docs/plans/x", []), undefined);
});

test("an unknown phase name throws", () => {
	assert.throws(() => phaseNamed("deploy"), /Unknown phase: deploy/);
});

test("the folder argument is trimmed, without trailing slashes", () => {
	assert.equal(folderArgument("  docs/plans/2026-01-01-x/ \n"), "docs/plans/2026-01-01-x");
});

test("a blank folder argument is undefined", () => {
	assert.equal(folderArgument("  "), undefined);
});

test("each phase but implement has a next phase", () => {
	assert.equal(nextPhase(phaseNamed("question"))?.name, "research");
	assert.equal(nextPhase(phaseNamed("plan"))?.name, "implement");
	assert.equal(nextPhase(phaseNamed("implement")), undefined);
});
