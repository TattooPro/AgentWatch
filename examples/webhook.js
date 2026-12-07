"use strict";

// Post to Slack / Discord / Feishu (Lark) when an agent finishes or needs input.
// Runs its own receiver, so stop `agentwatch` first.
//
//   WEBHOOK_URL=https://hooks.slack.com/services/... node examples/webhook.js
//   WEBHOOK_KIND=discord|feishu|slack (default: slack)

const { createAgentWatchServer } = require("../server");

const url = process.env.WEBHOOK_URL;
const kind = (process.env.WEBHOOK_KIND || "slack").toLowerCase();
if (!url) {
  console.error("Set WEBHOOK_URL first.");
  process.exit(1);
}

const MESSAGES = { attention: "✅ finished", notification: "⏳ needs your input", error: "❌ hit an error" };

function body(text) {
  if (kind === "discord") return { content: text };
  if (kind === "feishu" || kind === "lark") return { msg_type: "text", content: { text } };
  return { text };
}

async function post(text) {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body(text)),
    });
    if (!res.ok) console.error(`webhook responded ${res.status}`);
  } catch (err) {
    console.error(`webhook failed: ${err.message}`);
  }
}

const app = createAgentWatchServer();
const lastState = new Map();

app.on("state", (evt, session) => {
  if (!session) return;
  const previous = lastState.get(session.key);
  lastState.set(session.key, session.state);
  if (session.state === previous || !MESSAGES[session.state]) return;
  const title = session.title ? ` — ${session.title.slice(0, 80)}` : "";
  post(`${session.agentId} ${MESSAGES[session.state]}${title}${session.cwd ? `\n${session.cwd}` : ""}`);
});
app.on("session-end", (evt, removed) => { if (removed) lastState.delete(removed.key); });

app.start().then((port) => console.log(`webhook forwarder listening on 127.0.0.1:${port}`));
