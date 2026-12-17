import { test } from "node:test";
import assert from "node:assert/strict";
import { endPhase, gateFromToolCall, type PhaseEndPorts } from "../src/phase-end.ts";
import { fakeDialogs } from "./support/fake-dialogs.ts";

const decisions = "## D1: A\n**Firmness:** Open\n**Chosen:** unresolved\n**Rationale:** r\n\n## Deferred\n- Parsing style\n";

function ports(answers: (string | undefined)[], files: Record<string, string> = {}) {
	const sent: { message: string; asCommand: boolean }[] = [];
	const notices: string[] = [];
	const written: Record<string, string> = {};
	const endPorts: PhaseEndPorts = {
		dialogs: fakeDialogs(answers),
		readFile: (path) => files[path],
		writeFile: (path, content) => (written[path] = content),
		send: (message, asCommand) => sent.push({ message, asCommand }),
		notify: (message) => notices.push(message),
	};
	return { endPorts, sent, notices, written };
}

const researchGate = { phase: "research", folder: "docs/plans/x", artifact: "docs/plans/x/research.md", picks: [] };

test("Continue starts the next phase's command on the folder", async () => {
	const { endPorts, sent } = ports(["Continue to /qrspi-structure"]);
	await endPhase(researchGate, endPorts);
	assert.deepEqual(sent, [{ message: "/qrspi-structure docs/plans/x", asCommand: true }]);
});

test("the plan gate continues to implement", async () => {
	const { endPorts, sent } = ports(["Continue to /qrspi-implement"]);
	await endPhase({ ...researchGate, phase: "plan", artifact: "docs/plans/x/plan.md" }, endPorts);
	assert.deepEqual(sent, [{ message: "/qrspi-implement docs/plans/x", asCommand: true }]);
});

test("Revise sends the revision back to the same session as a plain message", async () => {
	const { endPorts, sent } = ports(["Revise…", "Drop phase 3."]);
	await endPhase(researchGate, endPorts);
	assert.equal(sent.length, 1);
	assert.equal(sent[0].asCommand, false);
	assert.match(sent[0].message, /Drop phase 3\.[\s\S]*docs\/plans\/x\/research\.md|docs\/plans\/x\/research\.md[\s\S]*Drop phase 3\./);
});

test("Stop sends nothing and says how to resume", async () => {
	const { endPorts, sent, notices } = ports(["Stop here for now"]);
	await endPhase(researchGate, endPorts);
	assert.deepEqual(sent, []);
	assert.deepEqual(notices, ["Stopped after research. Resume with /qrspi-structure docs/plans/x"]);
});

test("research picks are asked first and recorded in decisions.md", async () => {
	const picks = [
		{ kind: "open" as const, id: "D1", title: "A", options: ["yes", "no"], details: "d" },
		{ kind: "deferred" as const, bullet: "Parsing style", options: ["getopts", "manual"], details: "d" },
	];
	const { endPorts, written, sent } = ports(["yes", "manual", "Continue to /qrspi-structure"], { "docs/plans/x/decisions.md": decisions });
	await endPhase({ ...researchGate, picks }, endPorts);
	assert.match(written["docs/plans/x/decisions.md"], /\*\*Chosen:\*\* yes/);
	assert.match(written["docs/plans/x/decisions.md"], /- Parsing style → resolved as D2/);
	assert.equal(sent[0].message, "/qrspi-structure docs/plans/x");
});

test("a pick that can't be recorded is reported with the choice, and the gate still runs", async () => {
	const picks = [{ kind: "deferred" as const, bullet: "Which shell", options: ["bash", "zsh"], details: "d" }];
	const { endPorts, notices, sent } = ports(["zsh", "Continue to /qrspi-structure"], { "docs/plans/x/decisions.md": decisions });
	await endPhase({ ...researchGate, picks }, endPorts);
	assert.match(notices[0], /Couldn't record[\s\S]*Which shell[\s\S]*zsh/);
	assert.equal(sent[0].message, "/qrspi-structure docs/plans/x");
});

test("picks all left unresolved leave decisions.md untouched", async () => {
	const picks = [{ kind: "deferred" as const, bullet: "Parsing style", options: ["getopts"], details: "d" }];
	const { endPorts, written } = ports(["Leave unresolved", "Stop here for now"], { "docs/plans/x/decisions.md": decisions });
	await endPhase({ ...researchGate, picks }, endPorts);
	assert.deepEqual(written, {});
});

test("a tool call becomes a gate for the artifact's folder", () => {
	const gate = gateFromToolCall({ phase: "research", artifact: "docs/plans/x/research.md", picks: [
		{ kind: "open", ref: "D1", title: "A", options: ["yes"], details: "why" },
		{ kind: "deferred", ref: "Parsing style", title: "Parsing style", options: ["manual"], details: "how" },
	] }, () => true);
	assert.deepEqual(gate, {
		phase: "research",
		folder: "docs/plans/x",
		artifact: "docs/plans/x/research.md",
		picks: [{ kind: "open", id: "D1", title: "A", options: ["yes"], details: "why" }, { kind: "deferred", bullet: "Parsing style", options: ["manual"], details: "how" }],
	});
});

test("a tool call for a missing artifact is refused", () => {
	assert.throws(() => gateFromToolCall({ phase: "plan", artifact: "docs/plans/x/plan.md" }, () => false), /docs\/plans\/x\/plan\.md does not exist: write it before ending the phase/);
});

