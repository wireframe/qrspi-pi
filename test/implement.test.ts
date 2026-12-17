import { test } from "node:test";
import assert from "node:assert/strict";
import { runImplement, type ImplementPorts } from "../src/implement.ts";

const PLAN = `## Phase 1: Options

- [x] Task 1.1: Shout
  - File: \`greet.sh\`
  - Test: t11

- [ ] Task 1.2: Default
  - File: \`greet.sh\`, \`test.sh\`
  - Test: t12

- [ ] Commit Phase 1

## Phase 2: Docs

- [ ] Task 2.1: Usage
  - File: \`README.md\`
  - Test: t21

- [ ] Commit Phase 2
`;

const APPROVE = '```json\n{"verdict":"approve","summary":"Clean.","findings":[]}\n```';

function fakePorts(plan: string, failing: string[] = [], changedByTask: Record<string, string[]> = {}, reviewerReplies: string[] = []) {
	let current = plan;
	let changed: string[] = [];
	let session = 0;
	const log: string[] = [];
	const ports: ImplementPorts = {
		readPlan: () => current,
		writePlan: (markdown) => void (current = markdown),
		changedPaths: async () => changed,
		stage: async (paths) => void log.push(`stage ${paths.join(" ")}`),
		commit: async (message) => void log.push(`commit ${message}`),
		diff: async (range) => `diff ${range}`,
		baseCommit: async () => "base",
		runReviewer: async (prompt) => (log.push(`reviewer ${prompt}`), { text: reviewerReplies.shift() ?? APPROVE, cost: 0.1 }),
		snapshot: async () => "snap",
		restore: async () => void log.push("restore"),
		appendReviews: (text) => void log.push(`reviews.md ${text.split("\n")[0]}`),
		verify: async (command) => {
			log.push(`verify ${command}`);
			return { code: failing.includes(command) ? 1 : 0, output: "out" };
		},
		startSession: async (run) => {
			const id = ++session;
			log.push(`session ${id}`);
			await run({
				post: async (content, details) => void log.push(`post(${id}) ${content.split("\n")[0]} $${details.cost}`),
				send: async (message) => {
					log.push(`send(${id}) ${message.split("\n")[0]}`);
					const task = message.match(/Task (\d+\.\d+):/)?.[1];
					if (task) changed = [...changed, ...(changedByTask[task] ?? [])];
					return "done";
				},
			});
		},
	};
	return { ports, log, plan: () => current };
}

const SETUP = {
	folder: "docs/plans/x",
	implementerPrompt: "You implement tasks.",
	prBodyPrompt: "Print the PR body.",
	reviewPrompt: (label: string, tasks: string, diff: string) => `${label} | ${tasks.split("\n")[0]} | ${diff}`,
};

const isReviewLine = (line: string, next: string | undefined) => /^(reviewer|post|reviews\.md|commit .*review)/.test(line) || (line.startsWith("stage") && /^commit .*review/.test(next ?? ""));
const withoutReviews = (log: string[]) => log.filter((line, index) => !isReviewLine(line, log[index + 1]));

test("resumes at the first unticked task, ticking, staging and committing each phase in its own session", async () => {
	const fake = fakePorts(PLAN, [], { "1.2": ["greet.sh", "notes.tmp"], "2.1": ["README.md"] });
	await runImplement(SETUP, fake.ports);
	assert.deepEqual(withoutReviews(fake.log), [
		"session 1",
		"send(1) You implement tasks.",
		"verify t12",
		"stage greet.sh test.sh notes.tmp",
		"stage docs/plans/x",
		"commit Phase 1: Options",
		"session 2",
		"send(2) You implement tasks.",
		"verify t21",
		"stage README.md",
		"stage docs/plans/x",
		"commit Phase 2: Docs",
		"send(2) Print the PR body.",
	]);
	assert.doesNotMatch(fake.plan(), /- \[ \]/);
});

test("paths that were already changed before a task aren't staged with it unless it lists them", async () => {
	const fake = fakePorts(PLAN, [], { "1.2": ["user-notes.md"] });
	await runImplement(SETUP, fake.ports);
	assert.ok(fake.log.includes("stage greet.sh test.sh user-notes.md"));
	assert.ok(fake.log.includes("stage README.md"));
});

test("a blocked task asks the session for a blocker report and commits nothing", async () => {
	const fake = fakePorts(PLAN, ["t12"]);
	await runImplement(SETUP, fake.ports);
	assert.ok(!fake.log.some((line) => line.startsWith("commit")));
	assert.match(fake.log.at(-1)!, /^send\(1\) Task 1\.2 is blocked/);
	assert.match(fake.plan(), /- \[ \] Task 1\.2/);
});

test("with every phase committed it goes straight to the PR body in a fresh session", async () => {
	const fake = fakePorts(PLAN.replaceAll("- [ ]", "- [x]"));
	await runImplement(SETUP, fake.ports);
	assert.deepEqual(withoutReviews(fake.log), ["session 1", "send(1) Print the PR body.\n\nThe final review: Clean."].map((line) => line.split("\n")[0]));
});

test("each phase commit is reviewed over its own commit, except the last, which the final review covers", async () => {
	const fake = fakePorts(PLAN.replace("- [ ] Task 1.2", "- [x] Task 1.2"));
	await runImplement(SETUP, fake.ports);
	const reviewLines = fake.log.filter((line) => /^(reviewer|post|reviews\.md|commit|send\(\d\) Print)/.test(line));
	assert.deepEqual(reviewLines, [
		"commit Phase 1: Options",
		"reviews.md ## Phase 1 review",
		"reviewer Phase 1 | - [x] Task 1.1: Shout | diff HEAD~1..HEAD",
		"post(1) **Phase 1 review:** approve. Clean. $0.1",
		"reviews.md ### Review 1: approve",
		"commit Phase 1 review",
		"commit Phase 2: Docs",
		"reviews.md ## Final review",
		"reviewer Final | - [x] Task 1.1: Shout | diff base..HEAD",
		"post(2) **Final review:** approve. Clean. $0.1",
		"reviews.md ### Review 1: approve",
		"commit Final review",
		"send(2) Print the PR body.",
	]);
});

test("requested changes go to the phase session with the phase's Tests, which must pass again", async () => {
	const changes = '```json\n{"verdict":"request_changes","summary":"Dup.","findings":[{"severity":"Important","file":"greet.sh","issue":"duplicated"}]}\n```';
	const fake = fakePorts(PLAN.replace("- [ ] Task 1.2", "- [x] Task 1.2"), [], {}, [changes]);
	await runImplement(SETUP, fake.ports);
	const fix = fake.log.find((line) => line.startsWith("send(1) A Phase 1 review"));
	assert.ok(fix, fake.log.join("\n"));
	assert.deepEqual(fake.log.slice(fake.log.indexOf(fix) + 1, fake.log.indexOf(fix) + 3), ["verify t11", "verify t12"]);
});

test("the PR body request carries the final review's summary", async () => {
	const fake = fakePorts(PLAN.replaceAll("- [ ]", "- [x]"));
	const sent: string[] = [];
	const ports = { ...fake.ports, startSession: (run: Parameters<typeof fake.ports.startSession>[0]) => run({ post: async () => {}, send: async (message: string) => (sent.push(message), "ok") }) };
	await runImplement(SETUP, ports);
	assert.equal(sent.at(-1), "Print the PR body.\n\nThe final review: approve. Clean.");
});
