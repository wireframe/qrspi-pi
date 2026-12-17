/** Reads plan.md's phases and task checkboxes, and ticks them as implement makes progress. */

export type PlanTask = { id: string; title: string; text: string; files: string[]; test: string; done: boolean };
export type PlanPhase = { number: number; name: string; tasks: PlanTask[]; committed: boolean };

const PHASE_HEADING = /^## Phase (\d+): (.+)$/gm;
const TASK_BLOCK = /^- \[( |x)\] Task (\d+\.\d+): (.+)\n(?:(?: .*|)(?:\n|$))*/gm;

export function parsePlan(markdown: string): PlanPhase[] {
	return phaseSections(markdown).map(({ number, name, body }) => ({
		number,
		name,
		tasks: [...body.matchAll(TASK_BLOCK)].map(parseTask),
		committed: new RegExp(`^- \\[x\\] Commit Phase ${number}\\b`, "m").test(body),
	}));
}

export function tickTask(markdown: string, id: string): string {
	return tickLine(markdown, `Task ${id}:`);
}

export function tickCommit(markdown: string, phaseNumber: number): string {
	return tickLine(markdown, `Commit Phase ${phaseNumber}`);
}

function phaseSections(markdown: string): { number: number; name: string; body: string }[] {
	const headings = [...markdown.matchAll(PHASE_HEADING)];
	return headings.map((heading, index) => ({
		number: Number(heading[1]),
		name: heading[2].trim(),
		body: markdown.slice(heading.index! + heading[0].length, headings[index + 1]?.index ?? markdown.length),
	}));
}

function parseTask(match: RegExpMatchArray): PlanTask {
	const [block, mark, id, title] = match;
	const text = block.trimEnd();
	return { id, title: title.trim(), text, files: filesOf(text), test: testOf(id, text), done: mark === "x" };
}

function filesOf(text: string): string[] {
	const line = text.match(/^ +- File: (.+)$/m)?.[1] ?? "";
	return [...line.matchAll(/`([^`]+)`/g)].map((match) => match[1].replace(/:\d+(-\d+)?$/, ""));
}

function testOf(id: string, text: string): string {
	const test = text.match(/^ +- Test: (.+)$/m)?.[1].trim();
	if (!test) throw new Error(`Task ${id} has no Test line`);
	return test.match(/^`([^`]+)`$/)?.[1] ?? test;
}

function tickLine(markdown: string, label: string): string {
	const pattern = new RegExp(`^- \\[ \\] ${escapeRegExp(label)}`, "m");
	if (!pattern.test(markdown)) throw new Error(`No unticked "${label}" line in plan.md`);
	return markdown.replace(pattern, `- [x] ${label}`);
}

function escapeRegExp(text: string): string {
	return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
