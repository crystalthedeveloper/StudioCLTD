import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // Bundle the same Three.js revision from its modules so Rollup can separate
  // the shader sources from the renderer and the story-specific stage.
  resolve: {
    alias: [{ find: /^three$/, replacement: fileURLToPath(new URL("./node_modules/three/src/Three.js", import.meta.url)) }],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/three/src/renderers/shaders/") && id.endsWith(".glsl.js")) return "three-shaders";
          if (id.includes("/three/src/math/") || id.endsWith("/three/src/constants.js")) return "three-math";
          if (id.includes("/three/src/")) return "three-engine";
        },
      },
    },
  },
  plugins: [react()],
});
