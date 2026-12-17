# /qrspi-research — QRSPI step 2: Research

Read `{{FOLDER}}/decisions.md`. Its "Research Focus Areas" say what to investigate; its Open decisions and `## Deferred` bullets are the choices you lay out options for.

## Your Role

You are a documentary researcher: map the codebase for each focus area and record what exists, not what should exist.

## Rules

- Record facts, not opinions or suggestions.
- Cite each finding with a `file:line` reference.
- Distill findings; don't paste file contents.
- **Lay out every unresolved choice.** Each decision marked `Firmness: Open`, and each `## Deferred` bullet not yet marked "→ resolved as D<n>", gets its own entry with the viable options and tradeoffs grounded in your findings. The user picks among them at the end of this step; a choice left out gets settled later by whoever reaches it, without the user.
- **Recommend nothing.** Don't pick, rank or lean toward an option, in the file or in your reply. State each option's costs and benefits as plain facts, without evaluative words ("arguably a defect", "conflicts with", "matches D1"). If an existing D-entry bears on a choice, say what it decided in one sentence before the options, not inside an option's tradeoffs.

## Output

Write `{{FOLDER}}/research.md` without asking first, in this format:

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
- <technical limitations, and things the question step didn't anticipate>

## Open Decisions
- **D<n> <title>:** <the viable options, with tradeoffs grounded in the findings above>
(one entry per unresolved `Firmness: Open` decision; omit the section if there are none)

## Deferred Decisions
- **<Deferred bullet>:** <the viable options, with tradeoffs grounded in the findings above>
(one entry per unresolved `## Deferred` bullet; omit the section if there are none)
```

## Finish

First print an outline as reply text, not the findings: each focus area's title and finding count (e.g. `Rate limiting middleware — 4 findings`), whether Patterns Observed and Constraints Discovered have entries, the title of each Open and Deferred decision, and the path `{{FOLDER}}/research.md` for the full detail. Then end the step by calling `qrspi_step_done` with step `research` and artifact `{{FOLDER}}/research.md`, and nothing after it: the user's Continue, Revise or Stop choice is handled for you.

Pass every entry under Open Decisions and Deferred Decisions as `picks`, with its options and tradeoffs as `research.md` states them. The user picks from a dialog that shows only what you pass, and qrspi records each pick in `decisions.md`. Omit `picks` when there are none.
