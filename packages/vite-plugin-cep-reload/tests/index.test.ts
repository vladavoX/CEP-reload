import path from "node:path";
import { promises as fs } from "node:fs";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import {
  cepReload,
  createClientModule,
  createHtmlInjection,
  createReloadScript,
  resolveOptions,
} from "../src/index.ts";

vi.mock("node:fs", () => ({
  promises: {
    stat: vi.fn(),
  },
}));

describe("cepReload", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });
  test("builds an ExtendScript reload snippet with an optional bootstrap", () => {
    const snippet = createReloadScript("C:\\Users\\vox\\plugin\\host.jsx", "__cepReloadBootstrap");

    expect(snippet).toContain('$.evalFile("C:\\\\Users\\\\vox\\\\plugin\\\\host.jsx")');
    expect(snippet).toContain('typeof __cepReloadBootstrap === "function"');
    expect(snippet).toContain('return "CEP_RELOAD_OK"');
  });

  test("resolves relative options against the Vite root", () => {
    const resolved = resolveOptions(
      {
        scriptPath: "host/index.jsx",
        bootstrap: "__cepReloadBootstrap",
        pollingIntervalMs: 900,
      },
      "/workspace/panel",
    );

    expect(resolved.scriptPath).toBe(path.resolve("/workspace/panel", "host/index.jsx"));
    expect(resolved.bootstrap).toBe("__cepReloadBootstrap");
    expect(resolved.pollingIntervalMs).toBe(900);
  });

  test("accepts dotted bootstrap references", () => {
    const resolved = resolveOptions(
      {
        scriptPath: "host/index.jsx",
        bootstrap: "MyNamespace.bootstrap",
      },
      "/workspace/panel",
    );

    expect(resolved.bootstrap).toBe("MyNamespace.bootstrap");
  });

  test("rejects empty bootstrap values and clamps the polling interval", () => {
    expect(() =>
      resolveOptions(
        {
          scriptPath: "host/index.jsx",
          bootstrap: "   ",
        },
        "/workspace/panel",
      ),
    ).toThrow('"bootstrap" must not be empty');

    const resolved = resolveOptions(
      {
        scriptPath: "host/index.jsx",
        pollingIntervalMs: 10,
      },
      "/workspace/panel",
    );

    expect(resolved.pollingIntervalMs).toBe(100);
  });

  test("injects the virtual client into dev HTML", () => {
    expect(createHtmlInjection()).toEqual([
      {
        tag: "script",
        attrs: {
          type: "module",
          src: "/@id/virtual:cep-reload/client",
        },
        injectTo: "head",
      },
    ]);
  });

  test("creates a client module that polls CEP reload status and listens for HMR", () => {
    const clientModule = createClientModule(true);

    expect(clientModule).toContain("STATUS_URL");
    expect(clientModule).toContain('const CLIENT_STATE_KEY = "__CEP_RELOAD_CLIENT_STATE__"');
    expect(clientModule).toContain("clientState.lastSignature === undefined");
    expect(clientModule).toContain("clientState.lastSignature = null;");
    expect(clientModule).toContain('logInfo("CEP reload client already installed.")');
    expect(clientModule).toContain("pollCepReload");
    expect(clientModule).toContain("window.__adobe_cep__");
    expect(clientModule).toContain("new CSInterfaceCtor()");
    expect(clientModule).toContain(`const buildEvalScript = ${createReloadScript.toString()}`);
  });

  test("rejects an invalid bootstrap expression", () => {
    expect(() =>
      resolveOptions(
        {
          scriptPath: "host/index.jsx",
          bootstrap: "__cepReloadBootstrap()",
        },
        "/workspace/panel",
      ),
    ).toThrow('"bootstrap" must be a global function reference');
  });

  test("client module aborts fetch after 5 seconds", () => {
    const clientModule = createClientModule(true);
    expect(clientModule).toContain("new AbortController()");
    expect(clientModule).toContain("controller.abort()");
    expect(clientModule).toContain("signal: controller.signal");
    expect(clientModule).toContain("5000");
    expect(clientModule).toContain("globalThis.clearTimeout(timeoutId)");
    expect(clientModule).toContain('"AbortError"');
  });

  test("logWarn respects the log:false flag", () => {
    const clientModule = createClientModule(false);
    // logWarn must have the same SHOULD_LOG guard as logInfo
    expect(clientModule).toContain(
      "function logWarn(message, ...args) {\n  if (!SHOULD_LOG) return;",
    );
  });

  test("client module validates required fields in status response", () => {
    const clientModule = createClientModule(true);
    // Must check pollingIntervalMs is a positive number
    expect(clientModule).toContain('typeof payload.pollingIntervalMs !== "number"');
    expect(clientModule).toContain("payload.pollingIntervalMs <= 0");
    // Must check scriptPath is a non-empty string
    expect(clientModule).toContain('typeof payload.scriptPath !== "string"');
    expect(clientModule).toContain("!payload.scriptPath");
    // Must check signature is string or null
    expect(clientModule).toContain('typeof payload.signature !== "string"');
    // Must warn and bail on invalid payload
    expect(clientModule).toContain('"Received malformed payload from status endpoint:"');
  });

  test("exposes a dev-only plugin with virtual client hooks", () => {
    const plugin = cepReload({
      scriptPath: "host/index.jsx",
    });

    expect(plugin.name).toBe("vite-plugin-cep-reload");
    expect(plugin.apply).toBe("serve");
    expect(plugin.enforce).toBe("post");
    expect(plugin.resolveId).toBeTruthy();
    expect(plugin.transformIndexHtml).toBeTruthy();
    expect(plugin.configureServer).toBeTruthy();
  });

  test("warns at startup when scriptPath does not exist", async () => {
    vi.mocked(fs.stat).mockRejectedValue(
      Object.assign(new Error("ENOENT: no such file or directory"), { code: "ENOENT" }),
    );

    const plugin = cepReload({ scriptPath: "host/index.jsx" });
    const warnSpy = vi.fn();
    const mockServer = {
      config: { logger: { info: vi.fn(), warn: warnSpy } },
      middlewares: { use: vi.fn() },
    };

    (plugin.configResolved as any)({ root: "/workspace" } as any);
    (plugin.configureServer as any)(mockServer);

    // Flush the async startup check
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("scriptPath does not exist"));
  });

  test("does not warn at startup when scriptPath exists", async () => {
    vi.mocked(fs.stat).mockResolvedValue({ mtimeMs: 1000, size: 512 } as any);

    const plugin = cepReload({ scriptPath: "host/index.jsx" });
    const warnSpy = vi.fn();
    const mockServer = {
      config: { logger: { info: vi.fn(), warn: warnSpy } },
      middlewares: { use: vi.fn() },
    };

    (plugin.configResolved as any)({ root: "/workspace" } as any);
    (plugin.configureServer as any)(mockServer);

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(warnSpy).not.toHaveBeenCalledWith(expect.stringContaining("scriptPath does not exist"));
  });

  test("warns at startup when scriptPath cannot be read", async () => {
    vi.mocked(fs.stat).mockRejectedValue(new Error("EACCES: permission denied"));

    const plugin = cepReload({ scriptPath: "host/index.jsx" });
    const warnSpy = vi.fn();
    const mockServer = {
      config: { logger: { info: vi.fn(), warn: warnSpy } },
      middlewares: { use: vi.fn() },
    };

    (plugin.configResolved as any)({ root: "/workspace" } as any);
    (plugin.configureServer as any)(mockServer);

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("Could not read scriptPath"));
  });
});
