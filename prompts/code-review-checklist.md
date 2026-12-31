## Checklist

The change should be simple, easy to change, and correct, in that order of attention.

### Design

- Functions are small, do one thing, and keep every statement at one level of abstraction.
- Functions take few arguments: zero to two; three or more needs a reason.
- No hidden side effects: a function either does something or answers something, not both.
- Names reveal intent, methods are verbs, and no name needs decoding.
- Modules expose only what callers need and don't rely on each other's internals.
- Composition over inheritance; dependencies point toward business logic; no new circular dependencies.

### Simplicity

- Nothing is written for future use, and no code is left without a caller.
- No duplicated logic, and no abstraction for code that appears only once or twice.
- Errors raise to the caller; no try/catch or fallback hides a failure.

### Comments

- Each comment gives a why the code can't show: a workaround, an invariant, a constraint from outside. The rest go, however accurate.
- None restates the code or narrates its steps. A block that needs a heading is a function that needs a name.
- None mentions the plan, a phase, a task, a decision number, or what the code used to do.
- A doc comment or file header says only what the name and signature don't, in a line or two. A command's usage text can be longer.
- A missing comment is not a finding.

### Security and performance

- No secrets or credentials in code.
- Input is validated at system boundaries; no SQL, command or markup injection.
- Authorization is checked wherever the change exposes data or actions.
- No N+1 queries or needless work in hot paths.

### Tests

- New behavior has tests.
- Tests are focused, well named, and cover the edge cases the tasks name.

### Severity

| Severity | Use for |
|---|---|
| Critical | A security hole, a data-loss risk, or something the tasks ask for that is missing or broken |
| Important | Missing tests, behavior the tasks didn't ask for, a broken written instruction, a comment that fails the list above, or a design problem above that makes the code harder to change |
| Suggestion | Naming or style that no written instruction covers, a function's length or argument count while the code is still clear, minor optimizations |
