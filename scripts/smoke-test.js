"use strict";

// End-to-end check: start the receiver, feed it events through the real
// Claude Code hook script, and verify the session table. Runs against a
// temporary HOME so the real ~/.agentwatch/runtime.json is never touched.

const assert = require("assert");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), "agentwatch-smoke-"));
process.env.HOME = tmpHome;
process.env.USERPROFILE = tmpHome;

const root = path.resolve(__dirname, "..");
const { createAgentWatchServer } = require(path.join(root, "server.js"));
const hookScript = path.join(root, "hooks", "agentwatch-hook.js");

function request(port, method, pathname) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, method, path: pathname }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { body += chunk; });
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on("error", reject);
    req.end();
  });
}

function sendHook(event, extra = {}) {
  const payload = { session_id: "smoke-1", cwd: root, hook_event_name: event, ...extra };
  const result = spawnSync(process.execPath, [hookScript, event], {
    input: JSON.stringify(payload),
    env: process.env,
    encoding: "utf8",
    timeout: 15000,
  });
  assert.strictEqual(result.status, 0, `hook ${event} exited with ${result.status}: ${result.stderr}`);
}

async function sessions(port) {
  const res = await request(port, "GET", "/sessions");
  return JSON.parse(res.body).sessions;
}

async function waitFor(port, predicate) {
  for (let i = 0; i < 40; i++) {
    const list = await sessions(port);
    if (predicate(list)) return list;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`timed out; last sessions: ${JSON.stringify(await sessions(port))}`);
}

async function main() {
  const app = createAgentWatchServer();
  const port = await app.start();
  try {
    const probe = await request(port, "GET", "/state");
    assert.strictEqual(probe.headers["x-agentwatch-server"], "agentwatch");

    const page = await request(port, "GET", "/");
    assert.strictEqual(page.status, 200);
    assert.match(page.body, /AgentWatch/);

    const permission = await request(port, "POST", "/permission");
    assert.strictEqual(permission.status, 204);

    sendHook("UserPromptSubmit", { prompt: "smoke test prompt" });
    let list = await waitFor(port, (l) => l.some((s) => s.state === "thinking"));
    assert.strictEqual(list[0].agentId, "claude-code");
    assert.strictEqual(list[0].title, "smoke test prompt");

    sendHook("PreToolUse", { tool_name: "Bash", tool_input: { command: "echo hi" } });
    list = await waitFor(port, (l) => l.some((s) => s.state === "working"));
    assert.strictEqual(list[0].toolName, "Bash");

    sendHook("SessionEnd", { reason: "exit" });
    await waitFor(port, (l) => l.length === 0);

    console.log(`ok: smoke test passed on port ${port}`);
  } finally {
    await app.stop();
    fs.rmSync(tmpHome, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err && err.stack ? err.stack : err);
  process.exit(1);
});
