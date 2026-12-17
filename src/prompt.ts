const PLACEHOLDER = /\{\{([A-Z_]+)\}\}/g;

export function expandPrompt(template: string, vars: Record<string, string>): string {
	const used = placeholdersIn(template);
	assertAllProvided(used, vars);
	assertAllUsed(used, vars);
	return template.replace(PLACEHOLDER, (_match, name: string) => vars[name]);
}

function placeholdersIn(template: string): Set<string> {
	return new Set([...template.matchAll(PLACEHOLDER)].map((match) => match[1]));
}

function assertAllProvided(used: Set<string>, vars: Record<string, string>) {
	const missing = [...used].filter((name) => !(name in vars));
	if (missing.length > 0) throw new Error(`No value for placeholder(s): ${missing.join(", ")}`);
}

function assertAllUsed(used: Set<string>, vars: Record<string, string>) {
	const unused = Object.keys(vars).filter((name) => !used.has(name));
	if (unused.length > 0) throw new Error(`Template never uses: ${unused.join(", ")}`);
}
