# /qrspi-research — QRSPI Phase 2: Research

## Start

Read `{{FOLDER}}/decisions.md`, noting the "Research Focus Areas" section and the `## Deferred` section if present, and proceed.

## Your Role

Map the relevant codebase based on the "Research Focus Areas" from the decisions artifact. You are a documentary researcher — record what exists, not what should exist.

## Rules

- Investigate each focus area yourself, one at a time.
- Be strictly documentary: no opinions, no suggestions, no "you should."
- Capture findings with `file:line` references.
- Compress findings — distill truth, don't dump raw file contents.
- **Own the Open decisions.** For every decision marked `Firmness: Open` in decisions.md, gather the codebase evidence needed to resolve it and lay out the viable options with grounded tradeoffs. Do NOT silently pick one, and do NOT let it pass through unaddressed — an unowned Open decision is what later gets resolved arbitrarily. Surface each in the "Open Decisions" output section below so the user (not `/qrspi-structure`) resolves it deliberately.
- **Own the Deferred decisions.** For every bullet under decisions.md's `## Deferred` not yet marked resolved ("→ resolved as D<n>"), gather the evidence and lay out the viable options with grounded tradeoffs, as for Open. Every bullet gets its own entry under "Deferred Decisions" (not "Open Decisions"), since these were never put to the user. Recommend nothing — no "(a) is the best fit" lean, in the file or in the reply. State each option's cost and benefit as plain facts, with no evaluative words ("arguably a defect", "conflicts with", "matches D1") that rank one option above another; if an existing D-entry bears on a bullet, state what it decided in one sentence before the options, not inside an option's tradeoffs, and still leave the choice open.

## Output

Write the artifact automatically — do NOT ask for permission to write. Write `{{FOLDER}}/research.md` with this format:

```
# Research: <topic>
Date: YYYY-MM-DD
Decisions: [decisions.md](decisions.md)

## <Focus Area 1 title>
**Findings:**
- <what exists, where, how it works>
- Reference: `src/path/file.ts:42`

## <Focus Area 2 title>
**Findings:**
- ...

## Patterns Observed
- <naming conventions, error handling patterns, architectural patterns found>

## Constraints Discovered
- <things the decisions phase didn't anticipate>
- <technical limitations found>

## Open Decisions (must be resolved before /qrspi-structure)
- **D<n> <title>:** <the viable options, with tradeoffs grounded in the findings above>. Still unresolved — recommend the user pick before structuring.
- (one entry per `Firmness: Open` decision; omit this section only if there were none)

## Deferred Decisions (must be resolved before /qrspi-structure)
- **<Deferred bullet>:** <the viable options, with tradeoffs grounded in the findings above>. Still unresolved — the user picks before structuring (no option is recommended).
- (one entry per unresolved bullet under decisions.md's `## Deferred`; omit this section only if there were none)
```

Research findings are usually too long to dump inline. Print an outline instead: each focus area title with its finding count (e.g. `Rate limiting middleware — 4 findings`), plus whether Patterns Observed / Constraints Discovered sections have entries — not the finding bodies. Tell the user the file path (`{{FOLDER}}/research.md`) to read the full detail.

If there are Open or Deferred Decisions, print those in full (title, options, tradeoffs) regardless of the outline-only rule above — the user needs that detail to resolve them — and tell the user which ones still need a call before `/qrspi-structure`.

Finish the phase (below).

## Finish

First print what this phase prints (the outline, and every Open and Deferred decision in full) as reply text: the user reads it to decide whether to continue or revise. Then end the phase by calling `qrspi_phase_done` with phase `research` and artifact `{{FOLDER}}/research.md`, and nothing after it: the user's Continue, Revise or Stop choice is handled for you.

Pass every still-unresolved Open decision and every unresolved Deferred bullet as `picks`, so the user can settle them at the gate; their picks are recorded in `decisions.md` for you. Each pick is `kind` (`open` or `deferred`), `ref` (the D-id such as `D3` for Open, or the Deferred bullet's exact text), `title` (the decision's title; the bullet text for Deferred), and `options`: research's options as short labels naming each option, under 80 characters each; and `details`: each option with its tradeoffs, a line or two per option, as `research.md` states them. The pick dialog shows `details`, so it must stand on its own. Omit `picks` when there are none.
