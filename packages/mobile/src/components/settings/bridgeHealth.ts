export type BridgeHealthPhase = "idle" | "checking" | "online" | "error";

export type BridgeHealthTone = "muted" | "progress" | "success" | "danger";

export function getBridgeHealthLabel(phase: BridgeHealthPhase): string {
	switch (phase) {
		case "checking":
			return "Checking Bridge";
		case "online":
			return "Bridge online";
		case "error":
			return "Bridge unreachable";
		default:
			return "Bridge not checked";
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
		return "Not checked";
	}
	const elapsed = Math.max(0, now - value);
	if (elapsed < 60_000) return "Checked just now";
	if (elapsed < 3_600_000) {
		return `Checked ${Math.max(1, Math.floor(elapsed / 60_000))}m ago`;
	}
	return `Checked ${new Date(value).toLocaleTimeString([], {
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
		return "The phone could not reach the Bridge. Check the host or tunnel, then tap refresh.";
	}
	if (
		normalized.includes("http 401") ||
		normalized.includes("http 403") ||
		normalized.includes("unauthorized")
	) {
		return "The Bridge rejected this token. Reconnect with a current pairing link or token.";
	}
	if (normalized.includes("http 404")) {
		return "No Codex Bridge endpoint answered. Check the URL and tunnel path.";
	}
	return error;
}
