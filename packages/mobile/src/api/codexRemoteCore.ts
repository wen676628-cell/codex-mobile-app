export type ConnectionMode = "opencode" | "codex";

export interface CodexConnectionInput {
  pairingLink?: string;
  directUrl?: string;
  token?: string;
}

export type CodexConnectionRoute =
  | "relay"
  | "public"
  | "tailscale"
  | "lan"
  | "configured";

export interface CodexConnectionCandidate {
  baseUrl: string;
  token: string;
  label?: string;
  host?: string;
  route?: CodexConnectionRoute;
}

export interface CodexConnectionTarget extends CodexConnectionCandidate {
  candidates?: CodexConnectionCandidate[];
}

const ROUTE_PRIORITY: Record<CodexConnectionRoute, number> = {
  relay: 0,
  public: 1,
  tailscale: 2,
  configured: 3,
  lan: 4,
};

export function codexRoutePriority(route?: CodexConnectionRoute): number {
  return route ? ROUTE_PRIORITY[route] : Number.MAX_SAFE_INTEGER;
}

export interface CodexHostInfo {
  id: string;
  name: string;
  platform: string;
  version: string;
  protocolVersion: number;
  capabilities: Record<string, boolean>;
}

export interface CodexWorkspace {
  id: string;
  name: string;
  path: string;
  isGit: boolean;
  branch?: string;
  dirty?: boolean;
  ahead?: number;
  behind?: number;
}

export interface CodexFileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  size?: number;
  modifiedTime?: number;
}

export interface CodexFileList {
  path: string;
  entries: CodexFileEntry[];
}

export interface CodexFileSearch {
  root: string;
  count: number;
  files: Array<{
    name: string;
    path: string;
    relativePath: string;
    extension?: string;
  }>;
}

export interface CodexModel {
  id: string;
  displayName: string;
  provider?: string;
  reasoningEfforts: string[];
  defaultReasoningEffort?: string;
}

export interface CodexSession {
  id: string;
  title: string;
  workspaceId: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  model?: string;
  preview?: string;
  pendingApprovalId?: string;
  directory?: string;
}

export interface CodexTimelineItem {
  kind: "user" | "assistant" | "reasoning" | "plan" | "tool";
  id: string;
  text?: string;
  name?: string;
  input?: unknown;
  output?: string;
  status?: "running" | "completed" | "failed" | "declined";
  at: string;
}

export interface CodexHistory {
  sessionId: string;
  items: CodexTimelineItem[];
  cursor: number;
}

export interface CodexDiffFile {
  path: string;
  additions: number;
  deletions: number;
  diff: string;
}

export interface ShellSession {
  id: string;
  projectID?: string;
  directory?: string;
  parentID?: string;
  title?: string;
  model?: string;
  status?: string;
  time?: { created: number; updated: number };
  path?: string;
}

export interface ShellMessage {
  info: {
    id: string;
    role: "user" | "assistant";
    createdAt?: number;
    finish?: string;
    providerID?: string;
    modelID?: string;
    time?: { created?: number; completed?: number };
  };
  parts: Array<Record<string, unknown>>;
}

export interface CodexWsMessage {
  type: string;
  seq?: number;
  approvals?: Array<Record<string, unknown>>;
  event?: Record<string, unknown>;
}

export interface StreamMappingState {
  assistantText: Record<string, string>;
  reasoningText?: Record<string, string>;
  toolOutput: Record<string, string>;
  toolName: Record<string, string>;
  toolInput: Record<string, unknown>;
  lastAssistantItem?: string;
}

export interface OpenCodeStreamEvent {
  type: string;
  properties: Record<string, unknown>;
}

