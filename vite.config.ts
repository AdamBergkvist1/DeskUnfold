import { defineConfig } from "vitest/config";

// Settings recommended by Tauri: a fixed dev port and no screen clearing,
// so Tauri's own messages stay visible.
export default defineConfig({
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**"] },
  },
  build: {
    target: "es2022",
    outDir: "dist",
  },
  test: {
    include: ["src/**/*.test.ts"],
  },
});
