import { test } from "node:test";
import assert from "node:assert/strict";
import type { CaseSummary, EvalResults } from "../../src/evals/aggregate.ts";
import { compareResults } from "../../src/evals/compare.ts";

const summary = (graders: Record<string, number>, numbers: Partial<CaseSummary> = {}): CaseSummary => ({
	runs: 3,
	graders,
	meanCost: 1,
	meanWallSeconds: 60,
	meanTurns: 4,
	meanToolCalls: 10,
	errorRuns: 0,
	...numbers,
});

const results = (label: string, cases: Record<string, CaseSummary>): EvalResults => ({ label, date: "d", cases });

test("no regressions when every pass rate holds or rises", () => {
	const before = results("a", { q: summary({ wrote: 1, judged: 0.67 }) });
	const after = results("b", { q: summary({ wrote: 1, judged: 1 }) });
	assert.deepEqual(compareResults(before, after).regressions, []);
});

test("a drop of more than one run's worth is a regression", () => {
	const before = results("a", { q: summary({ judged: 1 }) });
	const after = results("b", { q: summary({ judged: 0.33 }) });
	assert.deepEqual(compareResults(before, after).regressions, ["q/judged: 100% → 33%"]);
});

test("a drop of one run's worth or less is a watch, not a regression", () => {
	const before = results("a", { q: summary({ judged: 1 }) });
	const after = results("b", { q: summary({ judged: 0.67 }) });
	const comparison = compareResults(before, after);
	assert.deepEqual(comparison.regressions, []);
	assert.deepEqual(comparison.watches, ["q/judged: 100% → 67%"]);
});

test("one run's worth is measured at the smaller sample size", () => {
	const before = results("a", { q: summary({ judged: 0.67 }, { runs: 3 }) });
	const after = results("b", { q: summary({ judged: 0.4 }, { runs: 5 }) });
	const comparison = compareResults(before, after);
	assert.deepEqual(comparison.regressions, []);
	assert.deepEqual(comparison.watches, ["q/judged: 67% → 40%"]);
});

test("two runs' worth at five runs is a regression", () => {
	const before = results("a", { q: summary({ judged: 1 }, { runs: 5 }) });
	const after = results("b", { q: summary({ judged: 0.6 }, { runs: 5 }) });
	assert.deepEqual(compareResults(before, after).regressions, ["q/judged: 100% → 60%"]);
});

test("rounded rates one run apart are still a watch", () => {
	const before = results("a", { q: summary({ judged: 0.8 }, { runs: 5 }) });
	const after = results("b", { q: summary({ judged: 0.6 }, { runs: 5 }) });
	assert.deepEqual(compareResults(before, after).regressions, []);
});

test("rates holding steady are neither regressions nor watches", () => {
	const before = results("a", { q: summary({ judged: 0.67 }) });
	const after = results("b", { q: summary({ judged: 0.67 }) });
	assert.deepEqual(compareResults(before, after).watches, []);
});

test("a case or grader missing afterwards is a regression", () => {
	const before = results("a", { q: summary({ wrote: 1, gone: 1 }), r: summary({ x: 1 }) });
	const after = results("b", { q: summary({ wrote: 1 }) });
	assert.deepEqual(compareResults(before, after).regressions, ["q/gone: missing", "r: missing"]);
});

test("new cases and graders are reported but not regressions", () => {
	const before = results("a", { q: summary({ wrote: 1 }) });
	const after = results("b", { q: summary({ wrote: 1, extra: 0 }), n: summary({ y: 0 }) });
	const comparison = compareResults(before, after);
	assert.deepEqual(comparison.regressions, []);
	assert.ok(comparison.rows.some((row) => row.caseName === "n" && row.before === undefined));
});

test("rows carry cost, time and turn deltas per case", () => {
	const before = results("a", { q: summary({ wrote: 1 }, { meanCost: 1, meanWallSeconds: 60, meanTurns: 4 }) });
	const after = results("b", { q: summary({ wrote: 1 }, { meanCost: 0.75, meanWallSeconds: 90, meanTurns: 3 }) });
	assert.deepEqual(compareResults(before, after).cases.q, { costDelta: -0.25, wallSecondsDelta: 30, turnsDelta: -1 });
});
