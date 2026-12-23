export type BridgeHealthPhase = "idle" | "checking" | "online" | "error";

export type BridgeHealthTone = "muted" | "progress" | "success" | "danger";

export function getBridgeHealthLabel(phase: BridgeHealthPhase): string {
	switch (phase) {
		case "checking":
			return "正在检查 Bridge";
		case "online":
			return "Bridge 在线";
		case "error":
			return "Bridge 不可达";
		default:
			return "尚未检查 Bridge";
	}
}

export function getBridgeHealthTone(
	phase: BridgeHealthPhase,
): BridgeHealthTone {
	switch (phase) {
		case "checking":
			return "progress";
		case "online":
			return "success";
		case "error":
			return "danger";
		default:
			return "muted";
	}
}

export function formatBridgeLatency(value?: number | null): string {
	if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
		return "—";
	}
	if (value < 1) return "<1 ms";
	if (value < 1000) return `${Math.round(value)} ms`;
	if (value < 10000) return `${(value / 1000).toFixed(1)} s`;
	return `${Math.round(value / 1000)} s`;
}

export function formatBridgeCheckedAt(
	value?: number | null,
	now = Date.now(),
): string {
	if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
		return "未检查";
	}
	const elapsed = Math.max(0, now - value);
	if (elapsed < 60_000) return "刚刚检查";
	if (elapsed < 3_600_000) {
		return `${Math.max(1, Math.floor(elapsed / 60_000))} 分钟前检查`;
	}
	return `检查于 ${new Date(value).toLocaleTimeString([], {
		hour: "2-digit",
		minute: "2-digit",
	})}`;
}

export function describeBridgeHealthError(error: string): string {
	const normalized = error.toLowerCase();
	if (
		normalized.includes("failed to fetch") ||
		normalized.includes("network request failed") ||
		normalized.includes("timed out")
	) {
		return "手机无法连接 Bridge。请检查电脑主机或隧道，然后点刷新。";
	}
	if (
		normalized.includes("http 401") ||
		normalized.includes("http 403") ||
		normalized.includes("unauthorized")
	) {
		return "Bridge 拒绝了这个 token。请用最新的配对链接或 token 重新连接。";
	}
	if (normalized.includes("http 404")) {
		return "没有 Codex Bridge 响应，请检查地址和隧道路径。";
	}
	return error;
}