function normalizeBase(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

function normalizeHttpBase(raw: string): string {
  let value = raw.trim();
  if (!/^https?:\/\//i.test(value)) value = `http://${value}`;
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error("Bridge 地址格式不正确");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Bridge 地址必须以 http:// 或 https:// 开头");
  }
  parsed.hash = "";
  parsed.search = "";
  const path = parsed.pathname.replace(/\/+$/, "");
  return `${parsed.protocol}//${parsed.host}${path === "/" ? "" : path}`;
}

function classifyDirectRoute(baseUrl: string): CodexConnectionRoute {
  const host = new URL(baseUrl).hostname.toLowerCase();
  if (
    host.endsWith(".trycloudflare.com") ||
    host.endsWith(".opentunnel.xyz") ||
    host.endsWith(".serveousercontent.com")
  ) {
    return "public";
  }
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  ) {
    return "lan";
  }
  if (/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host)) {
    return "tailscale";
  }
  return "configured";
}

function uniqueCandidates(
  candidates: CodexConnectionCandidate[],
): CodexConnectionCandidate[] {
  const seen = new Set<string>();
  return candidates.filter((candidate) => {
    if (seen.has(candidate.baseUrl)) return false;
    seen.add(candidate.baseUrl);
    return true;
  });
}

export function resolveCodexConnection(
  input: CodexConnectionInput,
): CodexConnectionTarget {
  const pairingLink = input.pairingLink?.trim();
  if (pairingLink && /^codexremote:\/\//i.test(pairingLink)) {
    let parsed: URL;
    try {
      parsed = new URL(pairingLink);
    } catch {
      throw new Error("配对链接格式不正确");
    }
    if (parsed.hostname !== "pair") {
      throw new Error("配对链接里的主机地址无效");
    }
    const relay = parsed.searchParams.get("relay");
    const directValues = [
      ...parsed.searchParams.getAll("direct"),
      ...parsed.searchParams.getAll("url"),
    ];
    const token = parsed.searchParams.get("token")?.trim();
    if (!token) {
      throw new Error("配对链接缺少 token，请重新复制完整链接");
    }
    const name = parsed.searchParams.get("name") ?? undefined;
    const host = parsed.searchParams.get("host") ?? undefined;
    const candidates: CodexConnectionCandidate[] = [];
    if (relay) {
      candidates.push({
        baseUrl: `${normalizeHttpBase(relay)}/c/${encodeURIComponent(token)}`,
        token,
        label: name,
        host,
        route: "relay",
      });
    }
    for (const direct of directValues) {
      const baseUrl = normalizeHttpBase(direct);
      candidates.push({
        baseUrl,
        token,
        label: name,
        host,
        route: classifyDirectRoute(baseUrl),
      });
    }
    const deduped = uniqueCandidates(candidates);
    if (deduped.length > 0) {
      return { ...deduped[0], candidates: deduped };
    }
    throw new Error("配对链接缺少 relay 或 direct 地址");
  }

  let direct = input.directUrl?.trim() ?? "";
  if (!direct && pairingLink) direct = pairingLink;
  if (!direct) throw new Error("请粘贴配对链接或 Bridge 地址");
  if (!/^https?:\/\//i.test(direct)) direct = `http://${direct}`;

  let parsed: URL;
  try {
    parsed = new URL(direct);
  } catch {
    throw new Error("Bridge 地址格式不正确");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Bridge 地址必须以 http:// 或 https:// 开头");
  }

  let token = input.token?.trim() || parsed.searchParams.get("token") || "";
  const relayMatch = parsed.pathname.match(/\/c\/([^/]+)\/?$/);
  if (!token && relayMatch?.[1]) token = decodeURIComponent(relayMatch[1]);
  if (!token) throw new Error("需要 Bridge token");

  const basePath = parsed.pathname.replace(/\/+$/, "");
  const baseUrl = `${parsed.protocol}//${parsed.host}${basePath === "/" ? "" : basePath}`;
  const candidate: CodexConnectionCandidate = {
    baseUrl,
    token,
    route: classifyDirectRoute(baseUrl),
  };
  return { ...candidate, candidates: [candidate] };
}

export function buildCodexWsUrl(
  baseUrl: string,
  token: string,
  after = 0,
): string {
  const url = new URL(baseUrl);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.hash = "";
  url.search = "";
  url.pathname = `${normalizeBase(url.pathname)}/v1/ws`.replace(/\/{2,}/g, "/");
  url.searchParams.set("after", String(Math.max(0, Math.floor(after))));
  url.searchParams.set("token", token);
  return url.toString();
}

function atMs(value: string | undefined, fallback = Date.now()): number {
  const parsed = value ? Date.parse(value) : NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function toShellSession(
  session: CodexSession,
  workspaces: CodexWorkspace[],
): ShellSession {
  const workspace = workspaces.find((item) => item.id === session.workspaceId);
  const directory = session.directory ?? workspace?.path;
  return {
    id: session.id,
    title: session.title,
    model: session.model,
    status: session.status,
    projectID: session.workspaceId,
    directory,
    path: directory,
    time: {
      created: atMs(session.createdAt),
      updated: atMs(session.updatedAt),
    },
  };
}

function toolState(
  status: CodexTimelineItem["status"],
): "running" | "completed" | "error" {
  if (status === "running") return "running";
  if (status === "failed" || status === "declined") return "error";
  return "completed";
}

export function historyToShellMessages(
  history: CodexHistory,
  assistantMeta?: { providerID?: string; modelID?: string },
): ShellMessage[] {
  const messages: ShellMessage[] = [];
  let assistant: ShellMessage | null = null;

  for (const item of history.items) {
    const createdAt = atMs(item.at);
    if (item.kind === "user") {
      assistant = null;
      messages.push({
        info: { id: `user:${item.id}`, role: "user", createdAt },
        parts: [
          {
            id: item.id,
            type: "text",
            text: item.text ?? "",
            content: item.text ?? "",
          },
        ],
      });
      continue;
    }

    if (!assistant) {
      assistant = {
        info: {
          id: `assistant:${item.id}`,
          role: "assistant",
          createdAt,
          finish: "stop",
          ...(assistantMeta?.providerID
            ? { providerID: assistantMeta.providerID }
            : {}),
          ...(assistantMeta?.modelID
            ? { modelID: assistantMeta.modelID }
            : {}),
          time: { created: createdAt, completed: createdAt },
        },
        parts: [],
      };
      messages.push(assistant);
    }

    if (item.kind === "assistant") {
      assistant.parts.push({
        id: item.id,
        type: "text",
        text: item.text ?? "",
        content: item.text ?? "",
      });
    } else if (item.kind === "reasoning") {
      assistant.parts.push({
        id: item.id,
        type: "reasoning",
        text: item.text ?? "",
        content: item.text ?? "",
      });
    } else if (item.kind === "plan") {
      assistant.parts.push({
        id: `plan:${item.id}`,
        type: "text",
        text: `计划\n${item.text ?? ""}`,
        content: `计划\n${item.text ?? ""}`,
      });
    } else if (item.kind === "tool") {
      const status = toolState(item.status);
      assistant.parts.push({
        id: item.id,
        type: "tool",
        tool: item.name ?? "tool",
        toolName: item.name ?? "tool",
        callID: item.id,
        state: {
          status,
          input: item.input,
          output: item.output ?? "",
          ...(status === "error" ? { error: item.output ?? "失败" } : {}),
        },
      });
    }
  }

  return messages;
}

function decodeGitPath(value: string): string {
  const trimmed = value.trim().replace(/^"|"$/g, "");
  return trimmed.replace(/\\"/g, '"').replace(/\\\\/g, "\\");
}

function pathFromDiffGit(line: string): string | undefined {
  const match = line.match(/^diff --git a\/(.+) b\/(.+)$/);
  if (!match) return undefined;
  const right = decodeGitPath(match[2] ?? "");
  const left = decodeGitPath(match[1] ?? "");
  if (right && right !== "/dev/null") return right;
  if (left && left !== "/dev/null") return left;
  return right || left || undefined;
}

export function parseCodexDiff(diff: string): CodexDiffFile[] {
  if (!diff.trim()) return [];
  const files: CodexDiffFile[] = [];
  let current: {
    path: string;
    lines: string[];
    additions: number;
    deletions: number;
  } | null = null;

  const flush = () => {
    if (!current || !current.path) {
      current = null;
      return;
    }
    files.push({
      path: current.path,
      additions: current.additions,
      deletions: current.deletions,
      diff: `${current.lines.join("\n")}\n`,
    });
    current = null;
  };

  for (const line of diff.replace(/\r\n/g, "\n").split("\n")) {
    if (line.startsWith("diff --git ")) {
      flush();
      current = {
        path: pathFromDiffGit(line) ?? "unknown",
        lines: [line],
        additions: 0,
        deletions: 0,
      };
      continue;
    }

    if (!current) {
      if (!line.trim()) continue;
      current = {
        path: "unknown",
        lines: [line],
        additions: 0,
        deletions: 0,
      };
      continue;
    }

    current.lines.push(line);
    if (line.startsWith("+++ ")) {
      const next = decodeGitPath(line.slice(4));
      if (next && next !== "/dev/null") current.path = next.replace(/^b\//, "");
      continue;
    }
    if (line.startsWith("--- ")) {
      const previous = decodeGitPath(line.slice(4)).replace(/^a\//, "");
      if (current.path === "unknown" && previous && previous !== "/dev/null") {
        current.path = previous;
      }
      continue;
    }
    if (line.startsWith("@@")) continue;
    if (line.startsWith("+")) current.additions += 1;
    else if (line.startsWith("-")) current.deletions += 1;
  }
  flush();
  return files;
}

export function createStreamMappingState(): StreamMappingState {
  return {
    assistantText: {},
    reasoningText: {},
    toolOutput: {},
    toolName: {},
    toolInput: {},
  };
}

function eventSession(
  event: Record<string, unknown>,
): string | undefined {
  const approval = event.approval as Record<string, unknown> | undefined;
  return typeof event.sessionId === "string"
    ? event.sessionId
    : typeof approval?.sessionId === "string"
      ? approval.sessionId
      : undefined;
}

export function mapCodexStreamMessage(
  message: CodexWsMessage,
  sessionId: string | null,
  state: StreamMappingState = createStreamMappingState(),
): OpenCodeStreamEvent | null {
  if (message.type !== "event" || !message.event) return null;
  const event = message.event;
  const type = typeof event.type === "string" ? event.type : "";
  const eventSessionId = eventSession(event);
  if (sessionId && eventSessionId && eventSessionId !== sessionId) return null;
  const sid = eventSessionId ?? sessionId ?? "";
  const turnId = typeof event.turnId === "string" ? event.turnId : undefined;
  const itemId = typeof event.itemId === "string" ? event.itemId : undefined;
  // One assistant bubble per turn: every part event of a turn shares this
  // message id, so new items never remount the bubble mid-turn.
  const turnMessageId = turnId ? `turn:${turnId}` : undefined;

  if (type === "message.delta" && itemId) {
    const delta = typeof event.delta === "string" ? event.delta : "";
    const text = (state.assistantText[itemId] ?? "") + delta;
    state.assistantText[itemId] = text;
    state.lastAssistantItem = itemId;
    return {
      type: "message.part.updated",
      properties: {
        sessionID: sid,
        messageID: turnMessageId ?? itemId,
        info: { id: turnMessageId ?? itemId, sessionID: sid, role: "assistant" },
        part: { id: itemId, type: "text", text, content: text },
      },
    };
  }

  if (type === "message.completed" && itemId) {
    const text =
      typeof event.text === "string"
        ? event.text
        : (state.assistantText[itemId] ?? "");
    state.assistantText[itemId] = text;
    state.lastAssistantItem = itemId;
    // A Codex turn emits several agentMessage items (commentary, then the
    // final answer). Finishing one item must NOT end the turn: only
    // turn.completed / turn.failed closes the assistant message.
    return {
      type: "message.part.updated",
      properties: {
        sessionID: sid,
        messageID: turnMessageId ?? itemId,
        info: { id: turnMessageId ?? itemId, sessionID: sid, role: "assistant" },
        part: { id: itemId, type: "text", text, content: text },
      },
    };
  }

  if (type === "reasoning.delta" && itemId) {
    const delta = typeof event.delta === "string" ? event.delta : "";
    state.reasoningText = state.reasoningText ?? {};
    const text = (state.reasoningText[itemId] ?? "") + delta;
    state.reasoningText[itemId] = text;
    return {
      type: "message.part.updated",
      properties: {
        sessionID: sid,
        messageID: turnMessageId ?? itemId,
        info: { id: turnMessageId ?? itemId, sessionID: sid, role: "assistant" },
        part: { id: itemId, type: "reasoning", text, content: text },
      },
    };
  }

  if (type === "reasoning.completed" && itemId) {
    state.reasoningText = state.reasoningText ?? {};
    const text =
      typeof event.text === "string"
        ? event.text
        : (state.reasoningText[itemId] ?? "");
    state.reasoningText[itemId] = text;
    return {
      type: "message.part.updated",
      properties: {
        sessionID: sid,
        messageID: turnMessageId ?? itemId,
        info: { id: turnMessageId ?? itemId, sessionID: sid, role: "assistant" },
        part: { id: itemId, type: "reasoning", text, content: text },
      },
    };
  }

  if (type === "tool.started" && itemId) {
    const name = typeof event.name === "string" ? event.name : "tool";
    state.toolOutput[itemId] = "";
    state.toolName[itemId] = name;
    state.toolInput[itemId] = event.input;
    return {
      type: "message.part.updated",
      properties: {
        sessionID: sid,
        messageID: turnMessageId ?? itemId,
        info: { id: turnMessageId ?? itemId, sessionID: sid, role: "assistant" },
        part: {
          id: itemId,
          type: "tool",
          tool: name,
          toolName: name,
          callID: itemId,
          state: { status: "running", input: event.input },
        },
      },
    };
  }

  if (type === "tool.output" && itemId) {
    const output =
      (state.toolOutput[itemId] ?? "") +
      (typeof event.delta === "string" ? event.delta : "");
    state.toolOutput[itemId] = output;
    return {
      type: "message.part.updated",
      properties: {
        sessionID: sid,
        messageID: turnMessageId ?? itemId,
        info: { id: turnMessageId ?? itemId, sessionID: sid, role: "assistant" },
        part: {
          id: itemId,
          type: "tool",
          tool: state.toolName[itemId] ?? "tool",
          toolName: state.toolName[itemId] ?? "tool",
          callID: itemId,
          state: {
            status: "running",
            input: state.toolInput[itemId],
            output,
          },
        },
      },
    };
  }

  if (type === "tool.completed" && itemId) {
    const status =
      event.status === "failed" || event.status === "declined"
        ? "error"
        : "completed";
    const output =
      typeof event.output === "string"
        ? event.output
        : (state.toolOutput[itemId] ?? "");
    return {
      type: "message.part.updated",
      properties: {
        sessionID: sid,
        messageID: turnMessageId ?? itemId,
        info: { id: turnMessageId ?? itemId, sessionID: sid, role: "assistant" },
        part: {
          id: itemId,
          type: "tool",
          tool: state.toolName[itemId] ?? "tool",
          toolName: state.toolName[itemId] ?? "tool",
          callID: itemId,
          state: {
            status,
              input: state.toolInput[itemId],
            output,
            ...(status === "error" ? { error: output || "工具执行失败" } : {}),
          },
        },
      },
    };
  }

  if (type === "approval.requested") {
    const approval = (event.approval ?? {}) as Record<string, unknown>;
    const approvalId =
      typeof approval.id === "string" ? approval.id : `approval-${Date.now()}`;
    const now = atMs(typeof approval.createdAt === "string" ? approval.createdAt : undefined);
    const kind = approval.kind ?? "other";
    const shellType =
      kind === "command" ? "bash" : kind === "file-change" ? "edit" : kind;
    const files = Array.isArray(approval.files)
      ? approval.files.filter((item): item is string => typeof item === "string")
      : [];
    return {
      type: "permission.updated",
      properties: {
        sessionID: sid,
        id: approvalId,
        type: shellType,
        title: approval.title ?? "需要审批",
        pattern:
          typeof approval.command === "string"
            ? approval.command
            : approval.detail,
        callID: approval.itemId,
        messageID: approval.itemId,
        metadata: {
          command: approval.command,
          cwd: approval.cwd,
          description: approval.detail,
          path: approval.detail,
          file_path: files[0] ?? approval.detail,
          ...(files.length > 0 ? { files } : {}),
        },
        time: { created: now },
      },
    };
  }

  if (type === "approval.resolved") {
    const approvalId =
      typeof event.approvalId === "string" ? event.approvalId : undefined;
    if (!approvalId) return null;
    return {
      type: "permission.resolved",
      properties: { sessionID: sid, id: approvalId },
    };
  }

  if (type === "session.updated") {
    const session = (event.session ?? {}) as Record<string, unknown>;
    return {
      type: "session.updated",
      properties: {
        sessionID: sid,
        info: {
          id: typeof session.id === "string" ? session.id : sid,
          sessionID: sid,
          title: session.title,
        },
      },
    };
  }

  if (type === "turn.failed") {
    const messageId =
      turnMessageId ?? state.lastAssistantItem ?? `turn:${turnId ?? "failed"}`;
    // Append the error as its own part: the streamed text, tools and reasoning
    // of this turn must stay visible.
    return {
      type: "message.updated",
      properties: {
        sessionID: sid,
        messageID: messageId,
        info: {
          id: messageId,
          sessionID: sid,
          role: "assistant",
          finish: "error",
          time: { created: Date.now(), completed: Date.now() },
        },
        parts: [
          {
            id: `error:${turnId ?? "turn"}`,
            type: "text",
            text: `错误：${typeof event.message === "string" ? event.message : "回合失败"}`,
          },
        ],
      },
    };
  }

  if (type === "turn.completed") {
    const status = typeof event.status === "string" ? event.status : "completed";
    const messageId =
      turnMessageId ?? state.lastAssistantItem ?? `turn:${turnId ?? "completed"}`;
    const textId = state.lastAssistantItem ?? `${messageId}:final`;
    const text = state.assistantText[textId] ?? "";
    const now = atMs(typeof event.at === "string" ? event.at : undefined);
    return {
      type: "message.updated",
      properties: {
        sessionID: sid,
        messageID: messageId,
        info: {
          id: messageId,
          sessionID: sid,
          role: "assistant",
          finish:
            status === "failed"
              ? "error"
              : status === "interrupted"
                ? "cancelled"
                : "stop",
          time: { created: now, completed: now },
        },
        parts: text ? [{ id: textId, type: "text", text, content: text }] : [],
      },
    };
  }

  if (type === "error") {
    const errorText =
      typeof event.message === "string" ? event.message : "Codex 错误";
    if (eventSessionId) {
      const messageId =
        turnMessageId ?? state.lastAssistantItem ?? `error:${Date.now()}`;
      return {
        type: "message.updated",
        properties: {
          sessionID: sid,
          messageID: messageId,
          info: {
            id: messageId,
            sessionID: sid,
            role: "assistant",
            finish: "error",
            time: { created: Date.now(), completed: Date.now() },
          },
          parts: [
            {
              id: `error:${turnId ?? Date.now()}`,
              type: "text",
              text: `错误：${errorText}`,
            },
          ],
        },
      };
    }
    return {
      type: "message.error",
      properties: { sessionID: sid, error: errorText },
    };
  }

  return null;
}

