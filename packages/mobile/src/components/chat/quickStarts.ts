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
		title: "审查当前改动",
		description: "查找缺陷、回归和缺失的测试",
		compactDescription: "缺陷 / 回归 / 测试",
		prompt:
			"审查当前 diff，找出缺陷、回归和缺失的测试，列出带文件和行号的具体问题。",
	},
	{
		id: "plan",
		title: "先规划再改代码",
		description: "梳理方案，等确认后再改",
		compactDescription: "先列大纲再确认",
		prompt:
			"为下一步改动写一份简洁的实现计划，指出相关文件和风险，等我确认后再改文件。",
	},
	{
		id: "tests",
		title: "修复失败的测试",
		description: "定位根因并验证修复",
		compactDescription: "找根因，验证修复",
		prompt:
			"运行相关测试，诊断失败原因，修复根因，并重跑测试直到全部通过。",
	},
] as const;

export function getWorkspaceLabel(path?: string | null): string {
	if (!path) return "未选择工作区";
	const normalized = path.replace(/\\/g, "/").replace(/\/+$/, "");
	const parts = normalized.split("/").filter(Boolean);
	return parts[parts.length - 1] || "/";
}
