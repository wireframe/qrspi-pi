import { test } from "node:test";
import assert from "node:assert/strict";
import { createLineSplitter } from "../../src/evals/jsonl.ts";

function collect() {
	const records: unknown[] = [];
	return { records, push: createLineSplitter((record) => records.push(record)) };
}

test("parses one record per LF-terminated line", () => {
	const { records, push } = collect();
	push('{"a":1}\n{"b":2}\n');
	assert.deepEqual(records, [{ a: 1 }, { b: 2 }]);
});

test("buffers a record split across chunks", () => {
	const { records, push } = collect();
	push('{"a":');
	push('1}\n');
	assert.deepEqual(records, [{ a: 1 }]);
});

test("strips a trailing carriage return", () => {
	const { records, push } = collect();
	push('{"a":1}\r\n');
	assert.deepEqual(records, [{ a: 1 }]);
});

test("keeps U+2028 inside a JSON string as part of one record", () => {
	const { records, push } = collect();
	push('{"text":"one\u2028two"}\n');
	assert.deepEqual(records, [{ text: "one\u2028two" }]);
});

test("skips blank lines", () => {
	const { records, push } = collect();
	push('\n{"a":1}\n\n');
	assert.deepEqual(records, [{ a: 1 }]);
});
