import { dirname } from "node:path";

/** The part of a pi session entry this module reads; pi's `SessionEntry` fits it. */
export type BranchEntry = { type: string; message?: { role: string; content?: unknown }; customType?: string; data?: unknown };

/** The custom entry type that records the plans folder a qrspi command ran with. */
export const FOLDER_ENTRY = "qrspi-folder";

type StepDoneCall = { type: "toolCall"; name: "qrspi_step_done"; arguments: { artifact: string } };

/**
 * The session's current plans folder: the folder of the last step it finished, or of the last qrspi
 * command it ran, whichever came later.
 */
export function sessionPlansFolder(branch: readonly BranchEntry[]): string | undefined {
	return branch.flatMap(foldersOf).at(-1);
}

function foldersOf(entry: BranchEntry): string[] {
	return [...stepDoneArtifacts(entry).map((artifact) => dirname(artifact)), ...recordedFolders(entry)];
}

function recordedFolders(entry: BranchEntry): string[] {
	const folder = entry.type === "custom" && entry.customType === FOLDER_ENTRY ? (entry.data as { folder?: unknown } | undefined)?.folder : undefined;
	return typeof folder === "string" ? [folder] : [];
}

function stepDoneArtifacts(entry: BranchEntry): string[] {
	const content = entry.type === "message" && entry.message?.role === "assistant" ? entry.message.content : undefined;
	return Array.isArray(content) ? content.filter(isStepDoneCall).map((call) => call.arguments.artifact) : [];
}

function isStepDoneCall(part: unknown): part is StepDoneCall {
	const call = part as Partial<StepDoneCall> | null;
	return call?.type === "toolCall" && call.name === "qrspi_step_done" && typeof call.arguments?.artifact === "string";
}
