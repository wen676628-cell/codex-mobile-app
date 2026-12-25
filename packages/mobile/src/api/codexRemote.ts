import {
  buildCodexWsUrl,
  codexRoutePriority,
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
  target: CodexConnectionTarget;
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

class BridgeRequestError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "BridgeRequestError";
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
          ? "Codex Bridge 路线超时"
          : "无法连接这条 Codex Bridge 路线",
      );
    }
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new BridgeProbeError(
          "Codex Bridge 拒绝了这个 token。请在电脑上重新生成配对链接后再配对。",
          response.status,
        );
      }
      if (response.status === 404) {
        throw new BridgeProbeError(
          "这个地址上没有找到 Codex Bridge 端点，请检查地址和端口。",
          response.status,
        );
      }
      throw new BridgeProbeError(
        `Codex Bridge 拒绝了连接（${response.status}）`,
        response.status,
      );
    }
    return (await response.json()) as CodexHostInfo;
  } finally {
    clearTimeout(timer);
  }
}

const CODEX_REQUEST_TIMEOUT_MS = 15000;

export interface CodexApproval {
  id: string;
  sessionId: string;
  turnId?: string;
  itemId?: string;
  kind?: string;
  title?: string;
  detail?: string;
  command?: string;
  cwd?: string;
  files?: string[];
  createdAt?: string;
}

async function codexRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const state = getConnectionState();
  const { serverUrl, authToken } = state;
  if (!serverUrl || !authToken) throw new Error("尚未连接 Codex Bridge");
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${authToken}`);
  headers.set("Accept", "application/json");
  if (init.body) headers.set("Content-Type", "application/json");

  const request = async (baseUrl: string): Promise<T> => {
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      CODEX_REQUEST_TIMEOUT_MS,
    );
    try {
      let response: Response;
      try {
        response = await fetch(`${baseUrl.replace(/\/+$/, "")}${path}`, {
          ...init,
          headers,
          signal: controller.signal,
        });
      } catch (error) {
        throw new BridgeRequestError(
          controller.signal.aborted
            ? "Codex Bridge 请求超时，请检查网络或隧道"
            : error instanceof Error
              ? error.message
              : "Codex Bridge 连接中断",
        );
      }
      if (!response.ok) {
        let detail = "";
        try {
          const body = await response.text();
          if (body) {
            try {
              const parsed = JSON.parse(body) as { error?: unknown };
              if (typeof parsed?.error === "string") detail = parsed.error;
            } catch {
              detail = body.slice(0, 160);
            }
          }
        } catch {
          // Ignore unreadable error bodies.
        }
        throw new BridgeRequestError(
          detail
            ? `Codex Bridge 返回 HTTP ${response.status}：${detail}`
            : `Codex Bridge 返回 HTTP ${response.status}`,
          response.status,
        );
      }
      const text = await response.text();
      return (text ? JSON.parse(text) : undefined) as T;
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    return await request(serverUrl);
  } catch (error) {
    const status = error instanceof BridgeRequestError ? error.status : undefined;
    if (status !== undefined && status < 500) throw error;
    const next = await state.ensureReachableRoute();
    if (next && next !== serverUrl) return request(next);
    throw error;
  }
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
      throw new BridgeProbeError("配对链接里没有可用的 Bridge 路线");
    }
    const results: Array<CodexProbeResult & { priority: number }> = [];
    const failures: BridgeProbeError[] = [];

    await Promise.all(
      candidates.map(async (candidate) => {
        try {
          const host = await probeCandidate(candidate, 3500);
          results.push({
            host,
            target: candidate,
            priority: codexRoutePriority(candidate.route),
          });
        } catch (error) {
          failures.push(
            error instanceof BridgeProbeError
              ? error
              : new BridgeProbeError(
                  error instanceof Error
                    ? error.message
                    : "无法连接 Codex Bridge",
                ),
          );
        }
      }),
    );

    if (results.length > 0) {
      results.sort((left, right) => left.priority - right.priority);
      const successfulUrls = new Set(
        results.map((result) => result.target.baseUrl),
      );
      const orderedCandidates = [
        ...results.map((result) => result.target),
        ...candidates.filter((candidate) => !successfulUrls.has(candidate.baseUrl)),
      ];
      const best = results[0];
      return {
        host: best.host,
        target: {
          ...best.target,
          candidates: orderedCandidates,
        },
      };
    }

    const authFailure = failures.find(
      (failure) => failure.status === 401 || failure.status === 403,
    );
    if (authFailure) throw authFailure;
    if (candidates.length > 1) {
      throw new BridgeProbeError(
        "无法连接任何 Codex Bridge 路线。请保持电脑端配对运行；如果二维码过期，请重新生成。",
      );
    }
    throw failures[0] ?? new BridgeProbeError("Could not reach Codex Bridge");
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
    // Single request: /v1/sessions already carries each session's directory.
    const sessions = await codexRequest<CodexSession[]>("/v1/sessions");
    return sessions.map((session) => toShellSession(session, []));
  },

  async getSession(sessionId: string): Promise<ShellSession | null> {
    try {
      const session = await codexRequest<CodexSession>(
        `/v1/sessions/${encodeURIComponent(sessionId)}`,
      );
      return session?.id ? toShellSession(session, []) : null;
    } catch {
      return null;
    }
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
        `/v1/sessions/${encodeURIComponent(sessionId)}/history?limit=2000`,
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
    attachments?: Array<{ name?: string; type?: string; base64?: string }>,
  ): Promise<void> {
    // Codex app-server expects the raw model id, not OpenCode's provider/model pair.
    const model = modelID?.trim() || undefined;
    const files = (attachments ?? []).filter(
      (file) => typeof file.base64 === "string" && file.base64.length > 0,
    );
    const unsupported = files.filter(
      (file) => !(file.type ?? "").toLowerCase().startsWith("image/"),
    );
    if (unsupported.length > 0) {
      throw new Error("通过 Bridge 发送附件目前只支持图片");
    }
    const images = files.map((file) => ({
      ...(file.name ? { name: file.name } : {}),
      mime: String(file.type),
      dataBase64: String(file.base64),
    }));
    await codexRequest(`/v1/sessions/${encodeURIComponent(sessionId)}/turns`, {
      method: "POST",
      body: JSON.stringify({
        input: text,
        mode: "start",
        ...(model ? { model } : {}),
        ...(reasoningEffort ? { reasoningEffort } : {}),
        ...(images.length > 0 ? { images } : {}),
      }),
    });
  },

  async respondToPermission(
    sessionId: string,
    approvalId: string,
    response: "once" | "always" | "reject",
  ): Promise<void> {
    const decision =
      response === "reject"
        ? "deny"
        : response === "always"
          ? "approve_for_session"
          : "approve";
    await codexRequest(
      `/v1/sessions/${encodeURIComponent(sessionId)}/approvals/${encodeURIComponent(approvalId)}`,
      {
        method: "POST",
        body: JSON.stringify({ decision }),
      },
    );
  },

  async listApprovals(sessionId?: string): Promise<CodexApproval[]> {
    const query = sessionId
      ? `?sessionId=${encodeURIComponent(sessionId)}`
      : "";
    return codexRequest<CodexApproval[]>(`/v1/approvals${query}`);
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
    throw new Error(`${name} 暂不支持通过 Codex Bridge 使用`);
  },
};

export {
  buildCodexWsUrl,
  createStreamMappingState,
  mapCodexStreamMessage,
  type CodexTimelineItem,
};

