import { spawn } from "node:child_process";

export type ProcessOptions = { cwd: string; stdin?: string; timeoutMs?: number };

/** `output` is stdout and stderr as they arrived; `stdout` alone is the process's answer. */
export type ProcessResult = { code: number; stdout: string; output: string };

export function runProcess(command: string, args: string[], { cwd, stdin = "", timeoutMs }: ProcessOptions): Promise<ProcessResult> {
	return new Promise((resolve) => {
		const child = spawn(command, args, { cwd, timeout: timeoutMs });
		let stdout = "";
		let output = "";
		child.stdout.on("data", (chunk) => {
			stdout += chunk;
			output += chunk;
		});
		child.stderr.on("data", (chunk) => (output += chunk));
		child.on("close", (code) => resolve({ code: code ?? 1, stdout, output }));
		child.stdin.end(stdin);
	});
}
