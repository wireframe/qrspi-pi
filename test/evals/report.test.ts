import { test } from "node:test";
import assert from "node:assert/strict";
import type { CaseSummary, EvalResults } from "../../src/evals/aggregate.ts";
import { compareResults } from "../../src/evals/compare.ts";
import { comparisonReport } from "../../src/evals/report.ts";

const summary = (graders: Record<string, number>, numbers: Partial<CaseSummary> = {}): CaseSummary => ({
	date: "d",
	pi: "1.8.0",
	model: "m",
	runs: 5,
	graders,
	meanCost: 1,
	meanWallSeconds: 60,
	meanTurns: 4,
	meanToolCalls: 10,
	errorRuns: 0,
	...numbers,
});

const results = (cases: Record<string, CaseSummary>): EvalResults => ({ cases });

test("the report covers only the cases this run ran", () => {
	const committed = results({ ran: summary({ g: 1 }), other: summary({ h: 1 }) });
	const latest = results({ ran: summary({ g: 1 }, { meanCost: 0.5 }), other: summary({ h: 1 }) });
	const report = comparisonReport(compareResults(committed, latest), ["ran"]).join("\n");
	assert.match(report, /100% → 100%  ran\/g/);
	assert.match(report, /ran: cost -\$0\.5, time \+0s, turns \+0/);
	assert.doesNotMatch(report, /other/);
	assert.match(report, /No regressions\./);
});

test("the report lists watches and regressions, and how to discard the results", () => {
	const committed = results({ q: summary({ watched: 1, dropped: 1 }) });
	const latest = results({ q: summary({ watched: 0.8, dropped: 0.4 }) });
	const report = comparisonReport(compareResults(committed, latest), ["q"]).join("\n");
	assert.match(report, /Watch[^\n]*\n  q\/watched: 100% → 80%/);
	assert.match(report, /Regressions:\n  q\/dropped: 100% → 40%/);
	assert.match(report, /git checkout evals\/results\.json/);
});
