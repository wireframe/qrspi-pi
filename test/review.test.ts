import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { reviewPrompt } from "../src/review.ts";

const promptsDir = fileURLToPath(new URL("../prompts/", import.meta.url));
const folder = "docs/plans/x";

test("a phase review checks the uncommitted changes against that phase's tasks", () => {
	const prompt = reviewPrompt(promptsDir, { folder, phase: 2 });
	assert.match(prompt, /^# QRSPI Phase 2 review/);
	assert.match(prompt, /The tasks under `## Phase 2` in `docs\/plans\/x\/plan\.md`/);
	assert.match(prompt, /uncommitted changes in the working tree/);
});

test("a review without a phase checks everything the branch changes against every task", () => {
	const prompt = reviewPrompt(promptsDir, { folder });
	assert.match(prompt, /^# QRSPI Final review/);
	assert.match(prompt, /Every task in `docs\/plans\/x\/plan\.md`/);
	assert.match(prompt, /Everything this branch changes compared with the main branch/);
});

test("the reviewer gets the checklist, and no placeholder is left", () => {
	const prompt = reviewPrompt(promptsDir, { folder, phase: 1 });
	assert.match(prompt, /## Checklist/);
	assert.doesNotMatch(prompt, /\{\{/);
});

test("the reviewer holds the change to the user's instructions as well as the repository's, and to the comment rules", () => {
	const prompt = reviewPrompt(promptsDir, { folder, phase: 1 });
	assert.match(prompt, /the user's and the repository's instructions/);
	assert.match(prompt, /\| Important \|[^\n]*a broken written instruction, a comment that fails the list above/);
	assert.match(prompt, /### Comments/);
});
