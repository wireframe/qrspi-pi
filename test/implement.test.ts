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

const PHASE_1_TASKS_DONE = PLAN.replace("- [ ] Task 1.2", "- [x] Task 1.2");
const ALL_DONE = PLAN.replaceAll("- [ ]", "- [x]");

const APPROVE = '```json\n{"verdict":"approve","summary":"Clean.","findings":[]}\n```';
const CHANGES = '```json\n{"verdict":"request_changes","summary":"Dup.","findings":[{"severity":"Important","file":"greet.sh","issue":"duplicated"}]}\n```';

function fakePorts(plan: string, failing: string[] = [], reviewerReplies: string[] = []) {
	let current = plan;
	const log: string[] = [];
	const sent: string[] = [];
	const ports: ImplementPorts = {
		readPlan: () => current,
		writePlan: (markdown) => void (current = markdown),
		runReviewer: async (prompt) => (log.push(`reviewer ${prompt}`), { text: reviewerReplies.shift() ?? APPROVE, cost: 0.1 }),
		verify: async (command) => {
			log.push(`verify ${command}`);
			return { code: failing.includes(command) ? 1 : 0, output: "out" };
		},
		session: {
			post: async (content, details) => void log.push(`post ${content.split("\n")[0]} $${details.cost}`),
			send: async (message) => (sent.push(message), log.push(`send ${message.split("\n")[0]}`), "done"),
		},
	};
	return { ports, log, sent, plan: () => current };
}

const SETUP = {
	folder: "docs/plans/x",
	implementerPrompt: "You implement tasks.",
	prBodyPrompt: "Print the PR body.",
	reviewPrompt: (label: string, tasks: string, change: string) => `${label} | ${tasks.split("\n")[0]} | ${change.split("\n")[0]}`,
};

const CHECKPOINT_1 = "send Phase 1: Options passes its Tests and its review. Checkpoint it now with this repository's version control.";
const CHECKPOINT_2 = "send Phase 2: Docs passes its Tests and its review. Checkpoint it now with this repository's version control.";
const UNCOMMITTED = "The uncommitted changes in the working tree, including new untracked files. Use the repository's version control to see them.";
const WHOLE_BRANCH = "Everything this branch changes compared with the main branch, committed or not, including new untracked files. Use the repository's version control to see it.";

test("each phase runs its unfinished tasks, then its review, then its checkpoint; the final review comes before the PR body", async () => {
	const fake = fakePorts(PLAN);
	await runImplement(SETUP, fake.ports);
	assert.deepEqual(fake.log, [
		"send You implement tasks.",
		"verify t12",
		`reviewer Phase 1 | - [x] Task 1.1: Shout | ${UNCOMMITTED}`,
		"post **Phase 1 review:** approve. Clean. $0.1",
		CHECKPOINT_1,
		"send You implement tasks.",
		"verify t21",
		`reviewer Phase 2 | - [x] Task 2.1: Usage | ${UNCOMMITTED}`,
		"post **Phase 2 review:** approve. Clean. $0.1",
		CHECKPOINT_2,
		`reviewer Final | - [x] Task 1.1: Shout | ${WHOLE_BRANCH}`,
		"post **Final review:** approve. Clean. $0.1",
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

test("the checkpoint request asks for one chunk, including changes already in the tree, following the user's conventions", async () => {
	const fake = fakePorts(PLAN);
	await runImplement(SETUP, fake.ports);
	const checkpoint = fake.sent.find((message) => message.startsWith("Phase 1:"))!;
	assert.match(checkpoint, /one chunk/);
	assert.match(checkpoint, /already in the working tree/);
	assert.match(checkpoint, /conventions/);
});

test("a blocked task asks the session for a blocker report, and reviews and checkpoints nothing", async () => {
	const fake = fakePorts(PLAN, ["t12"]);
	await runImplement(SETUP, fake.ports);
	assert.ok(!fake.log.some((line) => /^(reviewer|send Phase)/.test(line)));
	assert.match(fake.log.at(-1)!, /^send Task 1\.2 is blocked/);
	assert.match(fake.plan(), /- \[ \] Task 1\.2/);
});

test("a phase whose tasks are all done, but not checkpointed, resumes at its review", async () => {
	const fake = fakePorts(PHASE_1_TASKS_DONE);
	await runImplement(SETUP, fake.ports);
	assert.match(fake.log[0], /^reviewer Phase 1/);
});

test("with every phase checkpointed it goes straight to the final review and the PR body", async () => {
	const fake = fakePorts(ALL_DONE);
	await runImplement(SETUP, fake.ports);
	assert.deepEqual(fake.log.slice(2), ["send Print the PR body."]);
	assert.equal(fake.sent.at(-1), "Print the PR body.");
});

test("requested changes go to the session uncommitted, and every Test in the phase passes before the next review", async () => {
	const fake = fakePorts(PHASE_1_TASKS_DONE, [], [CHANGES]);
	await runImplement(SETUP, fake.ports);
	const fix = fake.log.indexOf("send A Phase 1 review requested changes:");
	assert.ok(fix > 0, fake.log.join("\n"));
	assert.deepEqual(fake.log.slice(fix + 1, fix + 4), ["verify t11", "verify t12", `reviewer Phase 1 | - [x] Task 1.1: Shout | ${UNCOMMITTED}`]);
	assert.match(fake.sent.find((message) => message.startsWith("A Phase 1 review"))!, /Don't commit/);
	assert.ok(fake.log.indexOf(CHECKPOINT_1) > fix);
});

test("a fix whose Tests stay red gets the failing output back, then stops with a report after three runs", async () => {
	const fake = fakePorts(PHASE_1_TASKS_DONE, [], [CHANGES]);
	let fixing = false;
	const { send } = fake.ports.session;
	fake.ports.session.send = async (message) => ((fixing ||= message.startsWith("A Phase 1 review")), send(message));
	const { verify } = fake.ports;
	fake.ports.verify = async (command) => (fixing ? { code: 1, output: "red" } : verify(command));
	await runImplement(SETUP, fake.ports);
	const sends = fake.log.filter((line) => line.startsWith("send"));
	assert.deepEqual(sends.slice(0, 3), ["send A Phase 1 review requested changes:", "send `t11` failed (run 1 of 3). Its output:", "send `t11` failed (run 2 of 3). Its output:"]);
	assert.match(sends[3], /^send The Phase 1 review's fixes are blocked: `t11` still fails after 3 runs/);
	assert.equal(sends.length, 4);
});

test("a review still requesting changes after three reviews stops with a report, and checkpoints nothing", async () => {
	const fake = fakePorts(PHASE_1_TASKS_DONE, [], [CHANGES, CHANGES, CHANGES]);
	await runImplement(SETUP, fake.ports);
	assert.match(fake.log.at(-1)!, /^send The Phase 1 review still requests changes after 3 reviews/);
	assert.match(fake.sent.at(-1)!, /duplicated/);
	assert.match(fake.plan(), /- \[ \] Phase 1 checkpointed/);
	assert.ok(!fake.log.includes(CHECKPOINT_1));
});

test("an unresolved final review stops before the PR body", async () => {
	const fake = fakePorts(ALL_DONE, [], [CHANGES, CHANGES, CHANGES]);
	await runImplement(SETUP, fake.ports);
	assert.match(fake.log.at(-1)!, /^send The Final review still requests changes after 3 reviews/);
	assert.ok(!fake.log.includes("send Print the PR body."));
});
