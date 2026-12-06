import { defineConfig, devices } from "@playwright/test"

const host = "127.0.0.1"
const port = 3458
const baseUrl = `http://${host}:${port}`
const isCi = Boolean(process.env["CI"])

export default defineConfig({
  testDir: "./e2e",

  fullyParallel: true,

  forbidOnly: isCi,

  retries: isCi ? 1 : 0,

  ...(isCi ? { workers: 2 } : {}),

  timeout: 60_000,
  expect: { timeout: 10_000 },

  use: {
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "off",
    baseURL: baseUrl,
    launchOptions: {
      args: [
        "--no-proxy-server",
        `--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE ${host}`,
      ],
    },
  },

  outputDir: "test-results",

  projects: [
    {
      name: "chromium-desktop",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "chromium-mobile",
      use: { ...devices["Pixel 7"] },
    },
  ],

  webServer: {
    command: `bun run start -- --port ${port} --ip ${host}`,
    url: baseUrl,
    reuseExistingServer: !isCi,
    timeout: 120_000,
  },
})
