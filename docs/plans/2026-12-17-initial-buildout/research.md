# Research: qrspi-pi initial buildout
Date: 2026-12-17
Decisions: [decisions.md](decisions.md)

Path prefixes used below:
- `<pi>` = `~/.local/share/betterup-pi/runtimes/1.8.0/node_modules/@earendil-works/pi-coding-agent` (pi 1.8.0, the installed runtime)
- `qrspi/` = a checkout of [wireframe/qrspi](https://github.com/wireframe/qrspi) at `28300f7` (0.7.1)

## Package layout and extension loading
**Findings:**
- A package is a directory with `package.json`; a `pi` key lists `extensions`, `skills`, `prompts`, `themes` paths relative to the root. Reference: `<pi>/docs/packages.md:67`
- Host packages (`@earendil-works/pi-coding-agent`, `pi-ai`, `pi-agent-core`, `pi-tui`, `typebox`) go in `peerDependencies` with `"*"` and must not be in `dependencies`. Reference: `<pi>/docs/packages.md:112-114`
- A local checkout installs with `pi install ./local-package` (no copy; loaded from the path) or for one run with `pi -e <path>`. Reference: `<pi>/docs/packages.md:14`, `<pi>/docs/packages.md:28`
- Extensions load through jiti, so `.ts` runs without a build step. Reference: `<pi>/docs/extensions.md:211`
- The `pi-package` keyword makes an npm package discoverable in the gallery. Reference: `<pi>/docs/packages.md` ("Create a package")

## Commands, arguments and prompt entry points
**Findings:**
- `pi.registerCommand(name, { description, handler(args, ctx) })` registers `/name`; duplicate names get `:1`/`:2` suffixes, so a `:` in a name collides with that scheme. Reference: `<pi>/docs/extensions.md:1754`
- Command handlers get `ExtensionCommandContext`, which adds `waitForIdle()`, `newSession()`, `fork()`, `navigateTree()`, `switchSession()`. Reference: `<pi>/docs/extensions.md:1320`
- `pi.sendUserMessage(text, { expandPromptTemplates: true })` dispatches extension commands and expands templates and skills; without it, text is sent literally. While streaming, `deliverAs: "steer" | "followUp"` is required. Reference: `<pi>/docs/extensions.md:1651-1680`
- Prompt templates substitute `$ARGUMENTS`, `$1`, `${@:N}`; the filename is the command name. Templates have no variable for their own directory. Reference: `<pi>/docs/prompt-templates.md:43`
- Skills receive arguments appended as a user request (no substitution); `disable-model-invocation: true` hides a skill from the catalog. Pi tells the model the skill's location so relative paths resolve. Reference: `<pi>/docs/skills.md:47`, `<pi>/docs/skills.md:53`

## Detecting that a phase finished
**Findings:**
- `agent_end` can be followed by retries, compaction or queued follow-ups; `agent_settled` is final and fires once Pi won't continue on its own; work requested from it starts after all settled handlers finish. `agent_before_settle` can append entries and request one continuation. Reference: `<pi>/docs/extensions.md:663-695`
- A custom tool registered with `pi.registerTool` receives a context with `ctx.ui`; returning `terminate: true` skips the follow-up model call when every result in the batch terminates. Reference: `<pi>/docs/extensions.md:1582`, `<pi>/docs/extensions.md:2306`, `<pi>/examples/extensions/structured-output.ts:42`
- Tool parameters are JSON Schema (TypeBox); `promptGuidelines` add rules to the system prompt and must name the tool. Reference: `<pi>/docs/extensions.md:1588-1592`

## Session control: fresh sessions, models, waiting
**Findings:**
- `ctx.newSession({ parentSession, setup, withSession })` replaces the active session; `withSession` receives a fresh context with async `sendUserMessage()`. Captured old `pi`/`ctx` objects are stale and throw after replacement. Reference: `<pi>/docs/extensions.md:1350-1381`, `<pi>/docs/extensions.md:1471-1512`
- `newSession` is only on `ExtensionCommandContext` (command handlers), not on tool or event contexts. Reference: `<pi>/docs/extensions.md:1320`, `<pi>/docs/extensions.md:1163`
- `ctx.waitForIdle()` waits for the agent to settle, including retries and queued continuations. Reference: `<pi>/docs/extensions.md:1337`
- The extension factory runs again for each replacement session, and captured old `pi` handles throw, so post-replacement calls need the latest handle. Reference: `<pi>/docs/extensions.md:1476-1478`
- `ctx.navigateTree(id, { summarize })` can return to an earlier entry with a summary of the abandoned branch. Reference: `<pi>/docs/extensions.md:1409`

## Extension UI in TUI and RPC (bb)
**Findings:**
- Dialogs available everywhere a UI exists: `select(title, options)`, `confirm(title, message)`, `input(title, placeholder)`, `editor(title, prefill)`; all support `timeout`. Reference: `<pi>/docs/extensions.md:2838-2855`
- In RPC mode dialogs become `extension_ui_request`/`extension_ui_response` pairs; `custom()` returns `undefined`, and footer, header, autocomplete and editor-component calls are no-ops. Reference: `<pi>/docs/rpc-extension-ui.md:7`, `<pi>/docs/rpc-extension-ui.md:16-24`
- `select` returns the chosen option string or `cancelled`; there is no multi-select dialog. Reference: `<pi>/docs/rpc-extension-ui.md:31-46`
- `ctx.mode` is `tui | rpc | json | print`; `ctx.hasUI` is false in print and JSON modes, where dialogs are no-ops. Reference: `<pi>/docs/extensions.md:1171-1177`, `<pi>/docs/extensions.md:3287-3296`
- pi's sample `question.ts` and `questionnaire.ts` tools render through `ctx.ui.custom()`, so neither works in RPC. Reference: `<pi>/examples/extensions/question.ts:73`, `<pi>/examples/extensions/questionnaire.ts:110`
- This bb thread's pi process is started by bb's host daemon (parent process `bb … host-daemon`), consistent with RPC mode.

## Isolated child agents
**Findings:**
- `createAgentSession({ model, thinkingLevel, tools, sessionManager, cwd })` is exported from `@earendil-works/pi-coding-agent`, as are `SessionManager` and `createReadOnlyTools`. Reference: `<pi>/dist/index.d.ts:20-21`, `<pi>/docs/sdk.md:96-106`
- `SessionManager.inMemory()` gives a session with no file; `session.prompt()` resolves when the run finishes; `session.getLastAssistantText()` returns the reply; `dispose()` cleans up. Reference: `<pi>/docs/sdk.md:7-18`, `<pi>/docs/sdk.md:48`
- Tool selection by name, e.g. `tools: ["read", "grep", "find", "ls"]` for read-only. Reference: `<pi>/examples/sdk/05-tools.ts:16-19`
- No example in `<pi>/examples/extensions/` calls `createAgentSession` from inside an extension; the docs don't say whether it is supported there.
- pi's sample subagent extension spawns `pi --mode json -p --no-session [--model M] [--tools T] --append-system-prompt <file>` and parses the JSON events. Reference: `<pi>/examples/extensions/subagent/index.ts:389-425`
- JSON mode emits `tool_execution_start|end` with `toolName`, `args`, `result`, `isError`. Reference: `<pi>/docs/json.md:105-107`

## Running shell commands
**Findings:**
- `pi.exec(cmd, args, { cwd, signal, timeout, maxBuffer })` runs without a shell and returns `{ stdout, stderr, code, killed, truncated }`. Reference: `<pi>/docs/extensions.md:1914-1923`
- A plan's Test field is a shell string (e.g. `bash test.sh`), so running it through `pi.exec` needs `bash -lc <test>`. Reference: `qrspi/evals/implement-dispatch/fixture.sh` (plan.md heredoc, "Test: bash test.sh")

## Driving pi headless over RPC
**Findings:**
- `pi --mode rpc --no-session` runs pi as a long-lived child process speaking JSONL on stdin and stdout; normal CLI options (`-e`, `--model`, `--session-dir`) still apply, and the child's working directory sets the project. Reference: `<pi>/docs/rpc.md:12-20`
- Records split on LF only; Node's `readline` also splits on `U+2028`/`U+2029` and must not be used. Reference: `<pi>/docs/rpc.md:50-54`
- A `prompt` response only means accepted (`disposition: started | queued | handled`); a client waits for `agent_settled` to know the run finished. Reference: `<pi>/docs/rpc.md:58-69`
- Extension dialogs arrive as `extension_ui_request` (`method: select | confirm | input | editor`, `id`, `title`, `options`); the client answers with `extension_ui_response` carrying the same `id` and `value`, `confirmed` or `cancelled`. Reference: `<pi>/docs/rpc-extension-ui.md:7`, `<pi>/docs/rpc-extension-ui.md:31-95`, `<pi>/docs/rpc-extension-ui.md:179`
- `get_session_stats` returns user and assistant message counts, tool calls, tokens and `cost` for the whole session; `get_last_assistant_text` returns the final reply. Reference: `<pi>/docs/rpc-commands.md:526-566`, `<pi>/docs/rpc-commands.md:747`
- pi exports an `RpcClient` (`promptAndWait`, `getSessionStats`, `getLastAssistantText`) with no method for answering extension dialogs. Reference: `<pi>/dist/modes/rpc/rpc-client.d.ts:35`, `:169`, `:222`, `:247`
- An in-process SDK session accepts `bindExtensions({ uiContext, commandContextActions })`, so a host can supply its own dialog implementation and session-replacement actions. Reference: `<pi>/dist/core/agent-session.d.ts:168-175`
- `pi -p --no-session --tools read` runs one prompt and prints the final text, the shape an LLM judge needs. Reference: `<pi>/docs/cli.md:47`, `<pi>/docs/cli.md:102`, `<pi>/docs/cli.md:123`

## qrspi's eval cases and graders
**Findings:**
- A case is a directory with `prompt.md` (frontmatter `description`, `max_turns`, `timeout_seconds`, `allowed_tools`; body is the user's prompt), optional `case.yaml` naming a `fixture.sh` scaffold script, and `graders/*.md`. Reference: `qrspi/evals/implement-dispatch/case.yaml`, `qrspi/evals/question-decisions-output/prompt.md`
- Grader frontmatter types: `tool_used` (`tool`, regex `input_match`, `min`), `regex` (`target: { source: file, path }`, `pattern`), and `llm` (`focus: trace | output`, rubric in the body, PASS/FAIL). Reference: `qrspi/evals/implement-dispatch/graders/gate-agent.md`, `qrspi/evals/implement-dispatch/graders/greeting-works.md`, `qrspi/evals/research-deferred/graders/deferred-handled.md`
- Graders name Claude Code tools (`Write`, `Agent`, `Skill`) and agent ids (`qrspi:quality-gate`); pi's tools are lowercase (`write`, `bash`) and there are no subagents in the basic workflow. Reference: `qrspi/evals/question-decisions-output/graders/has-deferred.md`
- `question-decisions-output` front-loads answers in the prompt ("Don't ask me anything"), so it needs no simulated replies; `question-asks-only-yours` grades only the first round. Reference: `qrspi/evals/question-decisions-output/prompt.md`, `qrspi/evals/question-asks-only-yours/prompt.md`
- Costs: phase cases about $0.20 and under a minute, `implement-dispatch` about $2 and 5 minutes, `implement-escalation` about $0.70. LLM-judged cases are flaky (2 of 3, 4 of 5 pass rates recorded), and the default Haiku judge misjudged some rubrics. Reference: `qrspi/evals/README.md:28`, `:37`, `:51`, `:74`, "Known issues"
- `AskUserQuestion` is unavailable in Claude Code eval runs, so qrspi's question evals only exercise the markdown fallback. Reference: `qrspi/evals/README.md:14`

## Method versus control flow in qrspi
**Findings:**
- `question.md`: method in Rules (`qrspi/commands/question.md:14-25`), Writing Options (`:50-78`), firmness definitions (`:82-86`). Tool-shaped: one `AskUserQuestion` call of at most 4 questions with 2-4 options (`:29`), markdown fallback format (`:34-46`), firmness inference from clicks vs typed text (`:88-94`), "Clarification replies are not answers" (`:78`), Continue Gate (`:132-139`).
- `research.md`, `structure.md`, `plan.md`: method in Rules (`research.md:19-26`, `structure.md:19-29`, `plan.md:19-30`) and output formats; control flow in Hard Gate (`:8-13` each) and Continue Gate, which chains phases by reading `${CLAUDE_PLUGIN_ROOT}/commands/<next>.md` in the same turn (`research.md:72`, `structure.md:65`, `plan.md:77`).
- `implement.md`: method in Scope Changes (`qrspi/commands/implement.md:50-52`) and the PR body template (`:87-102`). Control flow: failure counting and Opus escalation (`:34`), review ordering and staging (`:35-38`), blockers (`:40-48`), quality-gate table and commit rules (`:54-72`).
- `agents/implementer.md`: method in steps 1-5 (`qrspi/agents/implementer.md:9-13`); the `DONE|QUESTION|FAILED` reply protocol (`:17-21`) exists for the dispatcher to parse.
- `agents/quality-gate.md`: snapshot/restore via literal `git stash create` hashes because "Shell variables do not survive between Bash calls" (`qrspi/agents/quality-gate.md:10`).
- `skills/code-review/SKILL.md`: a harness-neutral checklist with a response format. Reference: `qrspi/skills/code-review/SKILL.md`

## Fixtures and the comparison run
**Findings:**
- `implement-dispatch/fixture.sh` builds a git repo with `greet.sh`, `test.sh` and a one-phase, two-task plan (`--shout`, default name) under `docs/plans/2026-01-01-greeting/`. Reference: `qrspi/evals/implement-dispatch/fixture.sh`
- `implement-escalation` uses an acceptance check against a checksum of random bytes so it can never pass; it expects escalation, then a blocker, with no phase commit. Reference: `qrspi/evals/README.md` ("Implement cases")
- The comparison run: new arm $10.23 and 19.8 min on a 15-task plan; Opus was 84% of cost, mostly the orchestrator re-reading context over 64 turns; gates were about 11 of the 19.8 minutes. Reference: `qrspi/docs/plans/2026-11-01-implement-model-selection/comparison.md:17-18`, `:26`

## Testing extension logic
**Findings:**
- `@betterup/pi-engineering` keeps pure logic in `.mjs` modules beside a thin `extensions/index.ts` and unit-tests them with a Node script. Reference: `~/.pi/agent/npm/node_modules/@betterup/pi-engineering/README.md:12`
- Node v25.6.1 is installed locally; pi requires Node 22.19+. Reference: `<pi>/README.md` ("Pi requires Node.js 22.19 or newer")

## Pull request constraints
**Findings:**
- `@betterup/pi-engineering` (installed for this user) blocks direct PR creation through Bash and provides a `create_pull_request` tool fed by its `pr-creation` skill. Reference: `~/.pi/agent/npm/node_modules/@betterup/pi-engineering/README.md:13`
- The fixtures have no git remote, so qrspi's implement runs stop at the PR step. Reference: `qrspi/evals/README.md` ("Runs end at the Open Pull Request step")

## Patterns Observed
- Existing pi packages separate pure logic from pi glue so the logic is testable without a running pi.
- pi APIs that replace the session (`newSession`) hand back a fresh context and invalidate captured ones; code that spans phases must pass plain data, not contexts.
- pi exposes dialogs as single calls; anything richer (rounds, firmness) is a sequence of dialogs.

## Constraints Discovered
- `newSession` is reachable only from a command handler. A gate that runs in an event or tool handler must route Continue through a command, e.g. `sendUserMessage("/qrspi-<next> …", { expandPromptTemplates: true })`.
- No multi-select dialog in RPC, and no custom components, so a question round is a sequence of `select` calls.
- Calling `createAgentSession` from inside an extension is undocumented; it needs a spike before review sessions rely on it.
- The installed PR guard means a code path that opens PRs with `gh` would sidestep a guardrail the user's environment deliberately applies.
- `:` in command names collides with pi's duplicate-suffix scheme, so `/qrspi:question` becomes `/qrspi-question`.

## Deferred Decisions (must be resolved before /structure)
- **How phase commands are registered and how their prompt text is loaded:** (a) Extension commands `/qrspi-<phase>` read `prompts/<phase>.md` from the package directory, check the prerequisite artifact in code and send the expanded prompt; the extension knows its own path. (b) Prompt templates: zero code, `$ARGUMENTS` works, but no prerequisite check in code and no package-path variable for chaining. (c) Skills with `disable-model-invocation: true`: the model learns the skill's path, arguments are appended rather than substituted, and checks stay in prose. Still unresolved — the user picks before structuring (no option is recommended).
- **How a phase signals that it finished, and how the gate runs:** (a) The phase prompt ends by calling a `qrspi_phase_done` tool (artifact path, `terminate: true`); the extension shows the gate on `agent_settled`. (b) The extension checks on every `agent_settled` whether the phase's artifact appeared since the command started. (c) The model asks the gate itself through a tool, as today. Option (a) gives an explicit signal; (b) needs no model cooperation but can't tell a finished phase from a paused one; (c) keeps the gate in prose. Still unresolved — the user picks before structuring (no option is recommended).
- **Whether Continue starts a fresh session per phase:** (a) Fresh session per phase via `newSession`, artifacts as the only hand-off, `parentSession` linking the chain. (b) One session for all phases, as in qrspi. (a) keeps each phase's context to its artifacts; (b) keeps the conversation (e.g. the question round's nuance) visible to later phases. Still unresolved — the user picks before structuring (no option is recommended).
- **How a question round is presented and how firmness is captured:** (a) One `select` per question, options in order with the recommendation marked, plus "Explain these options" and "Something else…" (opens `input`); after the round, a repeated `select` "Which of these are hard requirements?" listing the round's answers plus "None". (b) The same, with a `confirm` "Hard requirement?" after every answer. (c) The same selects, with firmness inferred from typed text as in `qrspi/commands/question.md:88-94`. (a) adds one dialog per round, (b) one per question, (c) none but keeps the inference rules. Still unresolved — the user picks before structuring (no option is recommended).
- **Whether `decisions.md` is rendered by code:** (a) A `qrspi_write_decisions` tool takes decisions, Deferred bullets and focus areas as structured fields; code renders the markdown. (b) The model writes the file with `write`, as today. (a) fixes the format and makes answers countable; (b) needs no schema and lets the model phrase entries freely. Still unresolved — the user picks before structuring (no option is recommended).
- **How research covers its focus areas:** (a) One session reads the code for every focus area. (b) Parallel read-only child sessions, one per focus area. (b) depends on the child-session spike; (a) has no dependency and puts all findings in one context. Still unresolved — the user picks before structuring (no option is recommended).
- **How implementer work runs:** (a) In the session running the phase: a prompt (or later the extension) sends each task and waits with `waitForIdle()`. (b) A fresh child session per task, as in qrspi. (a) shows the work in the user's transcript and keeps earlier tasks in context; (b) isolates each task's context and needs a child-session mechanism. Still unresolved — the user picks before structuring (no option is recommended).
- **How reviewer sessions are created:** (a) In-process `createAgentSession` with `SessionManager.inMemory()` and read-only tools. (b) A `pi --mode json -p --no-session --tools … --model …` subprocess parsed from JSON events. (a) is undocumented inside extensions; (b) is the pattern pi's sample subagent uses and adds process start-up per review. Still unresolved — the user picks before structuring (no option is recommended).
- **Which review roles run, and what replaces `/simplify` and `/code-review`:** qrspi model-selection D7 chose per-task spec and checklist reviews, with `/code-review` only at seams. (a) Per-task spec and checklist reviews plus a phase review and a final review. (b) No per-task review; one phase review covering spec compliance across the phase's tasks, the `code-review` checklist and simplification, then a final whole-diff review. (c) Only a final review. Claude Code's bundled skills have no pi equivalent, so each review's criteria come from qrspi's own `code-review` checklist plus a written simplification rubric. Still unresolved — the user picks before structuring (no option is recommended).
- **Who verifies a task passed:** (a) The extension runs the task's Test with `pi.exec("bash", ["-lc", test])` and uses the exit code. (b) The implementer reports the result, as with qrspi's `DONE`. (a) removes the reply protocol for passing; (b) needs no shell access from the extension. Still unresolved — the user picks before structuring (no option is recommended).
- **What happens at the pull request step:** (a) Out of scope: write `pr-body.md` into the plans folder and tell the user to open the PR with their usual tooling. (b) Hand off to the agent with a prompt to open the PR using the environment's PR tooling (`create_pull_request` here). (b) depends on per-environment tooling; (a) leaves the last step manual. Still unresolved — the user picks before structuring (no option is recommended).
- **How the extension's logic is tested:** (a) Pure logic in `src/*.ts` with no runtime pi imports, tested with `node --test` (Node's built-in TypeScript type stripping), glue checked by a manual run. (b) Pure logic in `.mjs` tested by a Node script, as `pi-engineering` does. (c) A test framework such as Vitest as a dev dependency. Still unresolved — the user picks before structuring (no option is recommended).
- **How eval runs drive pi headless:** (a) A `pi --mode rpc` subprocess with the repo's own JSONL client, answering `extension_ui_request` records. (b) pi's `RpcClient`, which can't answer dialogs. (c) An in-process SDK session with an injected `uiContext` and `commandContextActions`. (a) uses the same mode as bb; (c) avoids process start-up but must reimplement session replacement for commands. Still unresolved — the user picks before structuring (no option is recommended).
- **How the user is simulated:** (a) Scripted answers per case: ordered text replies, and rules that match a dialog and give a label or text. (b) An LLM persona with a brief that answers whatever is asked. (a) is deterministic and breaks when questions change; (b) adapts to new questions and adds its own variance and cost. Still unresolved — the user picks before structuring (no option is recommended).
- **Which graders the suite uses:** (a) Deterministic only (files, regex, tool calls, exit codes). (b) Deterministic plus an LLM judge for qrspi's rubric graders. (c) An LLM judge only. qrspi's rubric graders recorded pass rates between 1 of 3 and 5 of 5. Still unresolved — the user picks before structuring (no option is recommended).
- **Where eval cases live, and their format:** (a) qrspi's layout and grader frontmatter, renamed for pi tools. (b) TypeScript test files per case. (a) ports qrspi's cases with renames; (b) puts cases and graders in one typed language. Still unresolved — the user picks before structuring (no option is recommended).
- **How results are stored and compared:** (a) Committed per-iteration results files with a compare script. (b) Results kept outside the repo, compared by hand. Still unresolved — the user picks before structuring (no option is recommended).
- **Which qrspi eval cases are ported first:** (a) All at once in the first iteration. (b) Each phase's cases in the iteration that adds that phase. Still unresolved — the user picks before structuring (no option is recommended).
