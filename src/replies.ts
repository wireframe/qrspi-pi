import type { BranchEntry } from "./session-folder.ts";

/**
 * Finds the agent's reply to a message qrspi sent, by the message itself rather than by which run
 * ended next: the user can start runs of their own while qrspi waits.
 */
export function replyTo(branch: readonly BranchEntry[], message: string, from: number): string | undefined {
	const index = branch.findIndex((entry, position) => position >= from && userText(entry) === message);
	return index === -1 ? undefined : lastReply(branch, index + 1);
}

/** The text of the agent's last reply at or after `from`, or "" when it hasn't replied. */
export function lastReply(branch: readonly BranchEntry[], from: number): string {
	const entry = branch.slice(from).findLast((candidate) => candidate.type === "message" && candidate.message?.role === "assistant" && textOf(candidate.message.content) !== "");
	return entry ? textOf(entry.message!.content) : "";
}

function userText(entry: BranchEntry): string | undefined {
	return entry.type === "message" && entry.message?.role === "user" ? textOf(entry.message.content) : undefined;
}

function textOf(content: unknown): string {
	if (typeof content === "string") return content;
	if (!Array.isArray(content)) return "";
	return content.flatMap((part) => (part?.type === "text" ? [part.text as string] : [])).join("\n");
}
