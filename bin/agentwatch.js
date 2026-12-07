#!/usr/bin/env node
"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const readline = require("readline");
const { spawnSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const PKG = require(path.join(ROOT, "package.json"));
const STABLE_DIR = path.join(os.homedir(), ".agentwatch", "app");

const HELP = `AgentWatch ${PKG.version} — real-time state for AI coding agents

Usage:
  agentwatch [start] [--port N] [--verbose]   Start the receiver and status page
  agentwatch setup [agent...] [--yes]         Detect installed agents and install hooks
  agentwatch uninstall [agent...] [--yes]     Remove hooks (all detected agents by default)
  agentwatch status [--json]                  Show current sessions from the running receiver
  agentwatch list                             List supported agents and what is detected
  agentwatch cleanup                          Remove every integration this project installed
  agentwatch help | --version

Examples:
  npx agentwatch setup          # install hooks for every agent found on this machine
  npx agentwatch setup claude codex
  npx agentwatch                # then open http://127.0.0.1:36363/
`;

function parseArgs(argv) {
  const flags = new Set();
  const values = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--port") values.port = argv[++i];
    else if (arg.startsWith("--port=")) values.port = arg.slice("--port=".length);
    else if (arg.startsWith("-")) flags.add(arg);
    else positional.push(arg);
  }
  return { flags, values, positional };
}

function onPath(command) {
  const exts = process.platform === "win32"
    ? (process.env.PATHEXT || ".EXE;.CMD;.BAT").split(";").filter(Boolean)
    : [""];
  for (const dir of (process.env.PATH || "").split(path.delimiter)) {
    if (!dir) continue;
    for (const ext of exts) {
      if (fs.existsSync(path.join(dir, command + ext))) return true;
    }
  }
  return false;
}

function isDetected(agent) {
  if (agent.detect().some((p) => fs.existsSync(p))) return true;
  return (agent.commands || []).some(onPath);
}

// Hooks are registered with absolute paths to this package. A copy inside
// the npx cache can be garbage-collected later, which would silently break
// every hook, so setup/uninstall run from a stable copy under ~/.agentwatch.
function findPackageDir(name) {
  let dir = path.dirname(require.resolve(name, { paths: [ROOT] }));
  while (dir !== path.dirname(dir)) {
    const pkgPath = path.join(dir, "package.json");
    if (fs.existsSync(pkgPath)) {
      try {
        if (JSON.parse(fs.readFileSync(pkgPath, "utf8")).name === name) return dir;
      } catch {}
    }
    dir = path.dirname(dir);
  }
  throw new Error(`cannot locate dependency ${name}`);
}

function ensureStableCopy() {
  if (!/[\\/]_npx[\\/]/.test(ROOT) || process.env.AGENTWATCH_STABLE === "1") return null;
  let installedVersion = null;
  try {
    installedVersion = JSON.parse(fs.readFileSync(path.join(STABLE_DIR, "package.json"), "utf8")).version;
  } catch {}
  if (installedVersion !== PKG.version) {
    fs.rmSync(STABLE_DIR, { recursive: true, force: true });
    fs.cpSync(ROOT, STABLE_DIR, {
      recursive: true,
      filter: (src) => !path.relative(ROOT, src).split(path.sep).includes("node_modules"),
    });
    for (const dep of Object.keys(PKG.dependencies || {})) {
      fs.cpSync(findPackageDir(dep), path.join(STABLE_DIR, "node_modules", dep), { recursive: true });
    }
    console.log(`Copied AgentWatch ${PKG.version} to ${STABLE_DIR} (hooks point here).\n`);
  }
  return path.join(STABLE_DIR, "bin", "agentwatch.js");
}

function relaunchFromStableCopy(argv) {
  const stableBin = ensureStableCopy();
  if (!stableBin) return false;
  const result = spawnSync(process.execPath, [stableBin, ...argv], {
    stdio: "inherit",
    env: { ...process.env, AGENTWATCH_STABLE: "1" },
  });
  process.exitCode = result.status == null ? 1 : result.status;
  return true;
}

function confirm(question) {
  if (!process.stdin.isTTY) return Promise.resolve(true);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(`${question} [Y/n] `, (answer) => {
      rl.close();
      resolve(!/^n/i.test(answer.trim()));
    });
  });
}

function resolveTargets(names, { includeUndetected }) {
  const { CATALOG, findAgent } = require("../src/agent-catalog");
  if (names.length === 0) {
    return { targets: CATALOG.filter((a) => !a.explicitOnly && isDetected(a)), unknown: [] };
  }
  const targets = [];
  const unknown = [];
  for (const name of names) {
    const agent = findAgent(name);
    if (!agent) unknown.push(name);
    else if (!targets.includes(agent) && (includeUndetected || agent.explicitOnly || isDetected(agent))) targets.push(agent);
  }
  return { targets, unknown };
}

function runInstaller(agent, uninstall) {
  const script = uninstall && agent.uninstall ? agent.uninstall : agent.install;
  const args = [path.join(ROOT, script[0]), ...script.slice(1)];
  if (uninstall && !agent.uninstall) args.push("--uninstall");
  const result = spawnSync(process.execPath, args, { cwd: ROOT, encoding: "utf8" });
  const output = `${result.stdout || ""}${result.stderr || ""}`.trim();
  const ok = result.status === 0;
  const skipped = ok && /not found|skipping|not installed/i.test(output);
  return { ok, skipped, output };
}

