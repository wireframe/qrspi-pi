import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Grader } from "./case.ts";
import type { RpcEvent } from "./rpc-session.ts";

export type GradeResult = { passed: boolean; detail: string };

export type LlmGrader = Extract<Grader, { type: "llm" }>;

/** Everything a grader may inspect about one finished eval run. */
export type GradedRun = {
	workdir: string;
	events: RpcEvent[];
	transcript: string;
	finalText: string;
	runCommand(command: string): Promise<{ code: number; output: string }>;
	judge(grader: LlmGrader): Promise<GradeResult>;
};

export async function grade(grader: Grader, run: GradedRun): Promise<GradeResult> {
	switch (grader.type) {
		case "file_exists":
			return gradeFileExists(grader.file, run.workdir);
		case "regex":
			return gradeRegex(grader, run);
		case "tool_used":
			return gradeToolUsed(grader, run.events);
		case "command":
			return gradeCommand(grader.command, run);
		case "llm":
			return run.judge(grader);
	}
}

function matchingFiles(pattern: string, workdir: string): string[] {
	return globSync(pattern, { cwd: workdir });
}

function gradeFileExists(pattern: string, workdir: string): GradeResult {
	const files = matchingFiles(pattern, workdir);
	return files.length > 0 ? pass(files.join(", ")) : fail(`no file matches ${pattern}`);
}

function gradeFileRegex(pattern: string, regex: string, workdir: string): GradeResult {
	const files = matchingFiles(pattern, workdir);
	const matched = files.find((file) => new RegExp(regex).test(readFileSync(join(workdir, file), "utf8")));
	return matched ? pass(matched) : fail(`no file matches /${regex}/ among ${pattern} (${files.length} found)`);
}

function gradeRegex(grader: Extract<Grader, { type: "regex" }>, run: GradedRun): GradeResult {
	if ("file" in grader) return gradeFileRegex(grader.file, grader.pattern, run.workdir);
	return "output" in grader ? gradeText("final output", run.finalText, grader.pattern) : gradeText("transcript", run.transcript, grader.pattern);
}

function gradeText(label: string, text: string, regex: string): GradeResult {
	return new RegExp(regex).test(text) ? pass(`${label} matches`) : fail(`${label} does not match /${regex}/`);
}

function gradeToolUsed(grader: Extract<Grader, { type: "tool_used" }>, events: RpcEvent[]): GradeResult {
	const calls = events.filter((event) => isMatchingToolStart(event, grader.tool, grader.inputMatch)).length;
	const detail = `${calls} matching ${grader.tool} call(s), need ${grader.min}`;
	return calls >= grader.min ? pass(detail) : fail(detail);
}

function isMatchingToolStart(event: RpcEvent, tool: string, inputMatch: string): boolean {
	return event.type === "tool_execution_start" && event.toolName === tool && new RegExp(inputMatch).test(JSON.stringify(event.args));
}

async function gradeCommand(command: string, run: GradedRun): Promise<GradeResult> {
	const { code, output } = await run.runCommand(command);
	return code === 0 ? pass("exit 0") : fail(`exit ${code}: ${output.trim()}`);
}

function pass(detail: string): GradeResult {
	return { passed: true, detail };
}

function fail(detail: string): GradeResult {
	return { passed: false, detail };
}
