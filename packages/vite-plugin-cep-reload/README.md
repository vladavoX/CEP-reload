# vite-plugin-cep-reload

Dev-only Vite plugin for reloading CEP ExtendScript bundles without restarting the CEP panel window.

The goal is to make the CEP development loop tolerable: save your ExtendScript bundle, let the panel detect the change, and see updated host-side behavior without closing and reopening the extension.

## Status

This plugin has only been tested in After Effects so far.

It is intended to work for CEP hosts more generally, but I do not currently have a reliable way to verify behavior in other Adobe apps. If you test it in Premiere Pro, Photoshop, Illustrator, Media Encoder, or another CEP host, reports and PRs are useful.

## What it does

This plugin serves the current signature of a CEP ExtendScript `.jsx` file from the Vite dev server. A small client runtime inside the CEP panel polls that endpoint and, when the file changes, calls `CSInterface.evalScript(...)` with:

- `$.evalFile(bundlePath)`
- an optional bootstrap function call

This is full ExtendScript re-execution, not true module-level HMR.

When Vite serves your HTML entry, the client runtime is injected automatically during dev.

If your CEP panel loads a local `index.html` from the extension folder and only points module scripts at the Vite dev server, Vite cannot transform that HTML. In that setup, import `virtual:cep-reload/client` manually from your panel entry module.

## Scope

- Dev only
- Works with Vite panel apps, including CEP setups that use Vite+ as the local toolchain
- Does not bundle or transpile ExtendScript
- Assumes your CEP host script exists at a stable path during development
- Designed for CEP hosts in general, but currently verified only in After Effects

## Installation

```bash
npm install -D vite-plugin-cep-reload
```

## Usage

Most CEP panels that load a local extension HTML should use both steps:

1. Register the plugin in `vite.config.ts`.
2. Import `virtual:cep-reload/client` in the panel entry module that is loaded by the CEP panel.

### CEP setup

```ts
import { defineConfig } from "vite";
import { cepReload } from "vite-plugin-cep-reload";

export default defineConfig({
  plugins: [
    cepReload({
      scriptPath: "host/index.jsx",
      bootstrap: "__cepReloadBootstrap",
      pollingIntervalMs: 700,
    }),
  ],
});
```

```ts
import "virtual:cep-reload/client";
```

Add that import near the top of your panel entry file, for example `src/main.ts`.

With that setup in place, the normal loop is:

1. Save the ExtendScript output file referenced by `scriptPath`.
2. Let the CEP client notice the changed signature from the Vite dev server.
3. Re-run the host script through `CSInterface.evalScript(...)`.
4. Keep the CEP panel open while iterating.

### Why the manual import is usually required in CEP

In many CEP extensions, Adobe loads a local `index.html` from the extension folder, and that HTML points its module scripts at the Vite dev server.

In that setup:

- `vite.config.ts` is still required so the dev server can expose reload status and the virtual client module.
- `transformIndexHtml()` does not run, because Vite is not serving the panel HTML itself.
- The client must therefore be installed by importing `virtual:cep-reload/client` manually from your panel entry.

### Config-only setup

If your app uses a normal Vite-served HTML entry, the plugin can inject the client automatically and the manual import is optional.

Do not rely on config-only setup when Adobe is loading the panel's local extension HTML. In that CEP mode, the manual `virtual:cep-reload/client` import is required because Vite never gets a chance to transform the HTML file that the host opens.

## Options

```ts
type CepReloadOptions = {
  scriptPath: string;
  bootstrap?: string | false;
  pollingIntervalMs?: number;
  log?: boolean;
};
```

- `scriptPath`: absolute or Vite-root-relative path to the built ExtendScript `.jsx` file that should be reloaded.
- `bootstrap`: optional global function reference to call after `$.evalFile(...)`, for example `__cepReloadBootstrap` or `MyNamespace.bootstrap`.
- `pollingIntervalMs`: how often the CEP panel checks for a changed host script signature. Default is `700`.
- `log`: enable or disable plugin/client logging. Default is `true`.

## How reload works

When the CEP client sees a changed file signature from the dev server, it runs an ExtendScript payload equivalent to:

```js
(function () {
  try {
    $.evalFile("/absolute/path/to/host.jsx");
    if (typeof __cepReloadBootstrap === "function") {
      __cepReloadBootstrap();
    }
    return "CEP_RELOAD_OK";
  } catch (error) {
    return "CEP_RELOAD_ERROR:" + String(error);
  }
})();
```

## Important note about bootstrap

`bootstrap` is optional. Users do not need to wrap all of their functions with it.

Reload always starts with `$.evalFile(...)`, so top-level code in the host script runs again automatically. Use `bootstrap` only when you want one explicit, idempotent re-entry function after evaluation, such as re-registering handlers, menus, or startup state.

Your bootstrap function should be idempotent. Reloading ExtendScript can otherwise stack side effects such as duplicate menu registrations, event listeners, or global state initialization.

Example:

```js
if (!$.global.__MY_CEP_EXTENSION__) {
  $.global.__MY_CEP_EXTENSION__ = {};
}

function __cepReloadBootstrap() {
  // Re-register handlers safely.
}
```

## Limitations

- Automatic HTML injection only works when Vite serves the HTML entry.
- CEP extensions that load a local `index.html` still need `import "virtual:cep-reload/client"` in the panel entry.
- Only one ExtendScript output file is supported in `0.1.0`.
- This package does not manage production CEP builds or manifest installation.
- Polling is intentionally simple and favors dev reliability over instant sub-100ms response time.
- Behavior outside After Effects is not yet well validated.
