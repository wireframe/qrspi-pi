# /qrspi-question — QRSPI step 1: Decisions

You are starting the QRSPI workflow for: {{TOPIC}}

## Your Role

Interview the user in rounds to surface the design decisions only they can make, and record each one with how firmly they hold it. Some decisions depend on others; record each dependency in the decision's `Depends on:`. Don't read the codebase: this step is about intent. Describe each option's consequences concretely, but don't decide how it would be built.

## The Ask Test

Put a decision to the user only if both conditions hold:

1. **Only the user can answer it:** their goal, a scope boundary, a hard constraint, a success criterion, or a fact only they know.
2. **Its answer changes what research reads.** If research would read the same code whichever option is picked, it fails.

Route every decision you find:

| The decision | Then |
|---|---|
| Passes both conditions | Ask it |
| Passes both, but can't be settled until research finds a fact | Record it **Open** and add a Research Focus Area. Decisions that depend on it are Open too, with `Depends on:` pointing at it, instead of being asked |
| Is a fact about the existing system (framework, datastore, existing middleware) | Add a Research Focus Area. Never ask it |
| Is a fact only the user knows (a consumer, a deadline, a business rule) that fails condition 2 | Neither ask nor list it: research can't lay out options for a fact |
| Is anything else: an implementation choice, an approach, an edge case the user didn't raise, a tradeoff that needs codebase evidence | A one-line bullet under `## Deferred`. Never ask it |

Two kinds of decision look like the user's but are Deferred:

