/** Paths from `git status --porcelain -z`: both sides of a rename, quoted paths unquoted by -z. */
export function parsePorcelain(output: string): string[] {
	const fields = output.split("\0").filter(Boolean);
	const paths: string[] = [];
	for (let index = 0; index < fields.length; index++) {
		const status = fields[index].slice(0, 2);
		paths.push(fields[index].slice(3));
		if (status.includes("R") || status.includes("C")) paths.push(fields[++index]);
	}
	return paths;
}
