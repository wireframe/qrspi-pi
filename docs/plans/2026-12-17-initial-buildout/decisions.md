# Decisions: qrspi-pi initial buildout
Date: 2026-12-17

> Simulated run. The user asked for a new repo and handed the interview to the agent ("simulate the qrspi workflow"). Decisions the user stated are **Firm**: D1, and from the first gate revision D6, D7 and D20. Every other decision is the agent's recommendation, recorded as **Preference** per qrspi's delegation rule. Confirm or revise.
>
> Revision 2 (user): rename the plugin to `qrspi-pi` (recorded in D1).
>
> Revision 1 (user, at the plan gate): "Is the model switching necessary? Go back to the basics here first for the workflow. Model selection is an enhancement that may or may not be necessary. Vertical slice the structure to go through this in iterations and layer on functionality. Need to evaluate each step, and test at early stage, and build in some form of regression testing/evals."

## D1: Repository and harness
**Question:** Where does the pi version live, and does it keep Claude Code compatibility?
**Depends on:** none
**Firmness:** Firm
**Options considered:**
- **New repo, pi only:** a separate repo that targets pi alone. Research reads pi's extension and SDK docs and nothing about Claude Code. Cost: the method text forks from `wireframe/qrspi` and the two can drift.
- **Same repo, both harnesses:** shared method prompts with per-harness adapters. Cost: every change is tested twice, and the Claude side keeps its prose orchestrator.
**Chosen:** New repo, pi only, named `qrspi-pi` (repo and package)
**Rationale:** Stated by the user ("create a new repo for the pi version to test this new approach"). The name is also the user's: "it's funnier, and keeps the focus on the workflow first, and the platform is an implementation detail second."

## D2: Purpose of the buildout
**Question:** Is this buildout an experiment to test the code-orchestrated approach, or a production replacement for qrspi? Research scope and the bar for polish depend on the answer.
**Depends on:** D1
**Firmness:** Preference
**Options considered:**
- **Experiment (Recommended):** build enough to test the hypotheses from the cruft review. Cost: rough edges (no publishing) remain after it ships.
- **Production replacement:** feature parity with qrspi 0.7.1 and distribution. Cost: several times the work before learning whether the approach is better.
**Chosen:** Experiment
**Rationale:** Matches the user's "test this new approach". Would change if the experiment succeeds and the user wants to retire the Claude Code version.

## D3: Scope of the initial buildout
**Question:** Which parts of the workflow does the first buildout cover? Research will cover only the phases in scope.
**Depends on:** D2, D20
**Firmness:** Preference
**Options considered:**
- **All five phases, as iterations (Recommended):** first the basic workflow end to end, then code-owned layers one at a time. Research covers commands, RPC, dialogs, sessions and git. Cost: the most iterations; implement's code loop comes last.
- **Phases 1–4 only:** implement waits. Cost: the code-orchestrated implement hypothesis stays untested.
- **Question phase only:** the smallest slice. Cost: tests only the cheapest hypothesis.
**Chosen:** All five phases, as iterations
**Rationale:** Revision 1 asked for the basic workflow first with functionality layered on. Would narrow if an early iteration's evals show a layer isn't worth building.

## D4: Where it must run
**Question:** Which pi front ends must the workflow work in? Research will read the RPC extension-UI limits if bb is in scope.
**Depends on:** none
**Firmness:** Preference
**Options considered:**
- **bb and the terminal TUI (Recommended):** use only dialogs that work in both (`select`, `confirm`, `input`, `editor`). Cost: no custom TUI widgets.
- **Terminal TUI only:** custom components allowed. Cost: breaks in bb, where this user works.
- **bb only:** same limits as the first option; terminal untested.
**Chosen:** bb and the terminal TUI
**Rationale:** The user runs pi inside bb; the RPC subset also lets evals drive the same dialogs (D21).

## D5: Relationship to the original qrspi
**Question:** Does the pi version copy qrspi's method text and diverge, or stay in sync with it?
**Depends on:** D1
**Firmness:** Preference
**Options considered:**
- **Fork and diverge (Recommended):** copy the method once, then edit freely. Cost: later qrspi improvements are ported by hand.
- **Keep in sync:** pull method text from `wireframe/qrspi`. Cost: forbids rewording the method for pi.
**Chosen:** Fork and diverge
**Rationale:** D1 already separates the repos. The first iteration forks the prompts nearly verbatim so the basic workflow is measured before anything changes.

