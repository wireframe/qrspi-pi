/** A reviewer session's verdict, read from the fenced json block that ends its reply. */
export type Finding = { severity: "Critical" | "Important" | "Suggestion"; file: string; line?: number; issue: string };
export type Review = { verdict: "approve" | "request_changes"; summary: string; findings: Finding[] };

const JSON_BLOCK = /```json\s*\n([\s\S]*?)\n```/g;

export function parseReview(reply: string): Review {
	const block = [...reply.matchAll(JSON_BLOCK)].at(-1)?.[1];
	if (!block) throw new Error(`Review reply has no json block:\n${reply}`);
	const review = JSON.parse(block) as Review;
	if (review.verdict !== "approve" && review.verdict !== "request_changes") throw new Error(`Review has no known verdict: ${block}`);
	return { verdict: review.verdict, summary: review.summary, findings: review.findings ?? [] };
}

export function formatFindings(findings: Finding[]): string {
	return findings.map((finding) => `- **${finding.severity}** \`${locationOf(finding)}\`: ${finding.issue}`).join("\n");
}

function locationOf(finding: Finding): string {
	return finding.line ? `${finding.file}:${finding.line}` : finding.file;
}
