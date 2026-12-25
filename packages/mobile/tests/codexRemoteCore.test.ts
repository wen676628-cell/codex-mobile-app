import { expect, test } from "bun:test";
import {
  buildCodexWsUrl,
  codexRoutePriority,
  createStreamMappingState,
  historyToShellMessages,
  mapCodexStreamMessage,
  parseCodexDiff,
  resolveCodexConnection,
  toShellSession,
} from "../src/api/codexRemoteCore";
import {
  CODEX_QUICK_STARTS,
  getWorkspaceLabel,
} from "../src/components/chat/quickStarts";
import {
  filterSessionsByQuery,
  sortSessionsByRecentActivity,
} from "../src/components/session/sessionFilters";
import {
  describeBridgeHealthError,
  formatBridgeCheckedAt,
  formatBridgeLatency,
  getBridgeHealthLabel,
  getBridgeHealthTone,
} from "../src/components/settings/bridgeHealth";
import {
  buildComputerSetupScript,
  buildRemoteSetupScript,
  CODEX_MOBILE_REMOTE_REPO,
  DESKTOP_PLATFORM_ORDER,
  getComputerSetupGuide,
} from "../src/components/onboarding/computerSetup";
import {
  buildPairingSetupScript,
  CODEX_NETWORK_ROUTES,
  getPairingSetupGuide,
} from "../src/components/onboarding/codexPairingGuide";
import {
  compareVersions,
  isNewerVersion,
  normalizeReleaseVersion,
  parseSha256Digest,
  selectAvailableUpdate,
} from "../src/lib/appUpdates";

test("decodes pairing links and direct bridge URLs", () => {
  const target = resolveCodexConnection({
    pairingLink:
      "codexremote://pair?v=1&relay=https%3A%2F%2Frelay.example.com&token=abcdefghijklmnop",
  });
  expect(target.baseUrl).toBe("https://relay.example.com/c/abcdefghijklmnop");
  expect(target.token).toBe("abcdefghijklmnop");

  const direct = resolveCodexConnection({
    directUrl: "https://relay.example.com/c/abcdefghijklmnop/",
  });
  expect(direct.token).toBe("abcdefghijklmnop");
  expect(direct.baseUrl).toBe("https://relay.example.com/c/abcdefghijklmnop");
  expect(buildCodexWsUrl(direct.baseUrl, direct.token, 7)).toBe(
    "wss://relay.example.com/c/abcdefghijklmnop/v1/ws?after=7&token=abcdefghijklmnop",
  );

  const lan = resolveCodexConnection({
    pairingLink:
      "codexremote://pair?v=1&direct=http%3A%2F%2F192.168.1.24%3A8787&token=lan-pairing-token&name=DESKTOP-CODEX",
  });
  expect(lan.baseUrl).toBe("http://192.168.1.24:8787");
  expect(lan.token).toBe("lan-pairing-token");
  expect(lan.label).toBe("DESKTOP-CODEX");
  expect(buildCodexWsUrl(lan.baseUrl, lan.token, 0)).toBe(
    "ws://192.168.1.24:8787/v1/ws?after=0&token=lan-pairing-token",
  );
});

test("keeps every direct route from a combined pairing QR link", () => {
  const combined = resolveCodexConnection({
    pairingLink:
      "codexremote://pair?v=1&relay=https%3A%2F%2Frelay.example.com&direct=http%3A%2F%2F192.168.1.24%3A8787&direct=https%3A%2F%2Froute.opentunnel.xyz&token=combined-token",
  });
  expect(combined.candidates?.map((candidate) => candidate.baseUrl)).toEqual([
    "https://relay.example.com/c/combined-token",
    "http://192.168.1.24:8787",
    "https://route.opentunnel.xyz",
  ]);
  expect(combined.candidates?.map((candidate) => candidate.route)).toEqual([
    "relay",
    "lan",
    "public",
  ]);

  const directOnly = resolveCodexConnection({
    pairingLink:
      "codexremote://pair?v=1&direct=http%3A%2F%2F100.64.0.9%3A8787&direct=https%3A%2F%2Ffixed.example.com&token=direct-token",
  });
  expect(directOnly.baseUrl).toBe("http://100.64.0.9:8787");
  expect(directOnly.candidates).toHaveLength(2);
  expect(directOnly.candidates?.[0]?.route).toBe("tailscale");
  expect(directOnly.candidates?.[1]?.route).toBe("configured");
});

