import { test } from "node:test";
import assert from "node:assert/strict";
import { RpcSession, type ChildPort } from "../../src/evals/rpc-session.ts";

type Command = { id?: string; type: string; [key: string]: unknown };

class FakeChild implements ChildPort {
	written: Record<string, unknown>[] = [];
	ended = false;
	killed = false;
	private stdoutListener: (chunk: string) => void = () => {};
	private exitListener: (code: number | null) => void = () => {};
	private readonly onCommand: (command: Command, child: FakeChild) => void;

	constructor(onCommand: (command: Command, child: FakeChild) => void) {
		this.onCommand = onCommand;
	}

	write(line: string) {
		const record = JSON.parse(line);
		this.written.push(record);
		if (record.type !== "extension_ui_response") this.onCommand(record, this);
	}
	end() {
		this.ended = true;
		this.exitListener(0);
	}
	kill() {
		this.killed = true;
	}
	onStdout(listener: (chunk: string) => void) {
		this.stdoutListener = listener;
	}
	onExit(listener: (code: number | null) => void) {
		this.exitListener = listener;
	}
	stderr() {
		return "boom on stderr";
	}
	emit(record: object) {
		queueMicrotask(() => this.stdoutListener(`${JSON.stringify(record)}\n`));
	}
	exit(code: number) {
		queueMicrotask(() => this.exitListener(code));
	}
	respond(command: Command, data: unknown = {}) {
		this.emit({ id: command.id, type: "response", command: command.type, success: true, data });
	}
}

function startSession(onCommand: (command: Command, child: FakeChild) => void, graceMs = 20) {
	let child: FakeChild | undefined;
	let spawned: { command: string; args: string[]; cwd: string } | undefined;
	const session = new RpcSession((command, args, options) => {
		spawned = { command, args, cwd: options.cwd };
		child = new FakeChild(onCommand);
		return child;
	}, { graceMs });
	session.start({ cwd: "/tmp/work", extensionPath: "/repo/extensions/index.ts" });
	return { session, child: () => child!, spawned: () => spawned! };
}

test("starts pi in RPC mode with the extension in the given directory", () => {
	const { spawned } = startSession(() => {});
	assert.deepEqual(spawned(), {
		command: "pi",
		args: ["--mode", "rpc", "--no-session", "-e", "/repo/extensions/index.ts"],
		cwd: "/tmp/work",
	});
});

test("a started prompt resolves with the run's events once agent_settled arrives", async () => {
	const { session } = startSession((command, child) => {
		child.respond(command, { disposition: "started" });
		child.emit({ type: "agent_start" });
		child.emit({ type: "tool_execution_start", toolName: "write", args: {} });
		child.emit({ type: "agent_settled" });
	});
	const events = await session.prompt("hello", 1000);
	assert.deepEqual(events.map((event) => event.type), ["agent_start", "tool_execution_start", "agent_settled"]);
});

test("a handled prompt with no run resolves after the grace period", async () => {
	const { session } = startSession((command, child) => child.respond(command, { disposition: "handled" }));
	assert.deepEqual(await session.prompt("/qrspi-question", 1000), []);
});

test("a handled prompt that starts a run waits for agent_settled", async () => {
	const { session } = startSession((command, child) => {
		child.respond(command, { disposition: "handled" });
		child.emit({ type: "agent_start" });
		setTimeout(() => child.emit({ type: "agent_settled" }), 40);
	}, 10);
	const events = await session.prompt("/qrspi-question topic", 1000);
	assert.equal(events.at(-1)?.type, "agent_settled");
});

test("a run that chains into another after settling is collected until the last one settles", async () => {
	const { session } = startSession((command, child) => {
		child.respond(command, { disposition: "handled" });
		child.emit({ type: "agent_start" });
		child.emit({ type: "agent_settled" });
		setTimeout(() => {
			child.emit({ type: "agent_start" });
			child.emit({ type: "agent_settled" });
		}, 5);
	}, 30);
	const events = await session.prompt("/qrspi-question topic", 1000);
	assert.deepEqual(events.map((event) => event.type), ["agent_start", "agent_settled", "agent_start", "agent_settled"]);
});

