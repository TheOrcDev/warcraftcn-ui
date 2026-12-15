import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3479";
export default defineConfig({
  testMatch: "**/*.spec.ts",
  testDir: "./tests/visual",
  outputDir: "./coverage/visual",
  snapshotPathTemplate: "coverage/expected/{arg}/{projectName}{ext}",
  updateSnapshots: "none",
  forbidOnly: true,
  fullyParallel: true,
  workers: 4,
  reporter: "dot",
  expect: {
    toHaveScreenshot: {
      animations: "disabled",
      // Ignore one-level RGB rounding in Chromium. Any pixel over this still fails.
      threshold: 0.005,
      maxDiffPixels: 0,
    },
  },
  use: {
    baseURL,
    deviceScaleFactor: 1,
    contextOptions: { reducedMotion: "reduce" },
    timezoneId: "UTC",
    locale: "en-US",
  },
  projects: [360, 1440].flatMap((width) =>
    (["dark", "light"] as const).map((colorScheme) => ({
      name: `${width}-${colorScheme}`,
      use: { colorScheme, viewport: { width, height: 800 } },
    }))
  ),
  webServer: {
    command: "node_modules/.bin/next start -H 127.0.0.1 -p 3479",
    url: `${baseURL}/preview/button`,
  },
});
