import type { Usage } from "@earendil-works/pi-ai";

export type ReviewerMessage = { role: string; content?: unknown; stopReason?: string; errorMessage?: string; usage?: Usage };
export type ReviewerEvent = { type: string; toolName?: string; args?: unknown };

/** The part of pi's `AgentSession` a review needs, so tests can supply a fake. */
export type ReviewerSession = {
	readonly messages: readonly { role: string }[];
	prompt(text: string): Promise<void>;
	subscribe(listener: (event: ReviewerEvent) => void): unknown;
	abort(): Promise<void>;
	dispose(): void;
};

export type ReviewerOptions = { signal?: AbortSignal; onProgress(text: string): void };

export type ReviewerReply = { text: string; usage: Usage };

const MAX_STEP_CHARS = 120;

/** Runs one review to its end and disposes the session. Anything but a finished reply throws, so it can't pass for a verdict. */
export async function runReviewer(session: ReviewerSession, prompt: string, { signal, onProgress }: ReviewerOptions): Promise<ReviewerReply> {
	const abort = () => void session.abort();
	try {
		signal?.throwIfAborted();
		signal?.addEventListener("abort", abort, { once: true });
		session.subscribe((event) => event.type === "tool_execution_start" && onProgress(`Reviewer: ${describeStep(event)}`));
		await session.prompt(prompt);
		const replies = (session.messages as readonly ReviewerMessage[]).filter((message) => message.role === "assistant");
		return { text: finishedText(replies.at(-1)), usage: totalUsage(replies) };
	} finally {
		signal?.removeEventListener("abort", abort);
		session.dispose();
	}
}

function finishedText(reply: ReviewerMessage | undefined): string {
	if (reply?.stopReason !== "stop") throw new Error(`The reviewer didn't finish: ${reply?.errorMessage ?? reply?.stopReason ?? "no reply"}`);
	const text = textOf(reply.content).trim();
	if (!text) throw new Error("The reviewer replied with nothing.");
	return text;
}

function textOf(content: unknown): string {
	return (content as { type: string; text?: string }[]).flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n");
}

function describeStep({ toolName, args }: ReviewerEvent): string {
	const { command, path, pattern } = (args ?? {}) as Record<string, string | undefined>;
	const target = (command ?? path ?? pattern ?? "").split("\n")[0];
	return `${toolName} ${target}`.trim().slice(0, MAX_STEP_CHARS);
}

function totalUsage(replies: ReviewerMessage[]): Usage {
	return replies.flatMap(({ usage }) => (usage ? [usage] : [])).reduce(addUsage);
}

function addUsage(a: Usage, b: Usage): Usage {
	return {
		input: a.input + b.input,
		output: a.output + b.output,
		cacheRead: a.cacheRead + b.cacheRead,
		cacheWrite: a.cacheWrite + b.cacheWrite,
		totalTokens: a.totalTokens + b.totalTokens,
		cost: {
			input: a.cost.input + b.cost.input,
			output: a.cost.output + b.cost.output,
			cacheRead: a.cost.cacheRead + b.cost.cacheRead,
			cacheWrite: a.cost.cacheWrite + b.cost.cacheWrite,
			total: a.cost.total + b.cost.total,
		},
	};
}
