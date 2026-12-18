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
  type CodexConnectionTarget,
  type ShellMessage,
  type ShellSession,
} from "./codexRemoteCore";
import { getConnectionState } from "../stores/useConnectionStore";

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

function workspaceMap(workspaces: CodexWorkspace[]): Map<string, CodexWorkspace> {
  return new Map(workspaces.map((workspace) => [workspace.id, workspace]));
}

export const codexRemoteApi = {
  resolveConnection: resolveCodexConnection,

  async probeConnection(target: CodexConnectionTarget): Promise<CodexHostInfo> {
    let response: Response;
    try {
      response = await fetch(
        `${target.baseUrl.replace(/\/+$/, "")}/v1/info`,
        {
          headers: {
            Authorization: `Bearer ${target.token}`,
            Accept: "application/json",
          },
        },
      );
    } catch {
      throw new Error(
        "Could not reach Codex Bridge. Keep the phone and computer on the same Wi-Fi, start the bridge with npm run dev:bridge:lan, and accept the firewall prompt.",
      );
    }
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new Error(
          "Codex Bridge rejected this token. Generate a fresh link on the computer and pair again.",
        );
      }
      if (response.status === 404) {
        throw new Error(
          "No Codex Bridge endpoint was found at this URL. Check the address and port.",
        );
      }
      throw new Error(`Codex Bridge rejected the connection (${response.status})`);
    }
    return (await response.json()) as CodexHostInfo;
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

