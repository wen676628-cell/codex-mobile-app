import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import {
	BookIcon,
	ChevronDownIcon,
	ChevronRightIcon,
	FileEditIcon,
	FileIcon,
	FileSearchIcon,
	Folder6Icon,
	GitBranchIcon,
	GlobeIcon,
	ListCheckIcon,
	MenuSearchIcon,
	PencilIcon,
	TerminalIcon,
	ToolIcon,
} from "@/components/icons";
import { FontSizes, Fonts, fontStyle, Radius, typography, useTheme } from "@/theme";
import { withOpacity, OPACITY } from "@/utils/colors";


export interface ToolPartData {
	type: "tool" | "tool-call" | "tool-result";
	toolName?: string;
	toolId?: string;
	state?: "pending" | "running" | "completed" | "error" | "aborted";
	content?: string;
	input?: Record<string, unknown>;
	output?: string;
	error?: string;
	sessionId?: string;
}

interface ToolPartProps {
	part: ToolPartData;
	onSelectSession?: (sessionId: string) => void;
}

const TOOL_LABELS: Record<string, string> = {
	commandexecution: "运行命令",
	filechange: "修改文件",
	websearch: "网络搜索",
	"web-search": "网络搜索",
	bash: "运行命令",
	shell: "运行命令",
	terminal: "运行命令",
	cmd: "运行命令",
	edit: "修改文件",
	multiedit: "修改文件",
	str_replace: "修改文件",
	str_replace_based_edit_tool: "修改文件",
	write: "写入文件",
	create: "写入文件",
	file_write: "写入文件",
	read: "读取文件",
	view: "读取文件",
	file_read: "读取文件",
	cat: "读取文件",
	grep: "搜索内容",
	search: "搜索内容",
	find: "搜索内容",
	ripgrep: "搜索内容",
	glob: "查找文件",
	list: "列出目录",
	ls: "列出目录",
	dir: "列出目录",
	list_files: "列出目录",
	task: "子任务",
	todowrite: "更新待办",
	todoread: "查看待办",
	webfetch: "抓取网页",
	fetch: "抓取网页",
	curl: "抓取网页",
	wget: "抓取网页",
	skill: "技能",
};

/** Human label for a tool card: Codex item types, Claude Code names and MCP names. */
export function toolDisplayName(toolName: string): string {
	const raw = toolName?.trim() || "工具";
	const lower = raw.toLowerCase();
	if (TOOL_LABELS[lower]) return TOOL_LABELS[lower];
	if (lower.startsWith("mcp__")) {
		const rest = raw.slice("mcp__".length);
		const split = rest.indexOf("__");
		return split >= 0 ? `MCP · ${rest.slice(split + 2)}` : "MCP 工具";
	}
	if (raw.includes(".")) {
		const [server, ...rest] = raw.split(".");
		const tool = rest.join(".");
		return tool ? `${server} · ${tool}` : raw;
	}
	return raw;
}

function getToolIcon(toolName: string, color: string) {
	const name = toolName.toLowerCase();

	if (name === "commandexecution") {
		return <TerminalIcon size={12} color={color} />;
	}

	if (name === "filechange") {
		return <FileEditIcon size={12} color={color} />;
	}

	if (name === "websearch") {
		return <GlobeIcon size={12} color={color} />;
	}

	if (name.startsWith("mcp__") || name.includes(".")) {
		return <ToolIcon size={12} color={color} />;
	}

	if (
		name === "edit" ||
		name === "multiedit" ||
		name === "str_replace" ||
		name === "str_replace_based_edit_tool"
	) {
		return <PencilIcon size={12} color={color} />;
	}

	if (name === "write" || name === "create" || name === "file_write") {
		return <FileEditIcon size={12} color={color} />;
	}

	if (
		name === "read" ||
		name === "view" ||
		name === "file_read" ||
		name === "cat"
	) {
		return <FileIcon size={12} color={color} />;
	}

	if (
		name === "bash" ||
		name === "shell" ||
		name === "cmd" ||
		name === "terminal"
	) {
		return <TerminalIcon size={12} color={color} />;
	}

	if (name === "list" || name === "ls" || name === "dir" || name === "list_files") {
		return <Folder6Icon size={12} color={color} />;
	}

	if (
		name === "search" ||
		name === "grep" ||
		name === "find" ||
		name === "ripgrep"
	) {
		return <MenuSearchIcon size={12} color={color} />;
	}

	if (name === "glob") {
		return <FileSearchIcon size={12} color={color} />;
	}

	if (
		name === "fetch" ||
		name === "curl" ||
		name === "wget" ||
		name === "webfetch"
	) {
		return <GlobeIcon size={12} color={color} />;
	}

	if (
		name === "web-search" ||
		name === "websearch" ||
		name === "search_web" ||
		name === "codesearch" ||
		name === "google" ||
		name === "bing" ||
		name === "duckduckgo" ||
		name === "perplexity"
	) {
		return <GlobeIcon size={12} color={color} />;
	}

	if (name === "todowrite" || name === "todoread") {
		return <ListCheckIcon size={12} color={color} />;
	}

	if (name === "task") {
		return <ToolIcon size={12} color={color} />;
	}

	if (name === "skill") {
		return <BookIcon size={12} color={color} />;
	}

	if (name.startsWith("git")) {
		return <GitBranchIcon size={12} color={color} />;
	}

	if (name === "external_link") {
		return (
			<Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
				<Path
					d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"
					stroke={color}
					strokeWidth={2}
					strokeLinecap="round"
					strokeLinejoin="round"
				/>
			</Svg>
		);
	}

	return <ToolIcon size={12} color={color} />;
}

