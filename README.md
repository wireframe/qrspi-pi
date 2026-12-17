# pi-qrspi

An experiment: [qrspi](https://github.com/wireframe/qrspi)'s five-phase workflow (Question, Research, Structure, Plan, Implement), rebuilt as a [pi](https://pi.dev) package. In this version, extension code owns control flow, gates, verification and review orchestration. Prompts carry only the method.

It tests two hypotheses from reviewing the Claude Code version:

- **Code beats prose for control flow.** About half of qrspi's text asks an LLM to count retries, stage files, chain phases and parse reply protocols. In the Claude Code comparison run, the Opus orchestrator was 84% of the cost.
- **A question tool shaped like qrspi beats `AskUserQuestion`.** It asks for firmness directly, keeps clarification separate from answers, has no 4-question cap, and handles Continue/Revise/Stop in code.

## Status

Planning is done; nothing is built yet. The buildout's artifacts were produced by simulating the qrspi workflow, with the agent recommending each choice on the user's behalf. Every decision not stated by the user is a **Preference** to confirm:

- [decisions.md](docs/plans/2026-12-17-pi-native-buildout/decisions.md)
- [research.md](docs/plans/2026-12-17-pi-native-buildout/research.md)
- [structure.md](docs/plans/2026-12-17-pi-native-buildout/structure.md)
- [plan.md](docs/plans/2026-12-17-pi-native-buildout/plan.md)

## Related Documents

- [wireframe/qrspi](https://github.com/wireframe/qrspi): the Claude Code plugin this forks its method from (0.7.1, `28300f7`)
- [comparison.md](https://github.com/wireframe/qrspi/blob/main/docs/plans/2026-11-01-implement-model-selection/comparison.md): the cost and time baseline this experiment measures against
