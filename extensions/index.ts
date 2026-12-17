import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";
import { existsSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { phaseCommand } from "../src/commands.ts";
import { PHASES, type Phase } from "../src/phases.ts";

const PROMPTS_DIR = fileURLToPath(new URL("../prompts/", import.meta.url));

export default function qrspi(pi: ExtensionAPI) {
	for (const phase of PHASES) {
		pi.registerCommand(phase.command, {
			description: phase.description,
			handler: async (args, ctx) => runPhase(pi, phase, args, ctx),
		});
	}
}

function runPhase(pi: ExtensionAPI, phase: Phase, args: string, ctx: ExtensionCommandContext) {
	const outcome = phaseCommand(phase, args, { promptsDir: PROMPTS_DIR, today: new Date(), listFolder: (folder) => listFolder(ctx.cwd, folder) });
	if ("error" in outcome) return ctx.ui.notify(outcome.error, "warning");
	pi.sendUserMessage(outcome.message);
}

function listFolder(cwd: string, folder: string): string[] {
	const path = resolve(cwd, folder);
	return existsSync(path) ? readdirSync(path) : [];
}
