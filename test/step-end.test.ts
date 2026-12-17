import { test } from "node:test";
import assert from "node:assert/strict";
import { endStep, gateFromToolCall, type StepEndPorts } from "../src/step-end.ts";
import { fakeDialogs } from "./support/fake-dialogs.ts";

const decisions = "## D1: A\n**Firmness:** Open\n**Chosen:** unresolved\n**Rationale:** r\n\n## Deferred\n- Parsing style\n";

function ports(answers: (string | undefined)[], files: Record<string, string> = {}) {
	const sent: { message: string; asCommand: boolean }[] = [];
	const notices: string[] = [];
	const shown: string[] = [];
	const written: Record<string, string> = {};
	const endPorts: StepEndPorts = {
		dialogs: fakeDialogs(answers),
		readFile: (path) => files[path],
		writeFile: (path, content) => (written[path] = content),
		send: (message, asCommand) => sent.push({ message, asCommand }),
		notify: (message) => notices.push(message),
		show: (markdown) => shown.push(markdown),
	};
	return { endPorts, sent, notices, shown, written };
}

const researchGate = { step: "research", folder: "docs/plans/x", artifact: "docs/plans/x/research.md", picks: [] };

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

test("research picks are asked first and recorded in decisions.md", async () => {
	const picks = [
		{ kind: "open" as const, id: "D1", title: "A", options: ["yes", "no"], details: "d" },
		{ kind: "deferred" as const, bullet: "Parsing style", options: ["getopts", "manual"], details: "d" },
	];
	const { endPorts, written, sent } = ports(["yes", "manual", "Continue to /qrspi-structure"], { "docs/plans/x/decisions.md": decisions });
	await endStep({ ...researchGate, picks }, endPorts);
	assert.match(written["docs/plans/x/decisions.md"], /\*\*Chosen:\*\* yes/);
	assert.match(written["docs/plans/x/decisions.md"], /- Parsing style → resolved as D2/);
	assert.equal(sent[0].message, "/qrspi-structure docs/plans/x");
});

test("a pick that can't be recorded is reported with the choice, and the gate still runs", async () => {
	const picks = [{ kind: "deferred" as const, bullet: "Which shell", options: ["bash", "zsh"], details: "d" }];
	const { endPorts, notices, sent } = ports(["zsh", "Continue to /qrspi-structure"], { "docs/plans/x/decisions.md": decisions });
	await endStep({ ...researchGate, picks }, endPorts);
	assert.match(notices[0], /Couldn't record[\s\S]*Which shell[\s\S]*zsh/);
	assert.equal(sent[0].message, "/qrspi-structure docs/plans/x");
});

test("picks all left unresolved leave decisions.md untouched", async () => {
	const picks = [{ kind: "deferred" as const, bullet: "Parsing style", options: ["getopts"], details: "d" }];
	const { endPorts, written } = ports(["Leave unresolved", "Stop here for now"], { "docs/plans/x/decisions.md": decisions });
	await endStep({ ...researchGate, picks }, endPorts);
	assert.deepEqual(written, {});
});

test("a tool call becomes a gate for the artifact's folder", () => {
	const gate = gateFromToolCall({ step: "research", artifact: "docs/plans/x/research.md", picks: [
		{ kind: "open", ref: "D1", title: "A", options: ["yes"], details: "why" },
		{ kind: "deferred", ref: "Parsing style", title: "Parsing style", options: ["manual"], details: "how" },
	] }, () => true);
	assert.deepEqual(gate, {
		step: "research",
		folder: "docs/plans/x",
		artifact: "docs/plans/x/research.md",
		picks: [{ kind: "open", id: "D1", title: "A", options: ["yes"], details: "why" }, { kind: "deferred", bullet: "Parsing style", options: ["manual"], details: "how" }],
	});
});

test("a tool call for a missing artifact is refused", () => {
	assert.throws(() => gateFromToolCall({ step: "plan", artifact: "docs/plans/x/plan.md" }, () => false), /docs\/plans\/x\/plan\.md does not exist: write it before ending the step/);
});

