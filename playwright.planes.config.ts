import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

export default defineConfig({
  ...base,
  fullyParallel: false,
  workers: 2,
  testMatch: ["**/human.spec.ts", "**/motion.ts"],
  projects: (["chromium", "firefox", "webkit"] as const).flatMap(
    (browserName) =>
      [1, 2].map((deviceScaleFactor) => ({
        name: `${browserName}-${deviceScaleFactor}x`,
        use: {
          browserName,
          deviceScaleFactor,
          viewport: { width: 1650, height: 962 },
        },
      }))
  ),
});
