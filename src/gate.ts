import type { Dialogs } from "./dialogs.ts";

export type GateChoice = { kind: "continue" } | { kind: "revise"; text: string } | { kind: "stop" };

const REVISE = "Revise…";
const STOP = "Stop here for now";

/** The Continue/Revise/Stop gate that ends every phase but implement. Dismissing it stops. */
export async function runGate(dialogs: Dialogs, nextCommand?: string): Promise<GateChoice> {
	const continueLabel = nextCommand && `Continue to /${nextCommand}`;
	const options = [continueLabel, REVISE, STOP].filter((option): option is string => Boolean(option));
	const choice = await dialogs.select("Phase complete. What next?", options);
	if (choice === continueLabel) return { kind: "continue" };
	if (choice !== REVISE) return { kind: "stop" };
	const text = (await dialogs.editor("Describe your revision"))?.trim();
	return text ? { kind: "revise", text } : runGate(dialogs, nextCommand);
}

export function revisionPrompt(phase: string, artifact: string, revision: string): string {
	return [
		`Apply this revision to \`${artifact}\` in place, without asking before saving:`,
		"",
		revision,
		"",
		`Then print the updated artifact the way the phase prints it, and call \`qrspi_phase_done\` again with phase "${phase}".`,
	].join("\n");
}
