import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 3200);
const data = `.data/e2e-${port}`;

/** Runs against a production build (`npm run build` first) and a throwaway database. */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 3,
  timeout: 90_000,
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
  webServer: {
    command: `rm -rf ${data} && next start -p ${port}`,
    url: `http://localhost:${port}/icon.svg`,
    env: {
      PGLITE_DIR: data,
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "",
      ADMIN_EMAIL: "admin@example.com",
      ADMIN_PASSWORD: "test-admin-pass",
    },
  },
});
