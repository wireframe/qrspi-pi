import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Phase } from "./phases.ts";
import { expandPrompt } from "./prompt.ts";

export type PromptInputs = { promptsDir: string; folder: string; topic?: string };

/** Reads `prompts/<phase>.md` and fills in the variables that phase's prompt uses. */
export function phasePrompt(phase: Phase, inputs: PromptInputs): string {
	return expandPrompt(readFileSync(join(inputs.promptsDir, `${phase.name}.md`), "utf8"), variablesFor(phase, inputs));
}

function variablesFor(phase: Phase, inputs: PromptInputs): Record<string, string> {
	const variables: Record<string, string> = { FOLDER: inputs.folder };
	if (phase.name === "question") variables.TOPIC = inputs.topic!;
	return variables;
}
