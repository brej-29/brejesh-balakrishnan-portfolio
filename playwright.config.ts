import { defineConfig } from "@playwright/test";

const url = process.env.PW_BASE_URL || "http://localhost:5178";
export default defineConfig({
  testDir: "./tests",
  testMatch: "*.spec.ts",
  fullyParallel: true,
  workers: 3,
  use: { baseURL: url, channel: process.env.PW_CHANNEL || "msedge" },
  webServer: { command: "npm run dev", url, reuseExistingServer: !process.env.CI },
});
