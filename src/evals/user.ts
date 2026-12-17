export type UserScript = { replies?: string[] };

export type ScriptedUser = { nextReply(): string | undefined };

/** A deterministic stand-in for the user: replies come from the case's script, in order. */
export function scriptedUser(script: UserScript): ScriptedUser {
	const replies = [...(script.replies ?? [])];
	return { nextReply: () => replies.shift() };
}
