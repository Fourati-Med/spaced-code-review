import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4179";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.pw.ts",
  use: { baseURL, browserName: "chromium" },
  webServer: {
    command: "node ../backend/dist/server.js",
    env: { PORT: "4179" },
    url: baseURL,
    reuseExistingServer: false,
  },
});
