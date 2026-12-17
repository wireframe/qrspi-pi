/**
 * Compares two eval results files and exits 1 on any pass-rate drop.
 *
 *   npm run evals:compare iteration-1 iteration-2
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { EvalResults } from "../src/evals/aggregate.ts";
import { compareResults, type Comparison } from "../src/evals/compare.ts";

const RESULTS_DIR = fileURLToPath(new URL("results/", import.meta.url));

const [beforeLabel, afterLabel] = process.argv.slice(2);
if (!beforeLabel || !afterLabel) {
	console.error("Usage: npm run evals:compare <before-label> <after-label>");
	process.exit(1);
}

const comparison = compareResults(load(beforeLabel), load(afterLabel));
printGraders(comparison);
printDeltas(comparison);
printVerdict(comparison);
process.exit(comparison.regressions.length > 0 ? 1 : 0);

function load(label: string): EvalResults {
	return JSON.parse(readFileSync(join(RESULTS_DIR, `${label}.json`), "utf8"));
}

function printGraders(comparison: Comparison) {
	console.log(`Pass rates, ${beforeLabel} → ${afterLabel}`);
	for (const row of comparison.rows) console.log(`  ${rate(row.before)} → ${rate(row.after)}  ${row.caseName}/${row.grader}`);
}

function printDeltas(comparison: Comparison) {
	console.log("\nPer-case deltas (reported, not enforced)");
	for (const [name, d] of Object.entries(comparison.cases)) {
		console.log(`  ${name}: cost ${signed(d.costDelta, "$")}, time ${signed(d.wallSecondsDelta)}s, turns ${signed(d.turnsDelta)}`);
	}
}

function printVerdict(comparison: Comparison) {
	if (comparison.regressions.length === 0) return console.log("\nNo regressions.");
	console.log("\nRegressions:");
	for (const regression of comparison.regressions) console.log(`  ${regression}`);
}

function rate(value: number | undefined): string {
	return value === undefined ? "   —" : `${Math.round(value * 100)}%`.padStart(4);
}

function signed(value: number, prefix = ""): string {
	return `${value >= 0 ? "+" : "-"}${prefix}${Math.abs(value)}`;
}
