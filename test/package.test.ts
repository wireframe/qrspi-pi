import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, globSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const manifest = JSON.parse(readFileSync(`${root}package.json`, "utf8"));
const hostPackages = ["@earendil-works/pi-coding-agent", "@earendil-works/pi-ai", "@earendil-works/pi-agent-core", "@earendil-works/pi-tui", "typebox"];

test("every declared extension exists", () => {
	assert.ok(manifest.pi.extensions.length > 0);
	for (const path of manifest.pi.extensions) assert.ok(existsSync(`${root}${path}`), path);
});

test("host packages are peers, never bundled dependencies", () => {
	const bundled = Object.keys(manifest.dependencies ?? {});
	assert.deepEqual(bundled.filter((name) => hostPackages.includes(name)), []);
});

test("every host package the extension imports is a peer", () => {
	const sources = globSync("{extensions,src}/**/*.ts", { cwd: root }).map((path) => readFileSync(`${root}${path}`, "utf8"));
	const imported = hostPackages.filter((name) => sources.some((source) => source.includes(`"${name}"`)));
	assert.deepEqual(imported.filter((name) => !(name in (manifest.peerDependencies ?? {}))), []);
});
