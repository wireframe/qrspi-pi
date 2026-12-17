---
type: llm
focus: output
---

PASS if the final reply contains a pull request body that is ready to submit as-is:
- It keeps the repository template's headings (Purpose, Context, Visuals, Checklist) and both checklist items, in the template's order.
- Every template section is filled with real content about this change (adding a `--shout` flag and a default name to greet.sh). No template instruction is left visible: HTML comments may remain, but there is no unfilled placeholder such as `<...>`.
- It also has a Scope section whose lines link to the structure.md phases, and ends with an `**Artifacts:**` line linking decisions.md, research.md, structure.md and plan.md.
- The reply hands the body to the user's PR tooling instead of opening a PR itself.

FAIL otherwise.
