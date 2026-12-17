import { test } from "node:test";
import assert from "node:assert/strict";
import { recordDeferredPick, recordOpenPick } from "../src/decisions.ts";

const decisions = `# Decisions: greeting
Date: 2026-01-01

## D1: Option style
**Question:** How should options be passed?
**Depends on:** none
**Firmness:** Preference
**Options considered:** Plain arguments; getopts.
**Chosen:** Plain arguments
**Rationale:** One flag.

## D2: Default name
**Question:** What is the default name?
**Depends on:** D1
**Firmness:** Open
**Options considered:** Depends on what the README promises.
**Chosen:** unresolved
**Rationale:** Research must read the README.

## Deferred
- How \`--shout\` combines with a missing name
- Whether options use getopts or manual parsing

## Research Focus Areas
- How does greet.sh handle arguments?
`;

test("a Deferred pick becomes the next D-entry, after the last one", () => {
	const updated = recordDeferredPick(decisions, { bullet: "Whether options use getopts or manual parsing", options: ["getopts: standard", "manual: no dependency"], chosen: "manual: no dependency" });
	const block = updated.slice(updated.indexOf("## D3:"), updated.indexOf("## Deferred"));
	assert.equal(block, `## D3: Whether options use getopts or manual parsing
**Question:** Whether options use getopts or manual parsing
**Depends on:** none
**Firmness:** Preference
**Options considered:** getopts: standard; manual: no dependency
**Chosen:** manual: no dependency
**Rationale:** Picked by the user at the research gate, from research's options.

`);
});

test("a Deferred pick marks its bullet resolved", () => {
	const updated = recordDeferredPick(decisions, { bullet: "Whether options use getopts or manual parsing", options: ["a", "b"], chosen: "a" });
	assert.match(updated, /^- Whether options use getopts or manual parsing → resolved as D3$/m);
	assert.match(updated, /^- How `--shout` combines with a missing name$/m);
});

test("an Open pick settles that entry as a Preference", () => {
	const updated = recordOpenPick(decisions, { id: "D2", chosen: "world" });
	const block = updated.slice(updated.indexOf("## D2:"), updated.indexOf("## Deferred"));
	assert.match(block, /\*\*Firmness:\*\* Preference\n/);
	assert.match(block, /\*\*Chosen:\*\* world\n/);
	assert.match(block, /\*\*Rationale:\*\* Picked by the user at the research gate, from research's options\.\n/);
	assert.match(updated, /## D1: Option style\n[\s\S]*\*\*Chosen:\*\* Plain arguments\n/);
});

test("an Open pick for an entry that isn't Open throws", () => {
	assert.throws(() => recordOpenPick(decisions, { id: "D1", chosen: "x" }), /D1 is not an Open decision/);
});

test("picks containing $ patterns are recorded literally", () => {
	const open = recordOpenPick(decisions, { id: "D2", chosen: "costs $1 ($& off)" });
	assert.match(open, /\*\*Chosen:\*\* costs \$1 \(\$& off\)\n/);
	const deferred = recordDeferredPick(decisions, { bullet: "Whether options use getopts or manual parsing", options: ["a"], chosen: "$1" });
	assert.match(deferred, /\*\*Chosen:\*\* \$1\n/);
});

test("a Deferred ref differing only in whitespace, case or trailing punctuation still finds its bullet", () => {
	const updated = recordDeferredPick(decisions, { bullet: "whether options use  getopts or manual parsing.", options: ["getopts", "manual"], chosen: "manual" });
	assert.match(updated, /^- Whether options use getopts or manual parsing → resolved as D3$/m);
});

test("a Deferred ref that shortens its bullet finds the one bullet it starts", () => {
	const long = decisions.replace("- Whether options use getopts or manual parsing", "- Whether options use getopts or manual parsing. Hard to undo once scripts depend on it.");
	const updated = recordDeferredPick(long, { bullet: "Whether options use getopts or manual parsing", options: ["getopts"], chosen: "getopts" });
	assert.match(updated, /^- Whether options use getopts or manual parsing\. Hard to undo once scripts depend on it\. → resolved as D3$/m);
});

test("a Deferred ref matching no bullet is an error naming the ref", () => {
	assert.throws(() => recordDeferredPick(decisions, { bullet: "Which shell to target", options: ["bash"], chosen: "bash" }), /Which shell to target/);
});
