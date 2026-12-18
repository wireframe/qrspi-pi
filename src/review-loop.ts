import type { Review } from "./review.ts";

/** `change` tells the reviewer how to see the change; each fix reply describes it afresh. */
export type ReviewLoopPorts = {
	review(change: string): Promise<Review>;
	sendFix(review: Review): Promise<string>;
	verify(): Promise<boolean>;
};

export type ReviewOutcome = { status: "approved" | "unresolved" | "red"; reviews: number; summary: string };

const MAX_REVIEWS = 3;

/** Reviews a change, sending requested changes back for fixing, up to three reviews. A red fix stops the loop. */
export async function reviewChange(change: string, ports: ReviewLoopPorts): Promise<ReviewOutcome> {
	for (let count = 1; ; count++) {
		const review = await ports.review(change);
		if (review.verdict === "approve") return { status: "approved", reviews: count, summary: review.summary };
		if (count === MAX_REVIEWS) return { status: "unresolved", reviews: count, summary: review.summary };
		change = await ports.sendFix(review);
		if (!(await ports.verify())) return { status: "red", reviews: count, summary: review.summary };
	}
}
