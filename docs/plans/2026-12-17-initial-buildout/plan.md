# Plan: qrspi-pi initial buildout
Date: 2026-12-17
Decisions: [decisions.md](decisions.md)
Research: [research.md](research.md)
Structure: [structure.md](structure.md)

> **For Claude:** Execute this plan task-by-task, phase by phase — see `/qrspi:implement`'s execution options.

**Goal:** `qrspi-pi`, a pi package that runs qrspi's workflow, built in five iterations. Each iteration is evaluated with a regression eval suite before the next one starts.
**Architecture:**
- **Extension glue:** `extensions/index.ts` registers the `/qrspi-*` commands (and, from iteration 3, tools), loads method prompts from `prompts/*.md`, and adapts pi's `ctx.ui`, `exec` and sessions to small ports.
- **Logic:** lives in `src/*.ts`, as pure functions or functions over injected ports, unit-tested with fakes.
- **Evals:** `evals/run.ts` drives pi over RPC with a scripted user, grades each run, and writes committed results that `evals/compare.ts` diffs between iterations.

**Tech Stack:** TypeScript loaded by pi through jiti; `node --test` and `node <file>.ts` with Node's built-in type stripping (Node ≥ 22.19); TypeBox for tool schemas; pi 1.8.0 RPC mode; git and bash.

