import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { phasePrompt } from "../src/phase-prompt.ts";
import { PHASES } from "../src/phases.ts";

const promptsDir = fileURLToPath(new URL("../prompts/", import.meta.url));
const claudeCodeTerms = ["AskUserQuestion", "CLAUDE_PLUGIN_ROOT", "SendMessage", "subagent_type", "$ARGUMENTS", "/qrspi:", "Glob tool", "Explore agent", "For Claude"];

function prompts(): string[] {
	return readdirSync(promptsDir).filter((name) => name.endsWith(".md"));
}

test("every phase has a prompt", () => {
	assert.deepEqual(prompts().sort(), PHASES.map((phase) => `${phase.name}.md`).sort());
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
