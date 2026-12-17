import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const beatRecording = /-[12]\.mp3$/;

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
  define: {
    __STORY_VOICE_FILES__: JSON.stringify(
      readdirSync(new URL("./public/audio/", import.meta.url)).filter(name => beatRecording.test(name)),
    ),
  },
  plugins: [react(), {
    name: "refresh-story-recordings",
    configureServer(server) {
      server.watcher.on("all", (event, path) => {
        if ((event === "add" || event === "unlink") && path.includes("/public/audio/") && beatRecording.test(path)) {
          void server.restart();
        }
      });
    },
  }],
});
