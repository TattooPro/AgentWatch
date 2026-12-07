# Agent Integration Notes

[Back to README](../README.md)

The easiest way to install any of these is `agentwatch setup <id>` (or `agentwatch setup` for every detected agent); `agentwatch list` shows the ids. The `npm run install:*` commands below do the same from a source checkout.

Every integration reports to the local receiver started by `agentwatch`. Hooks find it through `~/.agentwatch/runtime.json`, and fall back to scanning `127.0.0.1:36363-36367` with `GET /state` (a response is accepted only when it carries `x-agentwatch-server: agentwatch`).

Installers only touch entries they own (identified by script markers such as `agentwatch-hook.js` / `cursor-hook.js` or by an `agentwatch` plugin name), so your other hooks are preserved. Re-running an installer is idempotent.

Unless stated otherwise, the receiver does **not** decide permissions: approval requests get a `204` and each agent falls back to its own native confirmation flow.

## Claude Code

- Config: `~/.claude/settings.json`
- Install: `npm run install:claude-hooks` · Uninstall: `npm run uninstall:claude-hooks`
- Versioned hooks (`PreCompact`, `PostCompact`, `StopFailure`, `PostToolBatch`) are only registered when a compatible Claude Code version is detected.
- Optional: `npm run install:claude-hooks -- --statusline` adds a status-line command that forwards Claude Code's documented `context_window` and `rate_limits` data as `metadata_only` events. If another status line already owns the slot it is chained, and the original registration is saved in `~/.claude/hooks/agentwatch-statusline-local-chain.json`.

## Codex CLI

- Config: `hooks.json` under `CODEX_HOME` (default `~/.codex`); `[features].hooks = true` is enabled unless you explicitly set it to `false`.
- Install: `npm run install:codex-hooks` · Uninstall: `npm run uninstall:codex-hooks`
- Stable launch entries live under `<Codex home>/agentwatch-hooks/`. Codex asks you to review the hooks once after the first install.
- `agents/codex-log-monitor.js` can additionally poll `~/.codex/sessions/` JSONL as a fallback for sessions with hooks disabled.

## Copilot CLI

- Config: `<COPILOT_HOME or ~/.copilot>/hooks/hooks.json`
- Install: `npm run install:copilot-hooks`
- If `disableAllHooks: true` is set, entries are written but Copilot will not fire them.

## Gemini CLI

- Config: `~/.gemini/settings.json`
- Install: `npm run install:gemini-hooks`
- `AfterAgent` returns the session to `idle` instead of `attention`; `PreCompress` is recorded but does not switch to `sweeping`.

## Antigravity CLI (agy)

- Config: `~/.gemini/config/hooks.json`
- Install: `npm run install:antigravity-hooks`
- State-only. `PreToolUse` is intentionally not registered.

## Cursor Agent

- Config: `~/.cursor/hooks.json`
- Install: `npm run install:cursor-hooks`
- Session titles are read from Cursor's local profile when `node:sqlite` is available (Node 22.13+ / 23.4+ / 24+); otherwise the first prompt line is used.

## CodeBuddy

- Config: `~/.codebuddy/settings.json` (Claude Code-compatible hooks)
- Install: `npm run install:codebuddy-hooks`

## Grok Build

- Config: `<GROK_HOME or ~/.grok>/hooks/agentwatch.json`
- Install: `npm run install:grok-hooks` · Uninstall: `npm run uninstall:grok-hooks`
- State + Notification only; Grok has no blocking permission hook.

## WorkBuddy

- Config: `~/.workbuddy-ai/settings.json` (legacy: `~/.workbuddy/settings.json`)
- Install: `npm run install:workbuddy-hooks` · Uninstall: `npm run uninstall:workbuddy-hooks`
- macOS / Windows desktop app only. No `SessionEnd`, so finished sessions rely on idle timeout.

## Kiro CLI

- Config: a custom agent `~/.kiro/agents/agentwatch.json`, re-synced from the built-in `kiro_default` agent.
- Install: `npm run install:kiro-hooks`
- Start chats with `kiro-cli --agent agentwatch`, or run `/agent swap agentwatch` inside an existing session.

## Kiro IDE

- Config: `~/.kiro/hooks/agentwatch.json` (trusted workspaces only)
- Install: `npm run install:kiro-desktop-hooks` · Uninstall: `npm run uninstall:kiro-desktop-hooks`
- `agents/kiro-desktop-log-monitor.js` reads local session records for waiting / question state.

## KiroCrew

- Config: `~/.kiro/crew/hooks.json` (or `<KIROCREW_HOME>/hooks.json`)
- Install: `npm run install:kirocrew-hooks` · Uninstall: `npm run uninstall:kirocrew-hooks`
- Stop the KiroCrew gateway before installing / uninstalling, then start it again.

## Kimi Code

