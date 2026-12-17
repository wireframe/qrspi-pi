import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { phasePrompt } from "../src/phase-prompt.ts";
import { PHASES } from "../src/phases.ts";

const promptsDir = fileURLToPath(new URL("../prompts/", import.meta.url));
const claudeCodeTerms = ["AskUserQuestion", "CLAUDE_PLUGIN_ROOT", "SendMessage", "subagent_type", "$ARGUMENTS", "/qrspi:", "Glob tool", "Explore agent", "For Claude", "Continue Gate", "PROMPTS_DIR"];

function prompts(): string[] {
	return readdirSync(promptsDir).filter((name) => name.endsWith(".md"));
}

test("every phase has a prompt, and implement has its PR body and review prompts", () => {
	const implementPrompts = ["pr-body.md", "review.md", "code-review-checklist.md"];
	assert.deepEqual(prompts().sort(), [...PHASES.map((phase) => `${phase.name}.md`), ...implementPrompts].sort());
});

for (const term of claudeCodeTerms) {
	test(`no prompt mentions ${term}`, () => {
		const offenders = prompts().filter((name) => readFileSync(`${promptsDir}${name}`, "utf8").includes(term));
		assert.deepEqual(offenders, []);
	});
}

for (const phase of PHASES) {
	test(`the ${phase.name} prompt expands with exactly the variables its command passes`, () => {
		const expanded = phasePrompt(phase, { promptsDir, folder: "docs/plans/x", topic: "add caching" });
		assert.doesNotMatch(expanded, /\{\{/);
	});
}

for (const phase of PHASES.filter((candidate) => candidate.name !== "implement")) {
	test(`the ${phase.name} prompt ends by calling qrspi_phase_done for its phase`, () => {
		const prompt = readFileSync(`${promptsDir}${phase.name}.md`, "utf8");
		assert.match(prompt, new RegExp(`qrspi_phase_done\\\` with phase \\\`${phase.name}\\\``));
	});
}
