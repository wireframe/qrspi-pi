import type { CaseSummary, EvalResults } from "./aggregate.ts";

export type GraderRow = { caseName: string; grader: string; before?: number; after?: number };

export type CaseDelta = { costDelta: number; wallSecondsDelta: number; turnsDelta: number };

export type Comparison = { rows: GraderRow[]; cases: Record<string, CaseDelta>; regressions: string[]; watches: string[] };

/** Stored rates are rounded to two decimals, so equal-in-runs drops can differ by this much. */
const ROUNDING_TOLERANCE = 0.01;

export function compareResults(before: EvalResults, after: EvalResults): Comparison {
	const names = [...new Set([...Object.keys(before.cases), ...Object.keys(after.cases)])].sort();
	const rows = names.flatMap((name) => graderRows(name, before.cases[name], after.cases[name]));
	const cases = Object.fromEntries(names.filter((name) => before.cases[name] && after.cases[name]).map((name) => [name, delta(before.cases[name], after.cases[name])]));
	const drops = rows.filter(isDrop);
	const isRegression = (row: GraderRow) => row.before! - row.after! > oneRunsWorth(before.cases[row.caseName], after.cases[row.caseName]) + ROUNDING_TOLERANCE;
	return {
		rows,
		cases,
		regressions: [...drops.filter(isRegression).map(describeDrop), ...missing(names, before, after, rows)],
		watches: drops.filter((row) => !isRegression(row)).map(describeDrop),
	};
}

function isDrop(row: GraderRow): boolean {
	return row.before !== undefined && row.after !== undefined && row.after < row.before;
}

/** A drop within one run at the smaller sample size is indistinguishable from noise. */
function oneRunsWorth(before: CaseSummary, after: CaseSummary): number {
	return 1 / Math.min(before.runs, after.runs);
}

function graderRows(caseName: string, before?: CaseSummary, after?: CaseSummary): GraderRow[] {
	const graders = new Set([...Object.keys(before?.graders ?? {}), ...Object.keys(after?.graders ?? {})]);
	return [...graders].sort().map((grader) => ({ caseName, grader, before: before?.graders[grader], after: after?.graders[grader] }));
}

function delta(before: CaseSummary, after: CaseSummary): CaseDelta {
	return {
		costDelta: round(after.meanCost - before.meanCost),
		wallSecondsDelta: round(after.meanWallSeconds - before.meanWallSeconds),
		turnsDelta: round(after.meanTurns - before.meanTurns),
	};
}

function missing(names: string[], before: EvalResults, after: EvalResults, rows: GraderRow[]): string[] {
	const missingCases = names.filter((name) => before.cases[name] && !after.cases[name]).map((name) => `${name}: missing`);
	const missingGraders = rows.filter((row) => after.cases[row.caseName] && row.before !== undefined && row.after === undefined);
	return [...missingGraders.map((row) => `${row.caseName}/${row.grader}: missing`), ...missingCases];
}

function describeDrop(row: GraderRow): string {
	return `${row.caseName}/${row.grader}: ${percent(row.before!)} → ${percent(row.after!)}`;
}

function percent(rate: number): string {
	return `${Math.round(rate * 100)}%`;
}

function round(value: number): number {
	return Math.round(value * 100) / 100;
}