test("a run isn't quiet while an extension status is set, however long the silence", async () => {
	const { session } = startSession((command, child) => {
		child.respond(command, { disposition: "handled" });
		child.emit({ type: "agent_start" });
		child.emit({ type: "agent_settled" });
		child.emit({ type: "extension_ui_request", id: "s1", method: "setStatus", statusKey: "qrspi", statusText: "Reviewing Phase 1" });
		setTimeout(() => child.emit({ type: "extension_ui_request", id: "s2", method: "setStatus", statusKey: "qrspi" }), 60);
	}, 10);
	const events = await session.prompt("/qrspi-implement x", 1000);
	assert.equal(events.at(-1)?.id, "s2");
});

test("answers dialogs with the handler's answer under the request id", async () => {
	const { session, child } = startSession((command, fake) => {
		fake.respond(command, { disposition: "started" });
		fake.emit({ type: "extension_ui_request", id: "ui-1", method: "select", title: "Pick", options: ["A", "B"] });
		fake.emit({ type: "agent_settled" });
	});
	session.onUiRequest((request) => ({ value: request.options![1] }));
	await session.prompt("go", 1000);
	assert.deepEqual(child().written.at(-1), { type: "extension_ui_response", id: "ui-1", value: "B" });
});

test("each dialog answer is recorded in the run's events", async () => {
	const { session } = startSession((command, fake) => {
		fake.respond(command, { disposition: "started" });
		fake.emit({ type: "extension_ui_request", id: "ui-1", method: "select", title: "Pick", options: ["A", "B"] });
		fake.emit({ type: "agent_settled" });
	});
	session.onUiRequest(() => ({ value: "B" }));
	const events = await session.prompt("go", 1000);
	assert.deepEqual(events.find((event) => event.type === "dialog_answer"), { type: "dialog_answer", title: "Pick", answer: { value: "B" } });
});

test("cancels dialogs nobody handles and records a harness error", async () => {
	const { session, child } = startSession((command, fake) => {
		fake.respond(command, { disposition: "started" });
		fake.emit({ type: "extension_ui_request", id: "ui-2", method: "confirm", title: "Sure?" });
		fake.emit({ type: "agent_settled" });
	});
	await session.prompt("go", 1000);
	assert.deepEqual(child().written.at(-1), { type: "extension_ui_response", id: "ui-2", cancelled: true });
	assert.match(session.harnessErrors[0], /Sure\?/);
});

test("ignores fire-and-forget UI records", async () => {
	const { session, child } = startSession((command, fake) => {
		fake.respond(command, { disposition: "started" });
		fake.emit({ type: "extension_ui_request", id: "ui-3", method: "notify", message: "hi" });
		fake.emit({ type: "agent_settled" });
	});
	await session.prompt("go", 1000);
	assert.equal(child().written.filter((record) => record.type === "extension_ui_response").length, 0);
	assert.deepEqual(session.harnessErrors, []);
});

test("returns session state", async () => {
	const { session } = startSession((command, child) => child.respond(command, { model: { provider: "anthropic", id: "m" } }));
	assert.deepEqual(await session.state(), { model: { provider: "anthropic", id: "m" } });
});

test("rejects a failed command with its error", async () => {
	const { session } = startSession((command, child) =>
		child.emit({ id: command.id, type: "response", command: command.type, success: false, error: "nope" }),
	);
	await assert.rejects(session.state(), /nope/);
});

test("rejects a run that outlives its timeout", async () => {
	const { session } = startSession((command, child) => child.respond(command, { disposition: "started" }));
	await assert.rejects(session.prompt("go", 30), /timed out/);
});

test("a timed-out run's error carries the events seen so far", async () => {
	const { session } = startSession((command, child) => {
		child.respond(command, { disposition: "started" });
		child.emit({ type: "agent_start" });
	});
	const error = await session.prompt("go", 30).catch((caught) => caught);
	assert.deepEqual(error.events.map((event: { type: string }) => event.type), ["agent_start"]);
});

test("rejects a run when pi exits, with its stderr", async () => {
	const { session } = startSession((command, child) => {
		child.respond(command, { disposition: "started" });
		child.exit(1);
	});
	await assert.rejects(session.prompt("go", 1000), /boom on stderr/);
});

test("stop closes stdin", async () => {
	const { session, child } = startSession(() => {});
	await session.stop();
	assert.equal(child().ended, true);
});
