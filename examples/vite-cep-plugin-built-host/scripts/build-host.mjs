import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import ts from "typescript";

const rootDir = process.cwd();
const sourcePath = path.join(rootDir, "src/host/index.ts");
const outputPath = path.join(rootDir, "dist/host/index.jsx");

async function buildHost() {
  const source = await readFile(sourcePath, "utf8");
  const result = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.None,
      target: ts.ScriptTarget.ES5,
      removeComments: false,
    },
    fileName: sourcePath,
  });

  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, result.outputText, "utf8");

  const diagnostics = ts.formatDiagnosticsWithColorAndContext(result.diagnostics ?? [], {
    getCanonicalFileName(fileName) {
      return fileName;
    },
    getCurrentDirectory() {
      return rootDir;
    },
    getNewLine() {
      return "\n";
    },
  });

  if (diagnostics) {
    process.stderr.write(diagnostics);
  }

  const status = new Date().toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  console.info(`[host-build] wrote ${path.relative(rootDir, outputPath)} at ${status}`);
}

buildHost().catch((error) => {
  console.error("[host-build] failed:", error);
  process.exitCode = 1;
});
