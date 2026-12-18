import type { PlanTask } from "./plan-parser.ts";

export type Verification = { code: number; output: string };
export type TaskPorts = { send(message: string): Promise<string>; verify(command: string): Promise<Verification> };
export type TaskResult = { status: "passed"; attempts: number } | { status: "blocked"; reason: string };

const MAX_RUNS = 3;
const OUTPUT_LINES = 30;

/** Sends one task to the implementer and runs its Test itself. */
export function runTask(task: PlanTask, preamble: string, ports: TaskPorts): Promise<TaskResult> {
	return sendUntilGreen(taskMessage(task, preamble), [task.test], ports);
}

/** Sends a message to the implementer and runs the Tests itself, feeding the first red one's output back up to three times. */
export async function sendUntilGreen(message: string, tests: string[], ports: TaskPorts): Promise<TaskResult> {
	for (let run = 1; ; run++) {
		const reply = await ports.send(message);
		if (reply.trimStart().startsWith("BLOCKED:")) return { status: "blocked", reason: reply.trim() };
		const red = await firstRed(tests, ports);
		if (!red) return { status: "passed", attempts: run };
		if (run === MAX_RUNS) return { status: "blocked", reason: `\`${red.test}\` still fails after ${MAX_RUNS} runs:\n\n${fenced(red.output)}` };
		message = fixMessage(red, run);
	}
}

type RedTest = { test: string; output: string };

async function firstRed(tests: string[], ports: TaskPorts): Promise<RedTest | undefined> {
	for (const test of tests) {
		const { code, output } = await ports.verify(test);
		if (code !== 0) return { test, output };
	}
}

function taskMessage(task: PlanTask, preamble: string): string {
	const intro = preamble ? `${preamble}\n\n---\n\n` : "";
	return `${intro}Implement this task:\n\n${task.text}\n\nWhen you reply, qrspi runs \`${task.test}\` itself.`;
}

function fixMessage(red: RedTest, run: number): string {
	return `\`${red.test}\` failed (run ${run} of ${MAX_RUNS}). Its output:\n\n${fenced(red.output)}\n\nFix the cause, then reply.`;
}

function fenced(output: string): string {
	return "```\n" + output.trimEnd().split("\n").slice(-OUTPUT_LINES).join("\n") + "\n```";
}
