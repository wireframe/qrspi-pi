import { phasePrompt } from "./phase-prompt.ts";
import { folderArgument, prerequisiteError, type Phase } from "./phases.ts";
import { plansFolderFor } from "./plans-folder.ts";

export type CommandEnvironment = { promptsDir: string; today: Date; listFolder: (folder: string) => string[] };

export type CommandOutcome = { message: string } | { error: string };

/** Turns a `/qrspi-<phase>` command's arguments into the prompt to send, or the reason to refuse. */
export function phaseCommand(phase: Phase, args: string, environment: CommandEnvironment): CommandOutcome {
	return phase.name === "question" ? questionCommand(phase, args, environment) : folderCommand(phase, args, environment);
}

function questionCommand(phase: Phase, args: string, environment: CommandEnvironment): CommandOutcome {
	const topic = args.trim();
	if (!topic) return { error: `Usage: /${phase.command} <topic>` };
	const folder = plansFolderFor(topic, environment.today);
	return { message: phasePrompt(phase, { promptsDir: environment.promptsDir, folder, topic }) };
}

function folderCommand(phase: Phase, args: string, environment: CommandEnvironment): CommandOutcome {
	const folder = folderArgument(args);
	if (!folder) return { error: `Usage: /${phase.command} <plans folder>` };
	const error = prerequisiteError(phase, folder, environment.listFolder(folder));
	return error ? { error } : { message: phasePrompt(phase, { promptsDir: environment.promptsDir, folder }) };
}
