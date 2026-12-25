import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "/jg-charcuteria-3d/",
  plugins: [react()],
  // three.js is one deliberately large, lazy-loaded chunk.
  build: { sourcemap: true, chunkSizeWarningLimit: 1000 },
  test: { include: ["src/**/*.test.ts"] },
});
