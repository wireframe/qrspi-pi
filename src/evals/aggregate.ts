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

export type CaseSummary = {
	runs: number;
	graders: Record<string, number>;
	meanCost: number;
	meanWallSeconds: number;
	meanTurns: number;
	meanToolCalls: number;
	errorRuns: number;
};

export type EvalResults = { label: string; date: string; cases: Record<string, CaseSummary> };

export function aggregate(label: string, date: string, runs: RunResult[]): EvalResults {
	const byCase = Map.groupBy(runs, (run) => run.caseName);
	const cases = Object.fromEntries([...byCase].map(([name, caseRuns]) => [name, summarize(caseRuns)]));
	return { label, date, cases };
}

function summarize(runs: RunResult[]): CaseSummary {
	return {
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
