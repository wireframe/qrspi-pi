import { stepPrompt } from "./step-prompt.ts";
import { folderArgument, prerequisiteError, type Step } from "./steps.ts";
import { plansFolderFor } from "./plans-folder.ts";

export type CommandEnvironment = { promptsDir: string; today: Date; listFolder: (folder: string) => string[] };

export type CommandOutcome = { message: string } | { error: string };

/** Turns a `/qrspi-<step>` command's arguments into the prompt to send, or the reason to refuse. */
export function stepCommand(step: Step, args: string, environment: CommandEnvironment): CommandOutcome {
	return step.name === "question" ? questionCommand(step, args, environment) : folderCommand(step, args, environment);
}

function questionCommand(step: Step, args: string, environment: CommandEnvironment): CommandOutcome {
	const topic = args.trim();
	if (!topic) return { error: `Usage: /${step.command} <topic>` };
	const folder = plansFolderFor(topic, environment.today);
	return { message: stepPrompt(step, { promptsDir: environment.promptsDir, folder, topic }) };
}

function folderCommand(step: Step, args: string, environment: CommandEnvironment): CommandOutcome {
	const folder = folderArgument(args);
	if (!folder) return { error: `Usage: /${step.command} <plans folder>` };
	const error = prerequisiteError(step, folder, environment.listFolder(folder));
	return error ? { error } : { message: stepPrompt(step, { promptsDir: environment.promptsDir, folder }) };
}
