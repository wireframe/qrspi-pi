import { createLineSplitter } from "./jsonl.ts";

/** The slice of a child process the session needs, so tests can supply a fake. */
export interface ChildPort {
	write(line: string): void;
	end(): void;
	kill(): void;
	onStdout(listener: (chunk: string) => void): void;
	onExit(listener: (code: number | null) => void): void;
	stderr(): string;
}

export type SpawnPort = (command: string, args: string[], options: { cwd: string }) => ChildPort;

export type RpcEvent = { type: string; [key: string]: unknown };

export type UiRequest = {
	id: string;
	method: "select" | "confirm" | "input" | "editor";
	title: string;
	options?: string[];
	message?: string;
	placeholder?: string;
	prefill?: string;
};

export type UiAnswer = { value: string } | { confirmed: boolean } | { cancelled: true };

type Pending = { resolve: (data: any) => void; reject: (error: Error) => void };

type Run = { events: RpcEvent[]; started: boolean; settled: boolean; busyStatuses: Set<string>; wake: () => void };

type RunWait = { run: Run; disposition: string | undefined; finish: (error?: Error) => void; quiet?: ReturnType<typeof setTimeout> };

const DIALOG_METHODS = new Set(["select", "confirm", "input", "editor"]);

/**
 * Drives one `pi --mode rpc` child: sends prompts, collects events until pi goes quiet,
 * and answers extension dialogs through a pluggable handler. "Quiet" means no run has
 * started within the grace period after a handled command or after `agent_settled`:
 * a gate's Continue starts the next phase's run right after the previous one settles.
 */
export class RpcSession {
	readonly harnessErrors: string[] = [];
	private readonly spawn: SpawnPort;
	private readonly graceMs: number;
	private child: ChildPort | undefined;
	private readonly pending = new Map<string, Pending>();
	private nextId = 0;
	private run: Run | undefined;
	private exitError: Error | undefined;
	private uiHandler: ((request: UiRequest) => UiAnswer) | undefined;
	private exited: Promise<number | null> = Promise.resolve(null);

	constructor(spawn: SpawnPort, options: { graceMs?: number } = {}) {
		this.spawn = spawn;
		this.graceMs = options.graceMs ?? 3000;
	}

	start(options: { cwd: string; extensionPath: string }) {
		const child = this.spawn("pi", ["--mode", "rpc", "--no-session", "-e", options.extensionPath], { cwd: options.cwd });
		this.child = child;
		child.onStdout(createLineSplitter((record) => this.receive(record as RpcEvent)));
		this.exited = new Promise((resolve) => child.onExit((code) => resolve(this.handleExit(code))));
	}

	onUiRequest(handler: (request: UiRequest) => UiAnswer) {
		this.uiHandler = handler;
	}

	async prompt(message: string, timeoutMs: number): Promise<RpcEvent[]> {
		const run = this.beginRun();
		try {
			const response = await this.request("prompt", { message });
			await this.waitForRunEnd(run, response?.disposition, timeoutMs);
			return run.events;
		} catch (error) {
			throw Object.assign(error as Error, { events: run.events });
		} finally {
			this.run = undefined;
		}
	}

	state(): Promise<Record<string, unknown>> {
		return this.request("get_state");
	}

	async stop(): Promise<number | null> {
		this.child?.end();
		return this.exited;
	}

	kill() {
		this.child?.kill();
	}

	private request(type: string, fields: Record<string, unknown> = {}): Promise<any> {
		if (this.exitError) return Promise.reject(this.exitError);
		const id = `q${++this.nextId}`;
		const reply = new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
		this.send({ id, type, ...fields });
		return reply;
	}

	private send(record: object) {
		this.child!.write(`${JSON.stringify(record)}\n`);
	}

	private receive(record: RpcEvent) {
		if (record.type === "response") return this.settleRequest(record);
		this.recordEvent(record);
		if (record.type === "extension_ui_request" && DIALOG_METHODS.has(record.method as string)) this.answerDialog(record as unknown as UiRequest);
	}

	private settleRequest(record: RpcEvent) {
		const pending = this.pending.get(record.id as string);
		if (!pending) return;
		this.pending.delete(record.id as string);
		if (record.success) pending.resolve(record.data);
		else pending.reject(new Error(`${record.command} failed: ${record.error}`));
	}

	private answerDialog(request: UiRequest) {
		const answer = this.answerFor(request);
		this.send({ type: "extension_ui_response", id: request.id, ...answer });
		this.recordEvent({ type: "dialog_answer", title: request.title, answer });
	}

	private answerFor(request: UiRequest): UiAnswer {
		if (this.uiHandler) return this.uiHandler(request);
		this.harnessErrors.push(`Unanswered ${request.method} dialog: ${request.title}`);
		return { cancelled: true };
	}

	private recordEvent(event: RpcEvent) {
		const run = this.run;
		if (!run) return;
		run.events.push(event);
		if (event.type === "agent_start") Object.assign(run, { started: true, settled: false });
		if (event.type === "agent_settled") run.settled = true;
		if (event.type === "extension_ui_request" && event.method === "setStatus") trackStatus(run, event);
		run.wake();
	}

	private beginRun(): Run {
		this.run = { events: [], started: false, settled: false, busyStatuses: new Set(), wake: () => {} };
		return this.run;
	}

	private waitForRunEnd(run: Run, disposition: string | undefined, timeoutMs: number): Promise<void> {
		return new Promise((resolve, reject) => {
			const wait: RunWait = { run, disposition, finish: () => {} };
			const deadline = setTimeout(() => wait.finish(new Error(`Run timed out after ${timeoutMs}ms`)), timeoutMs);
			wait.finish = (error?: Error) => {
				clearTimeout(deadline);
				clearTimeout(wait.quiet);
				run.wake = () => {};
				error ? reject(error) : resolve();
			};
			run.wake = () => this.checkRun(wait);
			run.wake();
		});
	}

	private checkRun(wait: RunWait) {
		if (this.exitError) return wait.finish(this.exitError);
		clearTimeout(wait.quiet);
		if (this.isIdle(wait)) wait.quiet = setTimeout(() => wait.finish(), this.graceMs);
	}

	private isIdle({ run, disposition }: RunWait): boolean {
		return run.busyStatuses.size === 0 && (run.settled || (!run.started && disposition === "handled"));
	}

	private handleExit(code: number | null): number | null {
		this.exitError = new Error(`pi exited with code ${code}: ${this.child?.stderr() ?? ""}`);
		for (const pending of this.pending.values()) pending.reject(this.exitError);
		this.pending.clear();
		this.run?.wake();
		return code;
	}
}

/** An extension status means it is still working, as implement is while a reviewer session runs without events. */
function trackStatus(run: Run, event: RpcEvent) {
	const key = String(event.statusKey);
	event.statusText ? run.busyStatuses.add(key) : run.busyStatuses.delete(key);
}
