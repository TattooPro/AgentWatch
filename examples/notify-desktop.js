"use strict";

// Desktop notification when an agent finishes a turn or needs your input.
// Runs its own receiver, so stop `agentwatch` first:  node examples/notify-desktop.js

const { spawn } = require("child_process");
const { createAgentWatchServer } = require("../server");

const MESSAGES = {
  attention: "finished",
  notification: "needs your input",
  error: "hit an error",
};

function psQuote(text) {
  return `'${String(text).replace(/'/g, "''")}'`;
}

function notify(title, body) {
  if (process.platform === "win32") {
    const script = [
      "Add-Type -AssemblyName System.Windows.Forms",
      "$n = New-Object System.Windows.Forms.NotifyIcon",
      "$n.Icon = [System.Drawing.SystemIcons]::Information",
      "$n.Visible = $true",
      `$n.ShowBalloonTip(5000, ${psQuote(title)}, ${psQuote(body)}, 'Info')`,
      "Start-Sleep -Seconds 6",
      "$n.Dispose()",
    ].join("; ");
    spawn("powershell.exe", ["-NoProfile", "-Command", script], { stdio: "ignore", windowsHide: true }).unref();
  } else if (process.platform === "darwin") {
    spawn("osascript", ["-e", `display notification ${JSON.stringify(body)} with title ${JSON.stringify(title)}`], { stdio: "ignore" }).unref();
  } else {
    spawn("notify-send", [title, body], { stdio: "ignore" }).unref();
  }
}

const app = createAgentWatchServer();
const lastState = new Map();

app.on("state", (evt, session) => {
  if (!session) return;
  const previous = lastState.get(session.key);
  lastState.set(session.key, session.state);
  if (session.state === previous || !MESSAGES[session.state]) return;
  const what = session.title ? `“${session.title.slice(0, 60)}”` : session.cwd || session.sessionId;
  notify(`${session.agentId} ${MESSAGES[session.state]}`, what);
});
app.on("session-end", (evt, removed) => { if (removed) lastState.delete(removed.key); });

app.start().then((port) => console.log(`notify-desktop listening on 127.0.0.1:${port}`));
