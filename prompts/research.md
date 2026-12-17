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

If there are Open or Deferred Decisions, print those in full (title, options, tradeoffs) regardless of the outline-only rule above — the user needs that detail to resolve them — and tell the user which ones still need a call before `/qrspi-structure`, offering to record their answers back into `decisions.md` before running the Continue Gate: flip an Open entry to `Firm`/`Preference`; record a Deferred pick as a new `## D<next>` entry after the last D-entry (Firmness: Preference, with `**Depends on:**`) and mark its bullet in `## Deferred` (e.g. "→ resolved as D<n>").

Run the Continue Gate below.

## Continue Gate

Ask in plain text, presenting exactly these 2 numbered options, then end the turn and wait:

1. **Continue to `/qrspi-structure`** (recommended, default) — no changes needed. If unresolved Open or Deferred Decisions remain, note them as a caveat in this option's text. When the user picks it, immediately continue in this same turn: read `{{PROMPTS_DIR}}/structure.md` and follow its instructions. Its placeholders in double curly braces stand for this plans folder (`{{FOLDER}}`) and the prompts directory (`{{PROMPTS_DIR}}`). Do not wait for the user to type the command themselves.
2. **Stop here for now** — acknowledge and end the turn.

If the user answers with anything besides a clear continue or stop, treat the typed text as the revision — unless it's blank or whitespace-only, in which case re-run this gate unchanged. Otherwise, apply it as an edit to `research.md` in place (do not ask before saving; a pick for an Open or Deferred Decision is also recorded in `decisions.md` as described above), re-print the updated outline, then run this gate again.
