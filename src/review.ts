import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expandPrompt } from "./prompt.ts";

/** What to review: one phase's uncommitted changes, or the whole branch when there's no `phase`. */
export type ReviewRequest = { folder: string; phase?: number };

type Reviewed = { kind: string; tasks: string; change: string };

/** The reviewer's prompt. It reads the plan's tasks and the change itself, so the implementer can't frame either. */
export function reviewPrompt(promptsDir: string, request: ReviewRequest): string {
	const read = (name: string) => readFileSync(join(promptsDir, name), "utf8");
	const { kind, tasks, change } = reviewed(`${request.folder}/plan.md`, request.phase);
	return expandPrompt(read("review.md"), { KIND: kind, TASKS: tasks, CHANGE: change, CHECKLIST: read("code-review-checklist.md") });
}

function reviewed(plan: string, phase: number | undefined): Reviewed {
	return phase === undefined ? wholeBranch(plan) : uncommittedPhase(plan, phase);
}

function uncommittedPhase(plan: string, phase: number): Reviewed {
	return {
		kind: `Phase ${phase}`,
		tasks: `The tasks under \`## Phase ${phase}\` in \`${plan}\`. Read them first. The plan's other phases aren't part of this review.`,
		change: "The uncommitted changes in the working tree, including new untracked files. Use the repository's version control to see them.",
	};
}

function wholeBranch(plan: string): Reviewed {
	return {
		kind: "Final",
		tasks: `Every task in \`${plan}\`. Read it first.`,
		change: "Everything this branch changes compared with the main branch, committed or not, including new untracked files. Use the repository's version control to see it.",
	};
}
