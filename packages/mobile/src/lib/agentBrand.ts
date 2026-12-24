export type AgentBackend = "codex" | "claude";

/** Which agent runtime a bridge drives, from its /v1/info capabilities. */
export function hostBackend(host: {
	capabilities?: Record<string, unknown>;
} | null | undefined): AgentBackend {
	return host?.capabilities?.backend === "claude" ? "claude" : "codex";
}

export function agentLabel(backend?: string | null): string {
	return backend === "claude" ? "Claude Code" : "Codex";
}

export function bridgeLabel(backend?: string | null): string {
	return backend === "claude" ? "Claude Code Bridge" : "Codex Bridge";
}
