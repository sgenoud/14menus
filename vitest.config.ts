import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    // The document URL and relay settings live in `window.location` and
    // `localStorage`, so the model needs a DOM to be tested against.
    environment: "jsdom",
  },
})
