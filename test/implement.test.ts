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

- [ ] Phase 1 checkpointed

## Phase 2: Docs

- [ ] Task 2.1: Usage
  - File: \`README.md\`
  - Test: t21

- [ ] Phase 2 checkpointed
`;

const APPROVE = '```json\n{"verdict":"approve","summary":"Clean.","findings":[]}\n```';
const CHANGES = '```json\n{"verdict":"request_changes","summary":"Dup.","findings":[{"severity":"Important","file":"greet.sh","issue":"duplicated"}]}\n```';

function fakePorts(plan: string, failing: string[] = [], reviewerReplies: string[] = []) {
	let current = plan;
	const log: string[] = [];
	const ports: ImplementPorts = {
		readPlan: () => current,
		writePlan: (markdown) => void (current = markdown),
		runReviewer: async (prompt) => (log.push(`reviewer ${prompt}`), { text: reviewerReplies.shift() ?? APPROVE, cost: 0.1 }),
		appendReviews: (text) => void log.push(`reviews.md ${text.split("\n")[0]}`),
		verify: async (command) => {
			log.push(`verify ${command}`);
			return { code: failing.includes(command) ? 1 : 0, output: "out" };
		},
		session: {
			post: async (content, details) => void log.push(`post ${content.split("\n")[0]} $${details.cost}`),
			send: async (message) => (log.push(`send ${message.split("\n")[0]}`), replyTo(message)),
		},
	};
	return { ports, log, plan: () => current };
}

function replyTo(message: string): string {
	const phase = message.match(/^Phase (\d+):/)?.[1];
	if (phase) return `Checkpointed.\nshow phase ${phase}`;
	return message.startsWith("A Phase") ? "Fixed.\nshow fixes" : "done";
}

const SETUP = {
	folder: "docs/plans/x",
	implementerPrompt: "You implement tasks.",
	prBodyPrompt: "Print the PR body.",
	reviewPrompt: (label: string, tasks: string, change: string) => `${label} | ${tasks.split("\n")[0]} | ${change.split("\n").at(-1)}`,
};

const withoutReviews = (log: string[]) => log.filter((line) => !/^(reviewer|post|reviews\.md)/.test(line));
const firstLineOf = (message: string) => message.split("\n")[0];

test("resumes at the first unticked task, ticking each task and asking the session to checkpoint each phase", async () => {
	const fake = fakePorts(PLAN);
	await runImplement(SETUP, fake.ports);
	assert.deepEqual(withoutReviews(fake.log), [
		"send You implement tasks.",
		"verify t12",
		"send Phase 1: Options passes its Tests. Checkpoint it now with this repository's version control.",
		"send You implement tasks.",
		"verify t21",
		"send Phase 2: Docs passes its Tests. Checkpoint it now with this repository's version control.",
		"send Print the PR body.",
	]);
	assert.doesNotMatch(fake.plan(), /- \[ \]/);
});

test("a phase's checkpoint line is ticked before the session checkpoints, so the chunk includes it", async () => {
	const fake = fakePorts(PLAN);
	const ticked: boolean[] = [];
	const send = fake.ports.session.send;
	fake.ports.session.send = async (message) => (message.startsWith("Phase 1:") && ticked.push(/- \[x\] Phase 1 checkpointed/.test(fake.plan())), send(message));
	await runImplement(SETUP, fake.ports);
	assert.deepEqual(ticked, [true]);
});

test("a blocked task asks the session for a blocker report and checkpoints nothing", async () => {
	const fake = fakePorts(PLAN, ["t12"]);
	await runImplement(SETUP, fake.ports);
	assert.ok(!fake.log.some((line) => line.startsWith("send Phase")));
	assert.match(fake.log.at(-1)!, /^send Task 1\.2 is blocked/);
	assert.match(fake.plan(), /- \[ \] Task 1\.2/);
});

