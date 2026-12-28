import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { extensionArgs } from "../../src/evals/extensions.ts";

function agentDir(packages: Record<string, string>, sources: unknown[]): string {
	const dir = mkdtempSync(join(tmpdir(), "qrspi-agent-"));
	for (const [path, name] of Object.entries(packages)) {
		mkdirSync(join(dir, path), { recursive: true });
		writeFileSync(join(dir, path, "package.json"), JSON.stringify({ name }));
	}
	writeFileSync(join(dir, "settings.json"), JSON.stringify({ packages: sources }));
	return dir;
}

test("loads the user's packages and the extension under test, but no other copy of qrspi-pi", (t) => {
	const dir = agentDir({ "npm/node_modules/@acme/guard": "@acme/guard", "checkouts/qrspi": "qrspi-pi", "checkouts/other": "other" }, ["npm:@acme/guard", "checkouts/qrspi", { source: "checkouts/other" }]);
	t.after(() => rmSync(dir, { recursive: true }));
	const args = extensionArgs(dir, "/here/extensions/index.ts");
	assert.equal(args[0], "--no-extensions");
	const loaded = args.slice(1).filter((arg) => arg !== "-e" && !arg.startsWith("builtin:"));
	assert.deepEqual(loaded, [join(dir, "npm/node_modules/@acme/guard"), join(dir, "checkouts/other"), "/here/extensions/index.ts"]);
});

test("a versioned npm package loads from its install folder", (t) => {
	const dir = agentDir({ "npm/node_modules/@acme/guard": "@acme/guard" }, ["npm:@acme/guard@1.2.3"]);
	t.after(() => rmSync(dir, { recursive: true }));
	assert.ok(extensionArgs(dir, "x.ts").includes(join(dir, "npm/node_modules/@acme/guard")));
});

test("a package that isn't on disk is an error, not a silently different environment", (t) => {
	const dir = agentDir({}, ["npm:@acme/gone"]);
	t.after(() => rmSync(dir, { recursive: true }));
	assert.throws(() => extensionArgs(dir, "x.ts"), /ENOENT/);
});
