import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Step } from "./steps.ts";
import { expandPrompt } from "./prompt.ts";

export type PromptInputs = { promptsDir: string; folder: string; topic?: string };

/** Reads `prompts/<step>.md` and fills in the variables that step's prompt uses. */
export function stepPrompt(step: Step, inputs: PromptInputs): string {
	return expandPrompt(readFileSync(join(inputs.promptsDir, `${step.name}.md`), "utf8"), variablesFor(step, inputs));
}

function variablesFor(step: Step, inputs: PromptInputs): Record<string, string> {
	const variables: Record<string, string> = { FOLDER: inputs.folder };
	if (step.name === "question") variables.TOPIC = inputs.topic!;
	return variables;
}
