# qrspi-pi

[qrspi](https://github.com/wireframe/qrspi)'s five-phase workflow (Question, Research, Structure, Plan, Implement), running on [pi](https://pi.dev). The workflow comes first; pi is the implementation detail.

This repo is an experiment. It starts from the basic workflow, close to qrspi's prose, then moves one piece of control flow into extension code per iteration. An eval suite judges each iteration against the one before it, so every layer has to earn its place. The hypotheses come from reviewing the Claude Code version:

- **Code beats prose for control flow.** About half of qrspi's text asks an LLM to count retries, stage files, chain phases and parse reply protocols.
- **A question tool shaped like qrspi beats `AskUserQuestion`.** It asks for firmness directly, keeps clarification separate from answers, and handles Continue/Revise/Stop in code.

Model selection is deliberately left out. It's a candidate later iteration, built only if the cost data says it's worth it.

## Iterations

1. Question phase plus the eval harness: the baseline.
2. Basic workflow end to end: the baseline later layers are judged against.
3. Code-owned gates and a fresh session per phase.
4. The qrspi-shaped question picker.
5. Code-driven implement with verification and reviews.

## Status

Planning is done; nothing is built yet. The buildout's artifacts were produced by simulating the qrspi workflow. Decisions the user stated are Firm, and the rest are the agent's recommendations, recorded as Preference to confirm:

- [decisions.md](docs/plans/2026-12-17-initial-buildout/decisions.md)
- [research.md](docs/plans/2026-12-17-initial-buildout/research.md)
- [structure.md](docs/plans/2026-12-17-initial-buildout/structure.md)
- [plan.md](docs/plans/2026-12-17-initial-buildout/plan.md)

## Related Documents

- [wireframe/qrspi](https://github.com/wireframe/qrspi): the Claude Code plugin this forks its method from (0.7.1, `28300f7`)
- [comparison.md](https://github.com/wireframe/qrspi/blob/main/docs/plans/2026-11-01-implement-model-selection/comparison.md): qrspi's cost and time baseline
