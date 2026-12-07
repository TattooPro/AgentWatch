"use strict";

// Integrations the CLI can detect and install. `detect` returns candidate
// paths; the agent counts as present when any of them exists (or, for
// `commands`, when the executable is on PATH).

const os = require("os");
const path = require("path");

const home = os.homedir();
const env = process.env;
const appData = env.APPDATA || path.join(home, "AppData", "Roaming");
const localAppData = env.LOCALAPPDATA || path.join(home, "AppData", "Local");
const xdgConfig = env.XDG_CONFIG_HOME || path.join(home, ".config");

function envDir(name) {
  const value = typeof env[name] === "string" ? env[name].trim() : "";
  return value ? [value] : [];
}

function appSupport(name) {
  if (process.platform === "win32") return path.join(appData, name);
  if (process.platform === "darwin") return path.join(home, "Library", "Application Support", name);
  return path.join(xdgConfig, name);
}

const CATALOG = [
  {
    id: "claude-code", name: "Claude Code", aliases: ["claude"],
    detect: () => [...envDir("CLAUDE_CONFIG_DIR"), path.join(home, ".claude")],
    install: ["hooks/install.js"], uninstall: ["hooks/uninstall.js"],
  },
  {
    id: "codex", name: "Codex CLI", aliases: [],
    detect: () => [...envDir("CODEX_HOME"), path.join(home, ".codex")],
    install: ["hooks/codex-install.js"],
    hint: "Restart Codex and approve the new hooks once when prompted.",
  },
  {
    id: "copilot-cli", name: "Copilot CLI", aliases: ["copilot"],
    detect: () => [...envDir("COPILOT_HOME"), path.join(home, ".copilot")],
    install: ["hooks/copilot-install.js"],
  },
  {
    id: "gemini-cli", name: "Gemini CLI", aliases: ["gemini"],
    detect: () => ["settings.json", "installation_id", "oauth_creds.json", "google_accounts.json"]
      .map((f) => path.join(home, ".gemini", f)),
    install: ["hooks/gemini-install.js"],
  },
  {
    id: "antigravity-cli", name: "Antigravity CLI", aliases: ["antigravity", "agy"],
    detect: () => [path.join(home, ".gemini", "config")],
    install: ["hooks/antigravity-install.js"],
  },
  {
    id: "cursor-agent", name: "Cursor Agent", aliases: ["cursor"],
    detect: () => [path.join(home, ".cursor")],
    install: ["hooks/cursor-install.js"],
  },
  {
    id: "codebuddy", name: "CodeBuddy", aliases: [],
    detect: () => [path.join(home, ".codebuddy")],
    install: ["hooks/codebuddy-install.js"],
  },
  {
    id: "workbuddy", name: "WorkBuddy", aliases: [],
    detect: () => [path.join(home, ".workbuddy-ai"), path.join(home, ".workbuddy")],
    install: ["hooks/workbuddy-install.js"],
  },
  {
    id: "grok-build", name: "Grok Build", aliases: ["grok"],
    detect: () => [...envDir("GROK_HOME"), path.join(home, ".grok")],
    install: ["hooks/grok-install.js"],
  },
  {
    id: "kiro-cli", name: "Kiro CLI", aliases: ["kiro"],
    detect: () => [], commands: ["kiro-cli"],
    install: ["hooks/kiro-install.js"],
    hint: "Start chats with `kiro-cli --agent agentwatch` (or `/agent swap agentwatch`).",
  },
  {
    id: "kiro-desktop", name: "Kiro IDE", aliases: ["kiro-ide"],
    detect: () => [appSupport("Kiro")],
    install: ["hooks/kiro-desktop-install.js"],
  },
  {
    id: "kirocrew", name: "KiroCrew", aliases: [],
    detect: () => [...envDir("KIROCREW_HOME"), path.join(home, ".kiro", "crew")],
    install: ["hooks/kirocrew-install.js"],
    hint: "Restart the KiroCrew gateway so it loads the new hooks.",
  },
  {
    id: "kimi-cli", name: "Kimi Code", aliases: ["kimi"],
    detect: () => [path.join(home, ".kimi-code"), path.join(home, ".kimi")],
    install: ["hooks/kimi-install.js"],
  },
  {
    id: "qwen-code", name: "Qwen Code", aliases: ["qwen"],
    detect: () => [path.join(home, ".qwen")],
    install: ["hooks/qwen-code-install.js"],
  },
  {
    id: "qwenwork", name: "QwenWork", aliases: [],
    detect: () => [path.join(home, ".QwenWorkCN")],
    install: ["hooks/qwenwork-install.js"],
  },
  {
    id: "qoder", name: "Qoder / Qoder CN", aliases: [],
    detect: () => [
      ...envDir("QODER_CONFIG_DIR"), ...envDir("QODERCN_CONFIG_DIR"),
      path.join(home, ".qoder"), path.join(home, ".qoder-cn"),
    ],
    install: ["hooks/qoder-install.js"],
  },
  {
    id: "qoderwork", name: "QoderWork", aliases: [],
    detect: () => [path.join(home, ".qoderwork")],
    install: ["hooks/qoderwork-install.js"],
  },
  {
    id: "zcode", name: "ZCode", aliases: [],
    detect: () => [path.join(home, ".zcode")],
    install: ["hooks/zcode-install.js"],
    hint: "Start a new ZCode session to load the hooks.",
  },
  {
    id: "codewhale", name: "CodeWhale", aliases: [],
    detect: () => [path.join(home, ".codewhale")],
    install: ["hooks/codewhale-install.js"],
  },
  {
    id: "reasonix", name: "Reasonix CLI", aliases: [],
    detect: () => [path.join(home, ".reasonix"), path.join(appData, "reasonix")],
    install: ["hooks/reasonix-install.js"],
  },
  {
    id: "traecode", name: "TraeCode (Trae CN)", aliases: ["trae"],
    detect: () => [path.join(home, ".trae-cn")],
    install: ["hooks/traecode-install.js"],
    hint: "Enable hooks in Trae: Settings → Hooks → create a Global hook → Enable → run mode Sandbox.",
  },
  {
    id: "minimax", name: "MiniMax Code", aliases: ["mcode"],
    detect: () => [...envDir("MINIMAX_DATA_DIR"), ...envDir("MAVIS_DATA_DIR"), path.join(home, ".minimax")],
    install: ["hooks/minimax-install.js"],
    hint: "If events do not arrive, run `mcode plugin enable agentwatch@local`.",
  },
  {
    id: "opencode", name: "opencode", aliases: [],
    detect: () => [path.join(xdgConfig, "opencode")],
    install: ["hooks/opencode-install.js"],
    hint: "On opencode 2.x run `opencode service restart`.",
  },
  {
    id: "mimocode", name: "MiMo Code", aliases: ["mimo"],
    detect: () => [path.join(xdgConfig, "mimocode")],
    install: ["hooks/mimocode-install.js"],
  },
  {
    id: "openclaw", name: "OpenClaw", aliases: [],
    detect: () => [path.join(home, ".openclaw")],
    install: ["hooks/openclaw-install.js"],
  },
  {
    id: "hermes", name: "Hermes Agent", aliases: [],
    detect: () => [path.join(localAppData, "hermes"), path.join(home, ".hermes")],
    install: ["hooks/hermes-install.js"],
  },
  {
    id: "pi", name: "Pi", aliases: [],
    detect: () => [...envDir("PI_CODING_AGENT_DIR"), path.join(home, ".pi")],
    install: ["hooks/pi-install.js"],
  },
  {
    id: "omp", name: "OMP (oh-my-pi)", aliases: ["oh-my-pi"],
    detect: () => [...envDir("PI_CONFIG_DIR"), path.join(home, ".omp")],
    install: ["hooks/omp-install.js"],
  },
  {
    id: "deepseek-harness", name: "DeepSeek Harness (experimental)", aliases: ["dsh"],
    detect: () => [], explicitOnly: true,
    install: ["hooks/dsh-install.js"],
  },
];

function findAgent(name) {
  const key = String(name).toLowerCase();
  return CATALOG.find((a) => a.id === key || a.aliases.includes(key)) || null;
}

module.exports = { CATALOG, findAgent };