async function cmdSetup(names, flags, uninstall) {
  if (relaunchFromStableCopy(process.argv.slice(2))) return;
  const { targets, unknown } = resolveTargets(names, { includeUndetected: uninstall });
  for (const name of unknown) console.error(`Unknown agent: ${name} (see \`agentwatch list\`)`);
  if (targets.length === 0) {
    console.log(names.length ? "Nothing to do." : "No supported agents detected on this machine.");
    if (unknown.length) process.exitCode = 1;
    return;
  }

  const verb = uninstall ? "Remove hooks from" : "Install hooks for";
  console.log(`${verb}:\n${targets.map((a) => `  • ${a.name}`).join("\n")}\n`);
  if (!flags.has("--yes") && !flags.has("-y") && !(await confirm("Continue?"))) return;

  const hints = [];
  let failed = 0;
  for (const agent of targets) {
    const { ok, skipped, output } = runInstaller(agent, uninstall);
    if (!ok) {
      failed++;
      const last = output.split(/\r?\n/).filter(Boolean).pop() || "unknown error";
      console.log(`  ✖ ${agent.name}: ${last}`);
    } else if (skipped) {
      console.log(`  – ${agent.name}: not found, skipped`);
    } else {
      console.log(`  ✔ ${agent.name}`);
      if (!uninstall && agent.hint) hints.push(`${agent.name}: ${agent.hint}`);
    }
    if (flags.has("--verbose") && output) console.log(output.replace(/^/gm, "      "));
  }

  if (hints.length) console.log(`\nNext steps:\n${hints.map((h) => `  • ${h}`).join("\n")}`);
  if (!uninstall) console.log("\nStart the receiver with `agentwatch` and open http://127.0.0.1:36363/");
  if (failed) process.exitCode = 1;
}

function cmdList() {
  const { CATALOG } = require("../src/agent-catalog");
  const width = Math.max(...CATALOG.map((a) => a.id.length));
  for (const agent of CATALOG) {
    const mark = agent.explicitOnly ? "·" : isDetected(agent) ? "✔" : " ";
    const aliases = agent.aliases.length ? `  (${agent.aliases.join(", ")})` : "";
    console.log(`  ${mark} ${agent.id.padEnd(width)}  ${agent.name}${aliases}`);
  }
  console.log("\n  ✔ detected on this machine   · install explicitly: agentwatch setup <id>");
}

function receiverPort() {
  try {
    const { readRuntimePort } = require("../hooks/server-config");
    return readRuntimePort() || 36363;
  } catch {
    return 36363;
  }
}

function getJson(port, pathname) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: "127.0.0.1", port, path: pathname, timeout: 1500 }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { body += chunk; });
      res.on("end", () => {
        try { resolve(JSON.parse(body)); } catch (err) { reject(err); }
      });
    });
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", reject);
  });
}

async function cmdStatus(flags) {
  const port = receiverPort();
  let data;
  try {
    data = await getJson(port, "/sessions");
  } catch {
    console.error(`AgentWatch receiver is not running on 127.0.0.1:${port}. Start it with \`agentwatch\`.`);
    process.exitCode = 1;
    return;
  }
  if (flags.has("--json")) {
    console.log(JSON.stringify(data, null, 2));
    return;
  }
  const sessions = (data.sessions || []).sort((a, b) => b.updatedAt - a.updatedAt);
  if (sessions.length === 0) {
    console.log("No active sessions.");
    return;
  }
  for (const s of sessions) {
    const secs = Math.round((Date.now() - s.updatedAt) / 1000);
    const title = (s.title || s.sessionId || "").replace(/\s+/g, " ").slice(0, 60);
    const tool = s.toolName ? ` [${s.toolName}]` : "";
    console.log(`${(s.agentId || "?").padEnd(16)} ${(s.state || "?").padEnd(12)} ${String(secs).padStart(5)}s  ${title}${tool}`);
  }
}

function cmdCleanup() {
  if (relaunchFromStableCopy(process.argv.slice(2))) return;
  const result = spawnSync(process.execPath, [path.join(ROOT, "hooks", "cleanup-integrations.js"), "--apply"], {
    cwd: ROOT,
    stdio: "inherit",
  });
  process.exitCode = result.status == null ? 1 : result.status;
}

async function main() {
  const { flags, values, positional } = parseArgs(process.argv.slice(2));
  const [command = "start", ...rest] = positional;

  if (flags.has("--version") || flags.has("-v")) return console.log(PKG.version);
  if (flags.has("--help") || flags.has("-h") || command === "help") return console.log(HELP);

  switch (command) {
    case "start": {
      const port = values.port ? Number(values.port) : null;
      if (values.port && !(port > 0 && port < 65536)) throw new Error(`invalid --port ${values.port}`);
      require("../server").runServer({ port, verbose: flags.has("--verbose") });
      return;
    }
    case "setup":
    case "install":
      return cmdSetup(rest, flags, false);
    case "uninstall":
    case "remove":
      return cmdSetup(rest, flags, true);
    case "status":
      return cmdStatus(flags);
    case "list":
      return cmdList();
    case "cleanup":
      return cmdCleanup();
    default:
      console.error(`Unknown command: ${command}\n`);
      console.log(HELP);
      process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err && err.message ? err.message : err);
  process.exitCode = 1;
});
