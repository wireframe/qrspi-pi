import { test } from "node:test";
import assert from "node:assert/strict";
import { aggregate, mergeResults, type RunResult } from "../../src/evals/aggregate.ts";

const stamp = { date: "2026-12-17", pi: "1.8.0", model: "anthropic/claude-opus-5-5:high" };

const run = (caseName: string, passes: Record<string, boolean>, numbers: Partial<RunResult> = {}): RunResult => ({
	caseName,
	graders: Object.fromEntries(Object.entries(passes).map(([name, passed]) => [name, { passed, detail: "" }])),
	cost: 1,
	wallSeconds: 10,
	turns: 2,
	toolCalls: 4,
	errors: [],
	...numbers,
});

test("pass rates and means per case", () => {
	const results = aggregate([
		run("a", { wrote: true, judged: true }, { cost: 1, wallSeconds: 10 }),
		run("a", { wrote: true, judged: false }, { cost: 3, wallSeconds: 20 }),
		run("b", { wrote: false }),
	], stamp);
	assert.deepEqual(results.cases.a, {
		...stamp,
		runs: 2,
		graders: { wrote: 1, judged: 0.5 },
		meanCost: 2,
		meanWallSeconds: 15,
		meanTurns: 2,
		meanToolCalls: 4,
		errorRuns: 0,
	});
	assert.equal(results.cases.b.graders.wrote, 0);
});

test("counts runs with harness errors", () => {
	const results = aggregate([run("a", { g: false }, { errors: ["timed out"] }), run("a", { g: true })], stamp);
	assert.equal(results.cases.a.errorRuns, 1);
});

test("rounds money to cents and times to seconds", () => {
	const results = aggregate([run("a", {}, { cost: 0.12345, wallSeconds: 10.6 })], stamp);
	assert.equal(results.cases.a.meanCost, 0.12);
	assert.equal(results.cases.a.meanWallSeconds, 11);
});

test("a run's cases replace the same cases in the results, and the rest stay", () => {
	const committed = aggregate([run("a", { g: false }), run("b", { g: true })], stamp);
	const latest = aggregate([run("a", { g: true }), run("c", { g: true })], { ...stamp, date: "2026-12-18" });
	const merged = mergeResults(committed, latest);
	assert.deepEqual(Object.keys(merged.cases), ["a", "b", "c"]);
	assert.equal(merged.cases.a.graders.g, 1);
	assert.equal(merged.cases.a.date, "2026-12-18");
	assert.equal(merged.cases.b.date, "2026-12-17");
});
