import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { stepPrompt } from "../src/step-prompt.ts";
import { parseReview } from "../src/review.ts";
import { STEPS } from "../src/steps.ts";

const promptsDir = fileURLToPath(new URL("../prompts/", import.meta.url));
const claudeCodeTerms = ["AskUserQuestion", "CLAUDE_PLUGIN_ROOT", "SendMessage", "subagent_type", "$ARGUMENTS", "/qrspi:", "Glob tool", "Explore agent", "For Claude", "Continue Gate", "PROMPTS_DIR"];

function prompts(): string[] {
	return readdirSync(promptsDir).filter((name) => name.endsWith(".md"));
}

test("every step has a prompt, and implement has its PR body and review prompts", () => {
	const implementPrompts = ["pr-body.md", "review.md", "code-review-checklist.md"];
	assert.deepEqual(prompts().sort(), [...STEPS.map((step) => `${step.name}.md`), ...implementPrompts].sort());
});

for (const term of claudeCodeTerms) {
	test(`no prompt mentions ${term}`, () => {
		const offenders = prompts().filter((name) => readFileSync(`${promptsDir}${name}`, "utf8").includes(term));
		assert.deepEqual(offenders, []);
	});
}

for (const step of STEPS) {
	test(`the ${step.name} prompt expands with exactly the variables its command passes`, () => {
		const expanded = stepPrompt(step, { promptsDir, folder: "docs/plans/x", topic: "add caching" });
		assert.doesNotMatch(expanded, /\{\{/);
	});
}

for (const step of STEPS.filter((candidate) => candidate.name !== "implement")) {
	test(`the ${step.name} prompt ends by calling qrspi_step_done for its step`, () => {
		const prompt = readFileSync(`${promptsDir}${step.name}.md`, "utf8");
		assert.match(prompt, new RegExp(`qrspi_step_done\\\` with step \\\`${step.name}\\\``));
	});
}

test("the review prompt's example reply parses, and its verdict follows its findings' severities", () => {
	const example = parseReview(readFileSync(`${promptsDir}review.md`, "utf8"));
	const blocking = example.findings.some((finding) => finding.severity !== "Suggestion");
	assert.equal(example.verdict, blocking ? "request_changes" : "approve");
});

test("research asks its unresolved choices in question's round format, for a typed reply", () => {
	const research = readFileSync(`${promptsDir}research.md`, "utf8");
	assert.match(research, /❓ \*\*Q1\*\*/);
	assert.doesNotMatch(research, /`picks`/);
});

test("no prompt names a version control system's commands: the implementer uses whatever the repository does", () => {
	const offenders = prompts().filter((name) => /`(git|jj|hg|sl|svn) /.test(readFileSync(`${promptsDir}${name}`, "utf8")));
	assert.deepEqual(offenders, []);
});
