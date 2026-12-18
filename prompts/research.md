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

First print an outline as reply text, not the findings: each focus area's title and finding count (e.g. `Rate limiting middleware — 4 findings`), whether Patterns Observed and Constraints Discovered have entries, and the path `{{FOLDER}}/research.md` for the full detail.

- **No Open or Deferred Decisions:** end the step by calling `qrspi_step_done` with step `research` and artifact `{{FOLDER}}/research.md`, and nothing after it: the user's Continue, Revise or Stop choice is handled for you.
- **Otherwise:** ask the choices round below, after the outline in the same reply, and end your turn without calling `qrspi_step_done`.

## The Choices Round

Put every entry under Open Decisions and Deferred Decisions to the user in one round, in research.md's order, in the question step's format without its recommendation line:

```
❓ **Q1** - **<decision title>**: <one clause on what the choice changes downstream, then each option with its tradeoffs, as research.md states them>

---

❓ **Q2** - **<decision title>**: ...
```

Each question stands on its own: the user chooses from your reply, without opening research.md. End the round with one line: answer in your own words, by option name or with an option of your own, and skip a question to leave it for later steps.

## Recording the Reply

- **A reply that asks about the options is not an answer** ("what's the difference?", "what would B look like?"). Record nothing for that question, and ask it again with descriptions that answer what they asked. Record the reply's other answers.
- **An unaddressed question stays unresolved.** There is no recommendation to fall back on, so a skipped question, or one the user hands back ("you decide", "go with your recommendations"), leaves its Open decision Open and its Deferred bullet as it is. Later steps settle it without the user.
- **An answer outside the options counts.** Record what the user chose, in their words.
- **Firmness defaults to Preference.** Record Firm only if the user stated the answer as a requirement ("must", "non-negotiable", "won't change that"). The Rationale is the user's reason in their words, or "Picked by the user at research, from research's options." Don't invent one.

Update `{{FOLDER}}/decisions.md` without asking first, keeping its format:

- **An answered Open decision:** in its D-entry, set Firmness, Chosen and Rationale, and replace Options considered with research's options.
- **An answered Deferred bullet:** add a D-entry after the last one, numbered next, with the bullet as its Question, the D-entries it hinges on (or none) as Depends on, and research's options as Options considered. Then append ` → resolved as D<n>` to the bullet.

Then say in one line which decisions you recorded, and end the step by calling `qrspi_step_done` with step `research` and artifact `{{FOLDER}}/research.md`, and nothing after it.
