/**
 * The five QRSPI phases in order. Each phase is the `/qrspi-<name>` command,
 * runs `prompts/<name>.md`, and requires the artifact the phase before it writes.
 */
export type Phase = { name: string; command: string; description: string; artifact?: string };

export const PHASES: readonly Phase[] = [
	phase("question", "QRSPI Phase 1: surface the decisions only you can make", "decisions.md"),
	phase("research", "QRSPI Phase 2: research the codebase for the decisions' focus areas", "research.md"),
	phase("structure", "QRSPI Phase 3: break the work into vertical-slice phases", "structure.md"),
	phase("plan", "QRSPI Phase 4: write the task-by-task implementation plan", "plan.md"),
	phase("implement", "QRSPI Phase 5: execute the plan"),
];

function phase(name: string, description: string, artifact?: string): Phase {
	return { name, command: `qrspi-${name}`, description, artifact };
}

export function phaseNamed(name: string): Phase {
	const found = PHASES.find((candidate) => candidate.name === name);
	if (!found) throw new Error(`Unknown phase: ${name}`);
	return found;
}

export function nextPhase(current: Phase): Phase | undefined {
	return PHASES[PHASES.indexOf(current) + 1];
}

export function prerequisiteError(target: Phase, folder: string, existingFiles: string[]): string | undefined {
	const previous = PHASES[PHASES.indexOf(target) - 1];
	if (!previous || existingFiles.includes(previous.artifact!)) return undefined;
	return `No ${previous.artifact} found in ${folder}/. Run /${previous.command} first.`;
}

export function folderArgument(args: string): string | undefined {
	return args.trim().replace(/\/+$/, "") || undefined;
}
