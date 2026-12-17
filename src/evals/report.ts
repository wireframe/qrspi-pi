import type { Comparison } from "./compare.ts";

/** The lines comparing this run's cases against the committed results. */
export function comparisonReport(comparison: Comparison, caseNames: string[]): string[] {
	const ran = new Set(caseNames);
	return [...passRateLines(comparison, ran), ...deltaLines(comparison, ran), ...verdictLines(comparison)];
}

function passRateLines(comparison: Comparison, ran: Set<string>): string[] {
	const rows = comparison.rows.filter((row) => ran.has(row.caseName));
	return ["Pass rates, committed → this run", ...rows.map((row) => `  ${rate(row.before)} → ${rate(row.after)}  ${row.caseName}/${row.grader}`)];
}

function deltaLines(comparison: Comparison, ran: Set<string>): string[] {
	const deltas = Object.entries(comparison.cases).filter(([name]) => ran.has(name));
	return ["", "Per-case deltas (reported, not enforced)", ...deltas.map(([name, d]) => `  ${name}: cost ${signed(d.costDelta, "$")}, time ${signed(d.wallSecondsDelta)}s, turns ${signed(d.turnsDelta)}`)];
}

function verdictLines(comparison: Comparison): string[] {
	const watches = comparison.watches.length > 0 ? ["", "Watch (within one run's worth; rerun with more runs to confirm):", ...comparison.watches.map(indent)] : [];
	if (comparison.regressions.length === 0) return [...watches, "", "No regressions."];
	return [...watches, "", "Regressions:", ...comparison.regressions.map(indent), "", "To discard this run's results: git checkout evals/results.json"];
}

function indent(line: string): string {
	return `  ${line}`;
}

function rate(value: number | undefined): string {
	return value === undefined ? "   —" : `${Math.round(value * 100)}%`.padStart(4);
}

function signed(value: number, prefix = ""): string {
	return `${value >= 0 ? "+" : "-"}${prefix}${Math.abs(value)}`;
}
