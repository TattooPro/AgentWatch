# AgentWatch

[English](README.md) | **简体中文** | [日本語](README.ja.md) | [한국어](README.ko.md)

[![CI](https://github.com/TattooPro/AgentWatch/actions/workflows/ci.yml/badge.svg)](https://github.com/TattooPro/AgentWatch/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/agentwatch)](https://www.npmjs.com/package/agentwatch)
[![node](https://img.shields.io/node/v/agentwatch)](package.json)
[![license](https://img.shields.io/badge/license-AGPL--3.0-blue)](LICENSE)

**一个接口，拿到 30 款 AI 编程 agent 的实时状态。**

AgentWatch 会接入 Claude Code、Codex、Cursor、Gemini CLI、Copilot CLI、Kimi、Qwen Code、opencode 等 agent。每个 agent 正在做什么（思考、调用工具、等你确认、完成、出错）都会上报到同一个本地 HTTP 接口，并归一化为同一套状态。你可以在此基础上做状态栏、通知、看板，甚至让台灯变色。

```bash
npx agentwatch setup   # 检测本机装了哪些 agent，并安装对应的 hook
npx agentwatch         # 启动接收端 → http://127.0.0.1:36363/
```

![状态页](docs/images/demo.gif)

- **所有 agent 一套协议**：各家原生事件统一成 `idle` / `thinking` / `working` / `notification` / `attention` / `error` 等状态
- **足够轻**：接收端约 250 行 Node 代码，不依赖 Electron，运行时依赖只有 `jsonc-parser`
- **安装器安全**：只增删自己写入的条目，不会动你已有的其他 hook
- **元数据丰富**：会话标题、工作目录、当前工具、进程 PID、上下文占用、订阅配额（取决于 agent 是否提供）

## 支持的 agent

| Agent | 接入方式 | Agent | 接入方式 |
|---|---|---|---|
| Claude Code | hook（可选状态栏） | Qwen Code | hook |
| Codex CLI | hook + JSONL 日志兜底 | 千问办公 QwenWork | hook |
| Copilot CLI | hook | Qoder / Qoder CN | hook |
| Gemini CLI | hook | QoderWork | hook |
| Antigravity CLI (agy) | hook | ZCode | hook |
| Cursor Agent | hook | CodeWhale | hook |
| CodeBuddy | hook | Reasonix CLI | hook |
| WorkBuddy | hook | TraeCode（Trae CN） | hook |
| Grok Build | hook | MiniMax Code | 插件 |
| Kiro CLI | 自定义 agent + hook | opencode | 插件 |
| Kiro IDE | hook + 本地会话记录 | MiMo Code | 插件 |
| KiroCrew | hook | OpenClaw | 插件 |
| Kimi Code | hook | Hermes Agent | 插件 |
| Pi | 扩展 | OMP (oh-my-pi) | 扩展 |
| DeepSeek Harness（实验性） | 桥接包 | | |

运行 `agentwatch list` 可以看到本机检测到了哪些。各 agent 的配置路径和注意事项见 [docs/agents.md](docs/agents.md)，事件到状态的映射表见 [docs/state-mapping.md](docs/state-mapping.md)（英文）。

没有 hook / 插件机制的 agent（例如大部分 VS Code 扩展）无法自动接入，但任何程序都可以按相同的 JSON 格式 `POST /state` 来上报状态。

## 快速开始

需要 Node.js 22.12 或更高版本。

```bash
npx agentwatch setup                 # 所有检测到的 agent（改动前会先确认）
npx agentwatch setup claude codex    # 或者只装指定的几个
npx agentwatch                       # 启动接收端和状态页
npx agentwatch status                # 在终端里查看当前会话
```

部分 agent（Codex、ZCode 等）装完后需要重启 agent，或在 agent 里批准一次 hook 才会生效，`setup` 会把这些后续步骤打印出来。通过 `npx` 运行时，`setup` 会先把 AgentWatch 复制到 `~/.agentwatch/app`，这样 npx 缓存被清理后 hook 也不会失效。全局安装（`npm i -g agentwatch`）同样可以。

然后正常使用 agent，打开 http://127.0.0.1:36363/ 就能实时看到所有会话（效果见顶部动图）。

### 全部命令

| 命令 | 说明 |
|---|---|
| `agentwatch [start] [--port N] [--verbose]` | 启动接收端和状态页 |
| `agentwatch setup [agent...] [--yes]` | 为检测到的（或指定的）agent 安装 hook |
| `agentwatch uninstall [agent...] [--yes]` | 移除 hook |
| `agentwatch status [--json]` | 查看正在运行的接收端里的会话 |
| `agentwatch list` | 列出支持的 agent 和本机检测结果 |
| `agentwatch cleanup` | 一次性移除 AgentWatch 安装过的所有集成 |

## 能拿它做什么

[`examples/`](examples) 里有可以直接运行的示例：

- [`notify-desktop.js`](examples/notify-desktop.js)：agent 完成或需要你确认时弹系统通知（Windows / macOS / Linux）
- [`webhook.js`](examples/webhook.js)：把同样的事件推送到 Slack、Discord 或飞书
- [`statusline.js`](examples/statusline.js)：给 tmux、starship 或任意终端提示符输出一行状态摘要

其他玩法：让智能灯泡或 Stream Deck 按键随状态变色、统计 agent 等你确认花了多长时间、把整个团队的 agent 放到一块屏幕上。

## 接收端接口

接收端监听 `127.0.0.1:36363-36367` 中第一个空闲端口（可用 `--port` 或 `AGENTWATCH_PORT` 指定），并把端口写入 `~/.agentwatch/runtime.json`，hook 靠它找到接收端。

| 请求 | 说明 |
|---|---|
| `GET /` | 实时状态页 |
| `GET /sessions` | 当前会话表和配额信息（JSON） |
| `GET /state` | 探测接口，hook 通过响应头 `x-agentwatch-server: agentwatch` 识别接收端 |
| `POST /state` | hook 上报的状态事件 |
| `POST /permission*` | 审批请求。一律回 `204`，各 agent 会退回自己原生的确认流程 |

### 作为库使用

```js
const { createAgentWatchServer } = require("agentwatch");

const app = createAgentWatchServer();
app.on("state", (evt, session) => {
  // evt 是 hook 发来的原始 payload；session 是合并后的会话记录
  console.log(session.agentId, session.state, session.title);
});
app.on("session-end", (evt, removed) => { /* 会话结束 */ });
app.on("metadata", (evt) => { /* 标题、上下文占用、订阅配额等附加信息 */ });
await app.start();
```

### payload 字段

| 字段 | 含义 |
|---|---|
| `agent_id` | agent 标识，如 `claude-code`、`codex`、`cursor-agent`，完整列表见 `agents/registry.js` |
| `session_id` | 会话 ID |
| `event` | 原始事件名，如 `SessionStart`、`UserPromptSubmit`、`PreToolUse`、`Stop`、`SessionEnd` |
| `state` | 归一化后的状态，见 [docs/state-mapping.md](docs/state-mapping.md) |
| `cwd` | 工作目录 |
| `session_title` | 会话标题（部分 agent 取第一条提问） |
| `tool_name` | 当前工具名 |
| `agent_pid` / `source_pid` | agent 进程和所在终端的 PID |
| `context_usage` | 上下文占用 |
| `metadata_only` | 为 `true` 时只是附加信息（标题、配额等），不代表状态变化 |

## 注意事项

- **不处理审批。** 部分安装器也会注册审批 hook，接收端回 `204` 后 agent 会退回自己的确认提示，不会卡住。
- 安装器靠标记识别自己写入的条目（`agentwatch-hook.js`、`--agentwatch-*` 参数、`agentwatch` 插件名、`AGENTWATCH_*` 环境变量）。不要手动改这些名字，否则 `uninstall` 会认不出来。
- 所有数据都留在本机：接收端只监听回环地址，不会向外发送任何东西。
- `koffi` 是可选依赖，只有 KiroCrew 安装器设置私有文件权限时才用到。

## 参与贡献

非常欢迎补充新的 agent 集成，见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 致谢

hook 与插件集成部分参考自 [clawd-on-desk](https://github.com/rullerzhou-afk/clawd-on-desk)。

## 许可证

[AGPL-3.0](LICENSE)
