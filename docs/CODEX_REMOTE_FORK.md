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
- Added Codex Diff tab support: `/v1/sessions/:id/diff` is parsed into
  per-file unified diffs, filtered per selected file and shown with the
  existing diff viewer and file counts.
- Added a read-only Files tab and working `@` file mentions backed by Bridge
  `/v1/files/list` and `/v1/files/search`; binary/symlink/ignored-directory
  traversal stays server-side and workspace-bounded.
- Added workspace selection from onboarding, Session Sheet creation and
  Settings. New Codex sessions send the selected workspace as `cwd`.
- Added Codex reasoning-effort selection: model metadata from `/v1/models`
  drives a composer chip/picker, and `reasoningEffort` is sent with each turn.
- Reduced the Codex-mode tab bar to Chat, Diff and Files, hiding unsupported
  OpenCode-only screens; Settings is reduced to Bridge, Workspace, Appearance
  and Disconnect.
- Rebranded the native project as **Codex Mobile** (`codex-mobile-remote`,
  `dev.ayan.codexmobile`, schemes `codexmobile` / `codexremote` / `opencode`)
  and removed the upstream EAS owner/project id so builds cannot target the
  upstream account by accident. Incoming `codexremote://pair?...` OS links are
  handled by `app/pair.tsx`.
- Replaced the OpenCode/OpenChamber app icon, favicon, splash artwork,
  notification icon and adaptive icon with the operator-supplied blue-purple
  cloud terminal mark. The same mark is used by onboarding, splash and the
  empty-chat state; assistant responses show the matching Codex badge. OpenAI
  and Codex model/provider marks now use the local transparent
  `assets/provider-openai.png` so the old ChatGPT swirl is no longer shown in
  the composer, model picker, provider settings, or message headers.
- UI/interaction polish: active-tab pill + underline, green Codex agent badge,
  cleaner Files view (hidden/build folders filtered), and Settings shows the
  connected Bridge host footer.
- New-chat guidance now follows the mobile new-session pattern from Ekko
  Studio and PiDeck: the empty chat shows the active workspace, model and
  reasoning effort, then offers three quick starts (review, plan, or tests).
  Choosing one only prefills the composer so it remains editable before send.
- Sessions gained quick search across title, folder, model and ID, recent
  activity sorting, streaming-first ordering, and an explicit `Running`
  indicator. This combines Ekko's session search/sorting with Orca's
  attention-first mobile workflow.
- Files gained a real workspace quick-find flow over the existing Bridge
  `/v1/files/search` endpoint. Results can open their containing folder or
  copy the full path for `@` mention in chat, matching PiDeck's file navigation.
- The workspace picker and chat header keep project/model/effort context
  visible before work starts, while permissions and interrupts remain on the
  existing T3 Code-style mobile approval path.
- **Codex++ inspired connection health:** Settings now starts with a Bridge
  health card that reports online/checking/unreachable state with an icon and
  text, host identity, protocol, measured latency, and last-check time. A
  44-point refresh control re-runs `/v1/info`, announces the changed state to
  assistive technology, and shows the actual recovery error instead of a dead
  end.
- **UI UX Pro Max accessibility pass:** quick-start descriptions wrap to two
  lines instead of clipping, the helper copy explicitly says `Tap to prefill`,
  and both the Sessions running pulse and Working shimmer stop when the OS
  Reduce Motion preference is enabled. Their text and status indicators remain
  visible in the reduced-motion state.
- **Ekko Studio-inspired Codex Ink theme:** the extracted Ekko Studio Warm/Ink
  tokens were adapted into a selectable `Codex Ink` surface language while
  keeping `Warm Sand` as a classic option. Appearance now previews both
  palettes and persists the choice. Ink adds layered glass tokens for the
  header, composer, settings groups, Bridge health card, and quick-start
  surfaces, plus neutral monochrome primary controls and Ekko-derived code,
  diff, success, warning, and error colors.
- **Chat and compact-phone polish:** the empty state uses a gradient hero card,
  glass context chips, and quick-start cards with accent rails and press
  feedback. The composer uses a larger glass surface, pill controls, a semantic
  icon set, and a solid send action. At widths below 360 points the agent
  badge collapses to its icon and toolbar spacing tightens so the full model
  name and all three quick starts remain visible on a 320-point phone.
- **Expressive icon language:** workspace, model, and reasoning context chips
  use folder, sparkle, and brain icons. The composer triggers now pair the
  provider logo with a model chevron, the reasoning brain icon with effort
  copy and a chevron, and the agent icon with an accessible selector. The
  reasoning sheet uses effort-colored brain rows and descriptions, the model
  sheet auto-expands the current provider so models are visible immediately,
  and the agent sheet is a custom modal with agent avatars, descriptions, and
  check marks. Provider logos show an immediate circular monogram while remote
  SVGs load, so model rows never collapse to an unexplained blank. Composer
  focus uses the Border/primary token instead of a browser outline.
