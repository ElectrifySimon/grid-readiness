import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { resolve } from "node:path";

export default defineConfig({
  plugins: [react(), tailwind()],
  define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
  build: {
    outDir: "../assets",
    emptyOutDir: false,
    cssCodeSplit: false,
    lib: {
      entry: resolve(__dirname, "src/main.jsx"),
      formats: ["iife"],
      name: "GridRulesUI",
      fileName: () => "ui.js"
    },
    rollupOptions: { output: { assetFileNames: "ui.[ext]" } }
  }
});
