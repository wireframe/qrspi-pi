import { formatFindings, type Review } from "./review.ts";

export type ReviewLoopPorts = {
	review(): Promise<Review>;
	snapshot(): Promise<string>;
	restore(snapshot: string): Promise<void>;
	sendFix(review: Review): Promise<void>;
	verify(): Promise<boolean>;
	record(entry: string): void;
};

export type ReviewOutcome = { status: "approved" | "unresolved"; reviews: number; summary: string };

const MAX_REVIEWS = 3;

/** Reviews a diff range, sending requested changes back for fixing, up to three reviews. Red fixes are reverted. */
export async function reviewRange(ports: ReviewLoopPorts): Promise<ReviewOutcome> {
	for (let count = 1; ; count++) {
		const review = await ports.review();
		ports.record(entryFor(count, review));
		if (review.verdict === "approve") return { status: "approved", reviews: count, summary: review.summary };
		if (count === MAX_REVIEWS) return { status: "unresolved", reviews: count, summary: review.summary };
		await applyFix(review, ports);
	}
}

async function applyFix(review: Review, ports: ReviewLoopPorts): Promise<void> {
	const snapshot = await ports.snapshot();
	await ports.sendFix(review);
	if (await ports.verify()) return;
	await ports.restore(snapshot);
	ports.record("Fixes turned the tests red, so they were reverted.");
}

function entryFor(count: number, review: Review): string {
	const findings = review.findings.length > 0 ? `\n\n${formatFindings(review.findings)}` : "";
	return `### Review ${count}: ${review.verdict}\n\n${review.summary}${findings}`;
}
