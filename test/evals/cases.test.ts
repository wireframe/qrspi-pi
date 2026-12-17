import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadCase } from "../../src/evals/case.ts";

const casesDir = fileURLToPath(new URL("../../evals/cases/", import.meta.url));

for (const name of readdirSync(casesDir)) {
	test(`case ${name} loads with at least one grader`, () => {
		assert.ok(loadCase(join(casesDir, name)).graders.length > 0);
	});

	const { fixture } = loadCase(join(casesDir, name));
	if (!fixture) continue;
	test(`case ${name}'s fixture builds a repo with one commit`, () => {
		const workdir = mkdtempSync(join(tmpdir(), "qrspi-fixture-"));
		try {
			const setup = spawnSync("bash", [fixture], { cwd: workdir, encoding: "utf8" });
			assert.equal(setup.status, 0, setup.stderr);
			assert.equal(spawnSync("git", ["rev-list", "--count", "HEAD"], { cwd: workdir, encoding: "utf8" }).stdout.trim(), "1");
		} finally {
			rmSync(workdir, { recursive: true, force: true });
		}
	});
}
