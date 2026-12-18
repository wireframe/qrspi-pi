import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewChange, type ReviewLoopPorts } from "../src/review-loop.ts";
import type { Review } from "../src/review.ts";

const approve: Review = { verdict: "approve", summary: "Clean.", findings: [] };
const changes: Review = { verdict: "request_changes", summary: "Missing test.", findings: [{ severity: "Important", file: "greet.sh", line: 2, issue: "no test" }] };

function fakePorts(reviews: Review[], greens: boolean[] = []) {
	const log: string[] = [];
	let fixes = 0;
	const ports: ReviewLoopPorts = {
		review: async (change) => (log.push(`review ${change}`), reviews.shift()!),
		sendFix: async (review) => (log.push(`fix ${review.findings.length}`), `git show fix${++fixes}`),
		verify: async () => (log.push("verify"), greens.shift() ?? true),
		record: (entry) => void log.push(`record ${entry.split("\n")[0]}`),
	};
	return { ports, log };
}

test("an approving first review ends the loop with no fixes", async () => {
	const fake = fakePorts([approve]);
	assert.deepEqual(await reviewChange("git show HEAD", fake.ports), { status: "approved", reviews: 1, summary: "Clean." });
	assert.deepEqual(fake.log, ["review git show HEAD", "record ### Review 1: approve"]);
});

test("requested changes are fixed, verified, and the change the fix reply describes is reviewed again", async () => {
	const fake = fakePorts([changes, approve]);
	assert.deepEqual(await reviewChange("git show HEAD", fake.ports), { status: "approved", reviews: 2, summary: "Clean." });
	assert.deepEqual(fake.log, ["review git show HEAD", "record ### Review 1: request_changes", "fix 1", "verify", "review git show fix1", "record ### Review 2: approve"]);
});

test("a fix that turns the tests red stops the loop and is recorded", async () => {
	const fake = fakePorts([changes, approve], [false]);
	assert.deepEqual(await reviewChange("git show HEAD", fake.ports), { status: "red", reviews: 1, summary: "Missing test." });
	assert.deepEqual(fake.log.slice(2), ["fix 1", "verify", "record Fixes turned the tests red, so qrspi stopped."]);
});

test("findings still open after three reviews leave the change unresolved, without a fourth fix", async () => {
	const fake = fakePorts([changes, changes, changes]);
	assert.deepEqual(await reviewChange("git show HEAD", fake.ports), { status: "unresolved", reviews: 3, summary: "Missing test." });
	assert.equal(fake.log.filter((line) => line.startsWith("fix")).length, 2);
});
