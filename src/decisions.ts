/**
 * Records the user's research-gate picks into decisions.md, in the format
 * /qrspi-question writes. Pure string transforms: callers read and write the file.
 */
export type DeferredPick = { bullet: string; options: string[]; chosen: string };

export type OpenPick = { id: string; chosen: string };

const RATIONALE = "Picked by the user at the research gate, from research's options.";

export function recordDeferredPick(markdown: string, pick: DeferredPick): string {
	const id = `D${lastDecisionNumber(markdown) + 1}`;
	const withEntry = insertAfterLastDecision(markdown, renderDeferredEntry(id, pick));
	return markBulletResolved(withEntry, pick.bullet, id);
}

export function recordOpenPick(markdown: string, pick: OpenPick): string {
	const { start, end } = decisionBlock(markdown, pick.id);
	const block = markdown.slice(start, end);
	if (!block.includes("**Firmness:** Open")) throw new Error(`${pick.id} is not an Open decision`);
	return markdown.slice(0, start) + settle(block, pick.chosen) + markdown.slice(end);
}

function renderDeferredEntry(id: string, pick: DeferredPick): string {
	return [
		`## ${id}: ${pick.bullet}`,
		`**Question:** ${pick.bullet}`,
		"**Depends on:** none",
		"**Firmness:** Preference",
		`**Options considered:** ${pick.options.join("; ")}`,
		`**Chosen:** ${pick.chosen}`,
		`**Rationale:** ${RATIONALE}`,
		"",
		"",
	].join("\n");
}

function settle(block: string, chosen: string): string {
	return block
		.replace("**Firmness:** Open", "**Firmness:** Preference")
		.replace(/^\*\*Chosen:\*\* .*$/m, () => `**Chosen:** ${chosen}`)
		.replace(/^\*\*Rationale:\*\* .*$/m, () => `**Rationale:** ${RATIONALE}`);
}

function lastDecisionNumber(markdown: string): number {
	return Math.max(0, ...[...markdown.matchAll(/^## D(\d+):/gm)].map((match) => Number(match[1])));
}

function insertAfterLastDecision(markdown: string, entry: string): string {
	const { end } = decisionBlock(markdown, `D${lastDecisionNumber(markdown)}`);
	return markdown.slice(0, end) + entry + markdown.slice(end);
}

function decisionBlock(markdown: string, id: string): { start: number; end: number } {
	const start = markdown.search(new RegExp(`^## ${id}:`, "m"));
	if (start < 0) throw new Error(`No decision ${id}`);
	const next = markdown.slice(start + 1).search(/^## /m);
	return { start, end: next < 0 ? markdown.length : start + 1 + next };
}

function markBulletResolved(markdown: string, ref: string, id: string): string {
	const bullet = findUnresolvedBullet(markdown, ref);
	return markdown.replace(`- ${bullet}\n`, () => `- ${bullet} → resolved as ${id}\n`);
}

/** The model names a bullet by its text, and doesn't always copy it exactly: match loosely, but only one bullet. */
function findUnresolvedBullet(markdown: string, ref: string): string {
	const wanted = looseText(ref);
	const candidates = unresolvedBullets(markdown).filter((bullet) => looseText(bullet).startsWith(wanted));
	if (candidates.length !== 1) throw new Error(`No single unresolved Deferred bullet matches: ${ref}`);
	return candidates[0];
}

function unresolvedBullets(markdown: string): string[] {
	const section = markdown.match(/^## Deferred\n([\s\S]*?)(?=^## |(?![\s\S]))/m)?.[1] ?? "";
	return [...section.matchAll(/^- (.+)$/gm)].map((match) => match[1]).filter((bullet) => !bullet.includes("→ resolved as"));
}

function looseText(text: string): string {
	return text.toLowerCase().replace(/\s+/g, " ").trim().replace(/[.;:,]+$/, "");
}
