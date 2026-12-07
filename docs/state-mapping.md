# State Mapping

[Back to README](../README.md)

Each hook / plugin translates its agent's native events into one shared set of states and puts the result in the `state` field of the payload it posts to `/state`. The original event name is kept in `event`.

## Shared states

| State | Meaning |
|---|---|
| `idle` | Session exists, nothing running |
| `thinking` | A prompt was submitted; the model is reasoning |
| `working` | A tool call is in progress |
| `juggling` | One or more subagents are running |
| `attention` | The turn finished (task done) |
| `notification` | The agent is waiting for you (approval, question, notice) |
| `error` | A tool call or turn failed |
| `sweeping` | Context compaction in progress |
| `carrying` | Worktree creation |
| `sleeping` | Long-idle |

A `SessionEnd` event removes the session from the receiver's session table.

Payloads with `metadata_only: true` carry titles, context usage or subscription quota and do not represent a state change.

## Default mapping (Claude Code style hooks)

Most hook-based agents (Claude Code, Codex, Copilot CLI, Cursor Agent, CodeBuddy, Qwen Code, ...) use this mapping:

| Agent event | State |
|---|---|
| SessionStart | idle |
| UserPromptSubmit | thinking |
| PreToolUse / PostToolUse | working |
| PostToolBatch (Claude Code 2.1.280+) | thinking |
| SubagentStart | juggling |
| SubagentStop | working |
| PostToolUseFailure / StopFailure | error |
| Stop / PostCompact | attention |
| PermissionRequest / Notification | notification |
| Codex `request_user_input` | notification |
| PreCompact | sweeping |
| WorktreeCreate | carrying |
| SessionEnd | session removed |

Claude Code's `PostToolBatch` returns the session to `thinking` before the next model request without marking the turn complete. It requires the current `prompt_id` and exact tool identities; ambiguous cases keep the previous state.

## Kimi Code

| Kimi hook event | State |
|---|---|
| SessionStart | idle |
| SessionEnd | session removed |
| UserPromptSubmit | thinking |
| PreToolUse | working (see permission modes below) |
| PostToolUse | working |
| PostToolUseFailure / StopFailure | error |
| Stop / PostCompact | attention |
| SubagentStart | juggling |
| SubagentStop | working |
| PreCompact | sweeping |
| Notification | notification |

The current Kimi Code CLI emits native `PermissionRequest` / `PermissionResult` events, which map to `notification` directly.

The legacy Kimi CLI never sends explicit permission fields, so `PreToolUse` uses a mode persisted by the installer as `--permission-mode=<mode>`:

- `suspect` (default): if no `PostToolUse` arrives within a short window, the session is assumed to be blocked on an approval prompt and switches to `notification`.
- `explicit`: only explicit payload signals trigger `notification`.

Runtime environment variables override the persisted flag: `AGENTWATCH_KIMI_PERMISSION_MODE=explicit|suspect`, `AGENTWATCH_KIMI_PERMISSION_IMMEDIATE=1`, `AGENTWATCH_KIMI_PERMISSION_SUSPECT_MS=<ms>`, `AGENTWATCH_KIMI_DISABLE_PRETOOL_PERMISSION=1`.

## Gemini CLI

| Gemini hook event | Behavior |
|---|---|
| AfterAgent | Session returns to `idle` (not `attention`) |
| PreCompress | Recorded, but the state stays unchanged |

## ZCode

| ZCode hook event | State |
|---|---|
| SessionStart | idle |
| UserPromptSubmit | thinking |
| PreToolUse / PostToolUse | working |
| PostToolUseFailure | error |
| Stop | attention |
| PermissionRequest | notification |

ZCode has no `SessionEnd` hook; finished sessions rely on `Stop` plus stale-session cleanup.

## Grok Build

| Grok hook event | State | Notes |
|---|---|---|
| SessionStart | idle | |
| UserPromptSubmit | thinking | |
| PreToolUse / PostToolUse | working | |
| PostToolUseFailure / StopFailure | error | |
| Stop (`reason="end_turn"`, no live background tasks) | attention | only a genuine end of turn |
| Stop (continuation signal) | working | |
| Stop (`channel_closed` / `shutdown` / unknown) | dropped | |
| StopCancelled | idle | |
| Notification (`idle_prompt`) | notification | then idle |
| Other Notification | notification | |
| PreCompact | sweeping | |
| PostCompact (manual / auto) | idle / thinking | |
| PermissionDenied | notification | passive |
| SessionEnd | session removed | |

## Pi

| Pi extension event | Mapped event | State |
|---|---|---|
| session_start | SessionStart | idle |
| before_agent_start | UserPromptSubmit | thinking |
| tool_call | PreToolUse | working |
| tool_result (ok) | PostToolUse | working |
| tool_result (isError) | PostToolUseFailure | error |
| agent_end | Stop | attention |
| session_before_compact | PreCompact | sweeping |
| session_compact | PostCompact | attention |
| session_shutdown | SessionEnd | session removed |

## OMP (oh-my-pi)

Same as Pi, with three differences:

- Completion is committed only when the `agent_end` following `session_stop` does not carry `willContinue: true`, so retries and hidden continuations do not count as "done".
- `session_switch` / `session_branch` report `SessionStart` for the new session and a synthetic `SessionEnd` for the one being left.
- A `session_title` is always sent, because several OMP sessions can share one working directory.

## Desktop agents with passive permissions

QwenWork maps `PermissionRequest` / `PermissionDenied` to `working`, because they fire many times per task during normal tool use. Qoder, WorkBuddy, TraeCode and MiniMax Code observe permission prompts only as passive notifications; approvals always stay in the agent's own UI.
