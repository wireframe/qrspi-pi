import { test } from "node:test";
import assert from "node:assert/strict";
import { aggregate, type RunResult } from "../../src/evals/aggregate.ts";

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
	const results = aggregate("iteration-1", "2026-12-17", [
		run("a", { wrote: true, judged: true }, { cost: 1, wallSeconds: 10 }),
		run("a", { wrote: true, judged: false }, { cost: 3, wallSeconds: 20 }),
		run("b", { wrote: false }),
	]);
	assert.equal(results.label, "iteration-1");
	assert.deepEqual(results.cases.a, {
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
	const results = aggregate("x", "d", [run("a", { g: false }, { errors: ["timed out"] }), run("a", { g: true })]);
	assert.equal(results.cases.a.errorRuns, 1);
});

test("rounds money to cents and times to seconds", () => {
	const results = aggregate("x", "d", [run("a", {}, { cost: 0.12345, wallSeconds: 10.6 })]);
	assert.equal(results.cases.a.meanCost, 0.12);
	assert.equal(results.cases.a.meanWallSeconds, 11);
});
