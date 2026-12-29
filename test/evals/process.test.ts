import { test } from "node:test";
import assert from "node:assert/strict";
import { runProcess } from "../../src/evals/process.ts";

const run = (script: string, options = {}) => runProcess("bash", ["-c", script], { cwd: "/tmp", ...options });

test("stdout is kept apart from warnings on stderr, and output holds both", async () => {
	const { code, stdout, output } = await run("echo Warning >&2; sleep 0.1; echo PASS");
	assert.deepEqual({ code, stdout, output }, { code: 0, stdout: "PASS\n", output: "Warning\nPASS\n" });
});

test("stdin reaches the process, and its exit code comes back", async () => {
	const { code, stdout } = await run("cat; exit 3", { stdin: "prompt" });
	assert.deepEqual({ code, stdout }, { code: 3, stdout: "prompt" });
});

test("a process killed at its timeout doesn't pass", async () => {
	assert.equal((await run("exec sleep 5", { timeoutMs: 50 })).code, 1);
});
