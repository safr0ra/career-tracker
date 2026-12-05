import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "on-first-retry",
  },
  webServer: {
    command: "npx --yes serve -l 4173 .",
    port: 4173,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
  projects: [
    {
      name: "chromium",
      use: { browserName: "chromium" },
    },
    // Optional: PW_BROWSERS=all npm run test:e2e (requires playwright install firefox webkit)
    ...(process.env.PW_BROWSERS === "all"
      ? [
          { name: "firefox", use: { browserName: "firefox" } },
          { name: "webkit", use: { browserName: "webkit" } },
        ]
      : []),
  ],
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
});
