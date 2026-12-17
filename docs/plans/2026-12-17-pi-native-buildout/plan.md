# Plan: pi-native qrspi initial buildout
Date: 2026-12-17
Decisions: [decisions.md](decisions.md)
Research: [research.md](research.md)
Structure: [structure.md](structure.md)

> **For Claude:** Execute this plan task-by-task, phase by phase — see `/qrspi:implement`'s execution options.

**Goal:** A pi package, `pi-qrspi`, that runs qrspi's five phases with control flow, gates, verification and review orchestration in extension code, and the method in prompts.
**Architecture:** `extensions/index.ts` is thin pi glue: it registers the `/qrspi-*` commands and the `qrspi_ask`, `qrspi_write_decisions` and `qrspi_phase_done` tools, and adapts `ctx.ui`, `pi.exec` and sessions to small ports. All logic lives in `src/*.ts` as pure functions or functions over injected ports (`Dialogs`, `Exec`, implementer and reviewer ports), unit-tested with fakes. Method text lives in `prompts/*.md`, forked from qrspi 0.7.1 (`28300f7`).
**Tech Stack:** TypeScript loaded by pi through jiti; `node --test` with Node's built-in type stripping (Node ≥ 22.19); TypeBox for tool schemas; git and bash.

Conventions for every task:
- `qrspi/` means a checkout of [wireframe/qrspi](https://github.com/wireframe/qrspi) at `28300f7`; `<pi>` means the installed `@earendil-works/pi-coding-agent` (see [research.md](research.md)).
- `src/` files import from pi with `import type` only, so tests run without pi installed.
- Tests live in `test/<module>.test.ts` and import `../src/<module>.ts` with the `.ts` extension.
- Write the failing test first, run `npm test` and see it fail, then implement.

---

## Phase 1: Question phase with a qrspi-shaped picker

- [ ] Task 1.1: Package scaffold
  - File: `package.json`, `extensions/index.ts`, `test/package.test.ts`
  - Change: `package.json` with `"name": "pi-qrspi"`, `"version": "0.0.0"`, `"type": "module"`, `"license": "MIT"`, `"keywords": ["pi-package"]`, `"pi": { "extensions": ["./extensions/index.ts"] }`, `"peerDependencies": { "@earendil-works/pi-coding-agent": "*", "typebox": "*" }` (never `dependencies`; `<pi>/docs/packages.md:112-114`), `"scripts": { "test": "node --test" }`. `extensions/index.ts` exports a default function `(pi: ExtensionAPI) => {}`. The test reads `package.json` and asserts every path in `pi.extensions` exists and no host package appears in `dependencies`.
  - Test: `npm test`

- [ ] Task 1.2: Dialogs port and scripted fake
  - File: `src/dialogs.ts`, `test/support/fake-dialogs.ts`, `test/fake-dialogs.test.ts`
  - Change: `Dialogs` interface with `select(title: string, options: string[]): Promise<string | undefined>`, `input(title: string, placeholder?: string)`, `editor(title: string, prefill?: string)` (both `Promise<string | undefined>`) — the subset of `ctx.ui` that works in TUI and RPC (`<pi>/docs/extensions.md:2838-2855`). `fakeDialogs(script)` answers calls from a queue, records `{ method, title, options }` for each call, and throws on an unexpected method so tests fail loudly.
  - Test: `npm test`

- [ ] Task 1.3: Plans folder naming
  - File: `src/plans-folder.ts`, `test/plans-folder.test.ts`
  - Change: `plansFolderFor(topic: string, today: Date): string` returns `docs/plans/YYYY-MM-DD-<slug>`; the slug is lowercase kebab-case, ASCII letters and digits only, at most 5 words. Cases: `"Add rate limiting to the API"` → `add-rate-limiting-to-the`; punctuation dropped.
  - Test: `npm test`

- [ ] Task 1.4: Ask one question
  - File: `src/ask.ts`, `test/ask.test.ts`
  - Change: `askQuestion(dialogs, q)` where `q = { id, title, stakes, options: { label, description }[], recommended: number }`. It shows one `select` titled `<title> — <stakes>` whose entries are `<label> — <description>`, the recommended one first with ` (Recommended)` after its label, then `Explain these options` and `Something else…`. Returns `{ kind: "choice", label }`, `{ kind: "other", text }` (from an `input` after "Something else…"), `{ kind: "clarify", text }` (from an `input` after "Explain these options") or `{ kind: "cancelled" }`.
  - Test: `npm test`

- [ ] Task 1.5: End-of-round firmness pass
  - File: `src/ask.ts`, `test/ask.test.ts`
  - Change: `askFirmness(dialogs, answered: { id, title }[]): Promise<Set<string>>` repeats a `select` titled `Which of these are hard requirements?` listing the not-yet-picked titles plus `None`, and stops at `None`, cancel, or when every title is picked (D11).
  - Test: `npm test`

- [ ] Task 1.6: Ask a round
  - File: `src/ask.ts`, `test/ask.test.ts`
  - Change: `askRound(dialogs, questions)` asks each question with `askQuestion`, then runs `askFirmness` over the `choice` and `other` answers, and returns one result per question: the answer plus `firmness: "Firm" | "Preference"` (`clarify` and `cancelled` answers carry no firmness). It never skips a question because another was cancelled.
  - Test: `npm test`

- [ ] Task 1.7: Render decisions.md
  - File: `src/decisions.ts`, `test/decisions.test.ts`
  - Change: `renderDecisions({ topic, date, decisions, deferred, focusAreas })` returns the exact format of `qrspi/commands/question.md:104-127`: `# Decisions: <topic>`, `Date:`, one `## D<n>: <title>` block per decision with `**Question:**`, `**Depends on:**` (`none` when empty, else `D1, D2`), `**Firmness:**`, `**Options considered:**`, `**Chosen:**` (`unresolved` for Open), `**Rationale:**`, then `## Deferred` (omitted when empty) and `## Research Focus Areas`. It throws when an Open decision's title appears in no focus area (`qrspi/commands/question.md:95`).
  - Test: `npm test`

- [ ] Task 1.8: Gate logic
  - File: `src/gate.ts`, `test/gate.test.ts`
  - Change: `runGate(dialogs, nextCommand: string | undefined)` shows a `select` with `Continue to /<nextCommand>` (omitted when undefined), `Revise…` and `Stop here for now`; `Revise…` opens `editor("Describe your revision")`; a blank or whitespace revision re-runs the gate. Returns `{ action: "continue" } | { action: "revise", text } | { action: "stop" }`. `revisionPrompt(artifactPath, text)` returns the message that tells the model to apply the revision to that artifact in place without asking, then call `qrspi_phase_done` again.
  - Test: `npm test`

- [ ] Task 1.9: Prompt expansion
  - File: `src/prompt.ts`, `test/prompt.test.ts`
  - Change: `expandPrompt(template: string, vars: Record<string, string>)` replaces `{{NAME}}` placeholders and throws when a placeholder has no value or a value is unused.
  - Test: `npm test`

- [ ] Task 1.10: Question prompt
  - File: `prompts/question.md`, `test/prompts.test.ts`
  - Change: Fork `qrspi/commands/question.md` keeping Your Role, Rules (`:14-25`), the design-tree and frontier rules from Rounds, Writing Options (`:50-78`) and the firmness definitions (`:82-86`). Replace the tool-shaped parts: ask each round with one `qrspi_ask` call holding the whole frontier; a `clarify` result means re-ask that question with expanded descriptions and record nothing; firmness comes from the tool's result, except **Open** when the user's text says so; delegation still settles the rest as Preference. Drop the 4-question cap, the markdown fallback (`:34-46`), the inference rules (`:88-94`) and the Continue Gate. End with: call `qrspi_write_decisions`, print the file, then call `qrspi_phase_done` with phase `question`. Placeholders: `{{TOPIC}}`, `{{FOLDER}}`. `test/prompts.test.ts` asserts no file in `prompts/` contains `AskUserQuestion`, `CLAUDE_PLUGIN_ROOT`, `SendMessage`, `subagent_type` or `Continue Gate`.
  - Test: `npm test`

- [ ] Task 1.11: Wire the question phase
  - File: `extensions/index.ts`, `src/ui-dialogs.ts`
  - Change: `src/ui-dialogs.ts` adapts `ctx.ui` to `Dialogs`. In `extensions/index.ts`:
    - Register `qrspi_ask` (TypeBox schema mirroring Task 1.4's question shape) calling `askRound`; when `ctx.hasUI` is false return an error result saying qrspi needs an interactive session (`<pi>/docs/extensions.md:1175`).
    - Register `qrspi_write_decisions` (schema mirroring Task 1.7's input plus `folder`) that renders and writes `<folder>/decisions.md`, creating the folder.
    - Register `qrspi_phase_done` (`{ phase, artifact }`) that checks the artifact exists, stores it as the pending gate in module state and returns `terminate: true` (`<pi>/docs/extensions.md:2306`).
    - On `agent_settled`, if a gate is pending, clear it and run `runGate`: revise → `pi.sendUserMessage(revisionPrompt(...))`; continue → `ctx.ui.notify("Research arrives in Phase 2", "info")`; stop → notify.
    - Register `/qrspi-question` that computes the folder with `plansFolderFor`, expands `prompts/question.md` (path resolved from `import.meta.url`) and sends it with `pi.sendUserMessage`.
  - Test: `npm test`; then in a scratch git repo run `pi -e <repo>/extensions/index.ts` and `/qrspi-question add a --shout flag to greet.sh`, answer one round and the firmness pass, check `decisions.md`, pick Revise and confirm the edit lands, pick Stop. Repeat once in a bb thread with the package installed via `pi install <repo>`.

- [ ] Task 1.12: README for install and the question phase
  - File: `README.md`
  - Change: Purpose (an experiment testing code-orchestrated qrspi on pi; link to `wireframe/qrspi`), install (`pi install ./` from a checkout, or `pi -e ./extensions/index.ts` for one run), `/qrspi-question <topic>` and what the picker offers (recommendation, Explain, Something else, the firmness pass, the gate), `npm test`, and a Related Documents section linking this plans folder.
  - Test: `grep -q "qrspi-question" README.md && grep -q "pi install" README.md`

- [ ] Commit Phase 1

## Phase 2: Phase chaining through research, structure and plan

- [ ] Task 2.1: Fixtures
  - File: `fixtures/greeting.sh`, `fixtures/escalation.sh`, `fixtures/README.md`
  - Change: Copy `qrspi/evals/implement-dispatch/fixture.sh` to `fixtures/greeting.sh` and `qrspi/evals/implement-escalation/fixture.sh` to `fixtures/escalation.sh`, replacing `/qrspi:implement` with `/qrspi-implement` in their plan text. Add a `--no-plan` flag to `greeting.sh` that skips writing `docs/plans/` (for chaining runs). `fixtures/README.md` shows `mkdir -p /tmp/greet && cd /tmp/greet && bash <repo>/fixtures/greeting.sh [--no-plan]`.
  - Test: `d=$(mktemp -d) && (cd "$d" && bash "$OLDPWD/fixtures/greeting.sh" && test -f docs/plans/2026-01-01-greeting/plan.md) && e=$(mktemp -d) && (cd "$e" && bash "$OLDPWD/fixtures/greeting.sh" --no-plan && test ! -e docs/plans)`

- [ ] Task 2.2: Phase registry and prerequisite checks
  - File: `src/phases.ts`, `test/phases.test.ts`
  - Change: `PHASES` in order `question → research → structure → plan → implement`, each `{ name, command: "qrspi-<name>", prompt: "<name>.md", requires?: string, writes: string, next?: string }` (`research` requires `decisions.md`, `structure` requires `research.md`, `plan` requires `structure.md`, `implement` requires `plan.md`). `prerequisiteError(phase, existingFiles: string[])` returns `No <file> found in <folder>/. Run /qrspi-<previous> first.` or `undefined`.
  - Test: `npm test`

- [ ] Task 2.3: Record Deferred picks in decisions.md
  - File: `src/decisions-update.ts`, `test/decisions-update.test.ts`
  - Change: `nextDecisionId(markdown)` returns the number after the highest `## D<n>:`. `appendDecision(markdown, entry)` inserts a rendered D-block (Task 1.7's block format) after the last D-block. `markDeferredResolved(markdown, bullet, id)` appends ` → resolved as D<n>` to the matching `## Deferred` bullet, and throws if the bullet isn't found. `markOpenResolved(markdown, id, chosen)` flips an Open entry's Firmness to `Preference` and sets `**Chosen:**`.
  - Test: `npm test`

- [ ] Task 2.4: Ask for Deferred and Open picks
  - File: `src/ask.ts`, `test/ask.test.ts`
  - Change: `askPicks(dialogs, items: { key, title, options: string[] }[])` shows one `select` per item with its options plus `Leave unresolved`, and returns the picked label or `undefined` per key.
  - Test: `npm test`

- [ ] Task 2.5: Research, structure and plan prompts
  - File: `prompts/research.md`, `prompts/structure.md`, `prompts/plan.md`
  - Change: Fork each from `qrspi/commands/<name>.md`, keeping Your Role, Rules and the Output format; drop the Hard Gate (now code) and the Continue Gate. In `research.md`, replace "dispatch a parallel Explore agent" with reading each focus area in this session (D13), and end with `qrspi_phase_done` passing every Open and Deferred decision as `{ key, title, options }`. In `plan.md`, keep the `- [ ] Task N.M:` lines with `File:`, `Change:` and `Test:` exactly, since `src/plan-parser.ts` parses them, and change the blockquote to `> Execute with /qrspi-implement {{FOLDER}}.` Placeholder in all three: `{{FOLDER}}`.
  - Test: `npm test` (the Task 1.10 forbidden-terms test covers these files)

- [ ] Task 2.6: Wire chaining with a fresh session per phase
  - File: `extensions/index.ts`
  - Change: Register `/qrspi-research`, `/qrspi-structure`, `/qrspi-plan` from `PHASES`. Each handler checks `prerequisiteError` (notify and return on error), then calls `ctx.newSession({ parentSession: ctx.sessionManager.getSessionFile(), withSession: (c) => c.sendUserMessage(expanded) })`, capturing only plain strings before the call (`<pi>/docs/extensions.md:1471-1512`). Extend `qrspi_phase_done` with optional `picks: { key, title, options }[]`. On `agent_settled` for a research gate: run `askPicks`, write picked Deferred items with `appendDecision` and `markDeferredResolved` and picked Open items with `markOpenResolved`, then run the gate. Gate Continue sends `/<next command> <folder>` through `pi.sendUserMessage(..., { expandPromptTemplates: true })`, because only command handlers can start a session (`<pi>/docs/extensions.md:1320`). Plan's gate Continue notifies "Implement arrives in Phase 3".
  - Test: `npm test`; then `bash fixtures/greeting.sh --no-plan` in a scratch dir and run `/qrspi-question add a --shout flag and a default name to greet.sh` through to a written `plan.md`, confirming with `/session` (or the session files' headers) that each phase ran in a new session whose parent is the previous phase's.

- [ ] Task 2.7: README for the chain
  - File: `README.md`
  - Change: Document `/qrspi-research`, `/qrspi-structure`, `/qrspi-plan`, the fresh session per phase, and recording Deferred picks at the research gate.
  - Test: `grep -q "qrspi-structure" README.md`

- [ ] Commit Phase 2

## Phase 3: Code-driven implement loop

- [ ] Task 3.1: Parse plan.md
  - File: `src/plan-parser.ts`, `test/plan-parser.test.ts`
  - Change: `parsePlan(markdown)` returns `phases: { number, name, tasks: { id, title, text, files: string[], test: string, done: boolean }[], committed: boolean }[]`, where `text` is the task's whole checkbox block and `files` are the backticked paths on its `File:` line without `:line` suffixes. Test against the plan text inside `fixtures/greeting.sh` (two tasks, `Test: bash test.sh`). It throws when a task has no `Test:` line.
  - Test: `npm test`

- [ ] Task 3.2: Tick checkboxes
  - File: `src/plan-parser.ts`, `test/plan-parser.test.ts`
  - Change: `tickTask(markdown, id)` turns `- [ ] Task <id>:` into `- [x] Task <id>:`; `tickCommit(markdown, phaseNumber)` ticks `- [ ] Commit Phase <n>`. Both throw if the line isn't found.
  - Test: `npm test`

- [ ] Task 3.3: Implementer prompt and messages
  - File: `prompts/implementer.md`, `src/messages.ts`, `test/messages.test.ts`
  - Change: Fork `qrspi/agents/implementer.md` steps 1–5 (`:9-13`) and its ambiguity rule, minus the `DONE|QUESTION|FAILED` protocol (`:17-21`): the implementer resolves ambiguity from the artifacts in `{{FOLDER}}`, and if it can't, its reply starts with `BLOCKED:` and the question. The extension runs the Test. `taskMessage(task, folder)` expands the prompt with the task's full `text`; `fixMessage(output)` carries the last 30 lines of the failing Test output.
  - Test: `npm test`

- [ ] Task 3.4: Retry and escalation state machine
  - File: `src/task-loop.ts`, `test/task-loop.test.ts`
  - Change: `runTask(task, ports)` with ports `{ send(message): Promise<string /* last reply */>, verify(): Promise<{ passed: boolean, output: string }>, escalate(): Promise<void> }`. It sends `taskMessage`, then verifies; on red it sends `fixMessage` up to twice (3 attempts on the mid tier), then calls `escalate` and allows 2 more attempts (D14, carrying over qrspi model-selection D9). A reply starting `BLOCKED:` ends the task as blocked at once. Returns `{ status: "passed", attempts, escalated }` or `{ status: "blocked", reason, lastOutput, escalated }`. Cases: pass first try; pass after two fixes without escalating; escalate after the third red; blocked after five reds; blocked on `BLOCKED:`.
  - Test: `npm test`

- [ ] Task 3.5: Changed files and phase commit
  - File: `src/git.ts`, `test/git.test.ts`
  - Change: `parsePorcelain(text)` returns paths from `git status --porcelain=v1` (handling renames and quoted paths). `newlyChanged(before, after)` returns paths in `after` not in `before`. `phaseCommitCommands(files, folder, n, name)` returns `[["git", "add", "--", ...files, folder], ["git", "commit", "-m", "Phase <n>: <name>"]]`, never `-A`.
  - Test: `npm test`

- [ ] Task 3.6: Live API holder
  - File: `src/live-api.ts`, `test/live-api.test.ts`
  - Change: The extension factory runs again for each replacement session (`<pi>/docs/extensions.md:1476`), and captured old `pi` handles throw (`:1478`). `liveApi.set(pi)` / `liveApi.get()` keep the latest handle; `get()` throws before any `set`. `extensions/index.ts` calls `liveApi.set(pi)` in its factory, and all post-`newSession` calls to `setModel`, `exec` and `sendMessage` go through `liveApi.get()`.
  - Test: `npm test`

- [ ] Task 3.7: Wire /qrspi-implement
  - File: `extensions/index.ts`, `src/run-record.ts`, `test/run-record.test.ts`
  - Change: `src/run-record.ts` reads and writes `<folder>/.qrspi-run.json` (`{ baseSha, startedAt, sessions: string[], phaseStarts: Record<number, string> }`). In `extensions/index.ts`, register `/qrspi-implement <folder>`: check `prerequisiteError`, parse the plan, record `git rev-parse HEAD` as `baseSha`, then for the first phase with unfinished tasks call `ctx.newSession`. In `withSession`:
    - Set `claude-sonnet-5-5` with `liveApi.get().setModel(ctx.modelRegistry.find("anthropic", ...))` and confirm with `c.model` that the switch took. If it didn't, append a model-change entry in `newSession`'s `setup` instead (`ModelChangeEntry`, `<pi>/dist/index.d.ts:21`).
    - For each unfinished task, run `runTask`:
      - `send`: `c.sendUserMessage`, then `c.waitForIdle()`, then the last assistant text from `c.sessionManager`.
      - `verify`: `exec("bash", ["-lc", task.test])`.
      - `escalate`: `setModel` to `claude-opus-5-5`.
    - Diff `git status` before and after each task to collect its files, `git add --` them, and tick the task.
    - Blocked: post the reason and last output with `sendMessage({ customType: "qrspi-blocker", display: true })` and stop.
    - Phase done: tick the commit line, run `phaseCommitCommands`, record the session file, and recurse into the next phase with `c.newSession`.
  - Test: `npm test`; then `bash fixtures/greeting.sh` in a scratch dir and run `/qrspi-implement docs/plans/2026-01-01-greeting`: both tasks ticked, `bash test.sh` prints PASS, `git log --oneline` shows `Phase 1: Greeting options`. Then `bash fixtures/escalation.sh` in another scratch dir and run `/qrspi-implement docs/plans/2026-01-01-version-flag`: the transcript shows a switch to `claude-opus-5-5`, a `qrspi-blocker` message, no `Phase 1` commit, and `git diff --quiet -- verify.sh expected.sha256` succeeds.

- [ ] Task 3.8: README for implement
  - File: `README.md`
  - Change: Document `/qrspi-implement`, the session per plan phase, Test verification by the extension, the 3 + 2 attempt policy with the Opus switch, and blocker reports.
  - Test: `grep -q "qrspi-implement" README.md`

- [ ] Commit Phase 3

## Phase 4: Isolated reviews, PR body and the experiment record

- [ ] Task 4.1: Read-only review session
  - File: `extensions/review-session.ts`
  - Change: `runReviewSession({ cwd, provider, modelId, prompt })` builds a session with `createAgentSession({ cwd, model, tools: ["read", "grep", "find", "ls"], sessionManager: SessionManager.inMemory(cwd) })` (`<pi>/examples/sdk/05-tools.ts:16-19`), awaits `session.prompt(prompt)`, returns `{ text: session.getLastAssistantText(), usage }` summed from the session's assistant messages, and always calls `dispose()`. If creating the session inside the extension fails (D15's spike), replace the body with a `pi --mode json -p --no-session --tools read,grep,find,ls --model <provider>/<id>` subprocess and read the final assistant message and usage from the JSON events (`<pi>/examples/extensions/subagent/index.ts:389-425`, `<pi>/docs/json.md:105-107`); record which path was taken in the experiment record (Task 4.9).
  - Test: exercised by Task 4.6's fixture run

- [ ] Task 4.2: Review prompt and findings parser
  - File: `src/review.ts`, `test/review.test.ts`
  - Change: `reviewPrompt({ kind: "phase" | "final", tasks: string[], diff: string, rubric: string })` places the task texts, the diff and the rubric, and asks for a final fenced `json` block `{ "verdict": "approve" | "request_changes", "summary": string, "findings": [{ "severity": "critical" | "important" | "suggestion", "file", "line", "issue" }] }`. `parseFindings(text)` returns that object from the last `json` block and throws on a missing block or an invalid verdict. Suggestions alone mean `approve`.
  - Test: `npm test`

- [ ] Task 4.3: Review rubric
  - File: `prompts/review.md`, `prompts/code-review-checklist.md`
  - Change: Copy `qrspi/skills/code-review/SKILL.md`'s body (without frontmatter) into `prompts/code-review-checklist.md`. `prompts/review.md` covers spec compliance (everything the tasks ask for, nothing extra; rewording is not an addition, from `qrspi/agents/spec-reviewer.md`), the checklist (inserted as `{{CHECKLIST}}`, skipping Plan Alignment), and a simplification rubric (dead code, duplicated logic, needless abstraction, defensive code that hides errors; never change behavior). Findings only in files the diff touches.
  - Test: `npm test`

- [ ] Task 4.4: Snapshot and restore
  - File: `src/snapshot.ts`, `test/snapshot.test.ts`
  - Change: With an injected `exec(cmd, args)` port: `takeSnapshot(exec)` runs `git stash create` (output or `HEAD`) and `git ls-files --others --exclude-standard`; `restoreSnapshot(exec, snap)` runs `git restore --source=<hash> --worktree -- :/` and deletes untracked files absent from the snapshot. It never touches the index or stash list.
  - Test: `npm test`

- [ ] Task 4.5: Review loop
  - File: `src/review-loop.ts`, `test/review-loop.test.ts`
  - Change: `reviewRange(ports)` with ports `{ review(): Promise<Findings>, snapshot(), restore(snap), sendFix(findings): Promise<void>, verify(): Promise<{ passed, output }> }`. On `request_changes`, snapshot, send the findings to the implementer, verify; red restores the snapshot and logs the round as reverted. Up to 3 rounds; still `request_changes` after that returns blocked. Returns `{ status, rounds: { findings, applied | reverted }[], summary }`.
  - Test: `npm test`

- [ ] Task 4.6: Wire phase and final reviews
  - File: `extensions/index.ts`
  - Change: After each phase commit in `/qrspi-implement`, call `reviewRange`:
    - `review`: `runReviewSession` on `claude-sonnet-5-5` with `git diff <phaseStart>..HEAD`.
    - `sendFix`: send to the phase session, then `waitForIdle`.
    - `verify`: the phase's task Tests joined with `&&`.
    - Record each review's usage with `liveApi.get().appendUsage({ kind: "subagent", note: "phase-review" })` (`<pi>/docs/extensions.md:1701-1714`).
    - Commit fixes as `Phase <n> quality gate`, with the rounds in the body.
    - After the last phase, run the same loop with `kind: "final"` on `claude-opus-5-5` over `<baseSha>..HEAD`, verified by every task's Test, and commit `Final review fixes`.
  - Test: `bash fixtures/greeting.sh` in a scratch dir, run `/qrspi-implement docs/plans/2026-01-01-greeting`; the transcript shows one phase review and one final review, and `bash test.sh` passes after them.

- [ ] Task 4.7: PR body
  - File: `src/pr-body.ts`, `test/pr-body.test.ts`
  - Change: `githubSlug(heading)` (lowercase, strip punctuation except hyphens, spaces to hyphens; `"Phase 1: Greeting options"` → `phase-1-greeting-options`); `parseRemote(url)` handles `git@github.com:o/r.git` and `https://github.com/o/r(.git)`; `renderPrBody({ summary, phases, firmDecisions, links })` follows `qrspi/commands/implement.md:87-102` (no footnotes, `**Artifacts:**` last, only Firm decisions). With no GitHub remote, links are relative and the body starts with `<!-- no GitHub remote: links are relative -->`.
  - Test: `npm test`

- [ ] Task 4.8: Write pr-body.md
  - File: `extensions/index.ts`
  - Change: After the final review, write `<folder>/pr-body.md` from `renderPrBody`, using the final review's `summary`, structure phase headings, and Firm decisions from `decisions.md`; notify the user to open the PR with their usual tooling (D18). Do not call `gh pr create`.
  - Test: greeting fixture run from Task 4.6 leaves `docs/plans/2026-01-01-greeting/pr-body.md` whose last line starts with `**Artifacts:**`.

- [ ] Task 4.9: Usage summary and experiment record
  - File: `src/usage.ts`, `test/usage.test.ts`, `docs/experiments/greeting-run.md`
  - Change: `summarizeUsage(entries)` sums `usage.cost.total`, tokens and counts per `provider/model` across assistant messages and `usage` entries (`<pi>/docs/message-types.md:67-90`). After a greeting fixture run, read the session files listed in `.qrspi-run.json` and write `docs/experiments/greeting-run.md`: date, models per role, cost per model, wall time, number of reviews and fix rounds, the review-session path taken (Task 4.1), and a comparison with qrspi's numbers (`qrspi/docs/plans/2026-11-01-implement-model-selection/comparison.md:17-18`), noting the plans differ in size.
  - Test: `npm test && test -s docs/experiments/greeting-run.md`

- [ ] Task 4.10: Release 0.1.0
  - File: `package.json`, `README.md`
  - Change: Set `"version": "0.1.0"`. Document the phase and final reviews, `pr-body.md`, the experiment record and the Out of Scope list from [structure.md](structure.md).
  - Test: `grep -q '"version": "0.1.0"' package.json && grep -q "pr-body.md" README.md`

- [ ] Commit Phase 4
