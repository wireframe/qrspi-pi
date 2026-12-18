import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewChange, type ReviewLoopPorts } from "../src/review-loop.ts";
import type { Review } from "../src/review.ts";
import type { TaskResult } from "../src/task-loop.ts";

const approve: Review = { verdict: "approve", summary: "Clean.", findings: [] };
const changes: Review = { verdict: "request_changes", summary: "Missing test.", findings: [{ severity: "Important", file: "greet.sh", line: 2, issue: "no test" }] };
const green: TaskResult = { status: "passed", attempts: 1 };

function fakePorts(reviews: Review[], fixes: TaskResult[] = []) {
	const log: string[] = [];
	const ports: ReviewLoopPorts = {
		review: async () => (log.push("review"), reviews.shift()!),
		fix: async (review) => (log.push(`fix ${review.findings.length}`), fixes.shift() ?? green),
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

test("fixes that can't get the Tests green stop the loop as blocked", async () => {
	const fake = fakePorts([changes, approve], [{ status: "blocked", reason: "`t1` still fails" }]);
	assert.deepEqual(await reviewChange(fake.ports), { status: "blocked", reason: "`t1` still fails" });
	assert.deepEqual(fake.log, ["review", "fix 1"]);
});

test("findings still open after three reviews leave the change unresolved, without a fourth fix", async () => {
	const fake = fakePorts([changes, changes, changes]);
	assert.deepEqual(await reviewChange(fake.ports), { status: "unresolved", review: changes });
	assert.equal(fake.log.filter((line) => line.startsWith("fix")).length, 2);
});
