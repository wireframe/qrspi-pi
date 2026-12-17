import type { GradeResult } from "./graders.ts";

export type RunResult = {
	caseName: string;
	graders: Record<string, GradeResult>;
	cost: number;
	wallSeconds: number;
	turns: number;
	toolCalls: number;
	errors: string[];
};

/** When and on what a case last ran: a partial run updates only its own cases. */
export type RunStamp = { date: string; pi: string; model: string };

export type CaseSummary = RunStamp & {
	runs: number;
	graders: Record<string, number>;
	meanCost: number;
	meanWallSeconds: number;
	meanTurns: number;
	meanToolCalls: number;
	errorRuns: number;
};

export type EvalResults = { cases: Record<string, CaseSummary> };

export function aggregate(runs: RunResult[], stamp: RunStamp): EvalResults {
	const byCase = Map.groupBy(runs, (run) => run.caseName);
	return { cases: Object.fromEntries([...byCase].map(([name, caseRuns]) => [name, summarize(caseRuns, stamp)])) };
}

/** The latest run's cases replace the same cases in the results; every other case keeps its last result. */
export function mergeResults(results: EvalResults, latest: EvalResults): EvalResults {
	const cases = { ...results.cases, ...latest.cases };
	return { cases: Object.fromEntries(Object.keys(cases).sort().map((name) => [name, cases[name]])) };
}

function summarize(runs: RunResult[], stamp: RunStamp): CaseSummary {
	return {
		...stamp,
		runs: runs.length,
		graders: passRates(runs),
		meanCost: round(mean(runs.map((run) => run.cost)), 2),
		meanWallSeconds: round(mean(runs.map((run) => run.wallSeconds)), 0),
		meanTurns: round(mean(runs.map((run) => run.turns)), 1),
		meanToolCalls: round(mean(runs.map((run) => run.toolCalls)), 1),
		errorRuns: runs.filter((run) => run.errors.length > 0).length,
	};
}

function passRates(runs: RunResult[]): Record<string, number> {
	const names = new Set(runs.flatMap((run) => Object.keys(run.graders)));
	return Object.fromEntries([...names].map((name) => [name, round(mean(runs.map((run) => (run.graders[name]?.passed ? 1 : 0))), 2)]));
}

function mean(values: number[]): number {
	return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function round(value: number, places: number): number {
	const factor = 10 ** places;
	return Math.round(value * factor) / factor;
}
