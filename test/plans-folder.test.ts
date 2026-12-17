import { test } from "node:test";
import assert from "node:assert/strict";
import { plansFolderFor } from "../src/plans-folder.ts";

const today = new Date(2026, 11, 7);

test("dates the folder and slugs the topic", () => {
	assert.equal(plansFolderFor("Add rate limiting to the API", today), "docs/plans/2026-12-07-add-rate-limiting-to-the");
});

test("drops punctuation and non-ASCII letters", () => {
	assert.equal(plansFolderFor("add a --shout flag (greet.sh) — café", today), "docs/plans/2026-12-07-add-a-shout-flag-greet");
});

test("keeps short topics whole", () => {
	assert.equal(plansFolderFor("Caching", today), "docs/plans/2026-12-07-caching");
});

test("rejects a topic with no usable words", () => {
	assert.throws(() => plansFolderFor("!!!", today), /topic/);
});
