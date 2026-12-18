import { parsePlan, tickCheckpoint, tickTask, type PlanPhase, type PlanTask } from "./plan-parser.ts";
import { reviewChange, type ReviewOutcome } from "./review-loop.ts";
import { formatFindings, parseReview, type Review } from "./review.ts";
import { runTask, type TaskResult, type Verification } from "./task-loop.ts";

/** The session the implementer works in: every task, checkpoint, fix and the PR body go to it. */
export type ImplementerSession = {
	send(message: string): Promise<string>;
	post(content: string, details: { cost: number }): Promise<void>;
};

/** No version control here: the implementer checkpoints each phase with whatever the repository uses. */
export type ImplementPorts = {
	readPlan(): string;
	writePlan(markdown: string): void;
	verify(command: string): Promise<Verification>;
	runReviewer(prompt: string): Promise<{ text: string; cost: number }>;
	appendReviews(text: string): void;
	session: ImplementerSession;
};

export type ImplementSetup = {
	folder: string;
	implementerPrompt: string;
	prBodyPrompt: string;
	reviewPrompt(label: string, tasks: string, change: string): string;
};

const WHOLE_CHANGE = "This is the whole change: everything this branch changes compared with the main branch. Use the repository's version control to see it.";

/**
 * Runs plan.md from the first unfinished phase, one task at a time, with the Tests run here.
 * The session checkpoints each phase, and a reviewer reviews it over the change the session names.
 * The final review, over the whole change, stands in for the last phase's. Ends with the PR body,
 * or a blocker report from the session.
 */
export async function runImplement(setup: ImplementSetup, ports: ImplementPorts): Promise<void> {
	const phase = firstUnfinishedPhase(ports);
	if (!phase) return finish(setup, ports);
	if (!(await runPhase(phase, setup, ports))) return;
	const change = await checkpointPhase(phase, ports);
	if (firstUnfinishedPhase(ports) && !(await reviewAndRecord(`Phase ${phase.number}`, change, phase.tasks, { setup, ports }))) return;
	await runImplement(setup, ports);
}

function firstUnfinishedPhase(ports: ImplementPorts): PlanPhase | undefined {
	return parsePlan(ports.readPlan()).find((phase) => !phase.checkpointed);
}

async function runPhase(phase: PlanPhase, setup: ImplementSetup, ports: ImplementPorts): Promise<boolean> {
	let preamble = setup.implementerPrompt;
	for (const task of phase.tasks.filter((task) => !task.done)) {
		const result = await runTrackedTask(task, preamble, ports);
		if (result.status === "blocked") return reportBlocker(task, result.reason, ports.session);
		preamble = "";
	}
	return true;
}

async function runTrackedTask(task: PlanTask, preamble: string, ports: ImplementPorts): Promise<TaskResult> {
	const result = await runTask(task, preamble, { send: (message) => ports.session.send(message), verify: (command) => ports.verify(command) });
	if (result.status === "passed") ports.writePlan(tickTask(ports.readPlan(), task.id));
	return result;
}

async function reportBlocker(task: PlanTask, reason: string, session: ImplementerSession): Promise<false> {
	await session.send(
		`Task ${task.id} is blocked: ${reason}\n\nReport the blocker to the user in your reply: which task, what you tried, and the last lines of the failing output. Make no further changes, and don't checkpoint.`,
	);
	return false;
}

/** Ticks the phase first so its checkpoint includes plan.md; returns how the session says to see the change. */
async function checkpointPhase(phase: PlanPhase, ports: ImplementPorts): Promise<string> {
	ports.writePlan(tickCheckpoint(ports.readPlan(), phase.number));
	return changeNamedIn(await ports.session.send(checkpointMessage(phase)));
}

function checkpointMessage(phase: PlanPhase): string {
	return `Phase ${phase.number}: ${phase.name} passes its Tests. Checkpoint it now with this repository's version control.
Make it one chunk, including plan.md's ticks, and follow the repository's and the user's conventions for it. End your reply with the command that shows exactly this phase's change: its reviewer runs it.`;
}

function changeNamedIn(reply: string): string {
	return `The implementer checkpointed this change and said how to see it:\n\n${reply}`;
}

async function finish(setup: ImplementSetup, ports: ImplementPorts): Promise<void> {
	const allTasks = parsePlan(ports.readPlan()).flatMap((phase) => phase.tasks);
	const outcome = await reviewAndRecord("Final", WHOLE_CHANGE, allTasks, { setup, ports });
	if (outcome) await ports.session.send(`${setup.prBodyPrompt}\n\nThe final review: ${outcomeLine(outcome)}`);
}

type ReviewContext = { setup: ImplementSetup; ports: ImplementPorts };

/** Reviews a change and records every round in reviews.md; a red fix ends in a blocker report and no outcome. */
async function reviewAndRecord(label: string, change: string, tasks: PlanTask[], context: ReviewContext): Promise<ReviewOutcome | undefined> {
	const { ports } = context;
	ports.appendReviews(`## ${label} review`);
	const outcome = await reviewChange(change, {
		review: (current) => review(label, current, tasks, context),
		sendFix: async (requested) => changeNamedIn(await ports.session.send(fixMessage(label, requested))),
		verify: () => allPass(tasks, ports),
		record: (entry) => ports.appendReviews(entry),
	});
	if (outcome.status !== "red") return outcome;
	await reportRedFix(label, ports.session);
}

async function review(label: string, change: string, tasks: PlanTask[], { setup, ports }: ReviewContext): Promise<Review> {
	const prompt = setup.reviewPrompt(label, tasks.map((task) => task.text).join("\n\n"), change);
	const { text, cost } = await ports.runReviewer(prompt);
	const result = parseReview(text);
	await ports.session.post(reviewMessage(label, result), { cost });
	return result;
}

function reviewMessage(label: string, result: Review): string {
	const findings = result.findings.length > 0 ? `\n\n${formatFindings(result.findings)}` : "";
	return `**${label} review:** ${result.verdict}. ${result.summary}${findings}`;
}

function fixMessage(label: string, requested: Review): string {
	return `A ${label} review requested changes:\n\n${formatFindings(requested.findings)}\n\nFix the Critical and Important findings test first, only in files the change already touches, and never change behavior the tasks asked for. Run the Tests, then checkpoint the fixes with the change they fix, following the same conventions. End your reply with the command that shows the whole reviewed change, fixes included. qrspi runs the Tests again itself.`;
}

async function reportRedFix(label: string, session: ImplementerSession): Promise<void> {
	await session.send(
		`The ${label} review's fixes turned the Tests red, so qrspi stopped. Report this to the user in your reply: which review, which Tests fail, and the last lines of their output. Make no further changes.`,
	);
}

async function allPass(tasks: PlanTask[], ports: ImplementPorts): Promise<boolean> {
	for (const command of new Set(tasks.map((task) => task.test))) {
		if ((await ports.verify(command)).code !== 0) return false;
	}
	return true;
}

function outcomeLine(outcome: ReviewOutcome): string {
	return outcome.status === "approved" ? `approve. ${outcome.summary}` : `findings still open after ${outcome.reviews} reviews. ${outcome.summary}`;
}
