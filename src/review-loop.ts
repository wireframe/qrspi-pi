import type { Review } from "./review.ts";
import type { TaskResult } from "./task-loop.ts";

/** `fix` sends a review's findings to the implementer and runs the Tests until they pass or it gives up. */
export type ReviewLoopPorts = {
	review(): Promise<Review>;
	fix(review: Review): Promise<TaskResult>;
};

export type ReviewOutcome = { status: "approved" } | { status: "unresolved"; review: Review } | { status: "blocked"; reason: string };

export const MAX_REVIEWS = 3;

/** Reviews a change, sending requested changes back for fixing, up to three reviews. */
export async function reviewChange(ports: ReviewLoopPorts): Promise<ReviewOutcome> {
	for (let count = 1; ; count++) {
		const review = await ports.review();
		if (review.verdict === "approve") return { status: "approved" };
		if (count === MAX_REVIEWS) return { status: "unresolved", review };
		const fix = await ports.fix(review);
		if (fix.status === "blocked") return fix;
	}
}
