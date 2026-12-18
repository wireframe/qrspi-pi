import { dirname } from "node:path";

/** The part of a pi session entry this module reads; pi's `SessionEntry` fits it. */
export type BranchEntry = { type: string; message?: { role: string; content?: unknown } };

type StepDoneCall = { type: "toolCall"; name: "qrspi_step_done"; arguments: { artifact: string } };

/** The plans folder of the last step the session finished, from that step's `qrspi_step_done` call. */
export function sessionPlansFolder(branch: readonly BranchEntry[]): string | undefined {
	const artifact = branch.flatMap(stepDoneArtifacts).at(-1);
	return artifact === undefined ? undefined : dirname(artifact);
}

function stepDoneArtifacts(entry: BranchEntry): string[] {
	const content = entry.type === "message" && entry.message?.role === "assistant" ? entry.message.content : undefined;
	return Array.isArray(content) ? content.filter(isStepDoneCall).map((call) => call.arguments.artifact) : [];
}

function isStepDoneCall(part: unknown): part is StepDoneCall {
	const call = part as Partial<StepDoneCall> | null;
	return call?.type === "toolCall" && call.name === "qrspi_step_done" && typeof call.arguments?.artifact === "string";
}
