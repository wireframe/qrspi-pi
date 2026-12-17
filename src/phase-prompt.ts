import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PHASES, type Phase } from "./phases.ts";
import { expandPrompt } from "./prompt.ts";

export type PromptInputs = { promptsDir: string; folder: string; topic?: string };

/** Reads `prompts/<phase>.md` and fills in the variables that phase's prompt uses. */
export function phasePrompt(phase: Phase, inputs: PromptInputs): string {
	return expandPrompt(readFileSync(join(inputs.promptsDir, `${phase.name}.md`), "utf8"), variablesFor(phase, inputs));
}

function variablesFor(phase: Phase, inputs: PromptInputs): Record<string, string> {
	const variables: Record<string, string> = { FOLDER: inputs.folder };
	if (phase.name === "question") variables.TOPIC = inputs.topic!;
	if (hasNextPhase(phase)) variables.PROMPTS_DIR = inputs.promptsDir.replace(/\/$/, "");
	return variables;
}

function hasNextPhase(phase: Phase): boolean {
	return PHASES.indexOf(phase) < PHASES.length - 1;
}