- **Two-path pairing onboarding:** the first screen now presents the two
  supported ways to start on the computer: a **Codex desktop plugin** card and
  a **Terminal CLI** card. Each opens a dedicated, copyable three-step flow.
  The desktop card shows the exact plugin marketplace/install commands and
  `$codex-mobile-pair`; the terminal card shows the single
  `npx ... pair --remote --tunnel` launcher. Both explain that scanning once
  uses a combined link for same Wi-Fi, OpenTunnel, Cloudflare, Serveo,
  Tailscale, Relay, or configured HTTPS routes.
- **Pairing page cleanup:** scan and paste-link screens now describe the QR
  produced by the desktop plugin or terminal launcher, keep legacy OpenChamber
  pairing as a secondary path, and route back to the two-path setup screen.
- **Combined-route pairing:** `codexremote://pair` links with multiple `direct`
  values now preserve every candidate instead of dropping all but the first.
  The mobile app probes the candidates in parallel, chooses the first healthy
  Bridge endpoint, and stores that endpoint for REST and WebSocket traffic.
  OS deep links keep repeated `direct` parameters as well.
- **Post-pair navigation clarity:** in the three-tab Codex layout, the active
  Chat / Diff / Files tab now expands into an icon-plus-label pill while the
  other tabs stay compact. This keeps the top bar narrow on small phones and
  makes the destination of the current tab explicit immediately after pairing.
- **Codex mobile session bar:** inspired by the Lezi Codex WebUI project line
  and the mobile chat hierarchy from `codex-mobile-bridge`, the chat view now
  has a compact pinned context row above the thread. It shows the workspace,
  current session title, a Working / Connected / Offline status pill, and opens
  the session sheet when tapped. Long titles truncate cleanly, and the row
  stays above the scroll area instead of consuming composer space.

## Run

```bash
bun install
bun run --cwd packages/mobile start
```

Start pairing from either supported computer entry point:

### Desktop plugin

```powershell
codex plugin marketplace add wen676628-cell/codex-mobile-plugin
codex plugin add codex-mobile@codex-mobile
```

Then open Codex desktop and send:

```text
$codex-mobile-pair
```

The plugin starts Codex Bridge, opens the local pairing dashboard, and prints a
QR code plus a combined pairing link. The dashboard lists all currently usable
same-Wi-Fi and remote routes.

### Terminal launcher

```powershell
npx -y github:wen676628-cell/codex-mobile-plugin pair --remote --tunnel
```

This uses the same Bridge and pairing dashboard without installing the desktop
plugin. It first tries OpenTunnel, then Cloudflare Quick Tunnel, then Serveo
when a remote route is needed.

The older explicit Bridge commands remain available for development:

### Same Wi-Fi

```powershell
npm run dev:bridge:lan
```

The terminal prints a LAN URL, a `codexremote://pair?v=1&direct=...` link and a
QR code. Keep the phone and computer on the same Wi-Fi and allow Node.js
through the firewall. In Codex Mobile choose **Scan Codex QR Code**, or
**Enter Codex link or bridge URL** and paste the pairing link; a bare LAN URL
plus the bridge token also works.

### Different networks

Use any of:

- **Temporary Cloudflare tunnel:** in the companion repository run
  `npm run dev:bridge:tunnel` with `cloudflared` installed. It prints a public
  `trycloudflare.com` pairing link/QR and starts the bridge bound to loopback.
  Cloudflare may rate-limit quick tunnels (HTTP 429); use a named tunnel or
  Alma Relay for a stable address.
- **Alma Relay:** run the relay documented in the companion repository, then
  start the bridge with `ALMA_RELAY_URL` and optionally
  `RELAY_REGISTRATION_KEY`. The bridge connects its built-in outbound relay
  agent and prints a `codexremote://pair?v=1&relay=...&token=...` link/QR.
- **HTTPS tunnel:** expose `http://127.0.0.1:8787` with Cloudflare Tunnel,
  Tailscale Funnel, frp, or another HTTPS tunnel and set `BRIDGE_PUBLIC_URL`
  before running `npm run pair:bridge`.

The phone only needs the printed pairing link/QR. It works on cellular data or
an unrelated Wi-Fi; the computer does not need to share a network with it.
The pairing link contains the bridge token, so treat the QR and link as
secrets and generate a fresh one if it leaks.

## Verification

```bash
bun run --cwd packages/mobile test:codex
bun run --cwd packages/mobile type-check
bunx expo export --platform ios --output-dir dist-export --clear
```

