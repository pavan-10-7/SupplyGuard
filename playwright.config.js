import { defineConfig, devices } from "@playwright/test";

const PORT = 4610;

export default defineConfig({
  testDir: "e2e",
  forbidOnly: Boolean(process.env.CI),
  // Tests share one history folder, so they run in order.
  workers: 1,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    // Set PLAYWRIGHT_CHANNEL=chrome to use an installed Chrome instead of downloading a browser.
    channel: process.env.PLAYWRIGHT_CHANNEL,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], channel: process.env.PLAYWRIGHT_CHANNEL } }],
  webServer: { command: "node e2e/server.js", port: PORT, env: { PORT: String(PORT) }, reuseExistingServer: false },
});
