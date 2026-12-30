import { defineConfig, devices } from "@playwright/test";
import { stack } from "./tests/helpers/supabase";

const port = Number(process.env.E2E_PORT ?? 3000);
const site = `http://localhost:${port}`;
const local = stack();

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: { baseURL: site, locale: "ko-KR", timezoneId: "Asia/Seoul" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `npm run start -- -p ${port}`,
    url: `${site}/login`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      SITE_URL: site,
      SUPABASE_URL: local.url,
      SUPABASE_PUBLISHABLE_KEY: local.publishable,
      SUPABASE_SECRET_KEY: local.secret,
      GOOGLE_MAPS_SERVER_KEY: "",
      GOOGLE_MAPS_BROWSER_KEY: "",
    },
  },
});
