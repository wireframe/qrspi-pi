import type { PlanTask } from "./plan-parser.ts";

export type Verification = { code: number; output: string };

/**
 * `label` names the work in qrspi's notices, such as "Task 1.2". `awaitUser` waits for the user's next
 * message and returns the agent's reply to it: qrspi pauses there instead of giving up.
 */
export type TaskPorts = {
	label: string;
	send(message: string): Promise<string>;
	verify(command: string): Promise<Verification>;
	notify(text: string): void;
	awaitUser(): Promise<string>;
};

const MAX_RUNS = 3;
const OUTPUT_LINES = 30;

/** Sends one task to the implementer and runs its Test itself. */
export function runTask(task: PlanTask, ports: TaskPorts): Promise<void> {
	return sendUntilGreen(taskMessage(task), [task.test], ports);
}

/**
 * Sends a message to the implementer and runs the Tests itself, feeding the first red one's output back.
 * A blocker, or a Test still red after three runs, pauses for the user; their answer starts three fresh runs.
 */
export async function sendUntilGreen(message: string, tests: string[], ports: TaskPorts): Promise<void> {
	let reply = await ports.send(message);
	let redRuns = 0;
	for (;;) {
		if (isBlocked(reply) || redRuns === MAX_RUNS) {
			reply = await waitForUser(tests, ports);
			redRuns = 0;
			continue;
		}
		const red = await firstRed(tests, ports);
		if (!red) return;
		redRuns++;
		reply = await ports.send(redRuns < MAX_RUNS ? fixMessage(red, redRuns) : stuckMessage(red));
	}
}

type RedTest = { test: string; output: string };

function isBlocked(reply: string): boolean {
	return reply.trimStart().startsWith("BLOCKED:");
}

function waitForUser(tests: string[], ports: TaskPorts): Promise<string> {
	ports.notify(`⏸ ${ports.label} is waiting on you. Your next message goes to the agent as your answer; after it replies, qrspi runs ${commandList(tests)} again and carries on.`);
	return ports.awaitUser();
}

async function firstRed(tests: string[], ports: TaskPorts): Promise<RedTest | undefined> {
	ports.notify(`${ports.label}: qrspi is running ${commandList(tests)}.`);
	for (const test of tests) {
		const { code, output } = await ports.verify(test);
		if (code !== 0) return { test, output };
	}
}

function commandList(tests: string[]): string {
	return tests.map((test) => `\`${test}\``).join(", ");
}

function taskMessage(task: PlanTask): string {
	return `Implement this task:\n\n${task.text}\n\nWhen you reply, qrspi runs \`${task.test}\` itself.`;
}

function fixMessage(red: RedTest, run: number): string {
	return `\`${red.test}\` failed (run ${run} of ${MAX_RUNS}). Its output:\n\n${fenced(red.output)}\n\nFix the cause, then reply.`;
}

function stuckMessage(red: RedTest): string {
	return `\`${red.test}\` still fails after ${MAX_RUNS} runs:\n\n${fenced(red.output)}\n\nReport this to the user in your reply: what fails, what you tried, and what you need from them. Make no further changes until they answer.`;
}

function fenced(output: string): string {
	return "```\n" + output.trimEnd().split("\n").slice(-OUTPUT_LINES).join("\n") + "\n```";
}
