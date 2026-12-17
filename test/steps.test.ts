import { test } from "node:test";
import assert from "node:assert/strict";
import { folderArgument, nextStep, STEPS, stepNamed, prerequisiteError } from "../src/steps.ts";

test("steps run question, research, structure, plan, implement", () => {
	assert.deepEqual(STEPS.map((step) => step.name), ["question", "research", "structure", "plan", "implement"]);
});

test("each step is the qrspi-<name> command", () => {
	assert.deepEqual(STEPS.map((step) => step.command), ["qrspi-question", "qrspi-research", "qrspi-structure", "qrspi-plan", "qrspi-implement"]);
});

test("a step requires the previous step's artifact", () => {
	assert.equal(prerequisiteError(stepNamed("research"), "docs/plans/x", []), "No decisions.md found in docs/plans/x/. Run /qrspi-question first.");
	assert.equal(prerequisiteError(stepNamed("implement"), "docs/plans/x", ["decisions.md"]), "No plan.md found in docs/plans/x/. Run /qrspi-plan first.");
});

test("a step whose prerequisite exists has no error", () => {
	assert.equal(prerequisiteError(stepNamed("structure"), "docs/plans/x", ["decisions.md", "research.md"]), undefined);
});

test("question has no prerequisite", () => {
	assert.equal(prerequisiteError(stepNamed("question"), "docs/plans/x", []), undefined);
});

test("an unknown step name throws", () => {
	assert.throws(() => stepNamed("deploy"), /Unknown step: deploy/);
});

test("the folder argument is trimmed, without trailing slashes", () => {
	assert.equal(folderArgument("  docs/plans/2026-01-01-x/ \n"), "docs/plans/2026-01-01-x");
});

test("a blank folder argument is undefined", () => {
	assert.equal(folderArgument("  "), undefined);
});

test("each step but implement has a next step", () => {
	assert.equal(nextStep(stepNamed("question"))?.name, "research");
	assert.equal(nextStep(stepNamed("plan"))?.name, "implement");
	assert.equal(nextStep(stepNamed("implement")), undefined);
});
