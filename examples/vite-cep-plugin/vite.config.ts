import { defineConfig } from "vite-plus";
import { cepReload } from "../../packages/vite-plugin-cep-reload/src/index.ts";

export default defineConfig({
  server: {
    cors: true,
    host: "127.0.0.1",
    port: 8088,
    strictPort: true,
  },
  plugins: [
    cepReload({
      scriptPath: "host/index.jsx",
      bootstrap: "__cepReloadBootstrap",
    }),
  ],
});
