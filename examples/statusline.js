#!/usr/bin/env node
"use strict";

// One-line summary of the running receiver, for tmux / starship / any prompt.
// Prints nothing when the receiver is not running.
//
//   tmux:  set -g status-right '#(node /path/to/agentwatch/examples/statusline.js)'

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const ICONS = {
  thinking: "💭", working: "⚙", juggling: "⚙", notification: "⏳",
  attention: "✅", error: "❌", sweeping: "🧹", idle: "·",
};

function port() {
  try {
    const runtime = JSON.parse(fs.readFileSync(path.join(os.homedir(), ".agentwatch", "runtime.json"), "utf8"));
    if (Number.isInteger(runtime.port)) return runtime.port;
  } catch {}
  return 36363;
}

const req = http.get({ host: "127.0.0.1", port: port(), path: "/sessions", timeout: 500 }, (res) => {
  let data = "";
  res.on("data", (chunk) => { data += chunk; });
  res.on("end", () => {
    try {
      const sessions = JSON.parse(data).sessions || [];
      const line = sessions
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 4)
        .map((s) => `${ICONS[s.state] || "?"} ${s.agentId}`)
        .join("  ");
      process.stdout.write(line);
    } catch {}
  });
});
req.on("timeout", () => req.destroy());
req.on("error", () => {});
