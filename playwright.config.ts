import { defineConfig, devices } from "@playwright/test"

const PORT = 5178
const baseURL = `http://localhost:${PORT}`

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? "line" : "list",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // The dev server and the production bundle load Automerge's wasm by
  // different routes, so both are worth exercising: E2E_TARGET=preview
  // runs the suite against `vite build` output instead.
  webServer: {
    command:
      process.env.E2E_TARGET === "preview"
        ? `npx vite build && npx vite preview --port ${PORT} --strictPort`
        : `npx vite --port ${PORT} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI && process.env.E2E_TARGET !== "preview",
    timeout: 60_000,
  },
})