## D6: How each step is evaluated
**Question:** What evidence decides whether an iteration worked and the next layer can start?
**Depends on:** D2, D20
**Firmness:** Firm
**Options considered:**
- **Eval suite from iteration 1, compared every iteration:** a regression suite of eval cases (ported qrspi cases plus fixtures) runs headless through pi; each iteration records pass rates, cost, wall time and turns against the previous iteration, and writes a keep, rework or revert call. Cost: eval runs cost money (qrspi: about $0.20 per phase case, $2 per implement case).
- **Unit tests plus manual runs:** no model spend on evals. Cost: nothing catches a prompt regression, and layers can't be compared.
**Chosen:** Eval suite from iteration 1, compared every iteration
**Rationale:** Stated by the user ("need to evaluate each step, and test at early stage, and build in some form of regression testing/evals").

## D7: Model selection
**Question:** Does the basic workflow pin or switch models per role?
**Depends on:** D3
**Firmness:** Firm
**Options considered:**
- **Session model everywhere; model selection later, if evidence warrants it:** every phase, implementer and reviewer runs on the session's model, with no escalation. A model-selection iteration is built only if the eval cost records show it's worth it. Cost: none of the savings qrspi's model pins measured (about 16% on its comparison run).
- **Cheap per task, strong at seams:** carries over qrspi's model-selection decisions. Cost: model plumbing before the basic workflow is proven.
**Chosen:** Session model everywhere; model selection later, if evidence warrants it
**Rationale:** Stated by the user ("model selection is an enhancement that may or may not be necessary"). The question of whether to add it later stays open until the iteration 5 cost data is in.

## D8: Phase entry points
**Question:** How are phase commands registered and their prompt text loaded?
**Depends on:** D1
**Firmness:** Preference
**Options considered:** Extension commands reading `prompts/<phase>.md`; prompt templates; skills.
**Chosen:** Extension commands `/qrspi-<phase>` that check the prerequisite artifact in code, read `prompts/<phase>.md` from the package and send the expanded prompt.
**Rationale:** Needed from iteration 1: the eval harness loads the extension, and prompts need the package's prompt directory for chaining. Would change if command dispatch from `sendUserMessage` proves unreliable.

## D9: Phase completion and the gate
**Question:** How does a phase signal it finished, and how does the gate run?
**Depends on:** D8, D20
**Firmness:** Preference
**Options considered:** `qrspi_phase_done` tool plus a gate on `agent_settled`; artifact polling on `agent_settled`; a gate in prose.
**Chosen:** The basic workflow keeps qrspi's plain-text gate in prose. A later layer replaces it: the phase prompt ends with a `qrspi_phase_done` tool call (`terminate: true`), and the extension runs Continue/Revise/Stop on `agent_settled`. Continue dispatches `/qrspi-<next>` with `expandPromptTemplates: true`.
**Rationale:** The layer's evals have a baseline to beat. Would revert the layer if it doesn't reduce turns or errors against the text gate.

## D10: Session per phase
**Question:** Does Continue start a fresh session for the next phase?
**Depends on:** D9
**Firmness:** Preference
**Options considered:** Fresh session per phase; one session for all phases.
**Chosen:** One session in the basic workflow, as in qrspi. A fresh session per phase arrives with the code gate.
**Rationale:** Comparing the two answers whether the artifacts are enough of a hand-off. Would revert if the downstream phases' eval pass rates drop.

## D11: Question rounds and firmness
**Question:** How is a round presented, and how is firmness captured?
**Depends on:** D4, D20
**Firmness:** Firm
**Options considered:** Markdown rounds with firmness inferred from the reply; a picker with one `select` per question plus an end-of-round firmness pass; markdown rounds plus one firmness dialog when the interview ends.
**Chosen:** Markdown rounds, with firmness inferred from the user's reply. A question the reply leaves unaddressed takes the agent's recommendation as **Preference**. Picking an option records **Preference**. Conviction in the user's words ("must", "non-negotiable") records **Firm**. "Not sure" or "let research decide" records **Open**. A round holds every question the ask test lets through, with no cap; a question waits for a later round only when its options depend on an unanswered one. The interview stops when no unanswered decision passes the ask test; when in doubt it defers to research.
**Rationale:** The user's call. Typed replies carry nuance and unprompted constraints that dialogs lose, and qrspi's `AskUserQuestion` picker didn't capture firmness well either. The 4-question cap came from `AskUserQuestion`'s limit, not from the workflow.

