# vite-cep-plugin-built-host

Example CEP panel showing the generated-host workflow for `vite-plugin-cep-reload`.

This example keeps the panel app and the host script as separate development steps:

- panel UI runs through Vite
- host code is authored in `src/host/index.ts`
- a small watcher rebuilds that file into `dist/host/index.jsx`
- `vite-plugin-cep-reload` watches the generated `.jsx` output and re-runs it in the CEP host

## Files

- [`src/main.ts`](/Users/vox/Desktop/vlada/CEP-reload/examples/vite-cep-plugin-built-host/src/main.ts): panel entry that imports `virtual:cep-reload/client`
- [`src/host/index.ts`](/Users/vox/Desktop/vlada/CEP-reload/examples/vite-cep-plugin-built-host/src/host/index.ts): host-side source file
- [`dist/host/index.jsx`](/Users/vox/Desktop/vlada/CEP-reload/examples/vite-cep-plugin-built-host/dist/host/index.jsx): generated ExtendScript bundle watched by the plugin
- [`vite.config.ts`](/Users/vox/Desktop/vlada/CEP-reload/examples/vite-cep-plugin-built-host/vite.config.ts): plugin config pointing `scriptPath` at `dist/host/index.jsx`
- [`scripts/watch-host.mjs`](/Users/vox/Desktop/vlada/CEP-reload/examples/vite-cep-plugin-built-host/scripts/watch-host.mjs): rebuild watcher for host source changes

## Run

From this folder:

```bash
vp run dev
```

That starts both:

- the host watcher that rebuilds `dist/host/index.jsx`
- the Vite dev server for the panel

## Test flow

1. Start `vp run dev`.
2. Load the extension panel inside a CEP host.
3. Edit [`src/host/index.ts`](/Users/vox/Desktop/vlada/CEP-reload/examples/vite-cep-plugin-built-host/src/host/index.ts).
4. Let the watcher rewrite `dist/host/index.jsx`.
5. Watch the panel console for `[cep-reload]` messages and host-side logs.

## Why this example exists

This example covers the case where your real CEP project does not edit `host/index.jsx` directly. Instead, you keep a stable generated ExtendScript bundle on disk and point `scriptPath` at that output file.
