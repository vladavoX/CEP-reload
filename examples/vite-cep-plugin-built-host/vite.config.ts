import { defineConfig } from "vite-plus";
import { cepReload } from "../../packages/vite-plugin-cep-reload/src/index.ts";

export default defineConfig({
  build: {
    outDir: "dist/panel",
  },
  server: {
    cors: true,
    host: "127.0.0.1",
    port: 8089,
    strictPort: true,
  },
  plugins: [
    cepReload({
      scriptPath: "dist/host/index.jsx",
      bootstrap: "$.global.__cepReloadBootstrap",
    }),
  ],
});
