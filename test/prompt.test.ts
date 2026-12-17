import { test } from "node:test";
import assert from "node:assert/strict";
import { expandPrompt } from "../src/prompt.ts";

test("replaces every placeholder", () => {
	assert.equal(expandPrompt("Topic: {{TOPIC}} in {{FOLDER}}/", { TOPIC: "x", FOLDER: "docs" }), "Topic: x in docs/");
});

test("replaces repeated placeholders", () => {
	assert.equal(expandPrompt("{{A}} and {{A}}", { A: "1" }), "1 and 1");
});

test("throws on a placeholder with no value", () => {
	assert.throws(() => expandPrompt("{{MISSING}}", {}), /MISSING/);
});

test("throws on a value the template never uses", () => {
	assert.throws(() => expandPrompt("plain", { EXTRA: "x" }), /EXTRA/);
});

test("leaves values containing braces untouched", () => {
	assert.equal(expandPrompt("{{A}}", { A: "{{B}}" }), "{{B}}");
});
