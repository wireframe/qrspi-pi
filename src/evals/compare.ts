import type { CaseSummary, EvalResults } from "./aggregate.ts";

export type GraderRow = { caseName: string; grader: string; before?: number; after?: number };

export type CaseDelta = { costDelta: number; wallSecondsDelta: number; turnsDelta: number };

export type Comparison = { rows: GraderRow[]; cases: Record<string, CaseDelta>; regressions: string[] };

export function compareResults(before: EvalResults, after: EvalResults): Comparison {
	const names = [...new Set([...Object.keys(before.cases), ...Object.keys(after.cases)])].sort();
	const rows = names.flatMap((name) => graderRows(name, before.cases[name], after.cases[name]));
	const cases = Object.fromEntries(names.filter((name) => before.cases[name] && after.cases[name]).map((name) => [name, delta(before.cases[name], after.cases[name])]));
	return { rows, cases, regressions: regressions(names, before, after, rows) };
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

function regressions(names: string[], before: EvalResults, after: EvalResults, rows: GraderRow[]): string[] {
	const missingCases = names.filter((name) => before.cases[name] && !after.cases[name]).map((name) => `${name}: missing`);
	const graderDrops = rows.filter((row) => after.cases[row.caseName] && row.before !== undefined).flatMap(graderRegression);
	return [...graderDrops, ...missingCases];
}

function graderRegression(row: GraderRow): string[] {
	const label = `${row.caseName}/${row.grader}`;
	if (row.after === undefined) return [`${label}: missing`];
	return row.after < row.before! ? [`${label}: ${percent(row.before!)} → ${percent(row.after)}`] : [];
}

function percent(rate: number): string {
	return `${Math.round(rate * 100)}%`;
}

function round(value: number): number {
	return Math.round(value * 100) / 100;
}
