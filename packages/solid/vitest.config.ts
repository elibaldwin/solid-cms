import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [solid({ ssr: true })],
  test: {
    pool: "threads",
    passWithNoTests: true,
    // Component tests run in a DOM against the browser build; server tests run in Node against the server build.
    projects: [
      { extends: true, test: { name: "client", environment: "jsdom", include: ["src/**/*.test.{ts,tsx}"], exclude: ["src/**/*.server.test.tsx"] } },
      { extends: true, test: { name: "server", environment: "node", include: ["src/**/*.server.test.tsx"] } },
    ],
  },
});
