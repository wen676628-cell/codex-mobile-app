import {
  buildCodexWsUrl,
  createStreamMappingState,
  historyToShellMessages,
  mapCodexStreamMessage,
  parseCodexDiff,
  resolveCodexConnection,
  toShellSession,
  type CodexHistory,
  type CodexDiffFile,
  type CodexFileList,
  type CodexFileSearch,
  type CodexHostInfo,
  type CodexModel,
  type CodexSession,
  type CodexTimelineItem,
  type CodexWorkspace,
  type CodexConnectionCandidate,
  type CodexConnectionTarget,
  type ShellMessage,
  type ShellSession,
} from "./codexRemoteCore";
import { getConnectionState } from "../stores/useConnectionStore";

export interface CodexProbeResult {
  host: CodexHostInfo;
  target: CodexConnectionCandidate;
}

class BridgeProbeError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "BridgeProbeError";
  }
}

async function probeCandidate(
  candidate: CodexConnectionCandidate,
  timeoutMs: number,
): Promise<CodexHostInfo> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let response: Response;
    try {
      response = await fetch(
        `${candidate.baseUrl.replace(/\/+$/, "")}/v1/info`,
        {
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${candidate.token}`,
            Accept: "application/json",
          },
        },
      );
    } catch {
      throw new BridgeProbeError(
        controller.signal.aborted
          ? "The Codex Bridge route timed out"
          : "Could not reach this Codex Bridge route",
      );
    }
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new BridgeProbeError(
          "Codex Bridge rejected this token. Generate a fresh link on the computer and pair again.",
          response.status,
        );
      }
      if (response.status === 404) {
        throw new BridgeProbeError(
          "No Codex Bridge endpoint was found at this URL. Check the address and port.",
          response.status,
        );
      }
      throw new BridgeProbeError(
        `Codex Bridge rejected the connection (${response.status})`,
        response.status,
      );
    }
    return (await response.json()) as CodexHostInfo;
  } finally {
    clearTimeout(timer);
  }
}

async function codexRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const { serverUrl, authToken } = getConnectionState();
  if (!serverUrl || !authToken) throw new Error("Not connected to Codex Bridge");
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${authToken}`);
  headers.set("Accept", "application/json");
  if (init.body) headers.set("Content-Type", "application/json");
  const response = await fetch(`${serverUrl.replace(/\/+$/, "")}${path}`, {
    ...init,
    headers,
  });
  if (!response.ok) {
    throw new Error(`Codex Bridge HTTP ${response.status}`);
  }
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const codexRemoteApi = {
  resolveConnection: resolveCodexConnection,

  async probeConnection(
    target: CodexConnectionTarget,
  ): Promise<CodexProbeResult> {
    const candidates =
      target.candidates && target.candidates.length > 0
        ? target.candidates
        : [target];
    if (candidates.length === 0) {
      throw new BridgeProbeError("The pairing link has no reachable bridge route");
    }
    return new Promise<CodexProbeResult>((resolve, reject) => {
      let remaining = candidates.length;
      let settled = false;
      const failures: BridgeProbeError[] = [];

      for (const candidate of candidates) {
        probeCandidate(candidate, 4500)
          .then((host) => {
            if (settled) return;
            settled = true;
            resolve({ host, target: candidate });
          })
          .catch((error: unknown) => {
            failures.push(
              error instanceof BridgeProbeError
                ? error
                : new BridgeProbeError(
                    error instanceof Error
                      ? error.message
                      : "Could not reach Codex Bridge",
                  ),
            );
            remaining -= 1;
            if (settled || remaining > 0) return;

            const authFailure = failures.find(
              (failure) =>
                failure.status === 401 || failure.status === 403,
            );
            if (authFailure) {
              reject(authFailure);
              return;
            }
            if (candidates.length > 1) {
              reject(
                new BridgeProbeError(
                  "Could not reach any Codex Bridge route. Keep pairing open on the computer, then generate a fresh QR code if it has expired.",
                ),
              );
              return;
            }
            reject(
              failures[0] ??
                new BridgeProbeError("Could not reach Codex Bridge"),
            );
          });
      }
    });
  },

  getHost(): Promise<CodexHostInfo> {
    return codexRequest<CodexHostInfo>("/v1/info");
  },

  getModels(): Promise<CodexModel[]> {
    return codexRequest<CodexModel[]>("/v1/models");
  },

  getWorkspaces(): Promise<CodexWorkspace[]> {
    return codexRequest<CodexWorkspace[]>("/v1/workspaces");
  },

  listFiles(path?: string): Promise<CodexFileList> {
    const query = path ? `?path=${encodeURIComponent(path)}` : "";
    return codexRequest<CodexFileList>(`/v1/files/list${query}`);
  },

  searchFiles(
    root: string,
    query: string,
    limit = 50,
  ): Promise<CodexFileSearch> {
    const params = new URLSearchParams({
      root,
      q: query,
      limit: String(limit),
    });
    return codexRequest<CodexFileSearch>(`/v1/files/search?${params.toString()}`);
  },

  async listSessions(): Promise<ShellSession[]> {
    const [sessions, workspaces] = await Promise.all([
      codexRequest<CodexSession[]>("/v1/sessions"),
      codexRequest<CodexWorkspace[]>("/v1/workspaces"),
    ]);
    return sessions.map((session) => toShellSession(session, workspaces));
  },

  async getSession(sessionId: string): Promise<ShellSession | null> {
    const [session, workspaces] = await Promise.all([
      codexRequest<CodexSession>(`/v1/sessions/${encodeURIComponent(sessionId)}`),
      codexRequest<CodexWorkspace[]>("/v1/workspaces"),
    ]);
    return session?.id ? toShellSession(session, workspaces) : null;
  },

  async createSession(cwd?: string | null): Promise<{ id: string }> {
    const session = await codexRequest<CodexSession>("/v1/sessions", {
      method: "POST",
      body: JSON.stringify(cwd ? { cwd } : {}),
    });
    if (!session?.id) throw new Error("Codex Bridge did not return a session");
    return { id: session.id };
  },

  async getMessages(sessionId: string): Promise<ShellMessage[]> {
    const [history, session] = await Promise.all([
      codexRequest<CodexHistory>(
        `/v1/sessions/${encodeURIComponent(sessionId)}/history`,
      ),
      codexRequest<CodexSession>(
        `/v1/sessions/${encodeURIComponent(sessionId)}`,
      ).catch(() => null),
    ]);
    return historyToShellMessages(history, {
      providerID: "codex",
      modelID: session?.model,
    });
  },

  async sendMessage(
    sessionId: string,
    text: string,
    _providerID?: string,
    modelID?: string,
    reasoningEffort?: string,
  ): Promise<void> {
    // Codex app-server expects the raw model id, not OpenCode's provider/model pair.
    const model = modelID?.trim() || undefined;
    await codexRequest(`/v1/sessions/${encodeURIComponent(sessionId)}/turns`, {
      method: "POST",
      body: JSON.stringify({
        input: text,
        mode: "start",
        ...(model ? { model } : {}),
        ...(reasoningEffort ? { reasoningEffort } : {}),
      }),
    });
  },

  async respondToPermission(
    sessionId: string,
    approvalId: string,
    response: "once" | "always" | "reject",
  ): Promise<void> {
    await codexRequest(
      `/v1/sessions/${encodeURIComponent(sessionId)}/approvals/${encodeURIComponent(approvalId)}`,
      {
        method: "POST",
        body: JSON.stringify({
          decision: response === "reject" ? "deny" : "approve",
        }),
      },
    );
  },

  interrupt(sessionId: string): Promise<unknown> {
    return codexRequest(`/v1/sessions/${encodeURIComponent(sessionId)}/interrupt`, {
      method: "POST",
      body: "{}",
    });
  },

  getDiff(sessionId: string): Promise<{ diff: string }> {
    return codexRequest(`/v1/sessions/${encodeURIComponent(sessionId)}/diff`);
  },

  async getDiffFiles(
    sessionId: string,
  ): Promise<{ diff: string; files: CodexDiffFile[] }> {
    const result = await codexRequest<{ diff: string }>(
      `/v1/sessions/${encodeURIComponent(sessionId)}/diff`,
    );
    const diff = typeof result?.diff === "string" ? result.diff : "";
    return { diff, files: parseCodexDiff(diff) };
  },

  unsupported(name: string): never {
    throw new Error(`${name} is not available through the Codex Bridge yet`);
  },
};

export {
  buildCodexWsUrl,
  createStreamMappingState,
  mapCodexStreamMessage,
  type CodexTimelineItem,
};

