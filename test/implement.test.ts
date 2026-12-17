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

function fakePorts(plan: string, failing: string[] = [], changedByTask: Record<string, string[]> = {}) {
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
		verify: async (command) => {
			log.push(`verify ${command}`);
			return { code: failing.includes(command) ? 1 : 0, output: "out" };
		},
		startSession: async (run) => {
			const id = ++session;
			log.push(`session ${id}`);
			await run({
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

const SETUP = { folder: "docs/plans/x", implementerPrompt: "You implement tasks.", prBodyPrompt: "Print the PR body." };

test("resumes at the first unticked task, ticking, staging and committing each phase in its own session", async () => {
	const fake = fakePorts(PLAN, [], { "1.2": ["greet.sh", "notes.tmp"], "2.1": ["README.md"] });
	await runImplement(SETUP, fake.ports);
	assert.deepEqual(fake.log, [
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
	assert.deepEqual(fake.log, ["session 1", "send(1) Print the PR body."]);
});