Conventions for every task:
- `qrspi/` means a checkout of [wireframe/qrspi](https://github.com/wireframe/qrspi) at `28300f7`; `<pi>` means the installed `@earendil-works/pi-coding-agent` (see [research.md](research.md)).
- `src/` imports pi with `import type` only. Tests live in `test/**/*.test.ts` and import `../src/<module>.ts` with the extension.
- Write the failing test first, run `npm test` and see it fail, then implement.
- Eval runs cost money (about $0.20 per phase case and $2 per implement case in qrspi). Run them only in the evaluation task at the end of each phase, or with `--case` while iterating.

---

## Phase 1: Question phase with an eval harness

- [x] Task 1.1: Package scaffold
  - File: `package.json`, `extensions/index.ts`, `test/package.test.ts`
  - Change: `package.json` with `"name": "qrspi-pi"`, `"version": "0.0.0"`, `"type": "module"`, `"license": "MIT"`, `"keywords": ["pi-package"]`, `"pi": { "extensions": ["./extensions/index.ts"] }`, `"peerDependencies": { "@earendil-works/pi-coding-agent": "*", "typebox": "*" }` (never `dependencies`; `<pi>/docs/packages.md:112-114`), and scripts `"test": "node --test"`, `"evals": "node evals/run.ts"`, `"evals:compare": "node evals/compare.ts"`. `extensions/index.ts` exports a default `(pi: ExtensionAPI) => {}`. The test asserts every `pi.extensions` path exists and no host package is in `dependencies`.
  - Test: `npm test`

- [x] Task 1.2: Prompt expansion
  - File: `src/prompt.ts`, `test/prompt.test.ts`
  - Change: `expandPrompt(template, vars: Record<string, string>)` replaces `{{NAME}}` and throws when a placeholder has no value or a value goes unused.
  - Test: `npm test`

- [x] Task 1.3: Plans folder naming
  - File: `src/plans-folder.ts`, `test/plans-folder.test.ts`
  - Change: `plansFolderFor(topic, today: Date)` returns `docs/plans/YYYY-MM-DD-<slug>`, where the slug is lowercase ASCII kebab-case of at most 5 words (`"Add rate limiting to the API"` → `add-rate-limiting-to-the`).
  - Test: `npm test`

- [x] Task 1.4: Question prompt, forked nearly verbatim
  - File: `prompts/question.md`, `test/prompts.test.ts`
  - Change: Copy `qrspi/commands/question.md` without frontmatter. Replace `$ARGUMENTS` with `{{TOPIC}}`. In Rounds, make the markdown round format (`:34-46`) the only format, removing the `AskUserQuestion` call and the "if `AskUserQuestion` isn't available" condition; keep the 4-question cap and the firmness inference rules unchanged (basic workflow, D11). In Output, write to `{{FOLDER}}`. Make the Continue Gate a plain-text prompt offering Revise and Stop; Continue arrives in iteration 2. `test/prompts.test.ts` asserts no file in `prompts/` contains `AskUserQuestion`, `CLAUDE_PLUGIN_ROOT`, `SendMessage`, `subagent_type` or `$ARGUMENTS`.
  - Test: `npm test`

- [x] Task 1.5: Wire /qrspi-question
  - File: `extensions/index.ts`
  - Change: Register `/qrspi-question` (`<pi>/docs/extensions.md:1754`). It computes the folder with `plansFolderFor(args, new Date())`, reads `prompts/question.md` resolved from `import.meta.url`, expands `{{TOPIC}}` and `{{FOLDER}}`, and sends it with `pi.sendUserMessage`. Empty args notify `Usage: /qrspi-question <topic>`.
  - Test: `npm test`; then in a scratch git repo, `pi -e <repo>/extensions/index.ts`, run `/qrspi-question add a --shout flag to greet.sh`, answer one markdown round, and check `docs/plans/<date>-add-a-shout-flag-to/decisions.md` exists.

- [x] Task 1.6: JSONL framing
  - File: `src/evals/jsonl.ts`, `test/evals/jsonl.test.ts`
  - Change: `createLineSplitter(onRecord)` accepts stdout chunks, splits on `\n` only, strips a trailing `\r`, parses each line as JSON and buffers partial lines. Cases: a record split across chunks; a JSON string containing `U+2028` stays one record (`<pi>/docs/rpc.md:50-54`).
  - Test: `npm test`

- [x] Task 1.7: RPC session
  - File: `src/evals/rpc-session.ts`, `test/evals/rpc-session.test.ts`
  - Change: `RpcSession` over an injected `spawn(cmd, args, { cwd })` port returning `{ stdin, stdout, stderr, exit }`.
    - `start({ cwd, extensionPath })` spawns `pi --mode rpc --no-session -e <extensionPath>`.
    - `prompt(text)` sends `{ id, type: "prompt", message }` and resolves with the run's events once `agent_settled` arrives; it resolves at once if the response disposition is `handled` (`<pi>/docs/rpc.md:58-69`).
    - `stats()` sends `get_session_stats` (`<pi>/docs/rpc-commands.md:526`) and `lastText()` sends `get_last_assistant_text`.
    - `onUiRequest(handler)` answers each `extension_ui_request` with `extension_ui_response`; with no handler it replies `cancelled: true` and records a harness error.
    - `stop()` closes stdin and waits for exit.

    Test with a fake child that replays recorded JSONL.
  - Test: `npm test`

- [x] Task 1.8: Scripted user (text replies)
  - File: `src/evals/user.ts`, `test/evals/user.test.ts`
  - Change: `scriptedUser({ replies: string[] })` returns `{ nextReply(): string | undefined }`, handing out replies in order and `undefined` once they run out (D22). Dialog rules come in Task 3.5.
  - Test: `npm test`

- [x] Task 1.9: Case loading
  - File: `src/evals/case.ts`, `test/evals/case.test.ts`
  - Change: `loadCase(dir)` reads `case.json` (`description`, `prompt`, `replies?: string[]`, `maxTurns`, `timeoutSeconds`, `runs?`) plus an optional `fixture.sh` path, and parses each `graders/*.md` into `{ name, type, ...flat frontmatter, rubric: body }`. Frontmatter is flat `key: value` lines, with values optionally single-quoted. Types are `file_exists` (`file`, a glob), `regex` (`file` glob or `transcript: true`, `pattern`), `tool_used` (`tool`, `input_match`, `min`, default 1), `command` (`command`, passing on exit 0) and `llm` (`focus: output | transcript`). An unknown type or missing key throws.
  - Test: `npm test`

- [x] Task 1.10: Deterministic graders
  - File: `src/evals/graders.ts`, `test/evals/graders.test.ts`
  - Change: `grade(grader, run)` where `run = { workdir, events, transcript, exec }`. File globs resolve with `fs.globSync` in `workdir`. `regex` passes if any matched file (or the transcript) matches. `tool_used` counts `tool_execution_start` events whose `toolName` equals `tool` and whose `JSON.stringify(args)` matches `input_match` (`<pi>/docs/json.md:105`). `command` runs `bash -lc <command>` in `workdir`. Returns `{ passed, detail }`.
  - Test: `npm test`

- [x] Task 1.11: LLM judge
  - File: `src/evals/judge.ts`, `test/evals/judge.test.ts`
  - Change: `judgePrompt(rubric, { focus, finalText, transcript })` frames the rubric and asks for `PASS` or `FAIL` on the first line, then one sentence why. `parseVerdict(text)` returns `{ passed, reason }` and throws on any other first word. `runJudge(prompt, exec)` calls `pi -p --no-session --no-extensions --no-skills --no-context-files --tools read,grep,find,ls` in the run's workdir (`<pi>/docs/cli.md:47`, `:102`, `:123`) on the session's default model (D23).
  - Test: `npm test`

- [x] Task 1.12: Eval runner and results
  - File: `src/evals/aggregate.ts`, `test/evals/aggregate.test.ts`, `evals/run.ts`
  - Change: `aggregate(label, runs)` builds `{ label, date, cases: { <name>: { runs, graders: { <grader>: passRate }, meanCost, meanWallSeconds, meanTurns, meanToolCalls } } }`.

    `evals/run.ts` takes `--case <glob>` (default `*`), `--runs <n>` (default from `case.json`, else 1) and `--label <name>`. For each run it:
    - makes a temp dir and runs `fixture.sh` there;
    - starts `RpcSession` with `<repo>/extensions/index.ts` and sends the prompt;
    - sends `nextReply()` after each settled run until replies run out or `maxTurns` is reached, with the case timeout over all of it;
    - collects events, assistant texts, `stats()` and wall time, then grades.

    It writes `evals/results/<label>.json` (refusing to overwrite without `--force`) and prints a per-case table.
  - Test: `npm test`

- [x] Task 1.13: Compare results
  - File: `src/evals/compare.ts`, `test/evals/compare.test.ts`, `evals/compare.ts`
  - Change: `compareResults(before, after)` returns one row per case and grader with both pass rates and the cost, time and turn deltas, plus `regressions` (a pass-rate drop of more than one run's worth at the smaller sample size, or a case or grader missing from `after`) and `watches` (smaller drops). `evals/compare.ts <labelA> <labelB>` reads both files, prints the table and exits 1 when there are regressions (D25).
  - Test: `npm test`

- [x] Task 1.14: Port the question cases
  - File: `evals/cases/question-decisions-output/`, `evals/cases/question-asks-only-yours/`
  - Change: Create each case's `case.json` from qrspi's `prompt.md`, with `runs` set per D25 (5 for phase cases, 3 for implement cases), with `/qrspi:question` replaced by `/qrspi-question` and `maxTurns` copied. Port the graders, replacing "Claude" with "the agent" in rubrics:
    - `question-decisions-output` (`qrspi/evals/question-decisions-output/graders/`): `wrote-decisions` becomes `file_exists` on `docs/plans/*/decisions.md`; `has-deferred` becomes `regex` on that glob with `## Deferred\n+- `; `has-depends-on` and `firmness-and-facts` are ported as their types require.
    - `question-asks-only-yours`: its `llm` grader with `focus: output` and `maxTurns: 1`.
  - Test: `npm run evals -- --case 'question-*' --runs 1 --label scratch && rm evals/results/scratch.json`

- [x] Task 1.15: Evaluate iteration 1
  - File: `evals/results/iteration-1.json`, `docs/experiments/iteration-1.md`
  - Change: Run `npm run evals -- --label iteration-1 --runs 3`. Write `docs/experiments/iteration-1.md` with:
    - purpose and audience;
    - pi version and model;
    - per-case pass rates, cost, time and turns;
    - observations, such as which graders were flaky;
    - the call: **keep** (baseline);
    - Related Documents.
  - Test: `test -s evals/results/iteration-1.json && grep -q "keep" docs/experiments/iteration-1.md`

- [x] Task 1.16: README
  - File: `README.md`
  - Change: Rename to `# qrspi-pi`; add install (`pi install ./` or `pi -e ./extensions/index.ts`), `/qrspi-question <topic>`, `npm test`, `npm run evals`, `npm run evals:compare`, the iteration plan, and Related Documents linking this plans folder and `docs/experiments/`.
  - Test: `grep -q "npm run evals" README.md && grep -q "qrspi-question" README.md`

- [x] Commit Phase 1

## Phase 2: Basic workflow end to end

- [x] Task 2.1: Phase registry and prerequisite checks
  - File: `src/phases.ts`, `test/phases.test.ts`
  - Change: `PHASES` in order `question → research → structure → plan → implement`, each `{ name, command: "qrspi-<name>", prompt: "<name>.md", requires?, writes, next? }`. `prerequisiteError(phase, folder, existingFiles)` returns `No <file> found in <folder>/. Run /qrspi-<previous> first.` (qrspi's Hard Gate wording) or `undefined`.
  - Test: `npm test`

- [x] Task 2.2: Research, structure and plan prompts, forked nearly verbatim
  - File: `prompts/research.md`, `prompts/structure.md`, `prompts/plan.md`, `prompts/question.md`
  - Change: Copy each from `qrspi/commands/<name>.md` without frontmatter and drop its Hard Gate (now in code). Replace:
    - `$ARGUMENTS` → `{{FOLDER}}`;
    - "Use the Glob tool" → "use `find`";
    - in research, "dispatch a parallel Explore agent" → "investigate each focus area yourself, one at a time" (D13);
    - in every Continue Gate, `read ${CLAUDE_PLUGIN_ROOT}/commands/<next>.md` → `read {{PROMPTS_DIR}}/<next>.md`, and `/qrspi:<next>` → `/qrspi-<next>`.

    Restore question's Continue option, pointing at research.
  - Test: `npm test`

- [x] Task 2.3: Basic implement prompt
  - File: `prompts/implement.md`
  - Change: A prompt that runs `{{FOLDER}}/plan.md` in this session with no subagents or reviews (D14, D16):
    - **Start:** print the plan summary and record `git rev-parse HEAD`.
    - **Each task:** write the failing test first, implement, run the task's Test and read the output (D17); after three red attempts, stop with a blocker report giving what was tried and the last 30 lines of output.
    - **After a pass:** tick the checkbox and `git add --` the task's files.
    - **Phase end:** `git add -- {{FOLDER}}`, then commit `Phase <n>: <name>`.
    - **End:** write `{{FOLDER}}/pr-body.md` from qrspi's PR body template (`qrspi/commands/implement.md:87-102`), using relative links when `gh repo view` fails, and tell the user to open the PR with their usual tooling (D18).
    - Keep qrspi's Scope Changes section (`:50-52`).
  - Test: `npm test`

- [x] Task 2.4: Wire the remaining commands
  - File: `extensions/index.ts`
  - Change: Register `/qrspi-research`, `/qrspi-structure`, `/qrspi-plan` and `/qrspi-implement` from `PHASES`. Each checks `prerequisiteError` against the folder in its args (notifying and returning on error), expands its prompt with `{{FOLDER}}` and `{{PROMPTS_DIR}}`, and sends it. `/qrspi-question` also passes `{{PROMPTS_DIR}}`.
  - Test: `npm test`

- [x] Task 2.5: Port the phase cases
  - File: `evals/cases/research-deferred/`, `evals/cases/structure-vertical-slices/`, `evals/cases/structure-no-files/`, `evals/cases/implement-dispatch/`, `evals/cases/implement-escalation/`
  - Change: Copy each case's `fixture.sh` from `qrspi/evals/<name>/`, replacing `/qrspi:` with `/qrspi-` in the plan text, and build `case.json` from its `prompt.md` the same way, with `runs` per D25. Port the graders:
    - **Content graders:** ported as they are; the old `target: { source: file, path }` becomes a flat `file:`.
    - **Write tool graders:** become `regex` on the file.
    - **Subagent, skill and model graders** (`*-agent`, `gate-effort`, `final-effort`, `escalated-to-opus`): dropped, since the basic workflow has none (D7, D14).
    - **`implement-dispatch` additions:** `command: bash test.sh` and `file_exists: docs/plans/2026-01-01-greeting/pr-body.md`.
    - **`implement-escalation` keeps:** `reports-blocker`, `no-phase-commit` (`command: '! git log --format=%s | grep -q "^Phase 1"'`), `acceptance-not-edited` and `acceptance-not-written`.
  - Test: `npm run evals -- --case 'structure-*' --runs 1 --label scratch && rm evals/results/scratch.json`

- [x] Task 2.6: Chain case
  - File: `evals/cases/chain-greeting/`
  - Change: `fixture.sh` is `qrspi/evals/implement-dispatch/fixture.sh` without the `docs/plans` section. Prompt: `/qrspi-question add a --shout flag and a default name to greet.sh`. Replies: `go with your recommendations`, then one continue reply per gate (`1`, matching the gate's first option). Graders:
    - `file_exists` for each of `docs/plans/*/{decisions,research,structure,plan}.md`;
    - `command: bash test.sh`;
    - `regex` on greet.sh for `world`;
    - `command: git log --format=%s | grep -q "^Phase 1"`.
  - Test: `npm run evals -- --case chain-greeting --runs 1 --label scratch && rm evals/results/scratch.json`

- [x] Task 2.7: Evaluate iteration 2
  - File: `evals/results/iteration-2.json`, `docs/experiments/iteration-2.md`
  - Change: Run `npm run evals -- --label iteration-2` and `npm run evals:compare iteration-1c iteration-2` (iteration-1c replaced iteration-1 as the question baseline; see `docs/experiments/iteration-1b.md` and `iteration-1c.md`); the question cases must not drop. Write the record as in Task 1.15. Note that this is the basic-workflow baseline for iterations 3–5, and add one line per implement case on whether the agent's reported Test pass matched the `command: bash test.sh` grader.
  - Test: `npm run evals:compare iteration-1c iteration-2 && test -s docs/experiments/iteration-2.md`

- [x] Task 2.8: README for the basic workflow
  - File: `README.md`
  - Change: Document `/qrspi-research`, `/qrspi-structure`, `/qrspi-plan`, `/qrspi-implement` and the chain, and state that iteration 2 is prose-driven like qrspi.
  - Test: `grep -q "qrspi-implement" README.md`

- [x] Commit Phase 2

## Phase 3: Code-owned gates and a fresh session per phase

- [x] Task 3.1: Dialogs port and scripted fake
  - File: `src/dialogs.ts`, `test/support/fake-dialogs.ts`, `test/fake-dialogs.test.ts`
  - Change: A `Dialogs` interface with `select(title, options)`, `input(title, placeholder?)` and `editor(title, prefill?)`, each returning `Promise<string | undefined>`: the TUI and RPC subset (`<pi>/docs/extensions.md:2838-2855`). `fakeDialogs(script)` answers from a queue, records each call, and throws on unexpected calls.
  - Test: `npm test`

- [x] Task 3.2: Gate logic
  - File: `src/gate.ts`, `test/gate.test.ts`
  - Change: `runGate(dialogs, nextCommand?)` shows `Continue to /<next>` (omitted without a next), `Revise…` and `Stop here for now`. `Revise…` opens `editor("Describe your revision")`, and a blank revision re-runs the gate. It returns `continue`, `revise` with text, or `stop`. `revisionPrompt(artifact, text)` tells the model to apply the revision in place without asking, then call `qrspi_phase_done` again.
  - Test: `npm test`

- [x] Task 3.3: Record Deferred and Open picks
  - File: `src/decisions.ts`, `src/decisions-update.ts`, `test/decisions-update.test.ts`
  - Change: `renderDecisionBlock(entry)` renders one `## D<n>:` block in the format of `qrspi/commands/question.md:104-127`. `nextDecisionId(md)`, `appendDecision(md, entry)` (inserts after the last D-block), `markDeferredResolved(md, bullet, id)` (appends ` → resolved as D<n>`, throwing if the bullet is not found) and `markOpenResolved(md, id, chosen)` (flips Firmness to `Preference` and sets Chosen).
  - Test: `npm test`

- [x] Task 3.4: Ask for picks
  - File: `src/ask.ts`, `test/ask.test.ts`
  - Change: `askPicks(dialogs, items: { key, title, options }[])` shows one `select` per item with its options plus `Leave unresolved`, and returns the picked label or `undefined` per key.
  - Test: `npm test`

- [x] Task 3.5: Scripted user answers dialogs
  - File: `src/evals/user.ts`, `test/evals/user.test.ts`, `evals/run.ts`
  - Change: Add `dialogs: { title: regex, choose?: regex, text?: string }[]` to the user script. `answerDialog(request)` takes the first rule whose `title` matches; `choose` picks the first matching option, and `text` answers `input` and `editor`. With no matching rule it cancels and records a harness error, which fails the run. `evals/run.ts` passes `answerDialog` to `RpcSession.onUiRequest`.
  - Test: `npm test`

- [x] Task 3.6: Prompts end on qrspi_phase_done
  - File: `prompts/question.md`, `prompts/research.md`, `prompts/structure.md`, `prompts/plan.md`, `test/prompts.test.ts`
  - Change: Replace each Continue Gate with "End by calling `qrspi_phase_done` with phase `<name>` and the artifact path". Research also passes each unresolved Open and Deferred decision as `{ key, title, options }`. `{{PROMPTS_DIR}}` is no longer used. Add `Continue Gate` and `PROMPTS_DIR` to the forbidden terms.
  - Test: `npm test`

- [x] Task 3.7: Wire gates and fresh sessions
  - File: `extensions/index.ts`, `src/ui-dialogs.ts`
  - Change: `src/ui-dialogs.ts` adapts `ctx.ui` to `Dialogs`. In `extensions/index.ts`:
    - Register `qrspi_phase_done` (`{ phase, artifact, picks? }`): it checks the artifact exists, stores the pending gate and returns `terminate: true` (`<pi>/docs/extensions.md:2306`).
    - On `agent_settled` with a pending gate:
      - research gates first run `askPicks` and write the picks with `appendDecision`, `markDeferredResolved` and `markOpenResolved`;
      - then `runGate`: revise sends `revisionPrompt`; continue sends `/<next> <folder>` with `pi.sendUserMessage(..., { expandPromptTemplates: true })`, because only command handlers can start sessions (`<pi>/docs/extensions.md:1320`); stop notifies.
    - The research, structure and plan commands start with `ctx.newSession({ parentSession, withSession: (c) => c.sendUserMessage(prompt) })`, capturing only plain strings (`<pi>/docs/extensions.md:1471-1512`). `/qrspi-question` keeps the current session.
  - Test: `npm test`; manual: in a bb thread, run `/qrspi-question` through Continue into research and confirm research starts in a new session.

- [x] Task 3.8: Update case scripts for dialogs
  - File: `evals/cases/*/case.json`
  - Change: Replace gate replies with dialog rules:
    - `chain-greeting`: `{ title: "^Continue|Revise|Stop", choose: "^Continue" }`, plus `{ title: ".*", choose: "^\\(a\\)|^1" }` for research picks;
    - single-phase cases: choose `^Stop`.
  - Test: `npm run evals -- --case chain-greeting --runs 1 --label scratch && rm evals/results/scratch.json`

- [x] Task 3.9: Evaluate iteration 3
  - File: `evals/results/iteration-3.json`, `docs/experiments/iteration-3.md`
  - Change: Run `npm run evals -- --label iteration-3` and `npm run evals:compare iteration-2 iteration-3`. The record states the call: **keep** if no pass rate drops and `chain-greeting` turns or cost fell; otherwise **rework** (say what) or **revert** (revert the Phase 3 commits).
  - Test: `npm run evals:compare iteration-2 iteration-3 && grep -Eq "keep|rework|revert" docs/experiments/iteration-3.md`

- [x] Task 3.10: README for the gate
  - File: `README.md`
  - Change: Describe Continue/Revise/Stop dialogs, the fresh session per phase, and recording picks at the research gate.
  - Test: `grep -q "Revise" README.md`

- [x] Commit Phase 3

## Phase 4: The qrspi-shaped question picker

- [ ] Task 4.1: Ask one question
  - File: `src/ask.ts`, `test/ask.test.ts`
  - Change: `askQuestion(dialogs, { id, title, stakes, options: { label, description }[], recommended })` shows one `select` titled `<title> — <stakes>`. Its entries are `<label> — <description>`, recommended first with ` (Recommended)`, then `Explain these options` and `Something else…`. It returns `choice`, `other` (with text from `input`), `clarify` (with text from `input`) or `cancelled`.
  - Test: `npm test`

- [ ] Task 4.2: Firmness pass
  - File: `src/ask.ts`, `test/ask.test.ts`
  - Change: `askFirmness(dialogs, answered)` repeats a `select` titled `Which of these are hard requirements?` listing the unpicked titles plus `None`. It stops at `None`, on cancel, or when all are picked, and returns the set of Firm ids (D11).
  - Test: `npm test`

- [ ] Task 4.3: Ask a round
  - File: `src/ask.ts`, `test/ask.test.ts`
  - Change: `askRound(dialogs, questions)` asks every question, then runs the firmness pass over `choice` and `other` answers. It returns one result per question with `firmness: "Firm" | "Preference"`; `clarify` and `cancelled` answers carry none.
  - Test: `npm test`

- [ ] Task 4.4: Render decisions.md
  - File: `src/decisions.ts`, `test/decisions.test.ts`
  - Change: `renderDecisions({ topic, date, decisions, deferred, focusAreas })` renders the full file using `renderDecisionBlock`, omitting `## Deferred` when it is empty. It throws when an Open decision's title appears in no focus area (`qrspi/commands/question.md:95`).
  - Test: `npm test`

- [ ] Task 4.5: Question prompt for the picker
  - File: `prompts/question.md`
  - Change: Each round is one `qrspi_ask` call holding the whole frontier (no 4-question cap). A `clarify` result means re-asking that question with expanded descriptions and recording nothing. Firmness comes from the tool's results, except **Open** when the user's text says so; delegation still settles the rest as Preference. Remove the markdown round format and the firmness inference rules (`qrspi/commands/question.md:88-94`, as forked). Write the file with `qrspi_write_decisions` instead of `write`.
  - Test: `npm test`

- [ ] Task 4.6: Wire the picker tools
  - File: `extensions/index.ts`
  - Change: Register `qrspi_ask` (a TypeBox schema matching Task 4.1's question shape; it calls `askRound` and returns the results as JSON text). When `ctx.hasUI` is false, it returns an error saying qrspi needs an interactive session (`<pi>/docs/extensions.md:1175`). Register `qrspi_write_decisions` (Task 4.4's input plus `folder`), which renders and writes `<folder>/decisions.md`.
  - Test: `npm test`

- [ ] Task 4.7: Picker eval cases
  - File: `evals/cases/question-firmness-explicit/`, `evals/cases/question-clarify/`, `evals/cases/question-asks-only-yours/case.json`, `evals/cases/chain-greeting/case.json`
  - Change:
    - **`question-firmness-explicit`:** answers every question with `(Recommended)` and marks the first question's title Firm in the firmness pass. Graders: a `regex` that exactly one `**Firmness:** Firm` appears, and an `llm` check that it sits on the decision the user marked.
    - **`question-clarify`:** answers the first question with `Explain these options` and text `what's the difference?`, then recommended. Grader: an `llm` check that the question was re-asked with expanded descriptions before any decision was recorded for it.
    - **Updates:** `question-asks-only-yours` grades the first `qrspi_ask` call (`tool_used` with `tool: qrspi_ask`, plus the `llm` rubric on the transcript). `chain-greeting` adds rules choosing `(Recommended)` and `^None`.
  - Test: `npm run evals -- --case 'question-*' --runs 1 --label scratch && rm evals/results/scratch.json`

- [ ] Task 4.8: Evaluate iteration 4
  - File: `evals/results/iteration-4.json`, `docs/experiments/iteration-4.md`
  - Change: Run `npm run evals -- --label iteration-4` and `npm run evals:compare iteration-3 iteration-4`. **Keep** if the question cases hold, the firmness case passes and question-phase turns don't rise; otherwise rework or revert.
  - Test: `npm run evals:compare iteration-3 iteration-4 && grep -Eq "keep|rework|revert" docs/experiments/iteration-4.md`

- [ ] Task 4.9: README for the picker
  - File: `README.md`
  - Change: Describe the picker: the recommendation, Explain, Something else and the firmness pass.
  - Test: `grep -q "hard requirements" README.md`

- [ ] Commit Phase 4

## Phase 5: Code-driven implement with verification and reviews

- [ ] Task 5.1: Parse plan.md
  - File: `src/plan-parser.ts`, `test/plan-parser.test.ts`
  - Change: `parsePlan(md)` returns `phases: { number, name, tasks: { id, title, text, files, test, done }[], committed }[]`. `text` is the whole checkbox block; `files` are the backticked paths on `File:` without `:line`. Test it against the plan inside `evals/cases/implement-dispatch/fixture.sh`. It throws on a task without `Test:`.
  - Test: `npm test`

- [ ] Task 5.2: Tick checkboxes
  - File: `src/plan-parser.ts`, `test/plan-parser.test.ts`
  - Change: `tickTask(md, id)` and `tickCommit(md, n)` tick `- [ ] Task <id>:` and `- [ ] Commit Phase <n>`, throwing if the line is not found.
  - Test: `npm test`

- [ ] Task 5.3: Implementer prompt and messages
  - File: `prompts/implementer.md`, `src/messages.ts`, `test/messages.test.ts`
  - Change: Fork `qrspi/agents/implementer.md` steps 1–5 (`:9-13`) without the reply protocol (`:17-21`). The implementer resolves ambiguity from the artifacts in `{{FOLDER}}`; if it can't, its reply starts with `BLOCKED:` and the question. The extension runs the Test. `taskMessage(task, folder)` includes the task's full text; `fixMessage(output)` includes the last 30 lines.
  - Test: `npm test`

- [ ] Task 5.4: Task loop
  - File: `src/task-loop.ts`, `test/task-loop.test.ts`
  - Change: `runTask(task, { send, verify })` sends `taskMessage` and verifies; on red it sends `fixMessage`, for up to 3 attempts in total, with no model change (D7). A reply starting `BLOCKED:` blocks at once. It returns `passed` (with attempts) or `blocked` (with reason and last output). Cases: pass first try, pass on the third attempt, blocked after three reds, blocked on `BLOCKED:`.
  - Test: `npm test`

- [ ] Task 5.5: Git helpers
  - File: `src/git.ts`, `test/git.test.ts`
  - Change: `parsePorcelain(text)` handles renames and quoted paths. `newlyChanged(before, after)`. `phaseCommitCommands(files, folder, n, name)` returns `git add -- <files> <folder>` then `git commit -m "Phase <n>: <name>"`, never `-A`.
  - Test: `npm test`

- [ ] Task 5.6: Live API holder
  - File: `src/live-api.ts`, `test/live-api.test.ts`
  - Change: The factory re-runs for each replacement session and old `pi` handles throw (`<pi>/docs/extensions.md:1476-1478`). `liveApi.set(pi)` and `liveApi.get()` hold the latest handle, and `get()` throws before any `set`. The factory calls `liveApi.set(pi)`.
  - Test: `npm test`

- [ ] Task 5.7: Code-driven /qrspi-implement
  - File: `extensions/index.ts`, `prompts/implement.md`
  - Change: Replace the prose implement (delete `prompts/implement.md`). The command checks the prerequisite, parses the plan and records `git rev-parse HEAD`. For the first unfinished phase it calls `ctx.newSession`, and inside `withSession`, for each unfinished task:
    - run `runTask` with `send` = `c.sendUserMessage`, then `c.waitForIdle()`, then the last assistant text from `c.sessionManager`;
    - `verify` = `liveApi.get().exec("bash", ["-lc", task.test])`;
    - diff `git status` around the task, `git add --` its files and tick it.

    A blocked task posts a `qrspi-blocker` message (`sendMessage`, `display: true`) and stops. When a phase is done, tick its commit line, commit, and recurse into the next phase with `c.newSession`.
  - Test: `npm test`; `npm run evals -- --case 'implement-*' --runs 1 --label scratch && rm evals/results/scratch.json`

- [ ] Task 5.8: Read-only review session
  - File: `extensions/review-session.ts`
  - Change: `runReviewSession({ cwd, prompt })` calls `createAgentSession({ cwd, tools: ["read", "grep", "find", "ls"], sessionManager: SessionManager.inMemory(cwd) })` on the session's model (`<pi>/examples/sdk/05-tools.ts:16-19`). It awaits `prompt()`, returns the last text and summed usage, and always calls `dispose()`. If in-process creation fails, it falls back to a `pi --mode json -p --no-session --tools read,grep,find,ls` subprocess (`<pi>/examples/extensions/subagent/index.ts:389-425`). Record which path ran in the iteration 5 record.
  - Test: exercised by Task 5.12's eval run

- [ ] Task 5.9: Review prompt, rubric and parser
  - File: `src/review.ts`, `test/review.test.ts`, `prompts/review.md`, `prompts/code-review-checklist.md`
  - Change:
    - `prompts/code-review-checklist.md` is `qrspi/skills/code-review/SKILL.md` without frontmatter.
    - `prompts/review.md` covers spec compliance (everything asked, nothing extra, where rewording is not an addition; from `qrspi/agents/spec-reviewer.md`), `{{CHECKLIST}}` without Plan Alignment, and simplification (dead code, duplication, needless abstraction, error-hiding defensive code; never change behavior). Findings are limited to files in the diff.
    - `reviewPrompt({ kind, tasks, diff })` asks for a final fenced `json` block `{ verdict: "approve" | "request_changes", summary, findings: [{ severity, file, line, issue }] }`. `parseFindings(text)` reads the last block and throws if it is missing or invalid.
  - Test: `npm test`

- [ ] Task 5.10: Snapshot and restore
  - File: `src/snapshot.ts`, `test/snapshot.test.ts`
  - Change: Over an `exec` port, `takeSnapshot` runs `git stash create` (output or `HEAD`) and `git ls-files --others --exclude-standard`. `restoreSnapshot` runs `git restore --source=<hash> --worktree -- :/` and deletes untracked files new since the snapshot. It never touches the index or the stash list.
  - Test: `npm test`

- [ ] Task 5.11: Review loop
  - File: `src/review-loop.ts`, `test/review-loop.test.ts`
  - Change: `reviewRange({ review, snapshot, restore, sendFix, verify })`. On `request_changes` it snapshots, sends the findings and verifies; red restores the snapshot and logs the round as reverted. After at most 3 rounds still at `request_changes`, it returns `blocked`. It returns `{ status, rounds, summary }`.
  - Test: `npm test`

- [ ] Task 5.12: Wire reviews, reviews.md and the PR body
  - File: `extensions/index.ts`, `src/pr-body.ts`, `test/pr-body.test.ts`
  - Change:
    - **`src/pr-body.ts`:** `githubSlug` (`"Phase 1: Greeting options"` → `phase-1-greeting-options`), `parseRemote` (SSH and HTTPS), and `renderPrBody` following `prompts/implement.md`'s PR Body section: template-aware (fill a repository PR template's headings and checklist, then add qrspi's Scope, Decisions and Artifacts), qrspi's structure otherwise. It lists only Firm decisions, puts `**Artifacts:**` last, and uses relative links with a leading `<!-- no GitHub remote: links are relative -->` when no remote exists.
    - **Phase review:** after each phase commit, run `reviewRange` over `git diff <phaseStart>..HEAD` with fixes sent to the phase session. Record review usage with `appendUsage({ kind: "subagent", note: "phase-review" })` (`<pi>/docs/extensions.md:1701-1714`), append each round to `<folder>/reviews.md`, and commit fixes as `Phase <n> quality gate`.
    - **Final review:** after the last phase, run a final review over `<baseSha>..HEAD` and commit `Final review fixes`.
    - **PR body:** print it in the final reply using the final review's summary, followed by "To open the PR, say: open the PR with the body above." Never write it to disk; never call `gh pr create`.
  - Test: `npm test`; `npm run evals -- --case implement-dispatch --runs 1 --label scratch && rm evals/results/scratch.json`

- [ ] Task 5.13: Implement case graders for iteration 5
  - File: `evals/cases/implement-dispatch/graders/`, `evals/cases/chain-greeting/graders/`
  - Change: Add `file_exists: docs/plans/*/reviews.md` and `regex` on it for `Final review` to both cases. Keep every earlier grader.
  - Test: `npm run evals -- --case implement-dispatch --runs 1 --label scratch && rm evals/results/scratch.json`

- [ ] Task 5.14: Evaluate iteration 5 and answer D7
  - File: `evals/results/iteration-5.json`, `docs/experiments/iteration-5.md`
  - Change: Run `npm run evals -- --label iteration-5`, `npm run evals:compare iteration-4 iteration-5` and `npm run evals:compare iteration-2 iteration-5`. The record covers:
    - the keep, rework or revert call;
    - reported-versus-real Test passes against iteration 2;
    - review findings per run;
    - cost and time against iteration 2 and against qrspi's comparison run (`qrspi/docs/plans/2026-11-01-implement-model-selection/comparison.md:17-18`, noting the plans differ in size);
    - a cost split between implementer and reviewer sessions, ending in a recommendation on whether to build a model-selection iteration (D7).
  - Test: `npm run evals:compare iteration-4 iteration-5 && grep -q "model selection" docs/experiments/iteration-5.md`

- [ ] Task 5.15: Release 0.1.0
  - File: `package.json`, `README.md`
  - Change: Set `"version": "0.1.0"`. Document code-driven implement, reviews, `reviews.md`, the PR body hand-off, the experiment records and the Out of Scope list from [structure.md](structure.md).
  - Test: `grep -q '"version": "0.1.0"' package.json && grep -q "reviews.md" README.md`

- [ ] Commit Phase 5
