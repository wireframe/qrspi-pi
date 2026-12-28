import { createAgentSession, defineTool, SessionManager, type ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { Type } from "typebox";
import { reviewPrompt } from "../src/review.ts";
import { runReviewer } from "../src/reviewer.ts";

const REVIEWER_TOOLS = ["read", "grep", "find", "ls", "bash"];

/**
 * The one part of implement the prompt can't do alone: a review by a session that didn't write the code.
 * As a tool call it keeps the agent's turn open, so bb shows its progress, Stop ends it, and bb doesn't take the thread for idle.
 */
export function reviewTool(promptsDir: string) {
	return defineTool({
		name: "qrspi_review",
		label: "QRSPI review",
		description: "Have a fresh, read-only reviewer check a change against plan.md's tasks. With `phase`, it reviews the uncommitted changes against that phase. Without, it reviews the whole branch against the whole plan. Returns its verdict and findings; takes a few minutes.",
		exposure: "model-only",
		executionMode: "sequential",
		parameters: Type.Object({
			folder: Type.String({ description: "The plans folder that holds plan.md, relative to the working directory" }),
			phase: Type.Optional(Type.Integer({ description: "The phase to review. Leave out for the final review." })),
		}),
		async execute(_toolCallId, request, signal, onUpdate, ctx) {
			if (!existsSync(resolve(ctx.cwd, request.folder, "plan.md"))) throw new Error(`No plan.md in ${request.folder}.`);
			const onProgress = (text: string) => onUpdate?.({ content: [{ type: "text", text }], details: undefined });
			const { text, usage } = await runReviewer(await reviewerSession(ctx), reviewPrompt(promptsDir, request), { signal, onProgress });
			return { content: [{ type: "text", text }], details: undefined, usage };
		},
	});
}

/** A session on the current model with nothing carried over; `bash` lets it read the change through the repository's version control. */
async function reviewerSession(ctx: ExtensionToolContext) {
	const { session } = await createAgentSession({ cwd: ctx.cwd, model: ctx.model, tools: REVIEWER_TOOLS, sessionManager: SessionManager.inMemory(ctx.cwd) });
	return session;
}
