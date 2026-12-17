import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { phaseCommand } from "../src/commands.ts";
import { phaseNamed } from "../src/phases.ts";

const promptsDir = fileURLToPath(new URL("../prompts/", import.meta.url));
const today = new Date("2026-01-02T12:00:00Z");
const environment = (files: string[] = []) => ({ promptsDir, today, listFolder: () => files });

test("question turns its topic into a plans folder", () => {
	const outcome = phaseCommand(phaseNamed("question"), "add caching", environment());
	assert.ok("message" in outcome);
	assert.match(outcome.message, /docs\/plans\/2026-01-02-add-caching\/decisions\.md/);
	assert.match(outcome.message, /You are starting the QRSPI workflow for: add caching/);
});

test("question without a topic shows its usage", () => {
	assert.deepEqual(phaseCommand(phaseNamed("question"), " ", environment()), { error: "Usage: /qrspi-question <topic>" });
});

test("a later phase without a folder shows its usage", () => {
	assert.deepEqual(phaseCommand(phaseNamed("plan"), "", environment()), { error: "Usage: /qrspi-plan <plans folder>" });
});

test("a later phase refuses when its prerequisite is missing", () => {
	assert.deepEqual(phaseCommand(phaseNamed("research"), "docs/plans/x/", environment()), { error: "No decisions.md found in docs/plans/x/. Run /qrspi-question first." });
});

test("a later phase sends its prompt for the folder", () => {
	const outcome = phaseCommand(phaseNamed("research"), "docs/plans/x", environment(["decisions.md"]));
	assert.ok("message" in outcome);
	assert.match(outcome.message, /Read `docs\/plans\/x\/decisions\.md`/);
});

test("the folder listing is asked for the folder given", () => {
	const asked: string[] = [];
	phaseCommand(phaseNamed("plan"), "docs/plans/y", { promptsDir, today, listFolder: (folder) => (asked.push(folder), []) });
	assert.deepEqual(asked, ["docs/plans/y"]);
});
