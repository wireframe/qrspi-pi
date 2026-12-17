import { parsePlan, tickCommit, tickTask, type PlanPhase, type PlanTask } from "./plan-parser.ts";
import { runTask, type TaskResult, type Verification } from "./task-loop.ts";

export type PhaseSession = { send(message: string): Promise<string> };

export type ImplementPorts = {
	readPlan(): string;
	writePlan(markdown: string): void;
	changedPaths(): Promise<string[]>;
	stage(paths: string[]): Promise<void>;
	commit(message: string): Promise<void>;
	verify(command: string): Promise<Verification>;
	startSession(run: (session: PhaseSession) => Promise<void>): Promise<void>;
};

export type ImplementSetup = { folder: string; implementerPrompt: string; prBodyPrompt: string };

/**
 * Runs plan.md from the first unfinished phase: each phase in a fresh session, one task at a time,
 * with the Tests run here. Ends with the PR body, or a blocker report from the session.
 */
export async function runImplement(setup: ImplementSetup, ports: ImplementPorts): Promise<void> {
	const phase = firstUnfinishedPhase(ports);
	if (!phase) return ports.startSession((session) => sendPrBody(setup, session));
	await ports.startSession(async (session) => {
		if (!(await runPhase(phase, setup, session, ports))) return;
		await commitPhase(phase, setup.folder, ports);
		if (firstUnfinishedPhase(ports)) return runImplement(setup, ports);
		await sendPrBody(setup, session);
	});
}

function firstUnfinishedPhase(ports: ImplementPorts): PlanPhase | undefined {
	return parsePlan(ports.readPlan()).find((phase) => !phase.committed);
}

async function runPhase(phase: PlanPhase, setup: ImplementSetup, session: PhaseSession, ports: ImplementPorts): Promise<boolean> {
	let preamble = setup.implementerPrompt;
	for (const task of phase.tasks.filter((task) => !task.done)) {
		const result = await runTrackedTask(task, preamble, session, ports);
		if (result.status === "blocked") return reportBlocker(task, result.reason, session);
		preamble = "";
	}
	return true;
}

async function runTrackedTask(task: PlanTask, preamble: string, session: PhaseSession, ports: ImplementPorts): Promise<TaskResult> {
	const before = new Set(await ports.changedPaths());
	const result = await runTask(task, preamble, { send: (message) => session.send(message), verify: (command) => ports.verify(command) });
	if (result.status === "passed") await completeTask(task, before, ports);
	return result;
}

async function completeTask(task: PlanTask, changedBefore: Set<string>, ports: ImplementPorts): Promise<void> {
	const changedDuring = (await ports.changedPaths()).filter((path) => !changedBefore.has(path));
	await ports.stage([...new Set([...task.files, ...changedDuring])]);
	ports.writePlan(tickTask(ports.readPlan(), task.id));
}

async function reportBlocker(task: PlanTask, reason: string, session: PhaseSession): Promise<false> {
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

async function sendPrBody(setup: ImplementSetup, session: PhaseSession): Promise<void> {
	await session.send(setup.prBodyPrompt);
}
