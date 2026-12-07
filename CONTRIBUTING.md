# Contributing

Thanks for helping! The most valuable contributions are new agent integrations and fixes for agents whose hook formats changed.

## Development

```bash
npm install
npm test                 # self-contained check + end-to-end smoke test
node bin/agentwatch.js   # run the receiver from source
```

Requires Node.js 22.12+.

## Adding a new agent

1. **Descriptor** — `agents/<id>.js`: id, display name, process names, event → state mapping. Register it in `agents/registry.js`.
2. **Reporter** — `hooks/<id>-hook.js` (command hooks) or a plugin under `hooks/<id>-plugin/`. It reads the agent's native event and POSTs a payload to `/state` with at least `agent_id`, `session_id`, `event`, `state`. Reuse `hooks/server-config.js` for receiver discovery.
3. **Installer** — `hooks/<id>-install.js` with `--uninstall` support. It must only add/remove entries it owns (identify them by a marker such as the script file name) and skip cleanly when the agent's config directory does not exist.
4. **CLI** — add an entry to `src/agent-catalog.js` (detection paths, installer, aliases, post-install hint) and `install:` / `uninstall:` scripts in `package.json`.
5. **Docs** — a section in `docs/agents.md`, a row in each README's agent table, and a table in `docs/state-mapping.md` if the mapping differs from the default.

Please test against the real agent and mention its version in the pull request.

## Guidelines

- Hooks run inside the agent on every event: keep them fast, never block, and never write to stdout unless the agent's protocol requires it.
- Never print or upload prompt content beyond what the payload already carries; the receiver is loopback-only.
- Keep the receiver dependency-free apart from what `package.json` already declares.
