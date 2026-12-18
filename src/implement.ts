import { parsePlan, tickCommit, tickTask, type PlanPhase, type PlanTask } from "./plan-parser.ts";
import { reviewRange, type ReviewOutcome } from "./review-loop.ts";
import { formatFindings, parseReview, type Review } from "./review.ts";
import { runTask, type TaskResult, type Verification } from "./task-loop.ts";

/** The session the implementer works in: every phase, fix and the PR body go to it. */
export type ImplementerSession = {
	send(message: string): Promise<string>;
	post(content: string, details: { cost: number }): Promise<void>;
};

export type ImplementPorts = {
	readPlan(): string;
	writePlan(markdown: string): void;
	changedPaths(): Promise<string[]>;
	stage(paths: string[]): Promise<void>;
	commit(message: string): Promise<void>;
	verify(command: string): Promise<Verification>;
	diff(range: string): Promise<string>;
	baseCommit(): Promise<string>;
	runReviewer(prompt: string): Promise<{ text: string; cost: number }>;
	snapshot(): Promise<string>;
	restore(snapshot: string): Promise<void>;
	appendReviews(text: string): void;
	session: ImplementerSession;
};

export type ImplementSetup = {
	folder: string;
	implementerPrompt: string;
	prBodyPrompt: string;
	reviewPrompt(label: string, tasks: string, diff: string): string;
};

/**
 * Runs plan.md from the first unfinished phase, one task at a time,
 * with the Tests run here and a review after each phase commit. The final review, over the whole
 * change, stands in for the last phase's. Ends with the PR body, or a blocker report from the session.
 */
export async function runImplement(setup: ImplementSetup, ports: ImplementPorts): Promise<void> {
	const phase = firstUnfinishedPhase(ports);
	if (!phase) return finish(setup, ports);
	if (!(await runPhase(phase, setup, ports))) return;
	await commitPhase(phase, setup.folder, ports);
	if (firstUnfinishedPhase(ports)) await reviewAndCommit(`Phase ${phase.number}`, "HEAD~1..HEAD", phase.tasks, { setup, ports });
	await runImplement(setup, ports);
}

function firstUnfinishedPhase(ports: ImplementPorts): PlanPhase | undefined {
	return parsePlan(ports.readPlan()).find((phase) => !phase.committed);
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
	const before = new Set(await ports.changedPaths());
	const result = await runTask(task, preamble, { send: (message) => ports.session.send(message), verify: (command) => ports.verify(command) });
	if (result.status === "passed") await completeTask(task, before, ports);
	return result;
}

async function completeTask(task: PlanTask, changedBefore: Set<string>, ports: ImplementPorts): Promise<void> {
	await ports.stage([...new Set([...task.files, ...(await changedSince(changedBefore, ports))])]);
	ports.writePlan(tickTask(ports.readPlan(), task.id));
}

async function changedSince(changedBefore: Set<string>, ports: ImplementPorts): Promise<string[]> {
	return (await ports.changedPaths()).filter((path) => !changedBefore.has(path));
}

async function reportBlocker(task: PlanTask, reason: string, session: ImplementerSession): Promise<false> {
	await session.send(
		`Task ${task.id} is blocked: ${reason}\n\nReport the blocker to the user in your reply: which task, what you tried, and the last lines of the failing output. Make no further changes, and don't commit.`,
	);
	return false;
}

async function commitPhase(phase: PlanPhase, folder: string, ports: ImplementPorts): Promise<void> {
	ports.writePlan(tickCommit(ports.readPlan(), phase.number));
	await ports.stage([folder]);
	await ports.commit(`Phase ${phase.number}: ${phase.name}`);
}

async function finish(setup: ImplementSetup, ports: ImplementPorts): Promise<void> {
	const allTasks = parsePlan(ports.readPlan()).flatMap((phase) => phase.tasks);
	const outcome = await reviewAndCommit("Final", `${await ports.baseCommit()}..HEAD`, allTasks, { setup, ports });
	await ports.session.send(`${setup.prBodyPrompt}\n\nThe final review: ${outcomeLine(outcome)}`);
}

type ReviewContext = { setup: ImplementSetup; ports: ImplementPorts };

/** Reviews a range, records every round in reviews.md, and commits the record with any fixes. */
async function reviewAndCommit(label: string, range: string, tasks: PlanTask[], context: ReviewContext): Promise<ReviewOutcome> {
	const { setup, ports } = context;
	const before = new Set(await ports.changedPaths());
	ports.appendReviews(`## ${label} review`);
	const outcome = await reviewRange({
		review: () => review(label, range, tasks, context),
		snapshot: () => ports.snapshot(),
		restore: (snapshot) => ports.restore(snapshot),
		sendFix: async (requested) => void (await context.ports.session.send(fixMessage(label, requested))),
		verify: () => allPass(tasks, ports),
		record: (entry) => ports.appendReviews(entry),
	});
	await ports.stage([...(await changedSince(before, ports)), setup.folder]);
	await ports.commit(`${label} review`);
	return outcome;
}

async function review(label: string, range: string, tasks: PlanTask[], { setup, ports }: ReviewContext): Promise<Review> {
	const prompt = setup.reviewPrompt(label, tasks.map((task) => task.text).join("\n\n"), await ports.diff(range));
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
	return `A ${label} review requested changes:\n\n${formatFindings(requested.findings)}\n\nFix the Critical and Important findings test first, only in files the change already touches, and never change behavior the tasks asked for. Run the Tests, then reply. qrspi runs the Tests again itself.`;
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
