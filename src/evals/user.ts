import type { UiAnswer, UiRequest } from "./rpc-session.ts";

/**
 * Answers a dialog whose title matches: `choose` picks a select option, `text` fills an
 * editor or input. A `once` rule retires after answering one dialog.
 */
export type DialogRule = { title: string; choose?: string; text?: string; once?: boolean };

export type UserScript = { replies?: string[]; dialogs?: DialogRule[] };

export type ScriptedUser = {
	errors: string[];
	nextReply(): string | undefined;
	answerDialog(request: UiRequest): UiAnswer;
};

/**
 * A deterministic stand-in for the user: replies come from the case's script, in order,
 * and dialogs are answered by the first rule that fits. An unanswerable dialog is
 * cancelled and recorded as an error, which fails the run.
 */
export function scriptedUser(script: UserScript): ScriptedUser {
	const replies = [...(script.replies ?? [])];
	const rules = [...(script.dialogs ?? [])];
	const errors: string[] = [];
	const answerDialog = (request: UiRequest): UiAnswer => {
		const index = rules.findIndex((rule) => answerByRule(rule, request) !== undefined);
		if (index >= 0) return { value: useRule(rules, index, request) };
		errors.push(`No dialog rule answers ${request.method}: ${request.title}`);
		return { cancelled: true };
	};
	return { errors, nextReply: () => replies.shift(), answerDialog };
}

function useRule(rules: DialogRule[], index: number, request: UiRequest): string {
	const rule = rules[index];
	if (rule.once) rules.splice(index, 1);
	return answerByRule(rule, request)!;
}

function answerByRule(rule: DialogRule, request: UiRequest): string | undefined {
	if (!new RegExp(rule.title).test(request.title)) return undefined;
	if (request.method === "select") return rule.choose === undefined ? undefined : request.options?.find((option) => new RegExp(rule.choose!).test(option));
	return request.method === "editor" || request.method === "input" ? rule.text : undefined;
}