test("with every phase checkpointed it goes straight to the final review and the PR body", async () => {
	const fake = fakePorts(PLAN.replaceAll("- [ ]", "- [x]"));
	await runImplement(SETUP, fake.ports);
	assert.deepEqual(withoutReviews(fake.log), ["send Print the PR body."]);
});

test("each phase is reviewed over the change its checkpoint reply names, except the last, which the final review covers against main", async () => {
	const fake = fakePorts(PLAN.replace("- [ ] Task 1.2", "- [x] Task 1.2"));
	await runImplement(SETUP, fake.ports);
	const reviewLines = fake.log.filter((line) => /^(reviewer|post|reviews\.md|send Phase|send Print)/.test(line));
	assert.deepEqual(reviewLines.slice(0, 5), [
		"send Phase 1: Options passes its Tests. Checkpoint it now with this repository's version control.",
		"reviews.md ## Phase 1 review",
		"reviewer Phase 1 | - [x] Task 1.1: Shout | show phase 1",
		"post **Phase 1 review:** approve. Clean. $0.1",
		"reviews.md ### Review 1: approve",
	]);
	assert.deepEqual(reviewLines.slice(5, 7), ["send Phase 2: Docs passes its Tests. Checkpoint it now with this repository's version control.", "reviews.md ## Final review"]);
	assert.match(reviewLines[7], /^reviewer Final \| - \[x\] Task 1\.1: Shout \| .*main branch/);
	assert.equal(reviewLines.at(-1), "send Print the PR body.");
});

test("requested changes go to the session, the phase's Tests run again, and the fix reply names the change to review next", async () => {
	const fake = fakePorts(PLAN.replace("- [ ] Task 1.2", "- [x] Task 1.2"), [], [CHANGES]);
	await runImplement(SETUP, fake.ports);
	const fix = fake.log.findIndex((line) => line.startsWith("send A Phase 1 review"));
	assert.ok(fix > 0, fake.log.join("\n"));
	assert.deepEqual(fake.log.slice(fix + 1, fix + 3), ["verify t11", "verify t12"]);
	assert.ok(fake.log.slice(fix).includes("reviewer Phase 1 | - [x] Task 1.1: Shout | show fixes"));
});

test("review fixes that turn the Tests red stop the run with a blocker report", async () => {
	const fake = fakePorts(PLAN.replace("- [ ] Task 1.2", "- [x] Task 1.2"), [], [CHANGES]);
	const verify = fake.ports.verify;
	let fixed = false;
	fake.ports.verify = async (command) => (fixed ? { code: 1, output: "red" } : verify(command));
	const send = fake.ports.session.send;
	fake.ports.session.send = async (message) => ((fixed ||= message.startsWith("A Phase 1 review")), send(message));
	await runImplement(SETUP, fake.ports);
	assert.match(fake.log.at(-1)!, /^send The Phase 1 review's fixes turned the Tests red/);
	assert.ok(!fake.log.some((line) => line.startsWith("send Phase 2")));
});

test("the PR body request carries the final review's summary", async () => {
	const fake = fakePorts(PLAN.replaceAll("- [ ]", "- [x]"));
	const sent: string[] = [];
	const ports = { ...fake.ports, session: { post: async () => {}, send: async (message: string) => (sent.push(message), "ok") } };
	await runImplement(SETUP, ports);
	assert.equal(sent.at(-1), "Print the PR body.\n\nThe final review: approve. Clean.");
});

test("the checkpoint request asks for one chunk following the user's conventions, and a command for the reviewer", async () => {
	const sent: string[] = [];
	const fake = fakePorts(PLAN);
	const send = fake.ports.session.send;
	fake.ports.session.send = async (message) => (sent.push(message), send(message));
	await runImplement(SETUP, fake.ports);
	const checkpoint = sent.find((message) => firstLineOf(message).startsWith("Phase 1:"))!;
	assert.match(checkpoint, /one chunk/);
	assert.match(checkpoint, /conventions/);
	assert.match(checkpoint, /command that shows exactly this phase's change/);
});
