import { parsePlan, tickCheckpoint, tickTask, type PlanPhase, type PlanTask } from "./plan-parser.ts";
import { MAX_REVIEWS, reviewChange } from "./review-loop.ts";
import { formatFindings, parseReview, type Review } from "./review.ts";
import { runTask, sendUntilGreen, type TaskPorts, type Verification } from "./task-loop.ts";

/**
 * The session the implementer works in: every task, fix, checkpoint and the PR body go to it.
 * `notify` shows the user what qrspi is doing between replies; `awaitUser` returns the agent's reply to the user's next message.
 */
export type ImplementerSession = {
	send(message: string): Promise<string>;
	post(content: string, details: { cost: number }): Promise<void>;
	notify(text: string): void;
	awaitUser(): Promise<string>;
};

/** No version control here: the implementer checkpoints each phase with whatever the repository uses. */
export type ImplementPorts = {
	readPlan(): string;
	writePlan(markdown: string): void;
	verify(command: string): Promise<Verification>;
	runReviewer(prompt: string): Promise<{ text: string; cost: number }>;
	session: ImplementerSession;
};

export type ImplementSetup = {
	folder: string;
	implementerPrompt: string;
	prBodyPrompt: string;
	reviewPrompt(label: string, tasks: string, change: string): string;
};

const UNCOMMITTED = "The uncommitted changes in the working tree, including new untracked files. Use the repository's version control to see them.";
const WHOLE_BRANCH = "Everything this branch changes compared with the main branch, committed or not, including new untracked files. Use the repository's version control to see it.";

/**
 * Runs plan.md from the first unfinished phase. Each phase runs its tasks one at a time with the Tests
 * run here, then a reviewer reviews its uncommitted changes, and only then does the session checkpoint it.
 * A final review over the whole branch comes before the PR body. Blockers pause for the user; only an
 * unresolved review stops the run, with a report from the session.
 */
export async function runImplement(setup: ImplementSetup, ports: ImplementPorts): Promise<void> {
	const context = { setup, ports: { ...ports, session: withPreamble(ports.session, setup.implementerPrompt) } };
	for (let phase = firstUnfinishedPhase(ports); phase; phase = firstUnfinishedPhase(ports)) {
		if (!(await completePhase(phase, context))) return;
	}
	await finish(context);
}

type Context = { setup: ImplementSetup; ports: ImplementPorts };

/** The implementer prompt goes with the run's first message, whether that's a task, a fix or a checkpoint. */
function withPreamble(session: ImplementerSession, preamble: string): ImplementerSession {
	let pending = preamble;
	return {
		...session,
		send: (message) => {
			const first = pending;
			pending = "";
			return session.send(first ? `${first}\n\n---\n\n${message}` : message);
		},
	};
}

function firstUnfinishedPhase(ports: ImplementPorts): PlanPhase | undefined {
	return parsePlan(ports.readPlan()).find((phase) => !phase.checkpointed);
}

async function completePhase(phase: PlanPhase, context: Context): Promise<boolean> {
	await runPhase(phase, context.ports);
	if (!(await reviewPhase(phase.number, context))) return false;
	await checkpointPhase(phase, context.ports);
	return true;
}

/** Reads the phase afresh, so the reviewer sees its tasks ticked. */
async function reviewPhase(number: number, context: Context): Promise<boolean> {
	const phase = parsePlan(context.ports.readPlan()).find((candidate) => candidate.number === number)!;
	return review({ label: `Phase ${number}`, change: UNCOMMITTED, tasks: phase.tasks }, context);
}

async function finish(context: Context): Promise<void> {
	const tasks = parsePlan(context.ports.readPlan()).flatMap((phase) => phase.tasks);
	if (await review({ label: "Final", change: WHOLE_BRANCH, tasks }, context)) await context.ports.session.send(context.setup.prBodyPrompt);
}

async function runPhase(phase: PlanPhase, ports: ImplementPorts): Promise<void> {
	for (const task of phase.tasks.filter((task) => !task.done)) {
		await runTask(task, taskPorts(ports, `Task ${task.id}`));
		ports.writePlan(tickTask(ports.readPlan(), task.id));
	}
}

function taskPorts(ports: ImplementPorts, label: string): TaskPorts {
	const { session } = ports;
	return {
		label,
		send: (message) => session.send(message),
		verify: (command) => ports.verify(command),
		notify: (text) => session.notify(text),
		awaitUser: () => session.awaitUser(),
	};
}

/** Ticks the phase first so its checkpoint includes plan.md. */
async function checkpointPhase(phase: PlanPhase, ports: ImplementPorts): Promise<void> {
	ports.writePlan(tickCheckpoint(ports.readPlan(), phase.number));
	await ports.session.send(checkpointMessage(phase));
}

function checkpointMessage(phase: PlanPhase): string {
	return `Phase ${phase.number}: ${phase.name} passes its Tests and its review. Checkpoint it now with this repository's version control.
Make it one chunk: this phase's changes, plan.md's ticks, and any changes that were already in the working tree. Follow the repository's and the user's conventions for it.`;
}

/** What a reviewer reviews: `change` tells it how to see the change, and `tasks` what the change was asked to do. */
type Reviewed = { label: string; change: string; tasks: PlanTask[] };

/** Reviews a change until a reviewer approves it; an unresolved review ends in a report from the session. */
async function review(reviewed: Reviewed, context: Context): Promise<boolean> {
	const { ports } = context;
	const outcome = await reviewChange({
		review: () => askReviewer(reviewed, context),
		fix: (requested) => sendUntilGreen(fixMessage(reviewed.label, requested), testsOf(reviewed.tasks), taskPorts(ports, `${reviewed.label} review fixes`)),
	});
	return outcome.status === "approved" || reportStop(unresolvedReason(reviewed.label, outcome.review), ports.session);
}

async function askReviewer({ label, change, tasks }: Reviewed, { setup, ports }: Context): Promise<Review> {
	const prompt = setup.reviewPrompt(label, tasks.map((task) => task.text).join("\n\n"), change);
	ports.session.notify(`${label} review: a reviewer is reading the change. Its verdict follows here.`);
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
	return `A ${label} review requested changes:\n\n${formatFindings(requested.findings)}\n\nFix the Critical and Important findings test first, only in files the change already touches. Never change behavior the tasks asked for, and never revert changes that were already in the working tree. Don't commit: qrspi runs the Tests when you reply, then the change is reviewed again.`;
}

function testsOf(tasks: PlanTask[]): string[] {
	return [...new Set(tasks.map((task) => task.test))];
}

function unresolvedReason(label: string, last: Review): string {
	return `The ${label} review still requests changes after ${MAX_REVIEWS} reviews:\n\n${formatFindings(last.findings)}`;
}

async function reportStop(reason: string, session: ImplementerSession): Promise<false> {
	await session.send(`${reason}\n\nReport this to the user in your reply: what stopped, what you tried, and the last lines of any failing output. Make no further changes, and don't checkpoint.`);
	return false;
}
