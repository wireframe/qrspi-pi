import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const promptsDir = fileURLToPath(new URL("../prompts/", import.meta.url));
const claudeCodeTerms = ["AskUserQuestion", "CLAUDE_PLUGIN_ROOT", "SendMessage", "subagent_type", "$ARGUMENTS"];

function prompts(): string[] {
	return readdirSync(promptsDir).filter((name) => name.endsWith(".md"));
}

test("the question prompt exists", () => {
	assert.ok(prompts().includes("question.md"));
});

for (const term of claudeCodeTerms) {
	test(`no prompt mentions ${term}`, () => {
		const offenders = prompts().filter((name) => readFileSync(`${promptsDir}${name}`, "utf8").includes(term));
		assert.deepEqual(offenders, []);
	});
}