The suite covers relay and direct LAN pairing-link decoding, pairing URL
construction, session and history mapping, streamed text accumulation, tool
name/input/output retention, approvals, interrupted-turn completion, unified
diff parsing, quick-start data, workspace labels, session search,
recent-activity ordering, bridge health labels, latency formatting and
check-time recovery copy.
`packages/mobile` type-check also passes against the installed Expo
dependencies. The fork also removes FlashList v1-only props so the current
`@shopify/flash-list` v2 typings remain clean, and Metro produces a Hermes iOS
bundle from the adapted router tree.

## Mobile release builds

`.github/workflows/mobile-release.yml` builds the first mobile release line on
GitHub Actions:

The `codex-mobile-v1.6.3` release line uses Android `versionCode` 6 and iOS
build number 6 under the same `dev.ayan.codexmobile` application ID.

Version 1.6.3 stores every route from the pairing link and automatically
switches from LAN to OpenTunnel / Tailscale when a route stops responding.
The Bridge keeps public tunnels alive and history requests return the latest
400 timeline items by default, while the session list refreshes all Codex
workspaces.

The `codex-mobile-v1.6.2` release line used Android `versionCode` 5 and iOS
build number 5 under the same `dev.ayan.codexmobile` application ID.

Version 1.6.2 localizes the user-facing mobile shell into Simplified Chinese:
onboarding, pairing, chat, quick starts, sessions, model and reasoning
pickers, tool and approval cards, diff, files, Git, terminal, settings,
Bridge health, connection errors and update prompts. Technical identifiers,
model names, commands and URLs remain unchanged.

The `codex-mobile-v1.6.1` release line used Android `versionCode` 4 and iOS
build number 4 under the same `dev.ayan.codexmobile` application ID. The
2026-12-23 Android rebuild is signed with the shared release keystore also used
by the old OpenCode-native `codex-mobile-official` release (V2 certificate
SHA-256 `cad08ac2459369cb961853f174e6ccd57cdca75a30edd3be5e7d822dd849b80d`),
so its APK installs in place over that old `dev.ayan.codexmobile` package
(versionCode 2) and keeps app data. Earlier OpenChamber shell builds (1.5.x /
1.6.0 and the pre-rebuild 1.6.1) used a different shell-only keystore and need
a one-time uninstall. From 1.6.1 onward, future releases reuse this signing key
so the in-app updater's APK download installs in place.

The old 1.5.x/1.6.0 binaries and the old OpenCode-native shell shipped without
an updater and could never show an update prompt; the prompt is implemented in
`packages/mobile/src/lib/appUpdates.ts` and enforced on launch in
`app/_layout.tsx`. On iOS, the unsigned IPA still needs organization-specific
signing and a higher build number is already set for that flow.

Version 1.6.1 also adds the in-app update checker. It reads the repository's
stable GitHub releases, compares semver with `packageJson.version`, shows an
update prompt once per new version on launch, and keeps a manual
`Check for updates` row in Settings. Android update actions open the signed APK
asset directly; iOS opens the release page because the IPA still needs
re-signing.

- **Android** (Ubuntu runner): Expo prebuild, signed release APK, and signed
  AAB. Signing credentials come from the `ANDROID_KEYSTORE_BASE64`,
  `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and
  `ANDROID_KEY_PASSWORD` repository secrets; the keystore itself is never
  committed.
- **iOS** (macOS runner): Expo prebuild plus CocoaPods, then a simulator `.app`
  zip and an unsigned device IPA produced with `CODE_SIGNING_ALLOWED=NO`.
  Sideloading tools can re-sign the IPA with a user's Apple ID; App Store
  distribution still requires a real Apple distribution certificate and
  provisioning profile.

Both jobs upload workflow artifacts named
`CodexMobile-<version>-android` and `CodexMobile-<version>-ios`.

## Current scope

Supported in the native shell: Codex session list, history hydration, new
session, send message, streamed assistant/tool output, model picker, approval
cards, reasoning-effort picker, stop/interrupt, per-session diff viewer with
file statistics, read-only workspace file browsing, file quick-find with
folder reveal/copy-path, editable quick starts, session search and running
indicators, a recoverable Bridge health panel, selectable Codex Ink / Warm Sand
visual themes, compact 320-point layouts, and Reduce Motion support.

Android release builds enable cleartext traffic for local/HTTP Codex Bridge
URLs and block the unused `SYSTEM_ALERT_WINDOW` permission.

OpenCode-only surfaces remain unported: terminal, Git write actions,
attachments, session rename/delete/share/fork/revert, push notifications and
voice input. The companion PWA already provides a wider feature set while
those native screens are being ported.
