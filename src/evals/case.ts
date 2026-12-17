import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import type { DialogRule } from "./user.ts";

export type Grader =
	| { name: string; type: "file_exists"; file: string }
	| { name: string; type: "regex"; pattern: string; file: string }
	| { name: string; type: "regex"; pattern: string; transcript: true }
	| { name: string; type: "regex"; pattern: string; output: true }
	| { name: string; type: "tool_used"; tool: string; inputMatch: string; min: number }
	| { name: string; type: "command"; command: string }
	| { name: string; type: "llm"; focus: "output" | "transcript"; rubric: string };

export type EvalCase = {
	name: string;
	dir: string;
	description: string;
	prompt: string;
	replies: string[];
	dialogs: DialogRule[];
	maxTurns: number;
	timeoutSeconds: number;
	runs: number;
	fixture?: string;
	graders: Grader[];
};

type Fields = Record<string, string>;

export function loadCase(dir: string): EvalCase {
	const definition = JSON.parse(readFileSync(join(dir, "case.json"), "utf8"));
	if (!definition.prompt) throw new Error(`${dir}: case.json needs a prompt`);
	return {
		name: basename(dir),
		dir,
		description: definition.description ?? "",
		prompt: definition.prompt,
		replies: definition.replies ?? [],
		dialogs: definition.dialogs ?? [],
		maxTurns: definition.maxTurns ?? 1,
		timeoutSeconds: definition.timeoutSeconds ?? 300,
		runs: definition.runs ?? 1,
		fixture: fixtureIn(dir),
		graders: gradersIn(join(dir, "graders")),
	};
}

function fixtureIn(dir: string): string | undefined {
	const path = join(dir, "fixture.sh");
	return existsSync(path) ? path : undefined;
}

function gradersIn(dir: string): Grader[] {
	if (!existsSync(dir)) return [];
	return readdirSync(dir)
		.filter((file) => file.endsWith(".md"))
		.sort()
		.map((file) => parseGrader(basename(file, ".md"), readFileSync(join(dir, file), "utf8")));
}

function parseGrader(name: string, text: string): Grader {
	const { fields, body } = splitFrontmatter(text);
	const require = (key: string) => requireField(name, fields, key);
	switch (fields.type) {
		case "file_exists":
			return { name, type: "file_exists", file: require("file") };
		case "regex":
			return regexGrader(name, fields);
		case "tool_used":
			return { name, type: "tool_used", tool: require("tool"), inputMatch: require("input_match"), min: Number(fields.min ?? 1) };
		case "command":
			return { name, type: "command", command: require("command") };
		case "llm":
			return llmGrader(name, fields, body);
		default:
			throw new Error(`${name}: unknown grader type "${fields.type}"`);
	}
}

function regexGrader(name: string, fields: Fields): Grader {
	const pattern = requireField(name, fields, "pattern");
	if (fields.file) return { name, type: "regex", file: fields.file, pattern };
	if (fields.transcript === "true") return { name, type: "regex", transcript: true, pattern };
	if (fields.output === "true") return { name, type: "regex", output: true, pattern };
	throw new Error(`${name}: regex needs file, transcript or output`);
}

function llmGrader(name: string, fields: Fields, body: string): Grader {
	const focus = requireField(name, fields, "focus");
	if (focus !== "output" && focus !== "transcript") throw new Error(`${name}: llm focus must be output or transcript`);
	if (!body) throw new Error(`${name}: llm needs a rubric`);
	return { name, type: "llm", focus, rubric: body };
}

function requireField(name: string, fields: Fields, key: string): string {
	if (!fields[key]) throw new Error(`${name}: missing "${key}"`);
	return fields[key];
}

function splitFrontmatter(text: string): { fields: Fields; body: string } {
	const match = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
	if (!match) throw new Error("grader is missing its --- frontmatter");
	return { fields: parseFields(match[1]), body: match[2].trim() };
}

function parseFields(frontmatter: string): Fields {
	const fields: Fields = {};
	for (const line of frontmatter.split("\n")) {
		const separator = line.indexOf(":");
		if (separator > 0) fields[line.slice(0, separator).trim()] = unquote(line.slice(separator + 1).trim());
	}
	return fields;
}

function unquote(value: string): string {
	const quoted = value.length >= 2 && value.startsWith("'") && value.endsWith("'");
	return quoted ? value.slice(1, -1).replaceAll("''", "'") : value;
}
