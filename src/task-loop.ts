import type { PlanTask } from "./plan-parser.ts";

export type Verification = { code: number; output: string };
export type TaskPorts = { send(message: string): Promise<string>; verify(command: string): Promise<Verification> };
export type TaskResult = { status: "passed"; attempts: number } | { status: "blocked"; reason: string };

const MAX_RUNS = 3;
const OUTPUT_LINES = 30;

/** Sends one task to the phase session and runs its Test itself, feeding red output back up to three times. */
export async function runTask(task: PlanTask, preamble: string, ports: TaskPorts): Promise<TaskResult> {
	let message = taskMessage(task, preamble);
	for (let run = 1; ; run++) {
		const reply = await ports.send(message);
		if (reply.trimStart().startsWith("BLOCKED:")) return { status: "blocked", reason: reply.trim() };
		const result = await ports.verify(task.test);
		if (result.code === 0) return { status: "passed", attempts: run };
		if (run === MAX_RUNS) return { status: "blocked", reason: `\`${task.test}\` still fails after ${MAX_RUNS} runs:\n\n${fenced(result.output)}` };
		message = fixMessage(task, run, result.output);
	}
}

function taskMessage(task: PlanTask, preamble: string): string {
	const intro = preamble ? `${preamble}\n\n---\n\n` : "";
	return `${intro}Implement this task:\n\n${task.text}\n\nWhen you reply, qrspi runs \`${task.test}\` itself.`;
}

function fixMessage(task: PlanTask, run: number, output: string): string {
	return `\`${task.test}\` failed (run ${run} of ${MAX_RUNS}). Its output:\n\n${fenced(output)}\n\nFix the cause, then reply.`;
}

function fenced(output: string): string {
	return "```\n" + output.trimEnd().split("\n").slice(-OUTPUT_LINES).join("\n") + "\n```";
}
