# Changelog

## 0.1.0 — 2026-12-07

First public release.

- Hooks / plugins / extensions for 30 AI coding agents, normalized into one set of states.
- `agentwatch` CLI: `setup` (auto-detects installed agents), `uninstall`, `status`, `list`, `cleanup`.
- Local receiver on `127.0.0.1:36363-36367` with a live status page at `/` and JSON at `/sessions`.
- Examples: desktop notifications, Slack / Discord / Feishu webhook, tmux / prompt status line.
