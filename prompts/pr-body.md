# /qrspi-implement — PR body

Every phase of `{{FOLDER}}/plan.md` is implemented and checkpointed. First checkpoint anything still outstanding, such as the final review's fixes, with the repository's version control and the same conventions. Then draft the pull request body, without asking first. Don't open the pull request or run `gh pr create`: the user hands the body to their usual PR tooling, which pushes and opens it. The body goes in your final reply, not in a file.

1. **Resolve link targets.**
   - Try `gh repo view --json owner,name`, and find the name of the branch this change is on with the repository's version control. If both succeed, build a blob URL prefix `https://github.com/{owner}/{repo}/blob/{branch}/` and link every artifact as `{prefix}{path relative to repo root}`. Relative links in PR bodies resolve against the default branch and 404 before merge.
   - If `gh repo view` fails (no remote, not authenticated), use links relative to the repo root instead, and say so when you finish.
   - For links into a specific heading, derive the anchor from that heading's actual text using GitHub's slug rule (lowercase; strip punctuation except hyphens; spaces → hyphens) — read the heading from the file, don't guess it.

2. **Find the repository's PR template**, if any, in the first of these that exists: `.github/pull_request_template.md`, `.github/PULL_REQUEST_TEMPLATE.md`, the first file under `.github/PULL_REQUEST_TEMPLATE/`, `docs/pull_request_template.md`, `pull_request_template.md`.

3. **Draft the body.**
   - **With a template:** keep every one of its headings, checklist items and compliance text exactly, in its order, and fill each section with real content about this change; its HTML comments may stay. Put the qrspi summary (below) in the template's purpose or summary section. Then add the qrspi `## Scope` and `## Decisions` sections after the template's sections, and end with the `**Artifacts:**` line.
   - **Without a template:** use this structure:

```markdown
## Summary
<2-4 sentence prose: what changed and why, in plain language>

## Scope
- [Phase 1: <name>](<structure.md link>#phase-1-name) — <one-line what it did>
- [Phase 2: <name>](<structure.md link>#phase-2-name) — <one-line what it did>

## Decisions
- [D1: <Decision Title>](<decisions.md link>#d1-decision-title)
- [D2: <Decision Title>](<decisions.md link>#d2-decision-title)

---

**Artifacts:** [Decisions](<decisions.md link>) · [Structure](<structure.md link>) · [Research](<research.md link>) · [Plan](<plan.md link>)
```

   Either way:
   - Replace every placeholder with real content. No `<...>` may remain visible: PR tooling rejects a body with an unfilled placeholder.
   - Don't use markdown footnote syntax (`[^n]` / `[^n]:`) anywhere in the body. Use plain markdown links instead.
   - List under `## Decisions`, in `decisions.md`'s own order, only the `Firm` decisions that the summary or a Scope line actually reflects. If none is reflected, omit the `## Decisions` heading and list entirely.
   - `**Artifacts:**` is the literal last line of the body — nothing follows it.
   - Do not duplicate `plan.md`'s checklist or copy decision rationale into the body — link to the artifact instead.

4. **Finish.** Your reply lists the phases from `plan.md`, then the PR body inside one fenced `markdown` block, then this line: "To open the PR, say: open the PR with the body above."
