import { spawn } from "node:child_process";

const rootDir = process.cwd();
const children = [];

function startCommand(command, args, label) {
  const child = spawn(command, args, {
    cwd: rootDir,
    stdio: "inherit",
  });

  child.on("exit", (code, signal) => {
    if (signal) {
      console.info(`[dev] ${label} exited with signal ${signal}`);
    } else if (code && code !== 0) {
      console.error(`[dev] ${label} exited with code ${code}`);
      shutdown(code);
    }
  });

  children.push(child);
}

function shutdown(exitCode = 0) {
  for (const child of children) {
    if (!child.killed) {
      child.kill("SIGTERM");
    }
  }

  process.exit(exitCode);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

startCommand(process.execPath, ["scripts/watch-host.mjs"], "host watcher");
startCommand("vp", ["dev"], "panel dev server");
