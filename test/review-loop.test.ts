import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewRange, type ReviewLoopPorts } from "../src/review-loop.ts";
import type { Review } from "../src/review.ts";

const approve: Review = { verdict: "approve", summary: "Clean.", findings: [] };
const changes: Review = { verdict: "request_changes", summary: "Missing test.", findings: [{ severity: "Important", file: "greet.sh", line: 2, issue: "no test" }] };

function fakePorts(reviews: Review[], greens: boolean[] = []) {
	const log: string[] = [];
	const ports: ReviewLoopPorts = {
		review: async () => (log.push("review"), reviews.shift()!),
		snapshot: async () => (log.push("snapshot"), "snap1"),
		restore: async (snapshot) => void log.push(`restore ${snapshot}`),
		sendFix: async (review) => void log.push(`fix ${review.findings.length}`),
		verify: async () => (log.push("verify"), greens.shift() ?? true),
		record: (entry) => void log.push(`record ${entry.split("\n")[0]}`),
	};
	return { ports, log };
}

test("an approving first review ends the loop with no fixes", async () => {
	const fake = fakePorts([approve]);
	assert.deepEqual(await reviewRange(fake.ports), { status: "approved", reviews: 1, summary: "Clean." });
	assert.deepEqual(fake.log, ["review", "record ### Review 1: approve"]);
});

test("requested changes are fixed, verified and reviewed again", async () => {
	const fake = fakePorts([changes, approve]);
	assert.deepEqual(await reviewRange(fake.ports), { status: "approved", reviews: 2, summary: "Clean." });
	assert.deepEqual(fake.log, ["review", "record ### Review 1: request_changes", "snapshot", "fix 1", "verify", "review", "record ### Review 2: approve"]);
});

test("a fix that turns the tests red is reverted to the snapshot and recorded", async () => {
	const fake = fakePorts([changes, approve], [false]);
	await reviewRange(fake.ports);
	assert.deepEqual(fake.log.slice(2, 6), ["snapshot", "fix 1", "verify", "restore snap1"]);
	assert.ok(fake.log.includes("record Fixes turned the tests red, so they were reverted."));
});

test("findings still open after three reviews leave the range unresolved, without a fourth fix", async () => {
	const fake = fakePorts([changes, changes, changes]);
	assert.deepEqual(await reviewRange(fake.ports), { status: "unresolved", reviews: 3, summary: "Missing test." });
	assert.equal(fake.log.filter((line) => line.startsWith("fix")).length, 2);
});