test("prefers reliable public routes over same-Wi-Fi routes", () => {
  const routes = ["lan", "configured", "tailscale", "public", "relay"] as const;
  expect(routes.slice().sort((a, b) => codexRoutePriority(a) - codexRoutePriority(b)))
    .toEqual(["relay", "public", "tailscale", "configured", "lan"]);
  expect(codexRoutePriority("lan")).toBeGreaterThan(codexRoutePriority("public"));
});

test("maps Codex sessions and history into the shell message model", () => {
  const session = toShellSession(
    {
      id: "s1",
      title: "Fix tests",
      workspaceId: "w1",
      status: "idle",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:01:00.000Z",
    },
    [
      {
        id: "w1",
        name: "repo",
        path: "/repo",
        isGit: true,
        branch: "main",
      },
    ],
  );
  expect(session.directory).toBe("/repo");
  expect(session.time?.created).toBe(Date.parse("2026-01-01T00:00:00.000Z"));

  const messages = historyToShellMessages({
    sessionId: "s1",
    cursor: 10,
    items: [
      {
        kind: "user",
        id: "u1",
        text: "fix it",
        at: "2026-01-01T00:00:00.000Z",
      },
      {
        kind: "reasoning",
        id: "r1",
        text: "Inspect",
        at: "2026-01-01T00:00:01.000Z",
      },
      {
        kind: "tool",
        id: "t1",
        name: "commandExecution",
        input: { command: "npm test" },
        output: "failed",
        status: "failed",
        at: "2026-01-01T00:00:02.000Z",
      },
      {
        kind: "assistant",
        id: "a1",
        text: "Fixed",
        at: "2026-01-01T00:00:03.000Z",
      },
    ],
  });
  expect(messages.length).toBe(2);
  expect(messages[0]?.info.role).toBe("user");
  expect(messages[1]?.parts.length).toBe(3);
  expect(messages[1]?.parts[0]?.type).toBe("reasoning");
  expect(
    (messages[1]?.parts[1]?.state as { status: string }).status,
  ).toBe("error");

  const branded = historyToShellMessages(
    {
      sessionId: "s1",
      cursor: 11,
      items: [
        {
          kind: "assistant",
          id: "a2",
          text: "Codex reply",
          at: "2026-01-01T00:00:04.000Z",
        },
      ],
    },
    { providerID: "codex", modelID: "gpt-5.3-codex" },
  );
  expect(branded[0]?.info.providerID).toBe("codex");
  expect(branded[0]?.info.modelID).toBe("gpt-5.3-codex");
});

