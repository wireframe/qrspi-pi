import { test } from "node:test";
import assert from "node:assert/strict";
import { endStep, gateFromToolCall, type StepEndPorts } from "../src/step-end.ts";
import { fakeDialogs } from "./support/fake-dialogs.ts";

function ports(answers: (string | undefined)[], files: Record<string, string> = {}) {
	const sent: { message: string; asCommand: boolean }[] = [];
	const notices: string[] = [];
	const shown: string[] = [];
	const endPorts: StepEndPorts = {
		dialogs: fakeDialogs(answers),
		readFile: (path) => files[path],
		send: (message, asCommand) => sent.push({ message, asCommand }),
		notify: (message) => notices.push(message),
		show: (markdown) => shown.push(markdown),
	};
	return { endPorts, sent, notices, shown };
}

const researchGate = { step: "research", folder: "docs/plans/x", artifact: "docs/plans/x/research.md" };

test("Continue starts the next step's command on the folder", async () => {
	const { endPorts, sent } = ports(["Continue to /qrspi-structure"]);
	await endStep(researchGate, endPorts);
	assert.deepEqual(sent, [{ message: "/qrspi-structure docs/plans/x", asCommand: true }]);
});

test("the plan gate continues to implement", async () => {
	const { endPorts, sent } = ports(["Continue to /qrspi-implement"]);
	await endStep({ ...researchGate, step: "plan", artifact: "docs/plans/x/plan.md" }, endPorts);
	assert.deepEqual(sent, [{ message: "/qrspi-implement docs/plans/x", asCommand: true }]);
});

test("Revise sends the revision back to the same session as a plain message", async () => {
	const { endPorts, sent } = ports(["Revise…", "Drop phase 3."]);
	await endStep(researchGate, endPorts);
	assert.equal(sent.length, 1);
	assert.equal(sent[0].asCommand, false);
	assert.match(sent[0].message, /Drop phase 3\.[\s\S]*docs\/plans\/x\/research\.md|docs\/plans\/x\/research\.md[\s\S]*Drop phase 3\./);
});

test("Stop sends nothing and says how to resume", async () => {
	const { endPorts, sent, notices } = ports(["Stop here for now"]);
	await endStep(researchGate, endPorts);
	assert.deepEqual(sent, []);
	assert.deepEqual(notices, ["Stopped after research. Resume with /qrspi-structure docs/plans/x"]);
});

test("question's and structure's artifacts are shown in full before the gate", async () => {
	for (const [step, file] of [["question", "decisions.md"], ["structure", "structure.md"]]) {
		const { endPorts, shown } = ports(["Stop here for now"], { [`docs/plans/x/${file}`]: `# ${file}` });
		await endStep({ ...researchGate, step, artifact: `docs/plans/x/${file}` }, endPorts);
		assert.deepEqual(shown, [`# ${file}`]);
	}
});

test("research's and plan's artifacts are not shown: their steps print an outline", async () => {
	for (const [step, file] of [["research", "research.md"], ["plan", "plan.md"]]) {
		const { endPorts, shown } = ports(["Stop here for now"], { [`docs/plans/x/${file}`]: `# ${file}` });
		await endStep({ ...researchGate, step, artifact: `docs/plans/x/${file}` }, endPorts);
		assert.deepEqual(shown, []);
	}
});

test("a tool call becomes a gate for the artifact's folder", () => {
	const gate = gateFromToolCall({ step: "research", artifact: "docs/plans/x/research.md" }, () => true);
	assert.deepEqual(gate, { step: "research", folder: "docs/plans/x", artifact: "docs/plans/x/research.md" });
});

test("a tool call for a missing artifact is refused", () => {
	assert.throws(() => gateFromToolCall({ step: "plan", artifact: "docs/plans/x/plan.md" }, () => false), /docs\/plans\/x\/plan\.md does not exist: write it before ending the step/);
});

