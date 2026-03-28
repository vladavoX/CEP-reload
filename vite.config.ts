import { defineConfig } from "vite-plus";

export default defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  fmt: { ignorePatterns: ["examples/vite-cep-plugin/js/**"] },
  lint: {
    options: { typeAware: true, typeCheck: true },
    ignorePatterns: ["examples/vite-cep-plugin/js/**"],
  },
});
