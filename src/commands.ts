import { relative, resolve } from "node:path";
import { stepPrompt } from "./step-prompt.ts";
import { folderArgument, prerequisiteError, type Step } from "./steps.ts";
import { plansFolderFor } from "./plans-folder.ts";

/** `sessionFolder` is the plans folder of the last step the current session finished, if any. */
export type CommandEnvironment = { promptsDir: string; today: Date; cwd: string; listFolder: (folder: string) => string[]; sessionFolder?: string };

export type CommandOutcome = { message: string; folder: string } | { error: string };

/** Turns a `/qrspi-<step>` command's arguments into the prompt to send, or the reason to refuse. */
export function stepCommand(step: Step, args: string, environment: CommandEnvironment): CommandOutcome {
	return step.name === "question" ? questionCommand(step, args, environment) : folderCommand(step, args, environment);
}

function questionCommand(step: Step, args: string, environment: CommandEnvironment): CommandOutcome {
	const topic = args.trim();
	if (!topic) return { error: `Usage: /${step.command} <topic>` };
	const folder = plansFolderFor(topic, environment.today);
	return { message: stepPrompt(step, { promptsDir: environment.promptsDir, folder, topic }), folder };
}

function folderCommand(step: Step, args: string, environment: CommandEnvironment): CommandOutcome {
	const given = folderArgument(args) ?? environment.sessionFolder;
	if (!given) return { error: `No plans folder: this session hasn't finished a QRSPI step yet. Usage: /${step.command} [plans folder]` };
	const folder = relativeTo(environment.cwd, given);
	const error = prerequisiteError(step, folder, environment.listFolder(folder));
	return error ? { error } : { message: stepPrompt(step, { promptsDir: environment.promptsDir, folder }), folder };
}

/** Every folder an outcome names is relative to `cwd`, as the question step's are, even when the model or the user wrote it absolute. */
function relativeTo(cwd: string, folder: string): string {
	return relative(cwd, resolve(cwd, folder));
}