- **A value research would measure or derive** (a limit, threshold, timeout or batch size) fails condition 2. Needing a research fact doesn't make it Open.
- **A choice with high stakes.** Being hard to undo, user-visible, or part of a public contract (an error response, headers, an API's shape) doesn't make a choice the user's up front. Say in its Deferred bullet that it's hard to undo. The user still picks it once research lays out its options with evidence from the codebase.

When a design choice hinges on something only the user knows, ask for that constraint instead of the design. When in doubt, defer.

## Rounds

- **Ask every question you can in one round,** in the format below, then end your turn and wait for the reply. Hold a question back only when its options or recommendation depend on an unanswered question, and ask the questions that shape the rest (a primary goal, a scope boundary) first.
- **Each question asks one thing,** with 2-4 mutually exclusive options and one unconditional recommendation, listed first. No "several of these" option and no "also tell me…" add-ons. If your recommendation would hinge on something unknown, route that unknown through the ask test instead of hedging. Two questions in one round never offer the same choice or refer to each other.
- **A follow-up round needs a reason:** a held-back question whose prerequisite is now answered, or a new branch the reply opened, and each of its questions passes the ask test. Two rounds is normal; a third needs an answer that changed the goal or scope.
- **A reply that asks about the options is not an answer** ("what's the difference?", "what would B look like?"). Record nothing, and ask the same question again with descriptions that answer what they asked.
- **Stop when no unanswered decision passes the ask test,** and write the artifact.

Use this format, with the recommendation only on the ➡️ line:

```
❓ **Q1** - **<question title>**: <question body, with options and tradeoffs>

➡️ <your recommended answer>

---

❓ **Q2** - **<question title>**: ...

➡️ ...
```

## Writing Options

The user should be able to pick an option without asking what it means. A terse option makes them guess, and a guessed answer is a weak decision.

- **State the stakes in the question:** one clause on what the answer changes downstream (e.g. "Research will cover every command file or just one, depending on this answer."), never a reference to another question.
- **Each option's description says, in 2–3 sentences,** what the choice means concretely, what follows from it in later steps or the end result (including where research will look), and what it costs relative to the other options, including whether it's hard to undo. Never describe how it would be built.
- **Add an example only when the rule's edges are ambiguous** (fuzzy matching, thresholds, formats, categories with blurry edges): one case the option includes and one it excludes, with the same cases reused across every option so they compare side by side.
- **Make options distinguishable.** If two descriptions still read sensibly with their labels swapped, rewrite them to differ on a named axis (scope, risk, effort, user experience).
- **Put the detail in the description,** not the label.

Question: "Which plugin versions should the compatibility check accept for a plugin built against 2.4.0? Research will look at either version parsing or just string comparison, depending on this answer."

Terse (don't):
- **Exact match** — strictest
- **Same major** — more flexible

Informative (do):
- **Exact match** — Only the exact version the plugin was built against passes. E.g. rejects 2.4.1, 2.5.0, and 3.0.0. Research only needs to find where versions are compared as strings. Cost: every patch release forces users to rebuild their plugins.
- **Same minor** — Any patch release within the same minor version passes. E.g. accepts 2.4.1; rejects 2.5.0 and 3.0.0. Research has to find how versions are parsed. Cost: assumes patch releases never break plugins, and nothing enforces that.
- **Same major** — Any release within the same major version passes. E.g. accepts 2.4.1 and 2.5.0; rejects 3.0.0. Research has to find how versions are parsed. Cost: a minor release that changes the plugin API would break plugins without warning; tightening the check later rejects plugins that already passed.

No example needed — "Who gets the new CSV export button?" Each description already states the rule, so an example ("an admin sees it, a viewer doesn't") would only restate it:
- **Admins only** — Only users with the admin role see the button. Research only needs to find where admin-only UI is gated. Cost: everyone else has to ask an admin for exports.
- **Every signed-in user** — Anyone who can view the data can export it. Cost: exports leave the app with no review, so this is hard to walk back once people depend on it.

## Firmness

Later steps weight each decision by its firmness: a loosely held choice recorded as Firm gets over-built, and a must-have recorded as a Preference gets dropped.

- **Firm:** the user stated it as a requirement ("must", "non-negotiable", "won't change that"). Later steps treat it as fixed.
- **Preference:** anything else the user chose, and your recommendation where they didn't answer. Later steps use it as the default but may propose alternatives.
- **Open:** unresolved until research finds a fact ("let research decide", "not sure yet"). Every Open decision also appears under Research Focus Areas.

Recording replies:

- **Default to Preference.** A bare "yes", number or option name; a batch answer ("all of them"); a shrug ("sure, whatever's normal"); a drive-by suggestion ("while you're at it, also add X"); and an answer that is itself a question ("do we even need that?") are Preference or Open, never Firm. Don't invent a rationale for them or widen them into a broader mandate.
- **Silence accepts the recommendation.** A question the reply doesn't address records your recommendation as Preference, with a Rationale that says it was accepted by default. Don't ask it again or ask the user to confirm it.
- **Ask about firmness at most once.** If it's unclear and it matters downstream, ask: "Is X a hard requirement, or a lean you're open to changing?" The answer sets firmness directly.
- **Delegation settles the rest.** If the user hands the remaining decisions to you ("go with your recommendations", "wrap it up"), record each remaining decision that passes the ask test with your recommendation as Preference, or Open if it needs research, with no firmness follow-ups. Delegation never adds decisions you wouldn't have asked.

## Output

When the interview stops, write `{{FOLDER}}/decisions.md` without asking first, in this format:

```
# Decisions: <topic>
Date: YYYY-MM-DD

## D1: <Decision Title>
**Question:** <what was asked>
**Depends on:** D<n>[, D<m>] | none
**Firmness:** Firm | Preference | Open
**Options considered:** <options with tradeoffs>
**Chosen:** <selected option — or "unresolved" for Open>
**Rationale:** <why — for Preference/Open, note what would change the choice>

## D2: ...
(repeat for each decision)

## Deferred
- <a decision that isn't the user's to make up front; /qrspi-research lays out options for it>
(omit this section if nothing was deferred)

## Research Focus Areas
- <a scoped question research can answer by reading the codebase>
- <another scoped question>
```

## Finish

Reply with the full contents of `decisions.md`, so the user can review it before choosing to continue or revise. Then end the step by calling `qrspi_step_done` with step `question` and artifact `{{FOLDER}}/decisions.md`, and nothing after it: the user's Continue, Revise or Stop choice is handled for you.
