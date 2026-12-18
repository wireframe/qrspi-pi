import { formatFindings, type Review } from "./review.ts";

/** `change` tells the reviewer how to see the change; each fix reply describes it afresh. */
export type ReviewLoopPorts = {
	review(change: string): Promise<Review>;
	sendFix(review: Review): Promise<string>;
	verify(): Promise<boolean>;
	record(entry: string): void;
};

export type ReviewOutcome = { status: "approved" | "unresolved" | "red"; reviews: number; summary: string };

const MAX_REVIEWS = 3;

/** Reviews a change, sending requested changes back for fixing, up to three reviews. A red fix stops the loop. */
export async function reviewChange(change: string, ports: ReviewLoopPorts): Promise<ReviewOutcome> {
	for (let count = 1; ; count++) {
		const review = await ports.review(change);
		ports.record(entryFor(count, review));
		if (review.verdict === "approve") return { status: "approved", reviews: count, summary: review.summary };
		if (count === MAX_REVIEWS) return { status: "unresolved", reviews: count, summary: review.summary };
		change = await ports.sendFix(review);
		if (!(await ports.verify())) return stopRed(count, review, ports);
	}
}

function stopRed(count: number, review: Review, ports: ReviewLoopPorts): ReviewOutcome {
	ports.record("Fixes turned the tests red, so qrspi stopped.");
	return { status: "red", reviews: count, summary: review.summary };
}

function entryFor(count: number, review: Review): string {
	const findings = review.findings.length > 0 ? `\n\n${formatFindings(review.findings)}` : "";
	return `### Review ${count}: ${review.verdict}\n\n${review.summary}${findings}`;
}
