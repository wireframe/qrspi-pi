import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePorcelain } from "../src/git.ts";

test("lists modified, untracked and staged paths", () => {
	assert.deepEqual(parsePorcelain(" M greet.sh\0?? notes.md\0A  test.sh\0"), ["greet.sh", "notes.md", "test.sh"]);
});

test("a rename lists both the new and the old path", () => {
	assert.deepEqual(parsePorcelain("R  new.sh\0old.sh\0 M a.sh\0"), ["new.sh", "old.sh", "a.sh"]);
});

test("paths with spaces come through whole", () => {
	assert.deepEqual(parsePorcelain("?? my file.md\0"), ["my file.md"]);
});
