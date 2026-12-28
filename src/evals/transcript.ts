import type { RpcEvent, UiAnswer } from "./rpc-session.ts";

export type Turn = { userMessage: string; events: RpcEvent[] };

const MAX_ARGS_CHARS = 300;

export function renderTranscript(turns: Turn[]): string {
	return turns.flatMap((turn) => [`User: ${turn.userMessage}`, ...turn.events.flatMap(renderEvent)]).join("\n");
}

export function finalTextOf(turns: Turn[]): string {
	const texts = turns.flatMap((turn) => turn.events.map(assistantText)).filter((text) => text !== undefined);
	return texts.at(-1) ?? "";
}

function renderEvent(event: RpcEvent): string[] {
	const text = assistantText(event);
	if (text !== undefined) return [`Agent: ${text}`];
	if (isDisplayedCustomMessage(event)) return [`[${event.message.customType}] ${event.message.content}`];
	if (event.type === "tool_execution_start") return [`[${event.toolName}] ${truncate(JSON.stringify(event.args))}`];
	if (event.type === "tool_execution_end" && event.toolName === "qrspi_review") return [`  → ${resultText(event)}`];
	if (event.type === "extension_ui_request" && event.method === "notify") return [`[notify] ${event.message}`];
	if (event.type === "extension_ui_request" && event.title) return [`[${event.method} dialog] ${event.title}`];
	if (event.type === "dialog_answer") return [`  → ${answerText(event.answer as UiAnswer)}`];
	return [];
}

function isDisplayedCustomMessage(event: RpcEvent): event is RpcEvent & { message: { customType: string; content: string } } {
	const message = event.message as { role?: string; display?: boolean } | undefined;
	return event.type === "message_end" && message?.role === "custom" && message.display === true;
}

function assistantText(event: RpcEvent): string | undefined {
	const message = event.type === "message_end" ? (event.message as { role?: string; content?: unknown }) : undefined;
	if (message?.role !== "assistant" || !Array.isArray(message.content)) return undefined;
	const text = message.content.filter((part) => part.type === "text").map((part) => part.text).join("\n");
	return text || undefined;
}

function resultText(event: RpcEvent): string {
	return (event.result as { content: { text?: string }[] }).content.map((part) => part.text ?? "").join("\n");
}

function answerText(answer: UiAnswer): string {
	if ("value" in answer) return answer.value;
	return "confirmed" in answer ? String(answer.confirmed) : "(cancelled)";
}

function truncate(text: string): string {
	return text.length > MAX_ARGS_CHARS ? `${text.slice(0, MAX_ARGS_CHARS)}…` : text;
}