- Config: `~/.kimi-code/config.toml` (current TypeScript CLI) and / or `~/.kimi/config.toml` (legacy Python CLI)
- Install: `npm run install:kimi-hooks`
- On the legacy CLI the permission cue uses a "suspect" heuristic by default. Set `AGENTWATCH_KIMI_PERMISSION_MODE=explicit` before installing to opt out. See [state-mapping.md](state-mapping.md#kimi-code).

## Qwen Code

- Config: `~/.qwen/settings.json`
- Install: `npm run install:qwen-hooks`

## ZCode

- Config: `hooks.events.*` in `~/.zcode/cli/config.json`
- Install: `npm run install:zcode-hooks` · Uninstall: `npm run uninstall:zcode-hooks`
- Start a new ZCode session after installing. An explicit `hooks.enabled: false` is preserved.

## CodeWhale

- Config: `[[hooks.hooks]]` in `~/.codewhale/config.toml`
- Install: `npm run install:codewhale-hooks` · Uninstall: `npm run uninstall:codewhale-hooks`

## Reasonix CLI

- Config: `~/.reasonix/settings.json` (macOS / Linux), `%APPDATA%\reasonix\settings.json` (Windows)
- Install: `npm run install:reasonix-hooks` · Uninstall: `npm run uninstall:reasonix-hooks`

## opencode

- Config: plugin entry in `~/.config/opencode/` (`config.json` → `opencode.json` → `opencode.jsonc`, the later file wins)
- Install: `npm run install:opencode-plugin`
- opencode 2.x is detected automatically. If detection fails, set `AGENTWATCH_OPENCODE_HOST=v1` or `v2`. On v2 run `opencode service restart` after installing.

## MiMo Code

- Config: plugin entry in `~/.config/mimocode/`
- Install: `npm run install:mimocode-plugin` · Uninstall: `npm run uninstall:mimocode-plugin`

## Pi

- Extension: `~/.pi/agent/extensions/agentwatch`
- Install: `npm run install:pi-extension` · Uninstall: `npm run uninstall:pi-extension`

## OMP (oh-my-pi)

- Extension: `~/.omp/agent/extensions/agentwatch` (honors `PI_CONFIG_DIR`, `PI_CODING_AGENT_DIR`, `OMP_PROFILE`)
- Install: `npm run install:omp-extension` · Uninstall: `npm run uninstall:omp-extension`

## OpenClaw

- Config: plugin path in `~/.openclaw/openclaw.json`
- Install: `npm run install:openclaw-plugin` · Uninstall: `npm run uninstall:openclaw-plugin`
- Targets local `openclaw tui --local` sessions.

## Hermes Agent

- Plugin is copied into Hermes' plugin directory (`%LOCALAPPDATA%\hermes` or `~/.hermes`) and enabled with `hermes plugins enable agentwatch`.
- Install: `npm run install:hermes-plugin` · Uninstall: `npm run uninstall:hermes-plugin`

## Qoder / Qoder CN

- Config: `~/.qoder/settings.json` and `~/.qoder-cn/settings.json` (`QODER_CONFIG_DIR` / `QODERCN_CONFIG_DIR` override)
- Install: `npm run install:qoder-hooks` · Uninstall: `npm run uninstall:qoder-hooks`

## QoderWork

- Config: `~/.qoderwork/settings.json`
- Install: `npm run install:qoderwork-hooks` · Uninstall: `npm run uninstall:qoderwork-hooks`

## QwenWork

- Config: `~/.QwenWorkCN/settings.json`
- Install: `npm run install:qwenwork-hooks` · Uninstall: `npm run uninstall:qwenwork-hooks`
- `PermissionRequest` / `PermissionDenied` map to `working` (they fire dozens of times per task).
- Debug: `AGENTWATCH_QWENWORK_HOOK_DEBUG=1` writes an event summary to `~/.agentwatch/qwenwork-hook-debug.jsonl`.

## TraeCode (Trae CN)

- Config: `~/.trae-cn/hooks.json`
- Install: `npm run install:traecode-hooks` · Uninstall: `npm run uninstall:traecode-hooks`
- Hooks must be enabled manually in Trae: **Settings → Hooks**, create a **Global** hook, click **Enable**, run mode **Sandbox**. The international Trae build is not covered.

## MiniMax Code

- Plugin: `~/.minimax/plugins/agentwatch/` (honors `MINIMAX_DATA_DIR` / `MAVIS_DATA_DIR`), covering both the `mcode` CLI and the desktop app.
- Install: `npm run install:minimax-hooks` · Uninstall: `npm run uninstall:minimax-hooks`
- If hooks do not fire, run `mcode plugin enable agentwatch@local`.

## DeepSeek Harness (experimental)

- Bridge package: `hooks/dsh-agentwatch-bridge/`
- Install: `npm run install:dsh` · Uninstall: `npm run uninstall:dsh`

## Cleaning up

`agentwatch cleanup` (or `npm run cleanup:integrations` from source) removes every integration installed by this project in one go.
