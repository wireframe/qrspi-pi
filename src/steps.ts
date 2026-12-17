/**
 * The five QRSPI steps in order. Each step is the `/qrspi-<name>` command,
 * runs `prompts/<name>.md`, and requires the artifact the step before it writes.
 */
export type Step = { name: string; command: string; description: string; artifact?: string };

export const STEPS: readonly Step[] = [
	step("question", "QRSPI step 1: surface the decisions only you can make", "decisions.md"),
	step("research", "QRSPI step 2: research the codebase for the decisions' focus areas", "research.md"),
	step("structure", "QRSPI step 3: break the work into vertical-slice phases", "structure.md"),
	step("plan", "QRSPI step 4: write the task-by-task implementation plan", "plan.md"),
	step("implement", "QRSPI step 5: execute the plan"),
];

function step(name: string, description: string, artifact?: string): Step {
	return { name, command: `qrspi-${name}`, description, artifact };
}

export function stepNamed(name: string): Step {
	const found = STEPS.find((candidate) => candidate.name === name);
	if (!found) throw new Error(`Unknown step: ${name}`);
	return found;
}

export function nextStep(current: Step): Step | undefined {
	return STEPS[STEPS.indexOf(current) + 1];
}

export function prerequisiteError(target: Step, folder: string, existingFiles: string[]): string | undefined {
	const previous = STEPS[STEPS.indexOf(target) - 1];
	if (!previous || existingFiles.includes(previous.artifact!)) return undefined;
	return `No ${previous.artifact} found in ${folder}/. Run /${previous.command} first.`;
}

export function folderArgument(args: string): string | undefined {
	return args.trim().replace(/\/+$/, "") || undefined;
}
