export type QuickStartId = "review" | "plan" | "tests";

export interface QuickStart {
	id: QuickStartId;
	title: string;
	description: string;
	compactDescription: string;
	prompt: string;
}

export const CODEX_QUICK_STARTS: readonly QuickStart[] = [
	{
		id: "review",
		title: "Review current changes",
		description: "Find bugs, regressions, and missing tests",
		compactDescription: "Bugs, regressions, tests",
		prompt:
			"Review the current diff for bugs, regressions, and missing tests. List concrete findings with file and line references.",
	},
	{
		id: "plan",
		title: "Plan before editing",
		description: "Map the work and wait for approval",
		compactDescription: "Outline, then approve",
		prompt:
			"Create a concise implementation plan for the next change. Identify the relevant files and risks, then wait for my approval before editing files.",
	},
	{
		id: "tests",
		title: "Fix failing tests",
		description: "Diagnose the root cause and verify the fix",
		compactDescription: "Find root cause, verify fix",
		prompt:
			"Run the relevant tests, diagnose any failures, fix the root cause, and rerun the tests until they pass.",
	},
] as const;

export function getWorkspaceLabel(path?: string | null): string {
	if (!path) return "No workspace";
	const normalized = path.replace(/\\/g, "/").replace(/\/+$/, "");
	const parts = normalized.split("/").filter(Boolean);
	return parts[parts.length - 1] || "/";
}
