const path = require("path");
import { defineConfig } from "vite";

const config = defineConfig(({ mode }) => {
  return {
    build: {
      lib: {
        entry: path.resolve("/src/main.ts"),
        name: "OxideContentGenerator",
        formats: ["es"],
        fileName: (format) => `main.js`,
      },
    },
  };
});

export default config;
