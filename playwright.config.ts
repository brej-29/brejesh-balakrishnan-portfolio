import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  use: {
    baseURL: process.env.PW_BASE_URL || "http://127.0.0.1:5178",
    channel: process.env.PW_CHANNEL || "msedge",
    headless: true,
  },
  workers: 1,
  webServer: {
    command: "npm run dev -- --host 127.0.0.1",
    url: process.env.PW_BASE_URL || "http://127.0.0.1:5178",
    reuseExistingServer: !process.env.CI,
  },
});
