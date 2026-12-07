# AgentWatch

**English** | [简体中文](README.zh-CN.md) | [日本語](README.ja.md) | [한국어](README.ko.md)

[![CI](https://github.com/TattooPro/AgentWatch/actions/workflows/ci.yml/badge.svg)](https://github.com/TattooPro/AgentWatch/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/agentwatch)](https://www.npmjs.com/package/agentwatch)
[![node](https://img.shields.io/node/v/agentwatch)](package.json)
[![license](https://img.shields.io/badge/license-AGPL--3.0-blue)](LICENSE)

**One status API for 30 AI coding agents.**

AgentWatch hooks into Claude Code, Codex, Cursor, Gemini CLI, Copilot CLI, Kimi, Qwen Code, opencode and many more. Every agent reports what it is doing (thinking, running a tool, waiting for approval, done, failed) to one local HTTP endpoint, normalized into the same set of states. Build a status bar, a notifier, a dashboard or a desk lamp on top of it.

```bash
npx agentwatch setup   # detect the agents on this machine and install their hooks
npx agentwatch         # start the receiver → http://127.0.0.1:36363/
```

![status page](docs/images/demo.gif)

- **One protocol for every agent**: native events become `idle` / `thinking` / `working` / `notification` / `attention` / `error` / ...
- **Tiny**: a ~250-line Node HTTP receiver, no Electron, one runtime dependency (`jsonc-parser`).
- **Safe installers**: they only add or remove entries they own and leave your other hooks untouched.
- **Rich metadata**: session title, working directory, current tool, process IDs, context usage and subscription quota (where the agent exposes it).

## Supported agents

| Agent | Integration | Agent | Integration |
|---|---|---|---|
| Claude Code | hooks (+ optional status line) | Qwen Code | hooks |
| Codex CLI | hooks + JSONL log fallback | QwenWork | hooks |
| Copilot CLI | hooks | Qoder / Qoder CN | hooks |
| Gemini CLI | hooks | QoderWork | hooks |
| Antigravity CLI (agy) | hooks | ZCode | hooks |
| Cursor Agent | hooks | CodeWhale | hooks |
| CodeBuddy | hooks | Reasonix CLI | hooks |
| WorkBuddy | hooks | TraeCode (Trae CN) | hooks |
| Grok Build | hooks | MiniMax Code | plugin |
| Kiro CLI | custom agent + hooks | opencode | plugin |
| Kiro IDE | hooks + local records | MiMo Code | plugin |
| KiroCrew | hooks | OpenClaw | plugin |
| Kimi Code | hooks | Hermes Agent | plugin |
| Pi | extension | OMP (oh-my-pi) | extension |
| DeepSeek Harness (experimental) | bridge package | | |

Run `agentwatch list` to see which ones are detected on your machine. Per-agent config paths and caveats: [docs/agents.md](docs/agents.md). Event → state tables: [docs/state-mapping.md](docs/state-mapping.md).

Agents without a hook / plugin system (for example most VS Code extensions) are not covered automatically, but anything can report state by POSTing the same JSON payload to `/state`.

## Quick start

Requires Node.js 22.12 or later.

```bash
npx agentwatch setup                 # all detected agents (asks before changing anything)
npx agentwatch setup claude codex    # or pick specific ones
npx agentwatch                       # start the receiver and the status page
npx agentwatch status                # print current sessions in the terminal
```

Some agents (Codex, ZCode, ...) need a restart, or a one-time hook approval inside the agent, before the hooks take effect; `setup` prints these next steps. When run through `npx`, `setup` first copies AgentWatch to `~/.agentwatch/app` so the registered hooks keep working after the npx cache is cleaned. A global install (`npm i -g agentwatch`) works the same way.

Use your agents as usual and open http://127.0.0.1:36363/ to see every session live (the animation at the top).

### All commands

| Command | Description |
|---|---|
| `agentwatch [start] [--port N] [--verbose]` | Start the receiver and the status page |
| `agentwatch setup [agent...] [--yes]` | Install hooks for detected (or the named) agents |
| `agentwatch uninstall [agent...] [--yes]` | Remove hooks |
| `agentwatch status [--json]` | Show sessions from the running receiver |
| `agentwatch list` | List supported agents and what is detected |
| `agentwatch cleanup` | Remove every integration AgentWatch installed |

## What you can build

Ready-to-run examples in [`examples/`](examples):

- [`notify-desktop.js`](examples/notify-desktop.js) — native desktop notification when an agent finishes or needs your input (Windows / macOS / Linux).
- [`webhook.js`](examples/webhook.js) — the same events to Slack, Discord or Feishu / Lark.
- [`statusline.js`](examples/statusline.js) — a one-line summary for tmux, starship or any shell prompt.

Other ideas: light up a smart bulb or a Stream Deck key, track how long agents wait for you, or show all agents of a team on one screen.

## Receiver API

The receiver listens on the first free port in `127.0.0.1:36363-36367` (override with `--port` or `AGENTWATCH_PORT`) and records it in `~/.agentwatch/runtime.json`, which is how hooks find it.

| Request | Description |
|---|---|
| `GET /` | Live status page |
| `GET /sessions` | Current session table and quota information (JSON) |
| `GET /state` | Discovery probe; hooks identify the receiver by the header `x-agentwatch-server: agentwatch` |
| `POST /state` | State events posted by hooks |
| `POST /permission*` | Approval requests. Always answered with `204`, so each agent falls back to its own native confirmation |

### Use it as a library

```js
const { createAgentWatchServer } = require("agentwatch");

const app = createAgentWatchServer();
app.on("state", (evt, session) => {
  // evt: raw payload from the hook; session: merged session record
  console.log(session.agentId, session.state, session.title);
});
app.on("session-end", (evt, removed) => { /* session finished */ });
app.on("metadata", (evt) => { /* title, context usage, subscription quota */ });
await app.start();
```

### Payload fields

| Field | Meaning |
|---|---|
| `agent_id` | Agent identifier such as `claude-code`, `codex`, `cursor-agent`; full list in `agents/registry.js` |
| `session_id` | Session ID |
| `event` | Native event name, e.g. `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `Stop`, `SessionEnd` |
| `state` | Normalized state, see [docs/state-mapping.md](docs/state-mapping.md) |
| `cwd` | Working directory |
| `session_title` | Session title (some agents use the first prompt) |
| `tool_name` | Current tool |
| `agent_pid` / `source_pid` | PID of the agent process and of its terminal |
| `context_usage` | Context window usage |
| `metadata_only` | `true` means the payload only carries extra info (title, quota, ...), not a state change |

## Notes

- **Permissions are not handled.** Some installers also register approval hooks; the receiver answers `204` and the agent falls back to its own prompt, so nothing blocks.
- Installers identify their own entries by markers (`agentwatch-hook.js`, `--agentwatch-*` arguments, `agentwatch` plugin names, `AGENTWATCH_*` environment variables). Do not rename these by hand, or `uninstall` will no longer recognize them.
- Everything stays on your machine: the receiver only listens on loopback and nothing is sent anywhere else.
- `koffi` is optional and only used by the KiroCrew installer to set private file permissions.

## Contributing

New agent integrations are very welcome, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Acknowledgements

The hook and plugin integrations are based on [clawd-on-desk](https://github.com/rullerzhou-afk/clawd-on-desk).

## License

[AGPL-3.0](LICENSE)
