import type { Dialogs } from "../../src/dialogs.ts";

export type DialogCall = { method: "select" | "editor"; title: string; options?: string[] };

/** Answers dialogs from a queue in order, recording every call. Running out of answers throws. */
export function fakeDialogs(answers: (string | undefined)[]): Dialogs & { calls: DialogCall[] } {
	const queue = [...answers];
	const calls: DialogCall[] = [];
	const answer = (call: DialogCall) => {
		calls.push(call);
		if (queue.length === 0) throw new Error(`Unexpected ${call.method}: ${call.title}`);
		return Promise.resolve(queue.shift());
	};
	return {
		calls,
		select: (title, options) => answer({ method: "select", title, options }),
		editor: (title) => answer({ method: "editor", title }),
	};
}