## D12: Rendering decisions.md
**Question:** Is `decisions.md` rendered by code or written by the model?
**Depends on:** D11
**Firmness:** Preference
**Options considered:** A `qrspi_write_decisions` tool rendered by code; the model writes the file.
**Chosen:** The model writes it. Without the picker there are no structured answers for code to render.
**Rationale:** Would change if downstream phases start misreading the file's format.

## D13: Research coverage
**Question:** How does research cover its focus areas?
**Depends on:** D3
**Firmness:** Preference
**Options considered:** One session; parallel read-only child sessions.
**Chosen:** One session.
**Rationale:** No child sessions in the basic workflow. Would change if research contexts grow too large.

## D14: Implementer execution
**Question:** Where does implementer work run?
**Depends on:** D7
**Firmness:** Preference
**Options considered:** In the session running the phase; a child session per task.
**Chosen:** In the session running the phase, on the session model. The basic workflow does this from a prompt (TDD, run each Test, tick, commit per phase, report a blocker after three red attempts on a task). A later layer moves the loop into code, with a fresh session per plan phase. No model escalation.
**Rationale:** The simplest shape that runs a plan; subagents and escalation only help if evals show context or difficulty problems.

## D15: Reviewer sessions
**Question:** How are reviewer sessions created?
**Depends on:** D14
**Firmness:** Preference
**Options considered:** In-process `createAgentSession`; a `pi` subprocess.
**Chosen:** In-process `createAgentSession` with an in-memory session, the session's model, and `read`, `grep`, `find`, `ls` and `bash`. The reviewer reads the change itself through the repository's version control (D27); its prompt keeps it read-only. Each review is posted to the phase session as a displayed `qrspi-review` message carrying its cost. The subprocess fallback wasn't needed: in-process creation worked over RPC. Revised from "read-only tools, the diff in the prompt" when qrspi stopped running git.
**Rationale:** Isolation is for reviewer independence, not models. Would change only through the spike.

## D16: Review roles
**Question:** Which review roles run, and what replaces `/simplify` and `/code-review`?
**Depends on:** D15
**Firmness:** Preference
**Options considered:** Per-task, phase and final reviews; phase and final reviews; a final review only.
**Chosen:** One review of each phase's uncommitted changes, before its checkpoint, and one final review of the whole change against the main branch, before the PR body. Each review checks spec compliance, qrspi's `code-review` checklist and simplification. At most three reviews per change. Fixes stay uncommitted and go through the same Test loop as tasks: red output goes back to the implementer, up to three runs. A run stops with a report when a fix's Tests stay red or a review still requests changes after three reviews. Each review is posted to the session; there is no `reviews.md`. Revised from "review after each checkpoint except the last, over the change the checkpoint reply names; open findings don't block", because committing first made the implementer name the change, folded fixes into earlier commits and skipped the last phase.
**Rationale:** Measures what reviews add on top of the basic workflow. Reviewing before the commit keeps one commit per phase and lets every review read the change the same way. A review that can't converge in three rounds needs the user, so it stops instead of moving on silently.

## D17: Task verification
**Question:** Who verifies a task passed?
**Depends on:** D14
**Firmness:** Preference
**Options considered:** The extension runs the Test; the implementer reports.
**Chosen:** The implementer runs it in the basic workflow; the implement layer has the extension run each task's Test with `bash -c` and use the exit code.
**Rationale:** Comparing the two shows how often a reported pass was not a pass.

