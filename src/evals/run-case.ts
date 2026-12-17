import type { EvalCase } from "./case.ts";
import type { RunResult } from "./aggregate.ts";
import { grade, type GradedRun, type GradeResult, type LlmGrader } from "./graders.ts";
import { judgePrompt, parseVerdict } from "./judge.ts";
import type { RpcEvent, UiAnswer, UiRequest } from "./rpc-session.ts";
import { finalTextOf, renderTranscript, type Turn } from "./transcript.ts";
import { usageOf } from "./usage.ts";
import { scriptedUser, type ScriptedUser } from "./user.ts";

/** The slice of `RpcSession` a case run needs. */
export type SessionPort = {
	harnessErrors: string[];
	onUiRequest(handler: (request: UiRequest) => UiAnswer): void;
	prompt(message: string, timeoutMs: number): Promise<RpcEvent[]>;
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
	const user = scriptedUser({ replies: evalCase.replies, dialogs: evalCase.dialogs });
	session.onUiRequest(user.answerDialog);
	const startedAt = ports.now();
	const { turns, errors } = await converse(evalCase, session, user, () => evalCase.timeoutSeconds * 1000 - (ports.now() - startedAt));
	const wallSeconds = (ports.now() - startedAt) / 1000;
	await finish(session, errors);
	const usage = usageOf(turns.flatMap((turn) => turn.events));
	const transcript = renderTranscript(turns);
	const graded = gradedRun(workdir, turns, transcript, ports);
	const result: RunResult = {
		caseName: evalCase.name,
		graders: await gradeAll(evalCase, graded),
		cost: usage.cost,
		wallSeconds,
		turns: turns.length,
		toolCalls: usage.toolCalls,
		errors: [...errors, ...user.errors, ...session.harnessErrors],
	};
	return { result, transcript, workdir };
}

async function converse(evalCase: EvalCase, session: SessionPort, user: ScriptedUser, remainingMs: () => number) {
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

async function finish(session: SessionPort, errors: string[]) {
	if (errors.length === 0) await session.stop();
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
