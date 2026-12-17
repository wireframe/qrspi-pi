import type { GradeResult } from "./graders.ts";

export type Focus = "output" | "transcript";

export type JudgeMaterial = { finalText: string; transcript: string };

/** `pi` arguments for a judge that sees only the run's files and the prompt on stdin. */
export const JUDGE_ARGS = [
	"-p",
	"--no-session",
	"--no-extensions",
	"--no-skills",
	"--no-context-files",
	"--no-prompt-templates",
	"--no-mcp",
	"--tools",
	"read,grep,find,ls",
	"Grade the eval run described above.",
];

export function judgePrompt(rubric: string, focus: Focus, material: JudgeMaterial): string {
	return [
		"You are grading one eval run of a coding agent that was working in the current directory.",
		"You may read files in the current directory to check what the agent wrote.",
		`## Rubric\n\n${rubric}`,
		focus === "output" ? `## The agent's final reply\n\n${material.finalText}` : `## The run's transcript\n\n${material.transcript}`,
		"Answer with PASS or FAIL on the first line, then one sentence on why.",
	].join("\n\n");
}

export function parseVerdict(text: string): GradeResult {
	const match = text.trim().match(/^\W*(PASS|FAIL)\W*\s*([\s\S]*)$/);
	if (!match) throw new Error(`Judge reply has no PASS/FAIL verdict: ${text.slice(0, 200)}`);
	return { passed: match[1] === "PASS", detail: match[2].trim() };
}
