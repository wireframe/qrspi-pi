# Decisions: pi-native qrspi initial buildout
Date: 2026-12-17

> Simulated run. The user asked for a new repo and delegated the interview ("simulate the qrspi workflow"), so every decision not stated by the user is the agent's recommendation, recorded as **Preference** per qrspi's delegation rule. Confirm or revise before building.

## D1: Repository and harness
**Question:** Where does the pi version live, and does it keep Claude Code compatibility?
**Depends on:** none
**Firmness:** Firm
**Options considered:**
- **New repo, pi only:** a separate `pi-qrspi` repo that targets pi alone. Research reads pi's extension and SDK docs and nothing about Claude Code. Cost: the method text forks from `wireframe/qrspi` and the two can drift.
- **Same repo, both harnesses:** one repo with shared method prompts and per-harness adapters. Research must also cover how to keep one prompt source valid for both. Cost: every change is tested twice, and the pi side can't move control flow into code without the Claude side keeping its prose copy.
**Chosen:** New repo, pi only
**Rationale:** Stated by the user ("create a new repo for the pi version to test this new approach").

## D2: Purpose of the buildout
**Question:** Is this buildout an experiment to test the code-orchestrated approach, or a production replacement for qrspi? Research scope and the bar for polish depend on the answer.
**Depends on:** D1
**Firmness:** Preference
**Options considered:**
- **Experiment (Recommended):** build enough to test the hypotheses from the cruft review: code owns control flow, gates and verification; a qrspi-shaped question tool beats `AskUserQuestion`. Research focuses on the pi APIs those hypotheses need. Cost: rough edges (no publishing, no eval harness) remain after it ships.
- **Production replacement:** feature parity with qrspi 0.7.1, including evals and distribution. Research also covers publishing and an RPC eval harness. Cost: several times the work before learning whether the approach is better.
**Chosen:** Experiment
**Rationale:** Matches the user's "test this new approach". Would change if the experiment succeeds and the user wants to retire the Claude Code version.

## D3: Scope of the initial buildout
**Question:** Which parts of the workflow does the first buildout cover? Research will cover only the phases in scope.
**Depends on:** D2
**Firmness:** Preference
**Options considered:**
- **All five phases, end to end (Recommended):** question through implement, with gates and reviews. Research covers commands, dialogs, sessions, child sessions and git. Cost: the largest first build; implement alone is about half of it.
- **Phases 1–4 plus gates:** the question tool, gates and fresh session per phase; implement waits. Research skips child sessions and model switching. Cost: the biggest hypothesis (code-orchestrated implement, which drove 84% Opus spend in the Claude version) stays untested.
- **Question tool and gates only:** the smallest slice. Cost: tests only the cheapest hypothesis.
**Chosen:** All five phases, end to end
**Rationale:** The implement loop is where the cruft review predicted the largest win, so an experiment without it answers the wrong question. Would narrow to phases 1–4 if research finds in-process child sessions or mid-session model switching unworkable.

## D4: Where it must run
**Question:** Which pi front ends must the workflow work in? Research will read the RPC extension-UI limits if bb is in scope.
**Depends on:** none
**Firmness:** Preference
**Options considered:**
- **bb and the terminal TUI (Recommended):** use only dialogs that work in both (`select`, `confirm`, `input`, `editor`). Research reads the RPC extension-UI protocol. Cost: no custom TUI widgets such as tabbed question forms.
- **Terminal TUI only:** custom components allowed. Cost: the workflow breaks in bb, where this user works.
- **bb only:** same dialog limits as the first option, but terminal behavior goes untested.
**Chosen:** bb and the terminal TUI
**Rationale:** The user runs pi inside bb; the TUI costs nothing extra under the same dialog subset.

## D5: Relationship to the original qrspi
**Question:** Does the pi version copy qrspi's method text and diverge, or stay in sync with it?
**Depends on:** D1
**Firmness:** Preference
**Options considered:**
- **Fork and diverge (Recommended):** copy the method sections of `commands/*.md`, `agents/*.md` and `skills/code-review/SKILL.md` once, then edit freely. Research only identifies which text is method and which is control flow. Cost: later improvements to qrspi's method must be ported by hand.
- **Keep in sync:** pull method text from `wireframe/qrspi` (submodule or copy script). Research also covers a sync mechanism. Cost: forbids rewording the method for pi, which the question-tool change needs.
**Chosen:** Fork and diverge
**Rationale:** D1 already separates the repos; syncing would re-couple them. Would change if both versions stay in active use past the experiment.

