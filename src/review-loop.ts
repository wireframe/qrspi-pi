import type { Review } from "./review.ts";

/** `fix` sends a review's findings to the implementer and returns once the Tests pass. */
export type ReviewLoopPorts = {
	review(): Promise<Review>;
	fix(review: Review): Promise<void>;
};

export type ReviewOutcome = { status: "approved" } | { status: "unresolved"; review: Review };

export const MAX_REVIEWS = 3;

/** Reviews a change, sending requested changes back for fixing, up to three reviews. */
export async function reviewChange(ports: ReviewLoopPorts): Promise<ReviewOutcome> {
	for (let count = 1; ; count++) {
		const review = await ports.review();
		if (review.verdict === "approve") return { status: "approved" };
		if (count === MAX_REVIEWS) return { status: "unresolved", review };
		await ports.fix(review);
	}
}
