import { recordDeferredPick, recordOpenPick } from "./decisions.ts";
import type { Dialogs } from "./dialogs.ts";

/** An Open or Deferred decision research left for the user, with research's options. */
export type Pick =
	| { kind: "open"; id: string; title: string; options: string[]; details: string }
	| { kind: "deferred"; bullet: string; options: string[]; details: string };

export type AnsweredPick = { pick: Pick; chosen: string };

const LEAVE_UNRESOLVED = "Leave unresolved";

export async function askPicks(dialogs: Dialogs, picks: Pick[]): Promise<AnsweredPick[]> {
	const answered: AnsweredPick[] = [];
	for (const pick of picks) {
		const chosen = await dialogs.select(titleOf(pick), [...pick.options, LEAVE_UNRESOLVED]);
		if (chosen && chosen !== LEAVE_UNRESOLVED) answered.push({ pick, chosen });
	}
	return answered;
}

export function applyPicks(markdown: string, answered: AnsweredPick[]): string {
	return answered.reduce((updated, { pick, chosen }) => recordPick(updated, pick, chosen), markdown);
}

function recordPick(markdown: string, pick: Pick, chosen: string): string {
	return pick.kind === "open"
		? recordOpenPick(markdown, { id: pick.id, chosen })
		: recordDeferredPick(markdown, { bullet: pick.bullet, options: pick.options, chosen });
}

/** The dialog shows the options' tradeoffs under the title: option labels alone are too short to choose from. */
function titleOf(pick: Pick): string {
	const heading = pick.kind === "open" ? `${pick.id}: ${pick.title}` : `Deferred: ${pick.bullet}`;
	return `${heading}\n\n${pick.details}`;
}
