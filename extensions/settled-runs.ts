import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export type Settled = { aborted: boolean };

/**
 * Lets qrspi await the end of runs it doesn't start synchronously: `pi.sendUserMessage` returns before its run starts.
 * Register once per extension load: the returned function resolves on the next `agent_settled`.
 */
export function settledRuns(pi: ExtensionAPI): () => Promise<Settled> {
	const waiting: ((settled: Settled) => void)[] = [];
	pi.on("agent_settled", (event) => {
		for (const resolve of waiting.splice(0)) resolve({ aborted: event.aborted });
	});
	return () => new Promise((resolve) => waiting.push(resolve));
}
