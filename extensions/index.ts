import { StringEnum } from "@earendil-works/pi-ai";
import { defineTool, type ExtensionAPI, type ExtensionCommandContext, type ExtensionContext } from "@earendil-works/pi-coding-agent";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Type } from "typebox";
import { phaseCommand } from "../src/commands.ts";
import { runImplement } from "../src/implement.ts";
import { implementPorts } from "./implement-ports.ts";
import { endPhase, gateFromToolCall, type PendingGate } from "../src/phase-end.ts";
import { folderArgument, PHASES, type Phase } from "../src/phases.ts";
import { expandPrompt } from "../src/prompt.ts";

const PROMPTS_DIR = fileURLToPath(new URL("../prompts/", import.meta.url));
const GATED_PHASES = PHASES.filter((phase) => phase.name !== "implement").map((phase) => phase.name);

export default function qrspi(pi: ExtensionAPI) {
	let pendingGate: PendingGate | undefined;
	for (const phase of PHASES) {
		pi.registerCommand(phase.command, { description: phase.description, handler: (args, ctx) => runPhase(pi, phase, args, ctx) });
	}
	pi.registerTool(phaseDoneTool((gate) => (pendingGate = gate)));
	pi.on("agent_settled", async (event, ctx) => {
		const gate = pendingGate;
		pendingGate = undefined;
		if (gate && !event.aborted) await endPhase(gate, phaseEndPorts(pi, ctx));
	});
}

async function runPhase(pi: ExtensionAPI, phase: Phase, args: string, ctx: ExtensionCommandContext) {
	const outcome = phaseCommand(phase, args, { promptsDir: PROMPTS_DIR, today: new Date(), listFolder: (folder) => listFolder(ctx.cwd, folder) });
	if ("error" in outcome) return ctx.ui.notify(outcome.error, "warning");
	if (phase.name === "question") return pi.sendUserMessage(outcome.message);
	if (phase.name === "implement") return implement(folderArgument(args)!, outcome.message, ctx);
	const message = outcome.message;
	await ctx.newSession({ parentSession: ctx.sessionManager.getSessionFile(), withSession: (fresh) => fresh.sendUserMessage(message) });
}

async function implement(folder: string, implementerPrompt: string, ctx: ExtensionCommandContext) {
	const prBodyPrompt = expandPrompt(readFileSync(resolve(PROMPTS_DIR, "pr-body.md"), "utf8"), { FOLDER: folder });
	await runImplement({ folder, implementerPrompt, prBodyPrompt }, implementPorts(ctx, folder));
}

function phaseDoneTool(onDone: (gate: PendingGate) => void) {
	return defineTool({
		name: "qrspi_phase_done",
		label: "QRSPI phase done",
		description: "End a QRSPI phase after writing its artifact. The user then chooses to continue, revise or stop.",
		parameters: Type.Object({
			phase: StringEnum(GATED_PHASES),
			artifact: Type.String({ description: "Path of the artifact this phase wrote, relative to the working directory" }),
			picks: Type.Optional(Type.Array(Type.Object({
				kind: StringEnum(["open", "deferred"]),
				ref: Type.String({ description: "The D-id for an Open decision, or the Deferred bullet's exact text" }),
				title: Type.String(),
				options: Type.Array(Type.String(), { description: "Short labels naming each option" }),
				details: Type.String({ description: "Each option with its tradeoffs, a line or two per option, as research.md states them. Shown to the user in the pick dialog." }),
			}), { description: "Research only: unresolved Open and Deferred decisions for the user to pick at the gate" })),
		}),
		async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
			onDone(gateFromToolCall(params, (path) => existsSync(resolve(ctx.cwd, path))));
			return { content: [{ type: "text", text: "Phase complete. The user chooses what happens next." }], details: undefined, terminate: true };
		},
	});
}

function phaseEndPorts(pi: ExtensionAPI, ctx: ExtensionContext) {
	const path = (relative: string) => resolve(ctx.cwd, relative);
	return {
		dialogs: { select: (title: string, options: string[]) => ctx.ui.select(title, options), editor: (title: string, prefill?: string) => ctx.ui.editor(title, prefill) },
		readFile: (relative: string) => (existsSync(path(relative)) ? readFileSync(path(relative), "utf8") : undefined),
		writeFile: (relative: string, content: string) => writeFileSync(path(relative), content),
		send: (message: string, asCommand: boolean) => pi.sendUserMessage(message, { expandPromptTemplates: asCommand }),
		notify: (message: string) => ctx.ui.notify(message, "info"),
	};
}

function listFolder(cwd: string, folder: string): string[] {
	const path = resolve(cwd, folder);
	return existsSync(path) ? readdirSync(path) : [];
}
