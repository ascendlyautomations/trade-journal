import { defineConfig } from "@playwright/test"

/**
 * Dev-only presentation showcase verification.
 * Requires `next dev` at PRESENTATION_E2E_BASE_URL (default http://127.0.0.1:3000).
 */
export default defineConfig({
  testDir: "e2e/presentation",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.PRESENTATION_E2E_BASE_URL ?? "http://127.0.0.1:3000",
    viewport: { width: 1280, height: 900 },
    screenshot: "only-on-failure",
    trace: "off",
  },
})