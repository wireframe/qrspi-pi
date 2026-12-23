import { defineTool, type ExtensionAPI, type ExtensionCommandContext, type ExtensionContext } from "@earendil-works/pi-coding-agent";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Type } from "typebox";
import { stepCommand } from "../src/commands.ts";
import { runImplement } from "../src/implement.ts";
import { implementerSession, implementPorts } from "./implement-ports.ts";
import { settledRuns } from "./settled-runs.ts";
import { endStep, gateFromToolCall, type PendingGate } from "../src/step-end.ts";
import { FOLDER_ENTRY, sessionPlansFolder } from "../src/session-folder.ts";
import { STEPS, type Step } from "../src/steps.ts";
import { expandPrompt } from "../src/prompt.ts";

const PROMPTS_DIR = fileURLToPath(new URL("../prompts/", import.meta.url));
const GATED_STEPS = STEPS.filter((step) => step.name !== "implement").map((step) => step.name);

export default function qrspi(pi: ExtensionAPI) {
	let pendingGate: PendingGate | undefined;
	const runner = { pi, nextSettled: settledRuns(pi), report: reporter(pi) };
	for (const step of STEPS) {
		pi.registerCommand(step.command, { description: step.description, handler: (args, ctx) => runStep(runner, step, args, ctx) });
	}
	pi.registerTool(stepDoneTool((gate) => (pendingGate = gate)));
	pi.on("agent_settled", async (event, ctx) => {
		const gate = pendingGate;
		pendingGate = undefined;
		if (!gate || event.aborted) return;
		try {
			await endStep(gate, stepEndPorts(runner, ctx));
		} catch (error) {
			runner.report(`qrspi couldn't finish the ${gate.step} step: ${errorMessage(error)}`);
		}
	});
}

type Report = (message: string) => void;
type StepRunner = { pi: ExtensionAPI; nextSettled: () => Promise<void>; report: Report };

/** Posts qrspi's own messages into the session, since bb drops pi's notification toasts. */
function reporter(pi: ExtensionAPI): Report {
	return (message) => pi.sendMessage({ customType: "qrspi-notice", content: message, display: true });
}

/** Every step runs in the current session: bb's pi bridge can't follow a switch to a new one. */
async function runStep({ pi, nextSettled, report }: StepRunner, step: Step, args: string, ctx: ExtensionCommandContext) {
	const outcome = stepCommand(step, args, commandEnvironment(ctx));
	if ("error" in outcome) return report(outcome.error);
	pi.appendEntry(FOLDER_ENTRY, { folder: outcome.folder });
	if (step.name !== "implement") return pi.sendUserMessage(outcome.message);
	const { folder, message } = outcome;
	// Not awaited: pi answers a command only once its handler returns, and the runs come after that.
	void implement(folder, message, implementPorts(ctx, folder, implementerSession(pi, ctx, nextSettled))).catch((error) =>
		report(`/qrspi-implement stopped: ${errorMessage(error)}`),
	);
}

function commandEnvironment(ctx: ExtensionCommandContext) {
	const sessionFolder = sessionPlansFolder(ctx.sessionManager.getBranch());
	return { promptsDir: PROMPTS_DIR, today: new Date(), cwd: ctx.cwd, listFolder: (folder: string) => listFolder(ctx.cwd, folder), sessionFolder };
}

async function implement(folder: string, implementerPrompt: string, ports: ReturnType<typeof implementPorts>) {
	const prBodyPrompt = expandPrompt(readPrompt("pr-body.md"), { FOLDER: folder });
	const checklist = readPrompt("code-review-checklist.md");
	const reviewPrompt = (label: string, tasks: string, change: string) => expandPrompt(readPrompt("review.md"), { KIND: label, TASKS: tasks, CHECKLIST: checklist, CHANGE: change });
	ports.setStatus(`implementing ${folder}`);
	try {
		await runImplement({ folder, implementerPrompt, prBodyPrompt, reviewPrompt }, ports);
	} finally {
		ports.setStatus(undefined);
	}
}

function readPrompt(name: string): string {
	return readFileSync(resolve(PROMPTS_DIR, name), "utf8");
}

function stepDoneTool(onDone: (gate: PendingGate) => void) {
	return defineTool({
		name: "qrspi_step_done",
		label: "QRSPI step done",
		description: "End a QRSPI step after writing its artifact. The user then chooses to continue, revise or stop.",
		parameters: Type.Object({
			step: stringEnum(GATED_STEPS),
			artifact: Type.String({ description: "Path of the artifact this step wrote, relative to the working directory" }),
		}),
		async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
			onDone(gateFromToolCall(params, (path) => existsSync(resolve(ctx.cwd, path))));
			return { content: [{ type: "text", text: "Step complete. The user chooses what happens next." }], details: undefined, terminate: true };
		},
	});
}

/** A plain `{ type: "string", enum }` schema, which every provider accepts, typed as its values for TypeBox. */
function stringEnum<T extends string>(values: readonly T[]) {
	return Type.Unsafe<T>({ type: "string", enum: [...values] });
}

function stepEndPorts({ pi, report }: StepRunner, ctx: ExtensionContext) {
	const path = (relative: string) => resolve(ctx.cwd, relative);
	return {
		dialogs: { select: (title: string, options: string[]) => ctx.ui.select(title, options), editor: (title: string, prefill?: string) => ctx.ui.editor(title, prefill) },
		readFile: (relative: string) => (existsSync(path(relative)) ? readFileSync(path(relative), "utf8") : undefined),
		send: (message: string, asCommand: boolean) => pi.sendUserMessage(message, { expandPromptTemplates: asCommand }),
		notify: report,
		show: (markdown: string) => pi.sendMessage({ customType: "qrspi-artifact", content: markdown, display: true }),
	};
}

function listFolder(cwd: string, folder: string): string[] {
	const path = resolve(cwd, folder);
	return existsSync(path) ? readdirSync(path) : [];
}

function errorMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}
