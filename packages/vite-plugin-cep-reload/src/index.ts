import { promises as fs } from "node:fs";
import path from "node:path";
import type { IndexHtmlTransformResult, Plugin, ResolvedConfig } from "vite";

const PLUGIN_NAME = "vite-plugin-cep-reload";
const STATUS_PATH = "/__cep_reload__";
const VIRTUAL_CLIENT_ID = "virtual:cep-reload/client";
const RESOLVED_VIRTUAL_CLIENT_ID = `\0${VIRTUAL_CLIENT_ID}`;
const DEFAULT_POLLING_INTERVAL_MS = 700;
const RELOAD_OK = "CEP_RELOAD_OK";
const RELOAD_ERROR = "CEP_RELOAD_ERROR:";
const BOOTSTRAP_REFERENCE_PATTERN = /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/;

export type CepReloadOptions = {
  scriptPath: string;
  bootstrap?: string | false | undefined;
  pollingIntervalMs?: number | undefined;
  log?: boolean | undefined;
};

type ResolvedCepReloadOptions = {
  scriptPath: string;
  bootstrap?: string | undefined;
  pollingIntervalMs: number;
  log: boolean;
};

export function cepReload(options: CepReloadOptions): Plugin {
  let config: ResolvedConfig | undefined;
  let resolvedOptions: ResolvedCepReloadOptions | undefined;

  return {
    name: PLUGIN_NAME,
    apply: "serve",
    enforce: "post",
    configResolved(resolvedConfig) {
      config = resolvedConfig;
      resolvedOptions = resolveOptions(options, resolvedConfig.root);
    },
    resolveId(id) {
      if (id === VIRTUAL_CLIENT_ID) {
        return RESOLVED_VIRTUAL_CLIENT_ID;
      }

      return undefined;
    },
    load(id) {
      if (id !== RESOLVED_VIRTUAL_CLIENT_ID || !resolvedOptions) {
        return undefined;
      }

      return createClientModule(resolvedOptions.log);
    },
    transformIndexHtml() {
      if (!resolvedOptions) {
        return undefined;
      }

      return createHtmlInjection();
    },
    configureServer(server) {
      if (!config || !resolvedOptions) {
        throw new Error(
          `[${PLUGIN_NAME}] Plugin options were not resolved before dev server setup.`,
        );
      }

      const activeOptions = resolvedOptions;

      if (activeOptions.log) {
        server.config.logger.info(
          `[cep-reload] Serving CEP reload status for ${activeOptions.scriptPath} at ${STATUS_PATH}`,
        );
      }

      // Non-blocking startup check: warn if the watched file doesn't exist yet.
      // Does not throw — in the built-host workflow the file may not exist until
      // the first build completes.
      getFileSignature(activeOptions.scriptPath)
        .then((signature) => {
          if (signature === null) {
            server.config.logger.warn(
              `[cep-reload] scriptPath does not exist: ${activeOptions.scriptPath}`,
            );
          }
        })
        .catch((error: unknown) => {
          server.config.logger.warn(
            `[cep-reload] Could not read scriptPath: ${error instanceof Error ? error.message : String(error)}`,
          );
        });

      server.middlewares.use(STATUS_PATH, async (_request, response) => {
        try {
          const signature = await getFileSignature(activeOptions.scriptPath);
          const payload = {
            bootstrap: activeOptions.bootstrap,
            pollingIntervalMs: activeOptions.pollingIntervalMs,
            scriptPath: activeOptions.scriptPath,
            signature: signature ? `${signature.mtimeMs}:${signature.size}` : null,
          };

          response.statusCode = 200;
          response.setHeader("Content-Type", "application/json");
          response.setHeader("Cache-Control", "no-store");
          response.end(JSON.stringify(payload));
        } catch (error) {
          response.statusCode = 500;
          response.setHeader("Content-Type", "application/json");
          response.setHeader("Cache-Control", "no-store");
          response.end(
            JSON.stringify({
              error: error instanceof Error ? error.message : String(error),
            }),
          );
        }
      });

      return undefined;
    },
  };
}

export function resolveOptions(options: CepReloadOptions, root: string): ResolvedCepReloadOptions {
  if (!options.scriptPath.trim()) {
    throw new Error(`[${PLUGIN_NAME}] "scriptPath" must not be empty.`);
  }

  return {
    scriptPath: path.resolve(root, options.scriptPath),
    bootstrap: resolveBootstrap(options.bootstrap),
    pollingIntervalMs: Math.max(100, options.pollingIntervalMs ?? DEFAULT_POLLING_INTERVAL_MS),
    log: options.log ?? true,
  };
}

export function createHtmlInjection(): IndexHtmlTransformResult {
  return [
    {
      tag: "script",
      attrs: {
        type: "module",
        src: `/@id/${VIRTUAL_CLIENT_ID}`,
      },
      injectTo: "head",
    },
  ];
}

