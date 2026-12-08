import { defineConfig } from "@playwright/test";

/** Chromium by default locally; CI and PW_BROWSERS=all run Chromium + Firefox + WebKit. */
const multiBrowser = Boolean(process.env.CI) || process.env.PW_BROWSERS === "all";

const projects = [
  {
    name: "chromium",
    use: { browserName: "chromium" },
  },
];

if (multiBrowser) {
  projects.push(
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
  );
}

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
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
  projects,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
});
