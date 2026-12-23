/** Ends a paused run's loop when the user starts `/qrspi-implement` again. */
export class RunReplaced extends Error {
	constructor() {
		super("A new /qrspi-implement replaced this run.");
	}
}

/**
 * The one `/qrspi-implement` run a session has, and how the user's messages reach it. While paused it
 * waits for the user's next message, their answer to a blocker; while it works, their messages are
 * questions for the agent, which mustn't take over the plan.
 */
export class ImplementRun {
	readonly folder: string;
	private wait?: { resolve: () => void; reject: (error: Error) => void };

	constructor(folder: string) {
		this.folder = folder;
	}

	get waiting(): boolean {
		return this.wait !== undefined;
	}

	nextUserMessage(): Promise<void> {
		return new Promise((resolve, reject) => (this.wait = { resolve, reject }));
	}

	userSent(): void {
		this.endWait()?.resolve();
	}

	replace(): void {
		this.endWait()?.reject(new RunReplaced());
	}

	noted(text: string): string {
		return `${text}\n\n(qrspi: /qrspi-implement is running ${this.folder} and sends you each task itself. Answer this message, but don't start other tasks, tick plan.md or checkpoint on your own.)`;
	}

	private endWait() {
		const wait = this.wait;
		this.wait = undefined;
		return wait;
	}
}
