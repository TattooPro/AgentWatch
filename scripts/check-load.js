"use strict";

// Verifies the project is self-contained: every relative require/import resolves
// inside this folder, and every non-builtin package is declared in package.json.

const fs = require("fs");
const path = require("path");
const { builtinModules } = require("module");

const root = path.resolve(__dirname, "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const declared = new Set([
  ...Object.keys(pkg.dependencies || {}),
  ...Object.keys(pkg.optionalDependencies || {}),
]);
// Provided by the host application or by Electron, never by this project.
const HOST_PROVIDED = new Set([
  "electron",
  "original-fs",
  "@oh-my-pi/pi-coding-agent",
  "@earendil-works/pi-coding-agent",
]);

const problems = [];
const seen = new Set();

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "node_modules") walk(full);
    } else if (/\.(c?js|mjs|ts)$/.test(entry.name)) {
      visit(full);
    }
  }
}

function resolveRelative(from, spec) {
  const base = path.resolve(path.dirname(from), spec);
  const candidates = [base, `${base}.js`, `${base}.mjs`, `${base}.json`, path.join(base, "index.js"), path.join(base, "index.mjs")];
  return candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile()) || null;
}

function visit(file) {
  if (seen.has(file)) return;
  seen.add(file);
  if (file.endsWith(".json")) return;
  const text = fs.readFileSync(file, "utf8");
  const re = /(?:\brequire\(\s*|\bimport\s*\(\s*|\bfrom\s+|^\s*import\s+)["']([^"'\n]+)["']/gm;
  let m;
  while ((m = re.exec(text))) {
    const spec = m[1];
    if (/\s/.test(spec)) continue;
    const rel = path.relative(root, file);
    if (spec.startsWith(".")) {
      const target = resolveRelative(file, spec);
      if (!target) problems.push(`${rel}: cannot resolve ${spec}`);
      else if (path.relative(root, target).startsWith("..")) problems.push(`${rel}: ${spec} points outside the project`);
      else visit(target);
      continue;
    }
    const name = spec.replace(/^node:/, "");
    const top = name.startsWith("@") ? name.split("/").slice(0, 2).join("/") : name.split("/")[0];
    if (builtinModules.includes(top) || builtinModules.includes(name)) continue;
    if (spec.startsWith("node:")) continue;
    if (HOST_PROVIDED.has(top) || declared.has(top)) continue;
    problems.push(`${rel}: undeclared package ${spec}`);
  }
}

for (const dir of ["bin", "examples", "hooks", "agents", "src"]) walk(path.join(root, dir));
visit(path.join(root, "server.js"));

const loadTargets = [
  ...fs.readdirSync(path.join(root, "agents")).filter((f) => f.endsWith(".js")).map((f) => path.join(root, "agents", f)),
  ...fs.readdirSync(path.join(root, "hooks"))
    .filter((f) => /(-install|install-utils|server-config|shared-process)\.js$/.test(f) || f === "install.js" || f === "uninstall.js")
    .map((f) => path.join(root, "hooks", f)),
  path.join(root, "server.js"),
];
let loaded = 0;
for (const file of loadTargets) {
  try {
    require(file);
    loaded += 1;
  } catch (err) {
    if (err && err.code === "MODULE_NOT_FOUND" && /jsonc-parser/.test(err.message)) {
      problems.push(`${path.relative(root, file)}: run "npm install" first (${err.message.split("\n")[0]})`);
    } else {
      problems.push(`${path.relative(root, file)}: load failed: ${err && err.message}`);
    }
  }
}

console.log(`scanned ${seen.size} files, loaded ${loaded}/${loadTargets.length} modules`);
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("ok: project is self-contained");
