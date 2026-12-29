import type { RpcEvent } from "./rpc-session.ts";

export type Usage = { cost: number; toolCalls: number };

/**
 * Totals a run's cost and tool calls from its events. A tool that runs its own session,
 * as qrspi_review does, reports that session's usage on its result.
 */
export function usageOf(events: RpcEvent[]): Usage {
	return { cost: round(events.reduce((sum, event) => sum + messageCost(event), 0)), toolCalls: events.filter((event) => event.type === "tool_execution_start").length };
}

function messageCost(event: RpcEvent): number {
	const message = event.message as { usage?: { cost?: { total?: number } } } | undefined;
	return event.type === "message_end" ? (message?.usage?.cost?.total ?? 0) : 0;
}

function round(value: number): number {
	return Math.round(value * 1e6) / 1e6;
}