export function createClientModule(log: boolean): string {
  return `
const STATUS_PATH = ${JSON.stringify(STATUS_PATH)};
const RELOAD_OK = ${JSON.stringify(RELOAD_OK)};
const RELOAD_ERROR = ${JSON.stringify(RELOAD_ERROR)};
const SHOULD_LOG = ${JSON.stringify(log)};
const STATUS_URL = new URL(STATUS_PATH, import.meta.url).href;
const buildEvalScript = ${createReloadScript.toString()};
const CLIENT_STATE_KEY = "__CEP_RELOAD_CLIENT_STATE__";
const clientState = globalThis[CLIENT_STATE_KEY] ??= {
  lastSignature: undefined,
  pollingIntervalMs: ${JSON.stringify(DEFAULT_POLLING_INTERVAL_MS)},
  pollTimer: null,
};

function logInfo(message, ...args) {
  if (SHOULD_LOG) {
    console.info("[cep-reload]", message, ...args);
  }
}

function logWarn(message, ...args) {
  if (!SHOULD_LOG) return;
  console.warn("[cep-reload]", message, ...args);
}

function runCepReload(payload) {
  logInfo("Received reload event:", payload);

  if (!globalThis.window || !window.__adobe_cep__) {
    logInfo("Ignoring reload event outside a CEP host.");
    return;
  }

  const CSInterfaceCtor = globalThis.CSInterface;
  if (!CSInterfaceCtor) {
    logWarn("CSInterface is not available on the window.");
    return;
  }

  const csInterface = new CSInterfaceCtor();
  const evalScript = buildEvalScript(payload.scriptPath, payload.bootstrap);

  csInterface.evalScript(evalScript, (result) => {
    if (result && result.startsWith(RELOAD_ERROR)) {
      logWarn("ExtendScript reload failed:", result.slice(RELOAD_ERROR.length));
      return;
    }

    logInfo("ExtendScript reloaded:", payload.scriptPath);
  });
}

async function pollCepReload() {
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(STATUS_URL, {
      cache: "no-store",
      headers: {
        accept: "application/json",
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      logWarn("Status request failed:", response.status);
      return;
    }

    const payload = await response.json();
    if (!payload || typeof payload !== "object") {
      return;
    }

    if (
      typeof payload.pollingIntervalMs !== "number" ||
      payload.pollingIntervalMs <= 0 ||
      typeof payload.scriptPath !== "string" ||
      !payload.scriptPath ||
      (payload.signature !== null && typeof payload.signature !== "string")
    ) {
      logWarn("Received malformed payload from status endpoint:", payload);
      return;
    }

    if (
      typeof payload.pollingIntervalMs === "number" &&
      payload.pollingIntervalMs !== clientState.pollingIntervalMs
    ) {
      clientState.pollingIntervalMs = payload.pollingIntervalMs;
      startPolling();
    }

    if (!payload.signature) {
      clientState.lastSignature = null;
      return;
    }

    if (clientState.lastSignature === undefined) {
      clientState.lastSignature = payload.signature;
      return;
    }

    if (payload.signature !== clientState.lastSignature) {
      clientState.lastSignature = payload.signature;
      runCepReload(payload);
    }
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      logWarn("Status request timed out.");
    } else {
      logWarn("Status polling failed:", error);
    }
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}

function startPolling() {
  if (clientState.pollTimer) {
    clearInterval(clientState.pollTimer);
  }

  clientState.pollTimer = globalThis.setInterval(pollCepReload, clientState.pollingIntervalMs);
}

if (clientState.pollTimer) {
  logInfo("CEP reload client already installed.");
} else {
  pollCepReload();
  startPolling();
  logInfo("CEP reload client connected.");
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    if (clientState.pollTimer) {
      clearInterval(clientState.pollTimer);
      clientState.pollTimer = null;
    }
  });
}
`;
}

export function createReloadScript(scriptPath: string, bootstrap?: string): string {
  const scriptLiteral = JSON.stringify(scriptPath);
  const bootstrapCheck = bootstrap
    ? `if (typeof ${bootstrap} === "function") { ${bootstrap}(); }`
    : "";

  return `(function () {try {$.evalFile(${scriptLiteral});${bootstrapCheck}return "${RELOAD_OK}";} catch (error) {return "${RELOAD_ERROR}" + (error && error.toString ? error.toString() : String(error));}}())`;
}

export async function getFileSignature(
  filePath: string,
): Promise<{ mtimeMs: number; size: number } | null> {
  try {
    const stats = await fs.stat(filePath);
    return {
      mtimeMs: stats.mtimeMs,
      size: stats.size,
    };
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") {
      return null;
    }

    throw error;
  }
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return typeof error === "object" && error !== null && "code" in error;
}

function resolveBootstrap(bootstrap: string | false | undefined): string | undefined {
  if (bootstrap === false || bootstrap === undefined) {
    return undefined;
  }

  const normalizedBootstrap = bootstrap.trim();
  if (!normalizedBootstrap) {
    throw new Error(`[${PLUGIN_NAME}] "bootstrap" must not be empty when provided.`);
  }

  if (!BOOTSTRAP_REFERENCE_PATTERN.test(normalizedBootstrap)) {
    throw new Error(
      `[${PLUGIN_NAME}] "bootstrap" must be a global function reference like "__cepReloadBootstrap" or "MyNamespace.bootstrap".`,
    );
  }

  return normalizedBootstrap;
}
