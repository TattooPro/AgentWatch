"use strict";

// Minimal standalone receiver for the hooks/plugins in ./hooks.
// Hooks discover the server via ~/.agentwatch/runtime.json, then fall back to
// scanning 127.0.0.1:36363-36367 with GET /state; a response is accepted only
// when it carries `x-agentwatch-server: agentwatch`.

const fs = require("fs");
const http = require("http");
const path = require("path");
const { EventEmitter } = require("events");
const {
  AGENTWATCH_SERVER_HEADER,
  AGENTWATCH_SERVER_ID,
  SERVER_PORTS,
  writeRuntimeConfig,
  clearRuntimeConfig,
} = require("./hooks/server-config");

const MAX_BODY_BYTES = 1024 * 1024;
const DASHBOARD_PATH = path.join(__dirname, "src", "dashboard.html");
const SESSION_END_EVENTS = new Set(["SessionEnd", "sessionEnd"]);

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error("payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function sendJson(res, statusCode, body) {
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
    [AGENTWATCH_SERVER_HEADER]: AGENTWATCH_SERVER_ID,
  });
  res.end(payload);
}

function sessionKey(evt) {
  return `${evt.host || "local"}|${evt.agent_id || "unknown"}|${evt.session_id || "default"}`;
}

function createAgentWatchServer(options = {}) {
  const emitter = new EventEmitter();
  const sessions = new Map();
  const quota = new Map();

  function applyEvent(evt) {
    if (evt.metadata_only) {
      if (evt.account_quota || evt.rate_limits) {
        quota.set(evt.agent_id || "unknown", { ...evt, updatedAt: Date.now() });
      }
      const key = sessionKey(evt);
      const existing = sessions.get(key);
      if (existing) {
        if (evt.session_title) existing.title = evt.session_title;
        if (evt.context_usage) existing.contextUsage = evt.context_usage;
        existing.updatedAt = Date.now();
      }
      emitter.emit("metadata", evt);
      return;
    }

    const key = sessionKey(evt);
    if (SESSION_END_EVENTS.has(evt.event)) {
      const removed = sessions.get(key) || null;
      sessions.delete(key);
      emitter.emit("session-end", evt, removed);
      emitter.emit("state", evt, removed);
      return;
    }

    const prev = sessions.get(key) || {};
    const session = {
      key,
      agentId: evt.agent_id || prev.agentId || "unknown",
      sessionId: evt.session_id || prev.sessionId || "default",
      host: evt.host || prev.host || null,
      state: evt.state || prev.state || null,
      event: evt.event || null,
      cwd: evt.cwd || prev.cwd || null,
      title: evt.session_title || prev.title || null,
      toolName: evt.tool_name || null,
      model: evt.model || prev.model || null,
      agentPid: evt.agent_pid || prev.agentPid || null,
      sourcePid: evt.source_pid || prev.sourcePid || null,
      subagentId: evt.subagent_id || null,
      contextUsage: evt.context_usage || prev.contextUsage || null,
      startedAt: prev.startedAt || Date.now(),
      updatedAt: Date.now(),
    };
    sessions.set(key, session);
    emitter.emit("state", evt, session);
  }

  async function handle(req, res) {
    const url = new URL(req.url, "http://127.0.0.1");
    const pathname = url.pathname;

    if (pathname === "/" && req.method === "GET" && options.dashboard !== false) {
      const html = fs.readFileSync(DASHBOARD_PATH);
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Length": html.length,
        "Cache-Control": "no-store",
      });
      res.end(html);
      return;
    }

    if (pathname === "/state" && req.method === "GET") {
      sendJson(res, 200, { ok: true, app: AGENTWATCH_SERVER_ID });
      return;
    }

    if (pathname === "/state" && req.method === "POST") {
      let evt;
      try {
        evt = JSON.parse(await readBody(req, MAX_BODY_BYTES));
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
        return;
      }
      if (!evt || typeof evt !== "object" || Array.isArray(evt)) {
        sendJson(res, 400, { ok: false, error: "invalid payload" });
        return;
      }
      sendJson(res, 200, { ok: true });
      try { applyEvent(evt); } catch (err) { emitter.emit("error", err); }
      return;
    }

    // Approvals are not handled here. Answering without the identity header
    // makes every command hook treat it as "no decision", and an empty 2xx
    // tells Claude Code's HTTP hook to continue with its own prompt.
    if (pathname === "/permission" || pathname.startsWith("/permission/")) {
      req.resume();
      res.writeHead(204);
      res.end();
      return;
    }

    if (pathname === "/sessions" && req.method === "GET") {
      sendJson(res, 200, { sessions: [...sessions.values()], quota: [...quota.values()] });
      return;
    }

    sendJson(res, 404, { ok: false, error: "not found" });
  }

  const server = http.createServer((req, res) => {
    handle(req, res).catch((err) => {
      emitter.emit("error", err);
      if (!res.headersSent) sendJson(res, 500, { ok: false, error: "internal error" });
    });
  });

  function listenOn(port) {
    return new Promise((resolve, reject) => {
      const onError = (err) => { server.off("listening", onListening); reject(err); };
      const onListening = () => { server.off("error", onError); resolve(server.address().port); };
      server.once("error", onError);
      server.once("listening", onListening);
      server.listen(port, "127.0.0.1");
    });
  }

  async function start() {
    const candidates = options.port ? [options.port] : SERVER_PORTS;
    let lastError = null;
    for (const port of candidates) {
      try {
        const actual = await listenOn(port);
        if (options.writeRuntime !== false) writeRuntimeConfig(actual);
        return actual;
      } catch (err) {
        lastError = err;
        if (err.code !== "EADDRINUSE" && err.code !== "EACCES") throw err;
      }
    }
    throw lastError || new Error("no port available");
  }

  function stop() {
    if (options.writeRuntime !== false) clearRuntimeConfig();
    return new Promise((resolve) => server.close(() => resolve()));
  }

  return {
    start,
    stop,
    server,
    sessions,
    quota,
    on: emitter.on.bind(emitter),
    off: emitter.off.bind(emitter),
  };
}

function runServer({ port = null, verbose = false } = {}) {
  const app = createAgentWatchServer({ port: port || Number(process.env.AGENTWATCH_PORT) || null });

  app.on("state", (evt, session) => {
    const time = new Date().toLocaleTimeString();
    const title = session && session.title ? ` "${session.title}"` : "";
    const tool = evt.tool_name ? ` tool=${evt.tool_name}` : "";
    console.log(`[${time}] ${evt.agent_id || "?"} ${evt.session_id || "?"} ${evt.event || "?"} -> ${evt.state || "?"}${tool}${title}`);
    if (verbose) console.log(JSON.stringify(evt, null, 2));
  });
  app.on("metadata", (evt) => {
    if (verbose) console.log("[metadata]", JSON.stringify(evt));
  });
  app.on("error", (err) => console.error("[error]", err && err.message));

  app.start().then((actual) => {
    console.log(`agentwatch listening on http://127.0.0.1:${actual}`);
    console.log(`Status page: http://127.0.0.1:${actual}/  ·  JSON: /sessions  ·  Ctrl+C to quit`);
  }).catch((err) => {
    console.error(`failed to start: ${err.message}`);
    process.exit(1);
  });

  const shutdown = () => { app.stop().finally(() => process.exit(0)); };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  return app;
}

module.exports = { createAgentWatchServer, runServer };

if (require.main === module) {
  runServer({ verbose: process.argv.includes("--verbose") });
}
