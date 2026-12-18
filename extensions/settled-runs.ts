import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/**
 * Lets qrspi await a run it started with `pi.sendUserMessage`, which returns before the run starts.
 * Register once per extension load: the returned function resolves on the next `agent_settled`.
 */
export function settledRuns(pi: ExtensionAPI): () => Promise<void> {
	const waiting: (() => void)[] = [];
	pi.on("agent_settled", () => {
		for (const resolve of waiting.splice(0)) resolve();
	});
	return () => new Promise((resolve) => waiting.push(resolve));
}
