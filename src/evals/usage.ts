import type { RpcEvent } from "./rpc-session.ts";

export type Usage = { cost: number; toolCalls: number };

/**
 * Totals a run's cost and tool calls from its events. Session stats can't be used:
 * they cover only the current session, and phases after the first run in new ones.
 */
export function usageOf(events: RpcEvent[]): Usage {
	return { cost: round(events.reduce((sum, event) => sum + assistantCost(event), 0)), toolCalls: events.filter((event) => event.type === "tool_execution_start").length };
}

function assistantCost(event: RpcEvent): number {
	const message = event.message as { role?: string; usage?: { cost?: { total?: number } }; details?: { cost?: number } } | undefined;
	if (event.type !== "message_end") return 0;
	if (message?.role === "custom") return message.details?.cost ?? 0;
	return message?.role === "assistant" ? (message.usage?.cost?.total ?? 0) : 0;
}

function round(value: number): number {
	return Math.round(value * 1e6) / 1e6;
}
