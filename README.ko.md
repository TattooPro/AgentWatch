# AgentWatch

[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md) | **한국어**

[![CI](https://github.com/TattooPro/AgentWatch/actions/workflows/ci.yml/badge.svg)](https://github.com/TattooPro/AgentWatch/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/agentwatch)](https://www.npmjs.com/package/agentwatch)
[![node](https://img.shields.io/node/v/agentwatch)](package.json)
[![license](https://img.shields.io/badge/license-AGPL--3.0-blue)](LICENSE)

**30종 AI 코딩 에이전트의 상태를 하나의 API로.**

AgentWatch는 Claude Code, Codex, Cursor, Gemini CLI, Copilot CLI, Kimi, Qwen Code, opencode 등에 연결됩니다. 각 에이전트가 지금 무엇을 하고 있는지(생각 중, 도구 실행 중, 승인 대기, 완료, 실패)가 하나의 로컬 HTTP 엔드포인트로 전달되고 공통 상태 집합으로 정규화됩니다. 이를 바탕으로 상태 표시줄, 알림, 대시보드, 책상 조명 색 바꾸기 등 무엇이든 만들 수 있습니다.

```bash
npx agentwatch setup   # 이 컴퓨터의 에이전트를 감지하고 hook 설치
npx agentwatch         # 수신기 시작 → http://127.0.0.1:36363/
```

- **모든 에이전트에 하나의 프로토콜**: 고유 이벤트를 `idle` / `thinking` / `working` / `notification` / `attention` / `error` 등으로 정규화
- **가벼움**: 수신기는 약 250줄의 Node 코드. Electron 불필요, 런타임 의존성은 `jsonc-parser` 하나
- **안전한 설치 스크립트**: 자신이 추가한 항목만 추가·삭제하고 기존의 다른 hook은 건드리지 않습니다
- **풍부한 메타데이터**: 세션 제목, 작업 디렉터리, 현재 도구, 프로세스 ID, 컨텍스트 사용량, 구독 사용 한도(에이전트가 제공하는 경우)

## 지원 에이전트

| 에이전트 | 연동 방식 | 에이전트 | 연동 방식 |
|---|---|---|---|
| Claude Code | hook (상태 표시줄 선택) | Qwen Code | hook |
| Codex CLI | hook + JSONL 로그 폴백 | QwenWork | hook |
| Copilot CLI | hook | Qoder / Qoder CN | hook |
| Gemini CLI | hook | QoderWork | hook |
| Antigravity CLI (agy) | hook | ZCode | hook |
| Cursor Agent | hook | CodeWhale | hook |
| CodeBuddy | hook | Reasonix CLI | hook |
| WorkBuddy | hook | TraeCode (Trae CN) | hook |
| Grok Build | hook | MiniMax Code | 플러그인 |
| Kiro CLI | 커스텀 에이전트 + hook | opencode | 플러그인 |
| Kiro IDE | hook + 로컬 기록 | MiMo Code | 플러그인 |
| KiroCrew | hook | OpenClaw | 플러그인 |
| Kimi Code | hook | Hermes Agent | 플러그인 |
| Pi | 확장 | OMP (oh-my-pi) | 확장 |
| DeepSeek Harness (실험적) | 브리지 패키지 | | |

`agentwatch list`로 이 컴퓨터에서 감지된 에이전트를 확인할 수 있습니다. 에이전트별 설정 경로와 주의 사항은 [docs/agents.md](docs/agents.md), 이벤트와 상태의 매핑 표는 [docs/state-mapping.md](docs/state-mapping.md)(영문)를 참고하세요.

hook / 플러그인 구조가 없는 에이전트(대부분의 VS Code 확장 등)는 자동으로 연동되지 않지만, 같은 JSON을 `POST /state`로 보내면 어떤 프로그램이든 상태를 보고할 수 있습니다.

## 빠른 시작

Node.js 22.12 이상이 필요합니다.

```bash
npx agentwatch setup                 # 감지된 모든 에이전트 (변경 전에 확인합니다)
npx agentwatch setup claude codex    # 원하는 것만 지정할 수도 있습니다
npx agentwatch                       # 수신기와 상태 페이지 시작
npx agentwatch status                # 현재 세션을 터미널에 출력
```

일부 에이전트(Codex, ZCode 등)는 재시작하거나 에이전트 안에서 hook을 한 번 승인해야 적용되며, 필요한 다음 단계는 `setup`이 알려 줍니다. `npx`로 실행하면 `setup`이 먼저 AgentWatch를 `~/.agentwatch/app`에 복사하므로, npx 캐시가 정리되어도 hook이 계속 동작합니다. 전역 설치(`npm i -g agentwatch`)도 같은 방식으로 사용할 수 있습니다.

이후 평소처럼 에이전트를 사용하고 http://127.0.0.1:36363/ 을 엽니다.

![상태 페이지](docs/images/status-page.png)

### 전체 명령어

| 명령어 | 설명 |
|---|---|
| `agentwatch [start] [--port N] [--verbose]` | 수신기와 상태 페이지 시작 |
| `agentwatch setup [agent...] [--yes]` | 감지된(또는 지정한) 에이전트에 hook 설치 |
| `agentwatch uninstall [agent...] [--yes]` | hook 제거 |
| `agentwatch status [--json]` | 실행 중인 수신기의 세션 표시 |
| `agentwatch list` | 지원 에이전트와 감지 결과 표시 |
| `agentwatch cleanup` | AgentWatch가 설치한 연동을 모두 제거 |

## 무엇을 만들 수 있나

바로 실행할 수 있는 예제가 [`examples/`](examples)에 있습니다.

- [`notify-desktop.js`](examples/notify-desktop.js): 에이전트가 작업을 마치거나 확인이 필요할 때 데스크톱 알림 (Windows / macOS / Linux)
- [`webhook.js`](examples/webhook.js): 같은 이벤트를 Slack, Discord, Feishu / Lark로 전송
- [`statusline.js`](examples/statusline.js): tmux, starship 등 셸 프롬프트용 한 줄 요약

그 밖에도 스마트 전구나 Stream Deck 키를 상태에 맞춰 켜기, 에이전트가 확인을 기다린 시간 기록하기, 팀 전체의 에이전트를 한 화면에 모아 보기 같은 활용이 가능합니다.

## 수신기 API

수신기는 `127.0.0.1:36363-36367` 중 처음으로 비어 있는 포트에서 대기하며(`--port` 또는 `AGENTWATCH_PORT`로 지정 가능), 그 포트를 `~/.agentwatch/runtime.json`에 기록합니다. hook은 이 파일로 수신기를 찾습니다.

| 요청 | 설명 |
|---|---|
| `GET /` | 실시간 상태 페이지 |
| `GET /sessions` | 현재 세션 목록과 사용 한도 정보(JSON) |
| `GET /state` | 탐색용. hook은 헤더 `x-agentwatch-server: agentwatch`로 수신기를 식별합니다 |
| `POST /state` | hook이 보내는 상태 이벤트 |
| `POST /permission*` | 승인 요청. 항상 `204`를 반환하므로 각 에이전트는 자체 확인 절차로 돌아갑니다 |

### 라이브러리로 사용하기

```js
const { createAgentWatchServer } = require("agentwatch");

const app = createAgentWatchServer();
app.on("state", (evt, session) => {
  // evt: hook이 보낸 원본 payload, session: 병합된 세션 정보
  console.log(session.agentId, session.state, session.title);
});
app.on("session-end", (evt, removed) => { /* 세션 종료 */ });
app.on("metadata", (evt) => { /* 제목, 컨텍스트 사용량, 구독 사용 한도 등 */ });
await app.start();
```

### payload 필드

| 필드 | 의미 |
|---|---|
| `agent_id` | 에이전트 식별자(`claude-code`, `codex`, `cursor-agent` 등). 전체 목록은 `agents/registry.js` |
| `session_id` | 세션 ID |
| `event` | 원래 이벤트 이름(`SessionStart`, `UserPromptSubmit`, `PreToolUse`, `Stop`, `SessionEnd` 등) |
| `state` | 정규화된 상태. 자세한 내용은 [docs/state-mapping.md](docs/state-mapping.md) |
| `cwd` | 작업 디렉터리 |
| `session_title` | 세션 제목(일부 에이전트는 첫 번째 프롬프트 사용) |
| `tool_name` | 현재 도구 |
| `agent_pid` / `source_pid` | 에이전트 프로세스와 해당 터미널의 PID |
| `context_usage` | 컨텍스트 윈도우 사용량 |
| `metadata_only` | `true`이면 부가 정보(제목, 사용 한도 등)만 담고 있으며 상태 변화가 아닙니다 |

## 참고 사항

- **승인은 처리하지 않습니다.** 일부 설치 스크립트는 승인용 hook도 등록하지만, 수신기가 `204`를 반환하므로 각 에이전트는 자체 확인 프롬프트로 돌아가며 작업이 멈추지 않습니다.
- 설치 스크립트는 마커(`agentwatch-hook.js`, `--agentwatch-*` 인자, `agentwatch` 플러그인 이름, `AGENTWATCH_*` 환경 변수)로 자신의 항목을 식별합니다. 이름을 직접 바꾸면 `uninstall`이 인식하지 못합니다.
- 모든 데이터는 로컬에만 남습니다. 수신기는 루프백에서만 대기하며 외부로 아무것도 보내지 않습니다.
- `koffi`는 선택적 의존성이며 KiroCrew 설치 스크립트가 파일 권한을 설정할 때만 사용합니다.

## 기여하기

새로운 에이전트 연동은 언제나 환영합니다. [CONTRIBUTING.md](CONTRIBUTING.md)를 참고하세요.

## 감사의 말

hook 및 플러그인 연동 부분은 [clawd-on-desk](https://github.com/rullerzhou-afk/clawd-on-desk)를 참고했습니다.

## 라이선스

[AGPL-3.0](LICENSE)
