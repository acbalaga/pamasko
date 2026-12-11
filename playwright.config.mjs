import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  testIgnore: "gate.spec.mjs",
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:8788", trace: "off" },
  webServer: {
    command: "node scripts/serve.mjs",
    url: "http://127.0.0.1:8788",
    reuseExistingServer: !process.env.CI,
    env: { PORT: "8788" },
  },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 780 } } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
});
