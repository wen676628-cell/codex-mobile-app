# Codex Mobile Remote shell adaptation

This fork adapts the React Native / Expo mobile shell from
[`Shahfarzane/opencode-mobile`](https://github.com/Shahfarzane/opencode-mobile)
(OpenChamber) to the Codex Mobile Bridge protocol used by the companion
`codex-mobile-remote` project.

## Attribution

- Upstream shell: Shahfarzane/opencode-mobile, MIT License.
- The original `LICENSE` is kept unchanged.
- The upstream OpenChamber/OpenCode transport remains available as the default
  connection mode.

## What was changed

- Added a connection mode (`opencode` or `codex`) persisted in SecureStore.
- Added `onboarding/codex.tsx` for `codexremote://pair?...` links and direct
  bridge URLs with Bearer tokens.
- Extended the existing camera scanner to accept both `codexremote://pair?...`
  Codex QR codes and the original OpenChamber pairing QR format.
- Added `src/api/codexRemoteCore.ts`, `codexRemote.ts`, and
  `src/hooks/useCodexEventStream.ts` to map Codex Bridge REST and WebSocket
  frames onto the shell's existing session/message/stream models.
- Routed sessions, history, turns, approvals, interrupts, models, workspaces,
  and stream events through Codex Bridge when Codex mode is active.
- Mapped Codex text deltas, reasoning, tool calls/output, approvals, turn
  completion, and errors into the OpenCode-shaped stream events consumed by
  the existing chat UI.
- Added a working stop button for active Codex turns and hid the unsupported
  file attachment button in Codex mode.
- Reduced the Codex-mode tab bar to Chat so unsupported OpenCode-only screens
  do not appear as broken controls.
- Reduced Codex-mode Settings to Bridge reconnect, Appearance and Disconnect;
  the Bridge connection summary distinguishes local, tunnel and relay paths.

## Run

```bash
bun install
bun run --cwd packages/mobile start
```

Start Codex Bridge from the companion repository, then choose **Scan Codex QR
Code** or **Enter Codex link or bridge URL** on the onboarding screen.
Paste/scan the pairing link, or enter the bridge URL and token.

## Verification

```bash
bun run --cwd packages/mobile test:codex
bun run --cwd packages/mobile type-check
bunx expo export --platform ios --output-dir dist-export --clear
```

The adapter suite has 3 tests / 20 assertions covering pairing-link decoding,
relay URL construction, session and history mapping, streamed text
accumulation, tool name/input/output retention, approvals, and interrupted-turn
completion. `packages/mobile` type-check also passes against the installed Expo
dependencies. The fork also removes FlashList v1-only props so the current
`@shopify/flash-list` v2 typings remain clean, and Metro produced a Hermes iOS
bundle from the adapted router tree (2,274 modules). Device signing and native
store packaging are separate follow-up work.

## Current scope

Supported in the native shell: Codex session list, history hydration, new
session, send message, streamed assistant/tool output, model picker, approval
cards, stop/interrupt, and basic workspace selection through the first bridge
workspace.

OpenCode-only surfaces remain unported: terminal, files, Git actions, diff tab,
attachments, session rename/delete/share/fork/revert, and multiple workspace
switching in the UI. The companion PWA already provides a wider feature set
while those native screens are being ported.
