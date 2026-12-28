import { relative, resolve } from "node:path";
import { stepPrompt } from "./step-prompt.ts";
import { folderArgument, prerequisiteError, type Step } from "./steps.ts";
import { plansFolderFor } from "./plans-folder.ts";

/** `sessionFolder` is the current session's plans folder, if it has one. */
export type CommandEnvironment = { promptsDir: string; today: Date; cwd: string; listFolder: (folder: string) => string[]; sessionFolder?: string };

export type CommandOutcome = { message: string; folder: string } | { error: string };

/** Turns a `/qrspi-<step>` command's arguments into the prompt to send, or the reason to refuse. */
export function stepCommand(step: Step, args: string, environment: CommandEnvironment): CommandOutcome {
	return step.name === "question" ? questionCommand(step, args, environment) : folderCommand(step, args, environment);
}

/** Goes to the agent, which tells the user: bb shows nothing an extension posts while no turn is open, as when a command refuses. */
export function refusalMessage(step: Step, reason: string): string {
	return `/${step.command} didn't start: ${reason}\n\nTell me that in one sentence and do nothing else.`;
}

function questionCommand(step: Step, args: string, environment: CommandEnvironment): CommandOutcome {
	const topic = args.trim();
	if (!topic) return { error: `Usage: /${step.command} <topic>` };
	const folder = plansFolderFor(topic, environment.today);
	return { message: stepPrompt(step, { promptsDir: environment.promptsDir, folder, topic }), folder };
}

function folderCommand(step: Step, args: string, environment: CommandEnvironment): CommandOutcome {
	const given = folderArgument(args) ?? environment.sessionFolder;
	if (!given) return { error: `No plans folder: this session hasn't run a QRSPI step yet. Usage: /${step.command} [plans folder]` };
	const folder = relativeTo(environment.cwd, given);
	const error = prerequisiteError(step, folder, environment.listFolder(folder));
	return error ? { error } : { message: stepPrompt(step, { promptsDir: environment.promptsDir, folder }), folder };
}

/** Every folder an outcome names is relative to `cwd`, as the question step's are, even when the model or the user wrote it absolute. */
function relativeTo(cwd: string, folder: string): string {
	return relative(cwd, resolve(cwd, folder));
}
