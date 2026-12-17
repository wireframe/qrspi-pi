import type { EvalCase } from "./case.ts";
import type { RunResult } from "./aggregate.ts";
import { grade, type GradedRun, type GradeResult, type LlmGrader } from "./graders.ts";
import { judgePrompt, parseVerdict } from "./judge.ts";
import type { RpcEvent } from "./rpc-session.ts";
import { finalTextOf, renderTranscript, type Turn } from "./transcript.ts";
import { scriptedUser } from "./user.ts";

/** The slice of `RpcSession` a case run needs. */
export type SessionPort = {
	harnessErrors: string[];
	prompt(message: string, timeoutMs: number): Promise<RpcEvent[]>;
	stats(): Promise<Record<string, unknown>>;
	stop(): Promise<number | null>;
	kill(): void;
};

export type CasePorts = {
	prepareWorkdir(evalCase: EvalCase): string;
	startSession(workdir: string): SessionPort;
	runCommand(workdir: string, command: string): Promise<{ code: number; output: string }>;
	judge(workdir: string, prompt: string): Promise<string>;
	now(): number;
};

export type CaseRun = { result: RunResult; transcript: string; workdir: string };

export async function runCase(evalCase: EvalCase, ports: CasePorts): Promise<CaseRun> {
	const workdir = ports.prepareWorkdir(evalCase);
	const session = ports.startSession(workdir);
	const startedAt = ports.now();
	const { turns, errors } = await converse(evalCase, session, () => evalCase.timeoutSeconds * 1000 - (ports.now() - startedAt));
	const wallSeconds = (ports.now() - startedAt) / 1000;
	const stats = await finish(session, errors);
	const transcript = renderTranscript(turns);
	const graded = gradedRun(workdir, turns, transcript, ports);
	const result: RunResult = {
		caseName: evalCase.name,
		graders: await gradeAll(evalCase, graded),
		cost: Number(stats.cost ?? 0),
		wallSeconds,
		turns: turns.length,
		toolCalls: Number(stats.toolCalls ?? 0),
		errors: [...errors, ...session.harnessErrors],
	};
	return { result, transcript, workdir };
}

async function converse(evalCase: EvalCase, session: SessionPort, remainingMs: () => number) {
	const user = scriptedUser({ replies: evalCase.replies });
	const turns: Turn[] = [];
	let message: string | undefined = evalCase.prompt;
	try {
		while (message !== undefined && turns.length < evalCase.maxTurns) {
			turns.push({ userMessage: message, events: [] });
			turns.at(-1)!.events = await session.prompt(message, remainingMs());
			message = user.nextReply();
		}
		return { turns, errors: [] as string[] };
	} catch (error) {
		session.kill();
		turns.at(-1)!.events = (error as { events?: RpcEvent[] }).events ?? [];
		return { turns, errors: [(error as Error).message] };
	}
}

async function finish(session: SessionPort, errors: string[]): Promise<Record<string, unknown>> {
	if (errors.length > 0) return {};
	const stats = await session.stats();
	await session.stop();
	return stats;
}

function gradedRun(workdir: string, turns: Turn[], transcript: string, ports: CasePorts): GradedRun {
	const finalText = finalTextOf(turns);
	return {
		workdir,
		events: turns.flatMap((turn) => turn.events),
		transcript,
		finalText,
		runCommand: (command) => ports.runCommand(workdir, command),
		judge: (grader) => judge(grader, { finalText, transcript }, (prompt) => ports.judge(workdir, prompt)),
	};
}

async function judge(grader: LlmGrader, material: { finalText: string; transcript: string }, ask: (prompt: string) => Promise<string>): Promise<GradeResult> {
	try {
		return parseVerdict(await ask(judgePrompt(grader.rubric, grader.focus, material)));
	} catch (error) {
		return { passed: false, detail: (error as Error).message };
	}
}

async function gradeAll(evalCase: EvalCase, run: GradedRun): Promise<Record<string, GradeResult>> {
	const results: Record<string, GradeResult> = {};
	for (const grader of evalCase.graders) results[grader.name] = await grade(grader, run);
	return results;
}
