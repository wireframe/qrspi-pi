import { test } from "node:test";
import assert from "node:assert/strict";
import { formatFindings, parseReview } from "../src/review.ts";

test("parses the last json block of the reply", () => {
	const reply = 'Thoughts.\n```json\n{"verdict":"approve","summary":"old","findings":[]}\n```\nMore.\n```json\n{"verdict":"request_changes","summary":"Missing test","findings":[{"severity":"Important","file":"greet.sh","line":2,"issue":"no test for --shout"}]}\n```';
	assert.deepEqual(parseReview(reply), {
		verdict: "request_changes",
		summary: "Missing test",
		findings: [{ severity: "Important", file: "greet.sh", line: 2, issue: "no test for --shout" }],
	});
});

test("a reply without a json block is an error", () => {
	assert.throws(() => parseReview("Looks good to me."), /no json block/i);
});

test("a json block without a known verdict is an error", () => {
	assert.throws(() => parseReview('```json\n{"verdict":"lgtm","summary":"","findings":[]}\n```'), /verdict/);
});

test("findings format as one line each with severity and location", () => {
	assert.equal(
		formatFindings([{ severity: "Important", file: "greet.sh", line: 2, issue: "no test" }, { severity: "Suggestion", file: "a.sh", issue: "rename" }]),
		"- **Important** `greet.sh:2`: no test\n- **Suggestion** `a.sh`: rename",
	);
});
