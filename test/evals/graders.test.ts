import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { grade, type GradedRun } from "../../src/evals/graders.ts";

function workdirWith(files: Record<string, string>): string {
	const dir = mkdtempSync(join(tmpdir(), "qrspi-grade-"));
	for (const [path, content] of Object.entries(files)) {
		mkdirSync(join(dir, path, ".."), { recursive: true });
		writeFileSync(join(dir, path), content);
	}
	return dir;
}

function run(overrides: Partial<GradedRun> = {}): GradedRun {
	return {
		workdir: workdirWith({}),
		events: [],
		transcript: "",
		finalText: "",
		runCommand: async () => ({ code: 0, output: "" }),
		judge: async () => ({ passed: true, detail: "judged" }),
		...overrides,
	};
}

const decisions = "docs/plans/2026-01-01-x/decisions.md";

test("file_exists passes when the glob matches a file", async () => {
	const workdir = workdirWith({ [decisions]: "# Decisions" });
	assert.equal((await grade({ name: "f", type: "file_exists", file: "docs/plans/*/decisions.md" }, run({ workdir }))).passed, true);
});

test("file_exists fails when nothing matches", async () => {
	assert.equal((await grade({ name: "f", type: "file_exists", file: "docs/plans/*/decisions.md" }, run())).passed, false);
});

test("regex on a file passes when any matched file matches", async () => {
	const workdir = workdirWith({ [decisions]: "## Deferred\n\n- pick a store" });
	const grader = { name: "r", type: "regex" as const, file: "docs/plans/*/decisions.md", pattern: "## Deferred\\n+- " };
	assert.equal((await grade(grader, run({ workdir }))).passed, true);
});

test("regex on a file fails when no file matches", async () => {
	const grader = { name: "r", type: "regex" as const, file: "docs/plans/*/decisions.md", pattern: "x" };
	assert.match((await grade(grader, run())).detail, /no file matches/);
});

test("regex on the final output ignores the rest of the transcript", async () => {
	const grader = { name: "r", type: "regex" as const, output: true as const, pattern: "Artifacts" };
	assert.equal((await grade(grader, run({ finalText: "**Artifacts:** ..." }))).passed, true);
	assert.equal((await grade(grader, run({ transcript: "User: **Artifacts:** template", finalText: "Done." }))).passed, false);
});

test("regex on the transcript", async () => {
	const grader = { name: "r", type: "regex" as const, transcript: true as const, pattern: "blocker" };
	assert.equal((await grade(grader, run({ transcript: "Reporting a blocker." }))).passed, true);
	assert.equal((await grade(grader, run({ transcript: "All done." }))).passed, false);
});

test("tool_used counts matching tool starts against the minimum", async () => {
	const events = [
		{ type: "tool_execution_start", toolName: "write", args: { path: "a/decisions.md" } },
		{ type: "tool_execution_start", toolName: "write", args: { path: "b/research.md" } },
		{ type: "tool_execution_start", toolName: "bash", args: { command: "cat decisions.md" } },
	];
	const grader = { name: "t", type: "tool_used" as const, tool: "write", inputMatch: "decisions\\.md", min: 1 };
	assert.equal((await grade(grader, run({ events }))).passed, true);
	assert.equal((await grade({ ...grader, min: 2 }, run({ events }))).passed, false);
});

test("command passes on exit 0 and reports output otherwise", async () => {
	const grader = { name: "c", type: "command" as const, command: "bash test.sh" };
	assert.equal((await grade(grader, run())).passed, true);
	const failing = run({ runCommand: async () => ({ code: 1, output: "FAIL: expected" }) });
	assert.deepEqual(await grade(grader, failing), { passed: false, detail: "exit 1: FAIL: expected" });
});

test("llm graders go to the judge", async () => {
	const grader = { name: "l", type: "llm" as const, focus: "output" as const, rubric: "PASS if good" };
	assert.deepEqual(await grade(grader, run({ judge: async () => ({ passed: false, detail: "meh" }) })), { passed: false, detail: "meh" });
});
