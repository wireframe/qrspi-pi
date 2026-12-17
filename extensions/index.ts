import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { plansFolderFor } from "../src/plans-folder.ts";
import { expandPrompt } from "../src/prompt.ts";

const PROMPTS_DIR = fileURLToPath(new URL("../prompts/", import.meta.url));

export default function qrspi(pi: ExtensionAPI) {
	pi.registerCommand("qrspi-question", {
		description: "QRSPI Phase 1: surface the decisions only you can make",
		handler: async (args, ctx) => {
			const topic = args.trim();
			if (!topic) return ctx.ui.notify("Usage: /qrspi-question <topic>", "warning");
			pi.sendUserMessage(questionPrompt(topic));
		},
	});
}

function questionPrompt(topic: string): string {
	return expandPrompt(readPrompt("question"), { TOPIC: topic, FOLDER: plansFolderFor(topic, new Date()) });
}

function readPrompt(phase: string): string {
	return readFileSync(`${PROMPTS_DIR}${phase}.md`, "utf8");
}
