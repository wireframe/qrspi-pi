import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewChange, type ReviewLoopPorts } from "../src/review-loop.ts";
import type { Review } from "../src/review.ts";

const approve: Review = { verdict: "approve", summary: "Clean.", findings: [] };
const changes: Review = { verdict: "request_changes", summary: "Missing test.", findings: [{ severity: "Important", file: "greet.sh", line: 2, issue: "no test" }] };

function fakePorts(reviews: Review[]) {
	const log: string[] = [];
	const ports: ReviewLoopPorts = {
		review: async () => (log.push("review"), reviews.shift()!),
		fix: async (review) => void log.push(`fix ${review.findings.length}`),
	};
	return { ports, log };
}

test("an approving first review ends the loop with no fixes", async () => {
	const fake = fakePorts([approve]);
	assert.deepEqual(await reviewChange(fake.ports), { status: "approved" });
	assert.deepEqual(fake.log, ["review"]);
});

test("requested changes are fixed, then the change is reviewed again", async () => {
	const fake = fakePorts([changes, approve]);
	assert.deepEqual(await reviewChange(fake.ports), { status: "approved" });
	assert.deepEqual(fake.log, ["review", "fix 1", "review"]);
});

test("findings still open after three reviews leave the change unresolved, without a fourth fix", async () => {
	const fake = fakePorts([changes, changes, changes]);
	assert.deepEqual(await reviewChange(fake.ports), { status: "unresolved", review: changes });
	assert.equal(fake.log.filter((line) => line.startsWith("fix")).length, 2);
});
