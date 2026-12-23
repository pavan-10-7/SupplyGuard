import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vitest/config";

const API_URL = process.env.SUPPLYGUARD_API_URL ?? "http://127.0.0.1:4600";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Other local pages must not reach the API through this server. The original Host header
  // is kept because the API compares it with the page's origin.
  server: { cors: false, proxy: { "/api": { target: API_URL, changeOrigin: false } } },
  test: { environment: "jsdom", globals: true, setupFiles: "./test/setup.js" },
});
