# AgentWatch

[English](README.md) | [简体中文](README.zh-CN.md) | **日本語** | [한국어](README.ko.md)

[![CI](https://github.com/TattooPro/AgentWatch/actions/workflows/ci.yml/badge.svg)](https://github.com/TattooPro/AgentWatch/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/agentwatch)](https://www.npmjs.com/package/agentwatch)
[![node](https://img.shields.io/node/v/agentwatch)](package.json)
[![license](https://img.shields.io/badge/license-AGPL--3.0-blue)](LICENSE)

**30 種類の AI コーディングエージェントの状態を、ひとつの API で。**

AgentWatch は Claude Code、Codex、Cursor、Gemini CLI、Copilot CLI、Kimi、Qwen Code、opencode などに接続します。各エージェントがいま何をしているか（思考中、ツール実行中、承認待ち、完了、エラー）が 1 つのローカル HTTP エンドポイントに送られ、共通の状態セットに正規化されます。これを使ってステータスバー、通知、ダッシュボード、デスクライトの色変えなどを作れます。

```bash
npx agentwatch setup   # このマシンのエージェントを検出して hook をインストール
npx agentwatch         # レシーバーを起動 → http://127.0.0.1:36363/
```

- **すべてのエージェントで同じプロトコル**：固有のイベントを `idle` / `thinking` / `working` / `notification` / `attention` / `error` などに正規化
- **軽量**：レシーバーは約 250 行の Node コード。Electron 不要、実行時の依存は `jsonc-parser` のみ
- **安全なインストーラー**：自分が書き込んだエントリだけを追加・削除し、既存の他の hook には触れません
- **豊富なメタデータ**：セッションタイトル、作業ディレクトリ、実行中のツール、プロセス ID、コンテキスト使用量、サブスクリプションの利用枠（エージェントが提供する場合）

## 対応エージェント

| エージェント | 連携方式 | エージェント | 連携方式 |
|---|---|---|---|
| Claude Code | hook（ステータスライン任意） | Qwen Code | hook |
| Codex CLI | hook + JSONL ログのフォールバック | QwenWork | hook |
| Copilot CLI | hook | Qoder / Qoder CN | hook |
| Gemini CLI | hook | QoderWork | hook |
| Antigravity CLI (agy) | hook | ZCode | hook |
| Cursor Agent | hook | CodeWhale | hook |
| CodeBuddy | hook | Reasonix CLI | hook |
| WorkBuddy | hook | TraeCode (Trae CN) | hook |
| Grok Build | hook | MiniMax Code | プラグイン |
| Kiro CLI | カスタムエージェント + hook | opencode | プラグイン |
| Kiro IDE | hook + ローカル記録 | MiMo Code | プラグイン |
| KiroCrew | hook | OpenClaw | プラグイン |
| Kimi Code | hook | Hermes Agent | プラグイン |
| Pi | 拡張機能 | OMP (oh-my-pi) | 拡張機能 |
| DeepSeek Harness（実験的） | ブリッジパッケージ | | |

`agentwatch list` で、このマシンで検出されたエージェントを確認できます。エージェントごとの設定パスと注意点は [docs/agents.md](docs/agents.md)、イベントと状態の対応表は [docs/state-mapping.md](docs/state-mapping.md)（英語）を参照してください。

hook / プラグインの仕組みを持たないエージェント（多くの VS Code 拡張など）は自動では連携できませんが、同じ JSON を `POST /state` すればどんなプログラムからでも状態を報告できます。

## クイックスタート

Node.js 22.12 以上が必要です。

```bash
npx agentwatch setup                 # 検出されたすべてのエージェント（変更前に確認します）
npx agentwatch setup claude codex    # 個別に指定することも可能
npx agentwatch                       # レシーバーとステータスページを起動
npx agentwatch status                # 現在のセッションをターミナルに表示
```

一部のエージェント（Codex、ZCode など）は、再起動するかエージェント内で hook を 1 回承認する必要があります。必要な手順は `setup` が表示します。`npx` 経由で実行した場合、`setup` はまず AgentWatch を `~/.agentwatch/app` にコピーするので、npx のキャッシュが消えても hook は動き続けます。グローバルインストール（`npm i -g agentwatch`）でも同様に使えます。

あとは普段どおりエージェントを使い、http://127.0.0.1:36363/ を開きます。

![ステータスページ](docs/images/status-page.png)

### コマンド一覧

| コマンド | 説明 |
|---|---|
| `agentwatch [start] [--port N] [--verbose]` | レシーバーとステータスページを起動 |
| `agentwatch setup [agent...] [--yes]` | 検出された（または指定した）エージェントに hook をインストール |
| `agentwatch uninstall [agent...] [--yes]` | hook を削除 |
| `agentwatch status [--json]` | 起動中のレシーバーのセッションを表示 |
| `agentwatch list` | 対応エージェントと検出結果を一覧表示 |
| `agentwatch cleanup` | AgentWatch がインストールした連携をすべて削除 |

## 作れるもの

すぐに動かせるサンプルが [`examples/`](examples) にあります。

- [`notify-desktop.js`](examples/notify-desktop.js)：エージェントが完了したとき、または確認が必要なときにデスクトップ通知（Windows / macOS / Linux）
- [`webhook.js`](examples/webhook.js)：同じイベントを Slack、Discord、Feishu / Lark に送信
- [`statusline.js`](examples/statusline.js)：tmux、starship などのプロンプト向けの 1 行サマリー

ほかにも、スマート電球や Stream Deck のキーを状態に合わせて光らせる、エージェントが確認待ちになっている時間を記録する、チーム全員のエージェントを 1 画面に並べる、といった使い方ができます。

## レシーバー API

レシーバーは `127.0.0.1:36363-36367` のうち最初に空いているポートで待ち受け（`--port` または `AGENTWATCH_PORT` で指定可能）、そのポートを `~/.agentwatch/runtime.json` に書き込みます。hook はこのファイルでレシーバーを見つけます。

| リクエスト | 説明 |
|---|---|
| `GET /` | ライブのステータスページ |
| `GET /sessions` | 現在のセッション一覧と利用枠情報（JSON） |
| `GET /state` | 検出用。hook はヘッダー `x-agentwatch-server: agentwatch` でレシーバーを識別します |
| `POST /state` | hook から送られる状態イベント |
| `POST /permission*` | 承認リクエスト。常に `204` を返すため、各エージェントは自身の確認フローにフォールバックします |

### ライブラリとして使う

```js
const { createAgentWatchServer } = require("agentwatch");

const app = createAgentWatchServer();
app.on("state", (evt, session) => {
  // evt: hook から届いた生の payload、session: マージ済みのセッション情報
  console.log(session.agentId, session.state, session.title);
});
app.on("session-end", (evt, removed) => { /* セッション終了 */ });
app.on("metadata", (evt) => { /* タイトル、コンテキスト使用量、利用枠など */ });
await app.start();
```

### payload フィールド

| フィールド | 意味 |
|---|---|
| `agent_id` | エージェント識別子（`claude-code`、`codex`、`cursor-agent` など）。一覧は `agents/registry.js` |
| `session_id` | セッション ID |
| `event` | 元のイベント名（`SessionStart`、`UserPromptSubmit`、`PreToolUse`、`Stop`、`SessionEnd` など） |
| `state` | 正規化された状態。詳細は [docs/state-mapping.md](docs/state-mapping.md) |
| `cwd` | 作業ディレクトリ |
| `session_title` | セッションタイトル（一部のエージェントは最初のプロンプトを使用） |
| `tool_name` | 実行中のツール |
| `agent_pid` / `source_pid` | エージェントプロセスと、それが動いているターミナルの PID |
| `context_usage` | コンテキストウィンドウの使用量 |
| `metadata_only` | `true` の場合は付加情報（タイトル、利用枠など）のみで、状態変化ではありません |

## 注意事項

- **承認は処理しません。** 一部のインストーラーは承認用 hook も登録しますが、レシーバーが `204` を返すので各エージェントは自身の確認プロンプトに戻り、処理が止まることはありません。
- インストーラーはマーカー（`agentwatch-hook.js`、`--agentwatch-*` 引数、`agentwatch` プラグイン名、`AGENTWATCH_*` 環境変数）で自分のエントリを識別します。手動で名前を変えると `uninstall` で認識できなくなります。
- データはすべてローカルに留まります。レシーバーはループバックでのみ待ち受け、外部には何も送信しません。
- `koffi` は任意の依存で、KiroCrew インストーラーがファイル権限を設定するときだけ使います。

## コントリビュート

新しいエージェントへの対応は大歓迎です。[CONTRIBUTING.md](CONTRIBUTING.md) を参照してください。

## 謝辞

hook とプラグインの連携部分は [clawd-on-desk](https://github.com/rullerzhou-afk/clawd-on-desk) を参考にしています。

## ライセンス

[AGPL-3.0](LICENSE)
