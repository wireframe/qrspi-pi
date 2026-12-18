import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadCase } from "../../src/evals/case.ts";

function caseDir(files: Record<string, string>): string {
	const dir = mkdtempSync(join(tmpdir(), "qrspi-case-"));
	mkdirSync(join(dir, "graders"));
	for (const [path, content] of Object.entries(files)) writeFileSync(join(dir, path), content);
	return dir;
}

const caseJson = JSON.stringify({ description: "d", prompt: "/qrspi-question x", maxTurns: 3, timeoutSeconds: 60 });

test("loads dialog rules", () => {
	const json = JSON.stringify({ prompt: "p", dialogs: [{ title: "What next", choose: "^Stop" }, { title: "revision", text: "t" }] });
	assert.deepEqual(loadCase(caseDir({ "case.json": json })).dialogs, [{ title: "What next", choose: "^Stop" }, { title: "revision", text: "t" }]);
});

test("loads the case definition with defaults", () => {
	const loaded = loadCase(caseDir({ "case.json": caseJson }));
	assert.equal(loaded.prompt, "/qrspi-question x");
	assert.deepEqual(loaded.replies, []);
	assert.equal(loaded.runs, 1);
	assert.equal(loaded.fixture, undefined);
	assert.deepEqual(loaded.graders, []);
});

test("finds the fixture script when present", () => {
	const dir = caseDir({ "case.json": caseJson, "fixture.sh": "git init" });
	assert.equal(loadCase(dir).fixture, join(dir, "fixture.sh"));
});

test("parses each grader type from flat frontmatter", () => {
	const dir = caseDir({
		"case.json": caseJson,
		"graders/a-file.md": "---\ntype: file_exists\nfile: docs/plans/*/decisions.md\n---\n",
		"graders/b-regex.md": "---\ntype: regex\nfile: docs/plans/*/decisions.md\npattern: '## Deferred\\n+- '\n---\n",
		"graders/c-tool.md": "---\ntype: tool_used\ntool: write\ninput_match: 'decisions\\.md'\nmin: 2\n---\n",
		"graders/d-command.md": "---\ntype: command\ncommand: bash test.sh\n---\n",
		"graders/e-llm.md": "---\ntype: llm\nfocus: output\n---\n\nPASS if it's good.\n",
	});
	assert.deepEqual(loadCase(dir).graders, [
		{ name: "a-file", type: "file_exists", file: "docs/plans/*/decisions.md" },
		{ name: "b-regex", type: "regex", file: "docs/plans/*/decisions.md", pattern: "## Deferred\\n+- " },
		{ name: "c-tool", type: "tool_used", tool: "write", inputMatch: "decisions\\.md", min: 2 },
		{ name: "d-command", type: "command", command: "bash test.sh" },
		{ name: "e-llm", type: "llm", focus: "output", rubric: "PASS if it's good." },
	]);
});

test("a regex grader can target the final output", () => {
	const dir = caseDir({ "case.json": caseJson, "graders/r.md": "---\ntype: regex\noutput: true\npattern: Artifacts\n---\n" });
	assert.deepEqual(loadCase(dir).graders[0], { name: "r", type: "regex", output: true, pattern: "Artifacts" });
});

test("a regex grader can target the transcript", () => {
	const dir = caseDir({ "case.json": caseJson, "graders/r.md": "---\ntype: regex\ntranscript: true\npattern: blocker\n---\n" });
	assert.deepEqual(loadCase(dir).graders[0], { name: "r", type: "regex", transcript: true, pattern: "blocker" });
});

test("tool_used defaults to at least one call", () => {
	const dir = caseDir({ "case.json": caseJson, "graders/t.md": "---\ntype: tool_used\ntool: bash\ninput_match: commit\n---\n" });
	assert.deepEqual(loadCase(dir).graders[0], { name: "t", type: "tool_used", tool: "bash", inputMatch: "commit", min: 1 });
});

test("unescapes doubled single quotes", () => {
	const dir = caseDir({ "case.json": caseJson, "graders/q.md": "---\ntype: command\ncommand: 'grep -q ''x'' f'\n---\n" });
	assert.deepEqual(loadCase(dir).graders[0], { name: "q", type: "command", command: "grep -q 'x' f" });
});

test("rejects an unknown grader type", () => {
	const dir = caseDir({ "case.json": caseJson, "graders/x.md": "---\ntype: vibes\n---\n" });
	assert.throws(() => loadCase(dir), /x: unknown grader type "vibes"/);
});

test("rejects a grader missing a required key", () => {
	const dir = caseDir({ "case.json": caseJson, "graders/x.md": "---\ntype: regex\npattern: a\n---\n" });
	assert.throws(() => loadCase(dir), /x: regex needs file, transcript or output/);
});

test("rejects an llm grader without a rubric", () => {
	const dir = caseDir({ "case.json": caseJson, "graders/x.md": "---\ntype: llm\nfocus: output\n---\n" });
	assert.throws(() => loadCase(dir), /x: llm needs a rubric/);
});

test("rejects a case without a prompt", () => {
	assert.throws(() => loadCase(caseDir({ "case.json": "{}" })), /prompt/);
});
