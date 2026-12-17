import { dirname } from "node:path";
import type { Dialogs } from "./dialogs.ts";
import { revisionPrompt, runGate } from "./gate.ts";
import { nextStep, stepNamed } from "./steps.ts";
import { applyPicks, askPicks, type Pick, type UnrecordedPick } from "./picks.ts";

/** A step that called `qrspi_step_done` and waits for the user's gate choice. */
export type PendingGate = { step: string; folder: string; artifact: string; picks: Pick[] };

/** `qrspi_step_done`'s parameters, as the model sends them. */
export type StepDoneCall = { step: string; artifact: string; picks?: { kind: "open" | "deferred"; ref: string; title: string; options: string[]; details: string }[] };

export type StepEndPorts = {
	dialogs: Dialogs;
	readFile(path: string): string | undefined;
	writeFile(path: string, content: string): void;
	send(message: string, asCommand: boolean): void;
	notify(message: string): void;
	show(markdown: string): void;
};

/** Steps whose artifact is short enough to show in full; research and plan print an outline instead. */
const SHOWN_AT_GATE = new Set(["question", "structure"]);

export function gateFromToolCall(call: StepDoneCall, exists: (path: string) => boolean): PendingGate {
	if (!exists(call.artifact)) throw new Error(`${call.artifact} does not exist: write it before ending the step.`);
	return { step: call.step, folder: dirname(call.artifact), artifact: call.artifact, picks: (call.picks ?? []).map(toPick) };
}

/** Shows the artifact or settles research's picks into decisions.md, then runs the gate and acts on the choice. */
export async function endStep(gate: PendingGate, ports: StepEndPorts): Promise<void> {
	if (SHOWN_AT_GATE.has(gate.step)) ports.show(ports.readFile(gate.artifact)!);
	await recordPicks(gate, ports);
	const next = nextStep(stepNamed(gate.step))!;
	const choice = await runGate(ports.dialogs, next.command);
	if (choice.kind === "continue") return ports.send(`/${next.command} ${gate.folder}`, true);
	if (choice.kind === "revise") return ports.send(revisionPrompt(gate.step, gate.artifact, choice.text), false);
	ports.notify(`Stopped after ${gate.step}. Resume with /${next.command} ${gate.folder}`);
}

async function recordPicks(gate: PendingGate, ports: StepEndPorts) {
	if (gate.picks.length === 0) return;
	const answered = await askPicks(ports.dialogs, gate.picks);
	if (answered.length === 0) return;
	const path = `${gate.folder}/decisions.md`;
	const { markdown, unrecorded } = applyPicks(ports.readFile(path)!, answered);
	ports.writeFile(path, markdown);
	if (unrecorded.length > 0) ports.notify(unrecordedNotice(unrecorded));
}

function toPick(raw: NonNullable<StepDoneCall["picks"]>[number]): Pick {
	return raw.kind === "open"
		? { kind: "open", id: raw.ref, title: raw.title, options: raw.options, details: raw.details }
		: { kind: "deferred", bullet: raw.ref, options: raw.options, details: raw.details };
}

function unrecordedNotice(unrecorded: UnrecordedPick[]): string {
	const lines = unrecorded.map(({ chosen, reason }) => `- ${reason}: you chose "${chosen}"`);
	return `Couldn't record ${unrecorded.length === 1 ? "this pick" : "these picks"} in decisions.md; add them by hand or in a revision:\n${lines.join("\n")}`;
}
