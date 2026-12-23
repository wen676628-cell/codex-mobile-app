export function getToolDisplayName(toolName: string): string {
	const tool = toolName.toLowerCase();

	if (
		tool === "edit" ||
		tool === "multiedit" ||
		tool === "str_replace" ||
		tool === "str_replace_based_edit_tool"
	) {
		return "编辑文件";
	}
	if (tool === "write" || tool === "create" || tool === "file_write") {
		return "写入文件";
	}
	if (
		tool === "bash" ||
		tool === "shell" ||
		tool === "cmd" ||
		tool === "terminal" ||
		tool === "shell_command"
	) {
		return "执行命令";
	}
	if (
		tool === "webfetch" ||
		tool === "fetch" ||
		tool === "curl" ||
		tool === "wget"
	) {
		return "获取网页";
	}

	return toolName;
}
