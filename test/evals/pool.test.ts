import { test } from "node:test";
import assert from "node:assert/strict";
import { runPool } from "../../src/evals/pool.ts";

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test("runs at most `limit` tasks at once", async () => {
	let running = 0;
	let peak = 0;
	const task = async () => {
		peak = Math.max(peak, ++running);
		await delay(5);
		running--;
	};
	await runPool(Array.from({ length: 7 }, () => task), 3);
	assert.equal(peak, 3);
});

test("returns results in task order, whatever order they finish in", async () => {
	const results = await runPool([async () => (await delay(15), "a"), async () => "b", async () => (await delay(5), "c")], 3);
	assert.deepEqual(results, ["a", "b", "c"]);
});
