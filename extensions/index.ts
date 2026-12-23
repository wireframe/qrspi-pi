import { defineTool, type ExtensionAPI, type ExtensionCommandContext, type ExtensionContext, type InputEvent, type InputEventResult } from "@earendil-works/pi-coding-agent";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Type } from "typebox";
import { stepCommand } from "../src/commands.ts";
import { runImplement, type ImplementPorts } from "../src/implement.ts";
import { ImplementRun, RunReplaced } from "../src/implement-run.ts";
import { implementerSession, implementPorts, postNotice, RunInterrupted } from "./implement-ports.ts";
import { settledRuns, type Settled } from "./settled-runs.ts";
import { endStep, gateFromToolCall, type PendingGate } from "../src/step-end.ts";
import { FOLDER_ENTRY, sessionPlansFolder } from "../src/session-folder.ts";
import { STEPS, type Step } from "../src/steps.ts";
import { expandPrompt } from "../src/prompt.ts";

const PROMPTS_DIR = fileURLToPath(new URL("../prompts/", import.meta.url));
const GATED_STEPS = STEPS.filter((step) => step.name !== "implement").map((step) => step.name);

export default function qrspi(pi: ExtensionAPI) {
	let pendingGate: PendingGate | undefined;
	const runner: StepRunner = { pi, nextSettled: settledRuns(pi), report: (message) => postNotice(pi, message), implementing: {} };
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
	pi.on("input", (event) => routeUserInput(runner.implementing.current, event));
}

type Report = (message: string) => void;
/** `implementing` holds the session's one `/qrspi-implement` run while it lasts. */
type StepRunner = { pi: ExtensionAPI; nextSettled: () => Promise<Settled>; report: Report; implementing: { current?: ImplementRun } };

/** Every step runs in the current session: bb's pi bridge can't follow a switch to a new one. */
async function runStep(runner: StepRunner, step: Step, args: string, ctx: ExtensionCommandContext) {
	const outcome = stepCommand(step, args, commandEnvironment(ctx));
	if ("error" in outcome) return runner.report(outcome.error);
	runner.pi.appendEntry(FOLDER_ENTRY, { folder: outcome.folder });
	if (step.name !== "implement") return runner.pi.sendUserMessage(outcome.message);
	startImplement(runner, outcome, ctx);
}

/** While a run waits on a blocker, the user's message is the answer; while it works, a question the agent answers without taking over. */
function routeUserInput(run: ImplementRun | undefined, event: InputEvent): InputEventResult {
	if (!run || event.source === "extension") return { action: "continue" };
	if (!run.waiting) return { action: "transform", text: run.noted(event.text) };
	run.userSent();
	return { action: "continue" };
}

/** One run per session: a working run refuses a second, and a paused one gives way to it. */
function startImplement(runner: StepRunner, { folder, message }: { folder: string; message: string }, ctx: ExtensionCommandContext) {
	const busy = runner.implementing.current;
	if (busy && !busy.waiting) return runner.report(`/qrspi-implement is already running ${busy.folder}: its notices here show what it's doing. To end it, press Stop while the agent is replying.`);
	busy?.replace();
	const run = new ImplementRun(folder);
	runner.implementing.current = run;
	const setStatus = (text: string | undefined) => ctx.ui.setStatus("qrspi", text);
	const ports = implementPorts(ctx, folder, implementerSession({ pi: runner.pi, ctx, run, nextSettled: runner.nextSettled, setStatus }));
	// Not awaited: pi answers a command only once its handler returns, and the runs come after that.
	void implement(folder, message, ports, setStatus)
		.catch((error) => reportImplementStop(runner.report, error))
		.finally(() => endRun(runner, run, setStatus));
}

/** A replaced run ends quietly: the user just started its successor. */
function reportImplementStop(report: Report, error: unknown) {
	if (error instanceof RunReplaced) return;
	report(`/qrspi-implement stopped: ${errorMessage(error)}${resumeHint(error)}`);
}

function resumeHint(error: unknown): string {
	return error instanceof RunInterrupted ? " Run /qrspi-implement to pick up where it left off." : "";
}

/** A replaced run ends after its successor started, so only the current run clears the status. */
function endRun(runner: StepRunner, run: ImplementRun, setStatus: (text: string | undefined) => void) {
	if (runner.implementing.current !== run) return;
	runner.implementing.current = undefined;
	setStatus(undefined);
}

function commandEnvironment(ctx: ExtensionCommandContext) {
	const sessionFolder = sessionPlansFolder(ctx.sessionManager.getBranch());
	return { promptsDir: PROMPTS_DIR, today: new Date(), cwd: ctx.cwd, listFolder: (folder: string) => listFolder(ctx.cwd, folder), sessionFolder };
}

async function implement(folder: string, implementerPrompt: string, ports: ImplementPorts, setStatus: (text: string) => void) {
	const prBodyPrompt = expandPrompt(readPrompt("pr-body.md"), { FOLDER: folder });
	const checklist = readPrompt("code-review-checklist.md");
	const reviewPrompt = (label: string, tasks: string, change: string) => expandPrompt(readPrompt("review.md"), { KIND: label, TASKS: tasks, CHECKLIST: checklist, CHANGE: change });
	setStatus(`implementing ${folder}`);
	await runImplement({ folder, implementerPrompt, prBodyPrompt, reviewPrompt }, ports);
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
