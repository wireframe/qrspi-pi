import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

type PackageEntry = string | { source: string };

const THIS_PACKAGE = "qrspi-pi";
const BUILTINS = ["builtin:mcp", "builtin:codemode"];

/**
 * pi arguments that load the user's own packages plus the extension under test. An installed qrspi-pi is
 * left out: pi refuses to start with two copies, so evals couldn't run from a second checkout.
 */
export function extensionArgs(agentDir: string, extensionPath: string): string[] {
	const others = configuredPackages(agentDir).filter((path) => packageName(path) !== THIS_PACKAGE);
	return ["--no-extensions", ...[...BUILTINS, ...others, extensionPath].flatMap((path) => ["-e", path])];
}

function configuredPackages(agentDir: string): string[] {
	const { packages = [] } = JSON.parse(readFileSync(join(agentDir, "settings.json"), "utf8")) as { packages?: PackageEntry[] };
	return packages.map((entry) => packagePath(agentDir, typeof entry === "string" ? entry : entry.source));
}

function packagePath(agentDir: string, source: string): string {
	const npmName = source.match(/^npm:(@?[^@]+)/)?.[1];
	return npmName ? join(agentDir, "npm/node_modules", npmName) : resolve(agentDir, source);
}

function packageName(path: string): string {
	return JSON.parse(readFileSync(join(path, "package.json"), "utf8")).name;
}
