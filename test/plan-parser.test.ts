import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePlan, tickCheckpoint, tickTask } from "../src/plan-parser.ts";

const PLAN = `# Plan: greeting

**Goal:** Add a flag.

---

## Phase 1: Greeting options

- [x] Task 1.1: Add --shout
  - File: \`greet.sh:1\`, \`test.sh\`
  - Change: prints \`HELLO, ANN\`.
  - Test: bash test.sh

- [ ] Task 1.2: Default name
  - File: \`greet.sh\`
  - Change: prints \`Hello, world\`.
  - Test: bash test.sh && echo ok

- [ ] Phase 1 checkpointed

## Phase 2: Docs

- [ ] Task 2.1: Usage line
  - File: \`README.md\`
  - Change: document flags.
  - Test: grep -q shout README.md

- [x] Phase 2 checkpointed
`;

test("parses phases with their number, name and checkpoint state", () => {
	const phases = parsePlan(PLAN);
	assert.deepEqual(phases.map(({ number, name, checkpointed }) => ({ number, name, checkpointed })), [
		{ number: 1, name: "Greeting options", checkpointed: false },
		{ number: 2, name: "Docs", checkpointed: true },
	]);
});

test("parses each task's id, title, test and done state", () => {
	const [task] = parsePlan(PLAN)[0].tasks;
	assert.deepEqual({ ...task, text: undefined }, {
		id: "1.1",
		title: "Add --shout",
		test: "bash test.sh",
		done: true,
		text: undefined,
	});
});

test("a task's text is its whole checkbox block", () => {
	const task = parsePlan(PLAN)[0].tasks[1];
	assert.equal(task.text, "- [ ] Task 1.2: Default name\n  - File: `greet.sh`\n  - Change: prints `Hello, world`.\n  - Test: bash test.sh && echo ok");
});

test("a task without a Test line is an error", () => {
	assert.throws(() => parsePlan("## Phase 1: A\n\n- [ ] Task 1.1: B\n  - File: `a`\n"), /Task 1.1 has no Test/);
});

test("tickTask ticks only the named task", () => {
	const ticked = tickTask(PLAN, "1.2");
	assert.match(ticked, /- \[x\] Task 1\.2: Default name/);
	assert.match(ticked, /- \[ \] Task 2\.1:/);
});

test("tickCheckpoint ticks the phase's checkpoint line", () => {
	assert.match(tickCheckpoint(PLAN, 1), /- \[x\] Phase 1 checkpointed\n/);
});

test("ticking a line that isn't there is an error", () => {
	assert.throws(() => tickTask(PLAN, "9.9"), /Task 9.9/);
	assert.throws(() => tickCheckpoint(PLAN, 2), /Phase 2 checkpointed/);
});

test("a task's block runs to the next unindented line, across blank lines inside a code fence", () => {
	const plan = "## Phase 1: A\n\n- [ ] Task 1.1: Helper\n  - Change: write\n    ```bash\n    a=1\n\n    b=2\n    ```\n  - Test: bash test.sh\n\n- [ ] Phase 1 checkpointed\n";
	const [task] = parsePlan(plan)[0].tasks;
	assert.equal(task.test, "bash test.sh");
	assert.match(task.text, /a=1\n\n {4}b=2/);
});

test("a Test wrapped in one pair of backticks is unwrapped: bash would run its output as a command", () => {
	const plan = "## Phase 1: A\n\n- [ ] Task 1.1: B\n  - Test: `bash test.sh && [ \"$(bash greet.sh)\" = \"Hi\" ]`\n";
	assert.equal(parsePlan(plan)[0].tasks[0].test, 'bash test.sh && [ "$(bash greet.sh)" = "Hi" ]');
});