test("maps streamed text, tools, approvals, and turn completion", () => {
  const state = createStreamMappingState();
  const delta1 = mapCodexStreamMessage(
    {
      type: "event",
      event: {
        type: "message.delta",
        sessionId: "s1",
        itemId: "i1",
        delta: "Hel",
      },
    },
    "s1",
    state,
  );
  expect((delta1?.properties.part as { text: string }).text).toBe("Hel");
  const delta2 = mapCodexStreamMessage(
    {
      type: "event",
      event: {
        type: "message.delta",
        sessionId: "s1",
        itemId: "i1",
        delta: "lo",
      },
    },
    "s1",
    state,
  );
  expect((delta2?.properties.part as { text: string }).text).toBe("Hello");

  const approval = mapCodexStreamMessage(
    {
      type: "event",
      event: {
        type: "approval.requested",
        sessionId: "s1",
        approval: {
          id: "a1",
          sessionId: "s1",
          kind: "command",
          title: "Run command",
          command: "npm test",
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      },
    },
    "s1",
    state,
  );
  expect(approval?.type).toBe("permission.updated");
  expect(approval?.properties.id).toBe("a1");

  const started = mapCodexStreamMessage(
    {
      type: "event",
      event: {
        type: "tool.started",
        sessionId: "s1",
        itemId: "t1",
        name: "commandExecution",
        input: { command: "npm test" },
      },
    },
    "s1",
    state,
  );
  expect(
    (started?.properties.part as { toolName: string }).toolName,
  ).toBe("commandExecution");
  const toolOutput = mapCodexStreamMessage(
    {
      type: "event",
      event: {
        type: "tool.output",
        sessionId: "s1",
        itemId: "t1",
        delta: "ok",
      },
    },
    "s1",
    state,
  );
  expect(
    (toolOutput?.properties.part as { toolName: string }).toolName,
  ).toBe("commandExecution");
  expect(
    (
      toolOutput?.properties.part as {
        state: { input?: { command?: string } };
      }
    ).state.input?.command,
  ).toBe("npm test");

  const completed = mapCodexStreamMessage(
    {
      type: "event",
      event: {
        type: "turn.completed",
        sessionId: "s1",
        turnId: "turn-1",
        status: "interrupted",
      },
    },
    "s1",
    state,
  );
  expect(
    (completed?.properties.info as { finish?: string } | undefined)?.finish,
  ).toBe("cancelled");
});

test("parses unified Codex diffs into per-file summaries", () => {
  const files = parseCodexDiff(
    [
      "diff --git a/src/a.ts b/src/a.ts",
      "index 1111111..2222222 100644",
      "--- a/src/a.ts",
      "+++ b/src/a.ts",
      "@@ -1,2 +1,3 @@",
      " open",
      "-old",
      "+new",
      "+extra",
      "diff --git a/docs/new.md b/docs/new.md",
      "new file mode 100644",
      "--- /dev/null",
      "+++ b/docs/new.md",
      "@@ -0,0 +1,2 @@",
      "+one",
      "+two",
      "",
    ].join("\n"),
  );
  expect(files.length).toBe(2);
  expect(files[0]?.path).toBe("src/a.ts");
  expect(files[0]?.additions).toBe(2);
  expect(files[0]?.deletions).toBe(1);
  expect(files[1]?.path).toBe("docs/new.md");
  expect(files[1]?.additions).toBe(2);
  expect(files[1]?.diff).toContain("+++ b/docs/new.md");
});

test("provides editable Codex quick starts and workspace labels", () => {
  expect(CODEX_QUICK_STARTS.map((item) => item.id)).toEqual([
    "review",
    "plan",
    "tests",
  ]);
  expect(
    CODEX_QUICK_STARTS.find((item) => item.id === "plan")?.prompt,
  ).toContain("等我确认后再改文件");
  expect(
    CODEX_QUICK_STARTS.every((item) => item.compactDescription.length > 0),
  ).toBe(true);
  expect(getWorkspaceLabel("D:\\codex\\2026-12-16\\repo\\")).toBe("repo");
  expect(getWorkspaceLabel("/workspace/acme/")).toBe("acme");
  expect(getWorkspaceLabel(null)).toBe("未选择工作区");
});

test("searches sessions by title, folder, and model with recent activity first", () => {
  const sessions = [
    {
      id: "old-release",
      title: "Release notes",
      directory: "/workspace/docs",
      model: "gpt-5",
      time: { created: 100, updated: 200 },
    },
    {
      id: "active-tests",
      title: "Fix failing tests",
      directory: "D:\\workspace\\mobile",
      model: "gpt-5-codex",
      time: { created: 150, updated: 300 },
    },
  ];

  expect(filterSessionsByQuery(sessions, "fail mobile")).toHaveLength(1);
  expect(filterSessionsByQuery(sessions, "fail mobile")[0]?.id).toBe(
    "active-tests",
  );
  expect(filterSessionsByQuery(sessions, "gpt-5-codex")[0]?.id).toBe(
    "active-tests",
  );
  expect(filterSessionsByQuery(sessions, "  ")).toHaveLength(2);
  expect(sortSessionsByRecentActivity(sessions)[0]?.id).toBe("active-tests");
  expect(
    sortSessionsByRecentActivity(sessions, new Set(["old-release"]))[0]?.id,
  ).toBe("old-release");
});

test("formats bridge health status, latency, and recovery copy", () => {
  expect(getBridgeHealthLabel("checking")).toBe("正在检查 Bridge");
  expect(getBridgeHealthLabel("online")).toBe("Bridge 在线");
  expect(getBridgeHealthLabel("error")).toBe("Bridge 不可达");
  expect(getBridgeHealthTone("online")).toBe("success");
  expect(getBridgeHealthTone("error")).toBe("danger");

  expect(formatBridgeLatency(0.4)).toBe("<1 ms");
  expect(formatBridgeLatency(42.4)).toBe("42 ms");
  expect(formatBridgeLatency(1250)).toBe("1.3 s");
  expect(formatBridgeLatency(null)).toBe("—");

  expect(formatBridgeCheckedAt(null)).toBe("未检查");
  expect(formatBridgeCheckedAt(1_000, 31_000)).toBe("刚刚检查");
  expect(formatBridgeCheckedAt(1_000, 121_000)).toBe("2 分钟前检查");
  expect(describeBridgeHealthError("Failed to fetch")).toContain(
    "无法连接 Bridge",
  );
  expect(describeBridgeHealthError("Codex Bridge HTTP 401")).toContain(
    "拒绝了这个 token",
  );
  expect(describeBridgeHealthError("Codex Bridge HTTP 404")).toContain(
    "没有 Codex Bridge 响应",
  );
});

test("provides copyable computer setup commands for every desktop platform", () => {
  expect(DESKTOP_PLATFORM_ORDER).toEqual(["windows", "macos", "linux"]);
  expect(CODEX_MOBILE_REMOTE_REPO).toContain("/codex-mobile-remote.git");

  const windows = getComputerSetupGuide("windows");
  expect(windows.terminalLabel).toBe("PowerShell");
  expect(windows.steps).toHaveLength(4);
  expect(windows.steps[0]?.command).toContain("OpenJS.NodeJS.LTS");
  expect(windows.steps[1]?.command).toContain("codex login");
  expect(windows.steps[2]?.command).toContain("npm install");
  expect(windows.steps[3]?.command).toContain("$env:BRIDGE_WORKSPACES");
  expect(windows.steps[3]?.command).toContain("npm run dev:bridge:lan");
  expect(windows.remoteCommand).toBe("npm run dev:bridge:tunnel");
  expect(windows.remoteInstall).toContain("Cloudflare.cloudflared");

  const macos = getComputerSetupGuide("macos");
  expect(macos.steps[0]?.command).toContain("brew install node git");
  expect(macos.steps[3]?.command).toContain("export BRIDGE_WORKSPACES");
  expect(macos.remoteInstall).toBe("brew install cloudflared");

  const linux = getComputerSetupGuide("linux");
  expect(linux.steps[0]?.command).toContain("node --version");
  expect(linux.steps[3]?.command).toContain("npm run dev:bridge:lan");
  expect(linux.remoteInstall).toBeUndefined();

  const windowsScript = buildComputerSetupScript("windows");
  expect(windowsScript).toContain("# Install Node.js and Git");
  expect(windowsScript).toContain("codex login");
  expect(windowsScript).not.toContain("dev:bridge:tunnel");
  expect(buildRemoteSetupScript("windows")).toContain("dev:bridge:tunnel");
  expect(buildRemoteSetupScript("linux")).toBe("npm run dev:bridge:tunnel");
});

test("provides desktop plugin and terminal pairing setup with all network routes", () => {
  const desktop = getPairingSetupGuide("desktop");
  expect(desktop.steps).toHaveLength(3);
  expect(desktop.steps[0]?.command).toContain(
    "codex plugin marketplace add wen676628-cell/codex-mobile-plugin",
  );
  expect(desktop.steps[0]?.command).toContain(
    "codex plugin add codex-mobile@codex-mobile",
  );
  expect(desktop.steps[1]?.command).toBe("$codex-mobile-pair");
  expect(desktop.steps[2]?.title).toContain("扫描二维码");

  const terminal = getPairingSetupGuide("terminal");
  expect(terminal.steps).toHaveLength(3);
  expect(terminal.steps[1]?.command).toContain(
    "github:wen676628-cell/codex-mobile-plugin pair --remote --tunnel",
  );
  expect(terminal.steps[2]?.title).toContain("扫描二维码");

  expect(CODEX_NETWORK_ROUTES.map((route) => route.label)).toEqual([
    "同一 Wi-Fi",
    "OpenTunnel",
    "Cloudflare",
    "Serveo",
    "Tailscale",
    "Relay / HTTPS",
  ]);
  expect(buildPairingSetupScript("desktop")).toContain("$codex-mobile-pair");
  expect(buildPairingSetupScript("terminal")).not.toContain("$codex-mobile-pair");
});

test("keeps a turn open across agentMessage items until turn.completed", () => {
  const state = createStreamMappingState();
  mapCodexStreamMessage(
    {
      type: "event",
      event: { type: "message.delta", sessionId: "s1", itemId: "msg-1", delta: "先看一下" },
    },
    "s1",
    state,
  );
  // Finishing one agentMessage item must not finish the turn.
  const completedItem = mapCodexStreamMessage(
    {
      type: "event",
      event: {
        type: "message.completed",
        sessionId: "s1",
        itemId: "msg-1",
        text: "先看一下",
        phase: "commentary",
      },
    },
    "s1",
    state,
  );
  expect(completedItem?.type).toBe("message.part.updated");
  expect(
    (completedItem?.properties.info as { finish?: string } | undefined)?.finish,
  ).toBeUndefined();

  // A tool call and the final answer still belong to the same turn.
  const tool = mapCodexStreamMessage(
    {
      type: "event",
      event: {
        type: "tool.started",
        sessionId: "s1",
        itemId: "tool-1",
        name: "commandExecution",
        input: { command: "npm test" },
      },
    },
    "s1",
    state,
  );
  expect(tool?.type).toBe("message.part.updated");

  mapCodexStreamMessage(
    {
      type: "event",
      event: { type: "message.delta", sessionId: "s1", itemId: "msg-2", delta: "修好了" },
    },
    "s1",
    state,
  );
  mapCodexStreamMessage(
    {
      type: "event",
      event: {
        type: "message.completed",
        sessionId: "s1",
        itemId: "msg-2",
        text: "修好了",
        phase: "final_answer",
      },
    },
    "s1",
    state,
  );
  const finished = mapCodexStreamMessage(
    {
      type: "event",
      event: { type: "turn.completed", sessionId: "s1", turnId: "t1", status: "completed" },
    },
    "s1",
    state,
  );
  expect(finished?.type).toBe("message.updated");
  expect((finished?.properties.info as { finish?: string })?.finish).toBe("stop");
});

test("uses one stable assistant message id per turn", () => {
  const state = createStreamMappingState();
  const delta = mapCodexStreamMessage(
    {
      type: "event",
      event: { type: "message.delta", sessionId: "s1", turnId: "t1", itemId: "i1", delta: "a" },
    },
    "s1",
    state,
  );
  const tool = mapCodexStreamMessage(
    {
      type: "event",
      event: {
        type: "tool.started",
        sessionId: "s1",
        turnId: "t1",
        itemId: "tool1",
        name: "commandExecution",
      },
    },
    "s1",
    state,
  );
  const done = mapCodexStreamMessage(
    {
      type: "event",
      event: { type: "turn.completed", sessionId: "s1", turnId: "t1", status: "completed" },
    },
    "s1",
    state,
  );
  expect(delta?.properties.messageID).toBe("turn:t1");
  expect(tool?.properties.messageID).toBe("turn:t1");
  expect(done?.properties.messageID).toBe("turn:t1");
  expect((delta?.properties.part as { id?: string }).id).toBe("i1");
  expect((tool?.properties.part as { id?: string }).id).toBe("tool1");
});

test("maps reasoning deltas and completion into reasoning parts", () => {
  const state = createStreamMappingState();
  const delta = mapCodexStreamMessage(
    {
      type: "event",
      event: { type: "reasoning.delta", sessionId: "s1", itemId: "r1", delta: "先看" },
    },
    "s1",
    state,
  );
  expect(delta?.type).toBe("message.part.updated");
  const dp = delta?.properties.part as { type?: string; text?: string } | undefined;
  expect(dp?.type).toBe("reasoning");
  expect(dp?.text).toBe("先看");

  const completed = mapCodexStreamMessage(
    {
      type: "event",
      event: { type: "reasoning.completed", sessionId: "s1", itemId: "r1", text: "先看代码" },
    },
    "s1",
    state,
  );
  const cp = completed?.properties.part as { type?: string; text?: string } | undefined;
  expect(cp?.type).toBe("reasoning");
  expect(cp?.text).toBe("先看代码");
});

test("maps approval resolution and file-change file lists", () => {
  const state = createStreamMappingState();
  const requested = mapCodexStreamMessage(
    {
      type: "event",
      event: {
        type: "approval.requested",
        sessionId: "s1",
        approval: {
          id: "a2",
          sessionId: "s1",
          kind: "file-change",
          title: "Apply file changes",
          detail: "apply patch",
          files: ["src/a.ts", "src/b.ts"],
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      },
    },
    "s1",
    state,
  );
  const metadata = requested?.properties.metadata as {
    files?: string[];
    file_path?: string;
  };
  expect(metadata.files).toEqual(["src/a.ts", "src/b.ts"]);
  expect(metadata.file_path).toBe("src/a.ts");

  const resolved = mapCodexStreamMessage(
    {
      type: "event",
      event: {
        type: "approval.resolved",
        sessionId: "s1",
        approvalId: "a2",
        decision: "approve_for_session",
      },
    },
    "s1",
    state,
  );
  expect(resolved?.type).toBe("permission.resolved");
  expect(resolved?.properties.id).toBe("a2");

  const session = toShellSession(
    {
      id: "s2",
      title: "Running",
      workspaceId: "w1",
      status: "running",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:01:00.000Z",
    },
    [],
  );
  expect(session.status).toBe("running");
});

test("selects newer stable mobile releases and the platform download asset", () => {
  expect(normalizeReleaseVersion("codex-mobile-v1.6.1")).toBe("1.6.1");
  expect(compareVersions("1.10.0", "1.9.9")).toBeGreaterThan(0);
  expect(isNewerVersion("1.6.1", "1.6.0")).toBe(true);
  expect(isNewerVersion("1.6.0", "1.6.0")).toBe(false);

  const releases = [
    {
      tag_name: "codex-mobile-v1.6.0",
      html_url: "https://github.com/example/releases/v1.6.0",
      prerelease: false,
      draft: false,
      assets: [],
    },
    {
      tag_name: "codex-mobile-v1.7.0",
      html_url: "https://github.com/example/releases/v1.7.0",
      prerelease: true,
      draft: false,
      assets: [],
    },
    {
      tag_name: "codex-mobile-v1.6.1",
      html_url: "https://github.com/example/releases/v1.6.1",
      prerelease: false,
      draft: false,
      assets: [
        {
          name: "CodexMobile-1.6.1-android.apk",
          browser_download_url: "https://example.test/app.apk",
        },
        {
          name: "CodexMobile-1.6.1-ios-unsigned.ipa",
          browser_download_url: "https://example.test/app.ipa",
        },
      ],
    },
  ];

  const android = selectAvailableUpdate(releases, "1.6.0", "android");
  expect(android?.version).toBe("1.6.1");
  expect(android?.downloadUrl).toBe("https://example.test/app.apk");
  expect(android?.releaseUrl).toBe(
    "https://github.com/example/releases/v1.6.1",
  );

  const ios = selectAvailableUpdate(releases, "1.6.0", "ios");
  expect(ios?.downloadUrl).toBe("https://example.test/app.ipa");
  expect(selectAvailableUpdate(releases, "1.6.1", "android")).toBeNull();
});

test("exposes APK metadata and release notes for in-app installs", () => {
  const releases = [
    {
      tag_name: "codex-mobile-v1.8.0",
      html_url: "https://github.com/example/releases/v1.8.0",
      body: "  ## 更新内容\n- 应用内下载并安装\n  ",
      prerelease: false,
      draft: false,
      assets: [
        {
          name: "CodexMobile-1.8.0-android.apk",
          browser_download_url: "https://example.test/app-1.8.0.apk",
          size: 48_234_496,
          digest: "sha256:" + "a".repeat(64),
        },
      ],
    },
  ];

  const update = selectAvailableUpdate(releases, "1.7.2", "android");
  expect(update?.directDownload).toBe(true);
  expect(update?.sizeBytes).toBe(48_234_496);
  expect(update?.sha256).toBe("a".repeat(64));
  expect(update?.releaseNotes).toContain("应用内下载并安装");
  expect(update?.downloadUrl).toBe("https://example.test/app-1.8.0.apk");

  const noAsset = selectAvailableUpdate(
    [
      {
        tag_name: "codex-mobile-v1.8.0",
        html_url: "https://github.com/example/releases/v1.8.0",
        prerelease: false,
        draft: false,
        assets: [],
      },
    ],
    "1.7.2",
    "android",
  );
  expect(noAsset?.directDownload).toBe(false);
  expect(noAsset?.downloadUrl).toBe(
    "https://github.com/example/releases/v1.8.0",
  );

  expect(parseSha256Digest("sha256:" + "B".repeat(64))).toBe("b".repeat(64));
  expect(parseSha256Digest("md5:abc")).toBeUndefined();
  expect(parseSha256Digest(undefined)).toBeUndefined();
});