function tryParseSessionId(output: string): string | undefined {
	const patterns = [
		/session[_\s]?id[:\s]*["']?([a-zA-Z0-9_-]+)["']?/i,
		/["']sessionId["']\s*:\s*["']([a-zA-Z0-9_-]+)["']/,
	];
	for (const pattern of patterns) {
		const match = output.match(pattern);
		if (match?.[1]) return match[1];
	}
	return undefined;
}

function formatGlobOutput(input: Record<string, unknown>, output?: string): string {
	const pattern = input.pattern as string | undefined;
	const path = input.path as string | undefined;
	
	let displayPath = pattern || path || "";
	
	if (displayPath.includes("**")) {
		displayPath = displayPath.split("**")[0];
	} else if (displayPath.includes("*")) {
		displayPath = displayPath.split("*")[0];
	}
	
	if (displayPath && !displayPath.endsWith("/") && !displayPath.includes(".")) {
		displayPath = `${displayPath}/`;
	}
	
	if (output && output.trim().length > 0) {
		const lines = output.trim().split("\n").filter(line => line.trim().length > 0);
		const fileCount = lines.length;
		if (fileCount > 0) {
			return `${displayPath || "."} - ${fileCount} 个文件`;
		}
	}
	
	return displayPath || "";
}

function formatGlobExpandedOutput(output: string, maxFiles: number = 5): string {
	const lines = output.trim().split("\n").filter(line => line.trim().length > 0);
	const fileCount = lines.length;
	
	if (fileCount === 0) {
		return "未找到文件";
	}
	
	if (fileCount <= maxFiles) {
		return lines.map(line => line.split("/").pop() || line).join("\n");
	}
	
	const preview = lines
		.slice(0, maxFiles)
		.map(line => line.split("/").pop() || line)
		.join("\n");
	const remaining = fileCount - maxFiles;
	return `${preview}\n…以及另外 ${remaining} 个文件`;
}

function normalizeToolInput(
	raw: unknown,
): Record<string, unknown> | null {
	// Bridge history sends { changes } / { query }; live Codex tool.started
	// sends the bare array / string as the input.
	if (Array.isArray(raw)) return { changes: raw };
	if (typeof raw === "string") return { query: raw };
	if (raw && typeof raw === "object") return raw as Record<string, unknown>;
	return null;
}

function formatToolDescription(part: ToolPartData): string {
	const input = normalizeToolInput(part.input);
	if (!input) return "";
	const name = (part.toolName || "").toLowerCase();

	if (
		name === "edit" ||
		name === "write" ||
		name === "filechange" ||
		name === "multiedit" ||
		name === "file_write"
	) {
		const changes = Array.isArray(input.changes) ? input.changes : [];
		const firstChange = changes[0] as { path?: string } | string | undefined;
		const filePath =
			(typeof firstChange === "string" ? firstChange : firstChange?.path) ||
			input.filePath ||
			input.file_path ||
			input.path;
		if (typeof filePath === "string") {
			const base = filePath.split(/[\\/]/).pop() || filePath;
			return changes.length > 1 ? `${base} 等 ${changes.length} 个文件` : base;
		}
	}

	if (
		(name === "bash" || name === "commandexecution" || name === "shell") &&
		typeof input.command === "string"
	) {
		const firstLine = input.command.split("\n")[0];
		return firstLine.length > 40 ? `${firstLine.slice(0, 40)}...` : firstLine;
	}

	if (
		(name === "read" || name === "view" || name === "file_read") &&
		typeof input.filePath === "string"
	) {
		return input.filePath.split("/").pop() || input.filePath;
	}

	if (name === "task" && typeof input.description === "string") {
		return input.description.length > 40
			? `${input.description.slice(0, 40)}...`
			: input.description;
	}

	if (name === "glob") {
		return formatGlobOutput(input, part.output);
	}

	if (name === "websearch" && typeof input.query === "string") {
		return input.query.length > 40 ? `${input.query.slice(0, 40)}...` : input.query;
	}

	if ((name === "grep" || name === "search") && typeof input.pattern === "string") {
		const target =
			typeof input.path === "string" ? ` · ${input.path.split(/[\\/]/).pop()}` : "";
		return `${input.pattern}${target}`;
	}

	return "";
}

export function ToolPart({ part, onSelectSession }: ToolPartProps) {
	const [isExpanded, setIsExpanded] = useState(false);
	const [isOutputExpanded, setIsOutputExpanded] = useState(false);
	const { colors } = useTheme();

	const toolName = part.toolName || "工具";
	const description = formatToolDescription(part);
	const hasOutput = part.output && part.output.trim().length > 0;
	const hasError = part.error && part.error.trim().length > 0;

	const isTaskTool = toolName.toLowerCase() === "task";
	const subAgentSessionId =
		part.sessionId ||
		(part.input?.sessionId as string) ||
		(part.output && tryParseSessionId(part.output));

	const handlePress = () => {
		setIsExpanded((prev) => {
			if (prev) {
				setIsOutputExpanded(false);
			}
			return !prev;
		});
	};

	return (
		<View style={{ marginVertical: 2 }}>
			<Pressable
				onPress={handlePress}
				style={({ pressed }) => ({
					flexDirection: "row",
					alignItems: "center",
					gap: 6,
					paddingHorizontal: 8,
					paddingVertical: 6,
					minHeight: 40,
					backgroundColor: pressed
						? withOpacity(colors.toolBackground, OPACITY.light)
						: "transparent",
					borderRadius: Radius.lg,
				})}
			>
				<View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1, minWidth: 0 }}>
					<View style={{ width: 16, height: 16, justifyContent: "center", alignItems: "center" }}>
						{isExpanded ? (
							<ChevronDownIcon size={14} color={colors.mutedForeground} />
						) : (
							<ChevronRightIcon size={14} color={colors.mutedForeground} />
						)}
					</View>
					<View style={{ width: 14, height: 14, justifyContent: "center", alignItems: "center" }}>
						{getToolIcon(
							toolName,
							part.state === "error"
								? colors.destructive
								: colors.mutedForeground,
						)}
					</View>
					<Text
						style={[
							typography.meta,
							fontStyle("500"),
							{
								color:
									part.state === "error"
										? colors.destructive
										: colors.toolTitle,
								},
						]}
					>

						{toolDisplayName(toolName)}
					</Text>
					{description && (
						<Text
							style={[
								typography.micro,
								{
									color: withOpacity(colors.toolDescription, OPACITY.secondary),
									flex: 1,
								},
							]}
							numberOfLines={1}
						>
							{description}
						</Text>
					)}
				</View>
				<View style={{ flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 0 }}>
					{part.state === "running" && (
						<Text style={[typography.micro, { color: colors.info }]}>运行中</Text>
					)}
					{part.state === "error" && (
						<Text style={[typography.micro, { color: colors.destructive }]}>失败</Text>
					)}
				</View>
			</Pressable>

			{isExpanded && (
				<View
					className="mt-1.5 ml-4 pl-2 border-l gap-1.5"
					style={{
						borderColor: withOpacity(colors.toolBorder, OPACITY.light),
						backgroundColor: "transparent",
					}}
				>
					{part.input && Object.keys(part.input).length > 0 && (
						<View>
							<Text
								className="mb-1"
								style={[
									typography.micro,
									{ color: colors.mutedForeground, fontFamily: Fonts.medium },
								]}
							>
								输入：
							</Text>
							<Text style={[typography.code, { color: colors.foreground }]}>
								{JSON.stringify(part.input, null, 2).slice(0, 500)}
								{JSON.stringify(part.input).length > 500 && "..."}
							</Text>
						</View>
					)}

					{hasOutput && (
						<View className={part.input ? "mt-1.5" : ""}>
							<Pressable
								onPress={() => setIsOutputExpanded((prev) => !prev)}
								className="flex-row items-center gap-1.5 py-1"
							>
								{isOutputExpanded ? (
									<ChevronDownIcon size={12} color={colors.foreground} />
								) : (
									<ChevronRightIcon size={12} color={colors.foreground} />
								)}
								<Text
									style={[
										typography.meta,
										fontStyle("500"),
										{ color: colors.foreground },
									]}
								>
									输出
								</Text>
							</Pressable>
							{isOutputExpanded && (
								<Text style={[typography.code, { color: colors.foreground }]}> 
									{toolName.toLowerCase() === "glob" && part.output
										? formatGlobExpandedOutput(part.output)
										: part.output ?? ""}
								</Text>
							)}
						</View>
					)}

					{hasError && (
						<View className={part.input || hasOutput ? "mt-1.5" : ""}>
							<Text
								className="mb-1"
								style={[
									typography.micro,
									{ color: colors.destructive, fontFamily: Fonts.medium },
								]}
							>
								错误：
							</Text>
							<Text style={[typography.code, { color: colors.destructive }]}>
								{part.error}
							</Text>
						</View>
					)}

					{isTaskTool && subAgentSessionId && onSelectSession && (
						<Pressable
							onPress={() => onSelectSession(subAgentSessionId)}
							className="mt-1.5 flex-row items-center gap-1.5 py-1"
						>
							{getToolIcon("external_link", colors.primary)}
							<Text style={[typography.meta, fontStyle("500"), { color: colors.primary }]}>
								打开子代理会话
							</Text>
						</Pressable>
					)}
				</View>
			)}

		</View>
	);
}
