import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const isWin = process.platform === "win32";

const mlPython = isWin
  ? path.join(ROOT, "ml-service", ".venv", "Scripts", "python.exe")
  : path.join(ROOT, "ml-service", ".venv", "bin", "python");

if (!fs.existsSync(mlPython)) {
  console.error(`Missing ML virtualenv python at: ${mlPython}`);
  process.exit(1);
}

const SERVICES = [
  {
    name: "ML ",
    color: "\x1b[36m", // cyan
    cmd: mlPython,
    args: ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"],
    cwd: path.join(ROOT, "ml-service"),
    shell: false,
  },
  {
    name: "API",
    color: "\x1b[32m", // green
    cmd: isWin ? "npm.cmd" : "npm",
    args: ["run", "dev"],
    cwd: path.join(ROOT, "server"),
    shell: isWin,
  },
  {
    name: "WEB",
    color: "\x1b[35m", // magenta
    cmd: isWin ? "npm.cmd" : "npm",
    args: ["run", "dev"],
    cwd: path.join(ROOT, "client"),
    shell: isWin,
  },
];

const RESET = "\x1b[0m";
const children = [];
let shuttingDown = false;

function pipeLines(stream, prefix, isErr = false) {
  let buffer = "";
  stream.on("data", (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (line.trim().length > 0) {
        const out = `${prefix} ${line}\n`;
        if (isErr) process.stderr.write(out);
        else process.stdout.write(out);
      }
    }
  });
}

function stopAll(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log("\nStopping MindMirror services...");
  for (const child of children) {
    if (!child.pid) continue;
    try {
      if (isWin) {
        spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore" });
      } else {
        child.kill("SIGTERM");
      }
    } catch {
      // Ignore already-exited processes
    }
  }
  setTimeout(() => process.exit(code), 300);
}

console.log("Starting MindMirror (ML Service :8000, Express API :5000, React App :5173)...");
console.log("Open http://127.0.0.1:5173 in your browser once ready. Press Ctrl+C to stop all.\n");

for (const svc of SERVICES) {
  const child = spawn(svc.cmd, svc.args, {
    cwd: svc.cwd,
    shell: svc.shell,
    stdio: ["ignore", "pipe", "pipe"],
  });
  children.push(child);

  const prefix = `${svc.color}[${svc.name}]${RESET}`;
  pipeLines(child.stdout, prefix, false);
  pipeLines(child.stderr, prefix, true);

  child.on("exit", (code) => {
    if (!shuttingDown && code !== 0 && code !== null) {
      console.error(`${prefix} exited with code ${code}`);
      stopAll(code);
    }
  });
}

process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));
