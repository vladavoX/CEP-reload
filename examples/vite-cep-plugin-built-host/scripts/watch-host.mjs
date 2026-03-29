import { spawn } from "node:child_process";
import { watch } from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const sourceDir = path.join(rootDir, "src/host");

let activeBuild = null;
let queuedBuild = false;

function runBuild() {
  if (activeBuild) {
    queuedBuild = true;
    return;
  }

  activeBuild = spawn(process.execPath, ["scripts/build-host.mjs"], {
    cwd: rootDir,
    stdio: "inherit",
  });

  activeBuild.on("exit", () => {
    activeBuild = null;

    if (queuedBuild) {
      queuedBuild = false;
      runBuild();
    }
  });
}

runBuild();

watch(sourceDir, { persistent: true }, (_eventType, fileName) => {
  if (!fileName || !fileName.endsWith(".ts")) {
    return;
  }

  console.info(`[host-watch] change detected in src/host/${fileName}`);
  runBuild();
});

console.info("[host-watch] watching src/host for changes");
