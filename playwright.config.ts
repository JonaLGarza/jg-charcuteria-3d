import { defineConfig, devices } from "@playwright/test";

/** Runs against the production build. Run `yarn build` first. */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  // One at a time in CI: software WebGL already uses every core.
  workers: process.env.CI ? 1 : 2,
  timeout: 45_000,
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: { baseURL: "http://localhost:4175/jg-charcuteria-3d/", trace: "retain-on-failure",
    // CHROMIUM_PATH points at an already installed browser. Software WebGL makes the 3D scene render on machines without a GPU.
    launchOptions: { executablePath: process.env.CHROMIUM_PATH, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] },
  },
  webServer: {
    command: "yarn preview --strictPort",
    url: "http://localhost:4175/jg-charcuteria-3d/",
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"], deviceScaleFactor: 1 } },
  ],
});
