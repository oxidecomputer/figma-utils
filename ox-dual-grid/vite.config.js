const path = require("path");
import { defineConfig } from "vite";

const config = defineConfig(() => {
  return {
    build: {
      // Figma's plugin engine rejects optional catch binding (`catch {}`, ES2019)
      // and other newer syntax. Target ES2018 so esbuild always down-levels it.
      target: "es2018",
      lib: {
        entry: path.resolve(__dirname, "src/main.ts"),
        name: "OxDualGrid",
        formats: ["es"],
        fileName: () => `main.js`,
      },
    },
  };
});

export default config;