## D6: Success criteria
**Question:** What result counts as "the approach works"? Research will look at the existing fixtures and comparison numbers this is measured against.
**Depends on:** D2, D3
**Firmness:** Preference
**Options considered:**
- **Fixture runs plus a cost and time record (Recommended):** `/qrspi-implement` completes qrspi's `implement-dispatch` greeting fixture, the `implement-escalation` fixture ends in a reported blocker, and one run's cost and wall time is recorded next to qrspi's [comparison.md](https://github.com/wireframe/qrspi/blob/main/docs/plans/2026-11-01-implement-model-selection/comparison.md). Cost: the greeting plan is tiny, so savings are only indicative.
- **Works end to end only:** one manual run from question to implement. Cost: no evidence about cost or time, which was the point of the cruft review.
- **Full replay:** replay the 15-task `qrspi-gate-revisions` plan as in comparison.md. Cost: about $10 and 20 minutes per run, and it needs reviews at full strength.
**Chosen:** Fixture runs plus a cost and time record
**Rationale:** Cheap, repeatable, and directly comparable to the existing fixtures. Would escalate to a full replay if the fixture numbers look promising.

## D7: Model cost posture
**Question:** Should cheaper models do per-task work with stronger models only at review seams, or should everything run on the session model? Research will look at how pi selects models per session.
**Depends on:** D3
**Firmness:** Preference
**Options considered:**
- **Cheap per task, strong at seams (Recommended):** carries over qrspi's model-selection D2: task work on a mid-tier model, escalation and final review on the top tier. Cost: per-task misses rely on the phase review to catch them.
- **Session model everywhere:** simplest, no model plumbing. Cost: gives up the savings the experiment is meant to measure.
**Chosen:** Cheap per task, strong at seams
**Rationale:** Keeps the experiment comparable with qrspi's comparison run. Would change if pi can't switch models within a session.

> D8–D19 record the picks for research's Deferred Decisions. The agent made them on the user's behalf as part of the simulation; each is a Preference to confirm.

