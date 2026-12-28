import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { refusalMessage, stepCommand } from "../src/commands.ts";
import { stepNamed } from "../src/steps.ts";

const promptsDir = fileURLToPath(new URL("../prompts/", import.meta.url));
const today = new Date("2026-01-02T12:00:00Z");
const cwd = "/work/app";
const environment = (files: string[] = []) => ({ promptsDir, today, cwd, listFolder: () => files });

test("question turns its topic into a plans folder", () => {
	const outcome = stepCommand(stepNamed("question"), "add caching", environment());
	assert.ok("message" in outcome);
	assert.equal(outcome.folder, "docs/plans/2026-01-02-add-caching");
	assert.match(outcome.message, /docs\/plans\/2026-01-02-add-caching\/decisions\.md/);
	assert.match(outcome.message, /You are starting the QRSPI workflow for: add caching/);
});

test("question without a topic shows its usage", () => {
	assert.deepEqual(stepCommand(stepNamed("question"), " ", environment()), { error: "Usage: /qrspi-question <topic>" });
});

test("a later step without a folder uses the session's plans folder", () => {
	const outcome = stepCommand(stepNamed("research"), " ", { ...environment(["decisions.md"]), sessionFolder: "docs/plans/x" });
	assert.ok("message" in outcome);
	assert.equal(outcome.folder, "docs/plans/x");
	assert.match(outcome.message, /Read `docs\/plans\/x\/decisions\.md`/);
});

test("a folder given to a later step wins over the session's", () => {
	const outcome = stepCommand(stepNamed("research"), "docs/plans/y/", { ...environment(["decisions.md"]), sessionFolder: "docs/plans/x" });
	assert.ok("folder" in outcome);
	assert.equal(outcome.folder, "docs/plans/y");
});

test("an absolute session folder becomes relative to the working directory", () => {
	const outcome = stepCommand(stepNamed("implement"), "", { ...environment(["plan.md"]), sessionFolder: "/work/app/docs/plans/x" });
	assert.ok("folder" in outcome);
	assert.equal(outcome.folder, "docs/plans/x");
});

test("an absolute folder given to a later step becomes relative to the working directory", () => {
	const outcome = stepCommand(stepNamed("research"), "/work/app/docs/plans/y/", environment(["decisions.md"]));
	assert.ok("message" in outcome);
	assert.equal(outcome.folder, "docs/plans/y");
	assert.match(outcome.message, /Read `docs\/plans\/y\/decisions\.md`/);
});

test("a later step with neither a folder nor a session folder shows its usage", () => {
	assert.deepEqual(stepCommand(stepNamed("plan"), "", environment()), {
		error: "No plans folder: this session hasn't run a QRSPI step yet. Usage: /qrspi-plan [plans folder]",
	});
});

test("a later step refuses when its prerequisite is missing", () => {
	assert.deepEqual(stepCommand(stepNamed("research"), "docs/plans/x/", environment()), { error: "No decisions.md found in docs/plans/x/. Run /qrspi-question first." });
});

test("a later step sends its prompt for the folder", () => {
	const outcome = stepCommand(stepNamed("research"), "docs/plans/x", environment(["decisions.md"]));
	assert.ok("message" in outcome);
	assert.match(outcome.message, /Read `docs\/plans\/x\/decisions\.md`/);
});

test("the folder listing is asked for the folder given", () => {
	const asked: string[] = [];
	stepCommand(stepNamed("plan"), "docs/plans/y", { promptsDir, today, cwd, listFolder: (folder) => (asked.push(folder), []) });
	assert.deepEqual(asked, ["docs/plans/y"]);
});

test("a refusal asks the agent to pass the reason on and do nothing else", () => {
	assert.equal(
		refusalMessage(stepNamed("research"), "No decisions.md found in x/. Run /qrspi-question first."),
		"/qrspi-research didn't start: No decisions.md found in x/. Run /qrspi-question first.\n\nTell me that in one sentence and do nothing else.",
	);
});
