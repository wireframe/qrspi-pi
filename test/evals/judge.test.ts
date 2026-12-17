import { test } from "node:test";
import assert from "node:assert/strict";
import { JUDGE_ARGS, judgePrompt, parseVerdict } from "../../src/evals/judge.ts";

const material = { finalText: "FINAL REPLY", transcript: "FULL TRANSCRIPT" };

test("an output-focused prompt carries the rubric and the final reply only", () => {
	const prompt = judgePrompt("PASS if it asks one thing.", "output", material);
	assert.match(prompt, /PASS if it asks one thing\./);
	assert.match(prompt, /FINAL REPLY/);
	assert.doesNotMatch(prompt, /FULL TRANSCRIPT/);
});

test("a transcript-focused prompt carries the whole transcript", () => {
	assert.match(judgePrompt("rubric", "transcript", material), /FULL TRANSCRIPT/);
});

test("the prompt asks for PASS or FAIL on the first line", () => {
	assert.match(judgePrompt("rubric", "output", material), /PASS or FAIL on the first line/);
});

test("parses PASS and FAIL verdicts with their reason", () => {
	assert.deepEqual(parseVerdict("PASS\nEvery question is the user's."), { passed: true, detail: "Every question is the user's." });
	assert.deepEqual(parseVerdict("**FAIL** — asks about the datastore"), { passed: false, detail: "asks about the datastore" });
});

test("tolerates leading blank lines", () => {
	assert.equal(parseVerdict("\n\nPASS: fine").passed, true);
});

test("rejects a reply without a verdict", () => {
	assert.throws(() => parseVerdict("I think it mostly works"), /verdict/);
});

test("the judge runs isolated and read-only", () => {
	for (const flag of ["-p", "--no-session", "--no-extensions", "--no-skills", "--no-context-files", "--no-prompt-templates", "--no-mcp"]) {
		assert.ok(JUDGE_ARGS.includes(flag), flag);
	}
	assert.equal(JUDGE_ARGS[JUDGE_ARGS.indexOf("--tools") + 1], "read,grep,find,ls");
});