## D8: Phase entry points
**Question:** How are phase commands registered and their prompt text loaded? (Deferred; options in [research.md](research.md#deferred-decisions-must-be-resolved-before-structure))
**Depends on:** D1
**Firmness:** Preference
**Options considered:** Extension commands reading `prompts/<phase>.md`; prompt templates; skills.
**Chosen:** Extension commands `/qrspi-<phase>` that check the prerequisite artifact in code, read `prompts/<phase>.md` from the package and send the expanded prompt.
**Rationale:** The only option that moves hard gates and chaining into code. Would change if command dispatch from `sendUserMessage` proves unreliable.

## D9: Phase completion and the gate
**Question:** How does a phase signal it finished, and how does the gate run?
**Depends on:** D8
**Firmness:** Preference
**Options considered:** `qrspi_phase_done` tool plus gate on `agent_settled`; artifact polling on `agent_settled`; gate in prose.
**Chosen:** The phase prompt ends with a `qrspi_phase_done` tool call (`terminate: true`); the extension runs Continue/Revise/Stop on `agent_settled`. Continue dispatches `/qrspi-<next>` with `expandPromptTemplates: true`, because only command handlers can start a session.
**Rationale:** An explicit signal, with the gate fully in code. Would change if the model skips the tool often enough to need a fallback.

## D10: Session per phase
**Question:** Does Continue start a fresh session for the next phase?
**Depends on:** D9
**Firmness:** Preference
**Options considered:** Fresh session per phase; one session for all phases.
**Chosen:** Fresh session per phase, with `parentSession` linking the chain and the artifacts as the only hand-off.
**Rationale:** The artifacts were designed as hand-offs; this tests whether they suffice. Would change if later phases visibly lose intent the question round captured.

## D11: Question rounds and firmness
**Question:** How is a round presented with bb-safe dialogs, and how is firmness captured?
**Depends on:** D4
**Firmness:** Preference
**Options considered:** End-of-round firmness pass; a confirm per answer; inference from typed text.
**Chosen:** A `qrspi_ask` tool shows one `select` per question (recommendation first and marked, plus "Explain these options" and "Something else…"), then one end-of-round `select` "Which of these are hard requirements?" repeated until "None".
**Rationale:** Asks firmness directly at one extra dialog per round, replacing the inference rules. Would change if users find the firmness pass tedious.

## D12: Rendering decisions.md
**Question:** Is `decisions.md` rendered by code or written by the model?
**Depends on:** D11
**Firmness:** Preference
**Options considered:** `qrspi_write_decisions` tool rendered by code; model writes the file.
**Chosen:** `qrspi_write_decisions` tool with structured fields; code renders the markdown.
**Rationale:** Guarantees the format downstream phases parse. Would change if the schema makes revisions through the gate awkward.

## D13: Research coverage
**Question:** How does research cover its focus areas?
**Depends on:** D3
**Firmness:** Preference
**Options considered:** One session; parallel read-only child sessions.
**Chosen:** One session.
**Rationale:** No dependency on the child-session spike. Would change to parallel children once D15's mechanism exists and research contexts grow too large.

## D14: Implementer execution
**Question:** Where does implementer work run?
**Depends on:** D7
**Firmness:** Preference
**Options considered:** In the phase session with in-place escalation; a child session per task.
**Chosen:** In a fresh session per plan phase on `claude-sonnet-5-5`; the extension sends each task, waits, and on escalation calls `setModel` to `claude-opus-5-5` in the same session.
**Rationale:** Removes the hand-off summary qrspi needs because a subagent keeps its model. Would change if a phase's accumulated context degrades later tasks.

## D15: Reviewer sessions
**Question:** How are reviewer sessions created?
**Depends on:** D14
**Firmness:** Preference
**Options considered:** In-process `createAgentSession`; `pi` subprocess.
**Chosen:** In-process `createAgentSession` with an in-memory session and read-only tools, falling back to a `pi --mode json` subprocess if the spike in structure Phase 4 fails.
**Rationale:** Cheapest if it works; the fallback is a known pattern. Would change only through the spike.

## D16: Review roles
**Question:** Which review roles run, and what replaces `/simplify` and `/code-review`?
**Depends on:** D7, D15
**Firmness:** Preference
**Options considered:** Per-task plus phase plus final; phase plus final; final only.
**Chosen:** No per-task review. One phase review (spec compliance across the phase's tasks, qrspi's `code-review` checklist, a simplification rubric) on `claude-sonnet-5-5`, and a final whole-diff review on `claude-opus-5-5`.
**Rationale:** Narrows qrspi model-selection D7 to test whether phase-level spec review still catches scope creep. Would revisit if phase reviews find creep a per-task review would have caught earlier.

## D17: Task verification
**Question:** Who verifies a task passed?
**Depends on:** D14
**Firmness:** Preference
**Options considered:** The extension runs the Test; the implementer reports.
**Chosen:** The extension runs each task's Test with `bash -lc` and uses the exit code.
**Rationale:** The exit code is the truth qrspi's reply protocol approximates.

## D18: Pull request step
**Question:** What happens at the pull request step?
**Depends on:** D2
**Firmness:** Preference
**Options considered:** Write `pr-body.md` and stop; hand off to the environment's PR tooling.
**Chosen:** Write `pr-body.md` into the plans folder and tell the user to open the PR with their usual tooling.
**Rationale:** Keeps the experiment environment-neutral and leaves the installed PR guard in charge. Would change once the experiment graduates.

## D19: Testing the extension
**Question:** How is the extension's logic tested?
**Depends on:** D1
**Firmness:** Preference
**Options considered:** `node --test` on TypeScript; `.mjs` plus a script; Vitest.
**Chosen:** Pure logic in `src/*.ts` with only type imports from pi, tested with `node --test`; pi glue in `extensions/index.ts` checked by manual runs. (Verified: Node 25.6.1 runs `node --test` on `test/*.test.ts` importing `../src/*.ts` without a build.)
**Rationale:** No dependencies, and the code stays TypeScript like the extension.

## Deferred
- How phase commands are registered and how their prompt text is loaded. → resolved as D8
- How a phase signals that it finished, and how the Continue/Revise/Stop gate runs. → resolved as D9
- Whether Continue starts a fresh session for the next phase or keeps one session. → resolved as D10
- How a question round is presented with bb-safe dialogs, and how firmness is captured. → resolved as D11
- Whether `decisions.md` is rendered by code from structured answers or written by the model. → resolved as D12
- How research covers its focus areas (one session, or parallel read-only child sessions). → resolved as D13
- How implementer work runs (in the phase session, or an isolated child session per task). → resolved as D14
- How reviewer sessions are created (in-process SDK session, or a `pi` subprocess). → resolved as D15
- Which review roles run per task, per phase and at the end, and what replaces Claude Code's bundled `/simplify` and `/code-review`. → resolved as D16
- Who verifies a task passed (the extension running the Test, or the implementer's report). → resolved as D17
- What happens at the pull request step. → resolved as D18
- How the extension's logic is tested. → resolved as D19

## Research Focus Areas
- How a pi package declares and loads an extension, and how a local checkout is installed for testing.
- How extensions register commands, receive arguments and send prompts; how prompt templates and skills compare as phase entry points.
- Which agent lifecycle events and tool features let an extension know a phase finished.
- Which session APIs exist for starting a fresh session, switching models mid-session and waiting for a run to finish, and where each is callable.
- Which extension UI dialogs work in TUI and RPC modes, and what fails in RPC.
- How an extension can run an isolated child agent with its own model and tools, in process or as a subprocess.
- How an extension runs shell commands (tests, git) and what it gets back.
- Which model ids the local registry offers for the mid and top tiers.
- Which text in qrspi's commands and agents is method versus control flow, with line references.
- How the existing qrspi fixtures and comparison run are built, so they can be reused.
- How existing pi packages in this environment test extension logic, and what Node version is available.
- What constraints this environment places on opening pull requests.