## D18: Pull request step
**Question:** What happens at the pull request step?
**Depends on:** D2
**Firmness:** Firm (keep qrspi's PR body; nothing written to disk). The hand-off mechanism is a Preference "for now".
**Options considered:** Write `pr-body.md` and stop; print the body in the final reply and hand off to the environment's PR tooling; drop the body and let the PR tooling write one; open the PR from code.
**Chosen:** Implement drafts the body and prints it in its final reply, then tells the user to say "open the PR with the body above". With a repository PR template, the body fills the template's headings and checklist and adds qrspi's Scope, Decisions and Artifacts sections; without one, it uses qrspi's structure. The user's PR tooling (pi-engineering's pr-creation skill and `create_pull_request` tool) rebases, verifies, pushes and opens the draft.
**Rationale:** The user values qrspi's body (its links into the plans folder, which PR tooling doesn't know about) and doesn't want it dumped to disk. Opening the PR from code would conflict with the installed guard, which blocks `gh pr create`. BetterUp repos have PR templates the guard enforces, so a fixed qrspi structure would be rejected. Revised from "write `pr-body.md`" after iteration 2.

## D19: Testing the extension
**Question:** How is the extension's logic tested?
**Depends on:** D1
**Firmness:** Preference
**Options considered:** `node --test` on TypeScript; `.mjs` plus a script; Vitest.
**Chosen:** Pure logic in `src/*.ts` with only type imports from pi, tested with `node --test`. (Verified: Node 25.6.1 runs `node --test` on `test/*.test.ts` importing `../src/*.ts` without a build.)
**Rationale:** No dependencies.

## D20: Iterative delivery
**Question:** How is the buildout sequenced?
**Depends on:** D2
**Firmness:** Firm
**Options considered:**
- **Iterations that each layer one capability on a working workflow:** iteration 1 runs the first phase end to end with evals; iteration 2 completes the basic workflow; each later iteration adds one layer and must hold or beat the previous iteration's evals before the next starts. Cost: some code is replaced as layers land (text gates, markdown rounds, the prose implement loop).
- **Build the target design directly:** fewer throwaway pieces. Cost: nothing to compare against, so nothing shows which layers earn their keep.
**Chosen:** Iterations that each layer one capability on a working workflow
**Rationale:** Stated by the user ("vertical slice the structure to go through this in iterations and layer on functionality").

> D21–D26 record picks for research's eval-harness Deferred Decisions, made by the agent as part of the simulation.

## D21: How eval runs drive pi
**Question:** How does the eval harness run a workflow headless?
**Depends on:** D6
**Firmness:** Preference
**Options considered:** A `pi --mode rpc` subprocess with a small JSONL client; pi's exported `RpcClient`; an in-process SDK session with an injected UI context.
**Chosen:** A `pi --mode rpc` subprocess driven by the repo's own JSONL client.
**Rationale:** The same mode and dialog protocol bb uses. `RpcClient` exposes no way to answer extension dialogs.

## D22: Simulated user
**Question:** How is the user simulated in eval runs?
**Depends on:** D21
**Firmness:** Preference
**Options considered:** Scripted answers per case; an LLM persona.
**Chosen:** Scripted answers per case: an ordered list of text replies, and later dialog rules (match a dialog title or option, answer with a label or text).
**Rationale:** Deterministic, so a regression comes from the workflow, not the simulated user. An LLM persona can be added if scripts prove too brittle.

## D23: Graders
**Question:** Which graders does the suite use, and who judges?
**Depends on:** D21
**Firmness:** Preference
**Options considered:** Deterministic only; deterministic plus an LLM judge; an LLM judge only.
**Chosen:** Deterministic graders (file exists, regex on a file or the transcript, tool-call match, command exit code) plus an LLM judge for rubric graders ported from qrspi, run with `pi -p` on the session's default model. Judged cases run three times and report a pass rate.
**Rationale:** Keeps qrspi's existing rubrics, and records flakiness as a rate rather than hiding it.

## D24: Eval case format
**Question:** Where do eval cases live, and in what format?
**Depends on:** D23
**Firmness:** Preference
**Options considered:** qrspi's layout (prompt, fixture, `graders/*.md` with frontmatter); cases written as TypeScript test files.
**Chosen:** qrspi's layout under `evals/cases/<name>/`: `case.json` (prompt, user script, max turns, timeout), optional `fixture.sh`, `graders/*.md` with qrspi's frontmatter (`type: regex | tool_used | llm`, plus `file_exists` and `command`).
**Rationale:** qrspi's cases port with only tool-name and command renames.

## D25: Storing and comparing results
**Question:** How are results stored and compared between iterations?
**Depends on:** D6, D24
**Firmness:** Preference
**Options considered:** Committed results files with a compare script; results kept outside the repo.
**Chosen:** `npm run evals -- --label iteration-<n>` writes `evals/results/iteration-<n>.json` (per case: pass rate per grader, cost, wall time, turns). The results are committed. `npm run evals:compare iteration-<a> iteration-<b>` prints the deltas and exits non-zero on a regression: a pass-rate drop of more than one run's worth at the smaller of the two sample sizes, or a missing case or grader. Smaller drops are listed as "watch"; a flagged regression is rerun with more runs before an iteration is reworked or reverted. Each case sets its own `runs` in `case.json`: 5 for phase cases (about $0.15–0.35 a run), 3 for implement cases (about $2 a run). Cost, time and turn changes are reported, not enforced.
**Rationale:** Committed baselines make each iteration's evaluation reviewable in git. The original "any drop" rule raised a false alarm on its first use: at 3 runs one unlucky run moves a rate 33 points, and the same unchanged prompt scored 2/3 and then 1/5 ([iteration 1b](../../experiments/iteration-1b.md)).

## D26: First eval cases
**Question:** Which qrspi eval cases are ported first?
**Depends on:** D24
**Firmness:** Preference
**Options considered:** Port every case at once; port each phase's cases in the iteration that adds that phase.
**Chosen:** Each phase's cases in the iteration that adds it: `question-decisions-output` and `question-asks-only-yours` in iteration 1; `research-deferred`, `structure-vertical-slices`, `structure-no-files`, `implement-dispatch`, `implement-escalation` and a new `chain-greeting` in iteration 2.
**Rationale:** Evals exist at the same time as the behavior they check.

## D27: Version control
**Question:** Who runs version control during implement?
**Depends on:** D14, D16
**Firmness:** Firm (qrspi works with any version control system)
**Options considered:**
- **qrspi runs git:** the extension stages each task, commits each phase and diffs commit ranges for reviews. Cost: git only, and staging has to guess which files belong to a task; it stopped a run on files already removed with `git rm`.
- **One adapter per system:** git, jj, Sapling and so on behind the ports. Cost: each system written and maintained separately.
- **The implementer runs it:** qrspi asks it to checkpoint each phase. Cost: qrspi can no longer trust commit ranges, so reviews and rollback can't rely on them.
**Chosen:** The implementer runs it. qrspi ticks plan.md and, when a phase's Tests pass, once the phase review approves (D16), ticks its `Phase <n> checkpointed` line and asks the implementer to checkpoint the phase as one chunk, following the repository's and the user's conventions. Changes already in the working tree are the user's work in progress: they go into the phase's chunk, and reviewers raise no findings on them.
**Rationale:** Stated by the user: "qrspi should work for any version control system", with chunking guidance from qrspi and "the agent and user prefs go from there".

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
- How eval runs drive pi headless. → resolved as D21
- How the user is simulated in eval runs. → resolved as D22
- Which graders the suite uses, and which model judges. → resolved as D23
- Where eval cases live, and their format. → resolved as D24
- How results are stored and compared between iterations. → resolved as D25
- Which qrspi eval cases are ported first. → resolved as D26

## Research Focus Areas
- How a pi package declares and loads an extension, and how a local checkout is installed for testing.
- How extensions register commands, receive arguments and send prompts; how prompt templates and skills compare as phase entry points.
- Which agent lifecycle events and tool features let an extension know a phase finished.
- Which session APIs exist for starting a fresh session and waiting for a run to finish, and where each is callable.
- Which extension UI dialogs work in TUI and RPC modes, and what fails in RPC.
- How an extension can run an isolated, read-only child agent, in process or as a subprocess.
- How an extension runs shell commands (tests, git) and what it gets back.
- How a headless client drives pi over RPC: prompting, run completion, answering dialogs, and reading cost and turn statistics.
- How qrspi's eval cases and graders are structured, and what they cost to run.
- Which text in qrspi's commands and agents is method versus control flow, with line references.
- How the existing qrspi fixtures and comparison run are built, so they can be reused.
- How existing pi packages in this environment test extension logic, and what Node version is available.
- What constraints this environment places on opening pull requests.
