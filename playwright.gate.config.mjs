// The release gate (GATE.md): both phone engines at the three phone sizes Fred named.
import { defineConfig, devices } from "@playwright/test";

const sizes = [[360, 640], [390, 844], [430, 932]];
const engines = [
  ["chromium", devices["Pixel 7"]], // Android Chrome's engine
  ["webkit", devices["iPhone 14"]], // iOS Safari's engine
];

export default defineConfig({
  testDir: "e2e",
  testMatch: "gate.spec.mjs",
  timeout: 120_000,
  retries: 0,
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:8788", trace: "off" },
  webServer: {
    command: "node scripts/serve.mjs",
    url: "http://127.0.0.1:8788",
    reuseExistingServer: true,
    env: { PORT: "8788" },
  },
  projects: engines.flatMap(([browserName, device]) =>
    sizes.map(([width, height]) => ({
      name: `${browserName}-${width}x${height}`,
      use: { ...device, browserName, viewport: { width, height } },
    })),
  ),
});
