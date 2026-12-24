import { defineConfig } from "@playwright/test";

// Needs a local Supabase (npx supabase start), .env.local and a finished build.
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  workers: 2,
  reporter: "list",
  use: { baseURL: "http://localhost:3000", browserName: "chromium" },
  // One flow switches generation off for the whole site, so layout runs after.
  projects: [
    { name: "flows", testMatch: "flows.spec.ts" },
    { name: "layout", testMatch: "layout.spec.ts", dependencies: ["flows"] },
  ],
  webServer: [
    { command: "node tests/e2e/stub.mjs", url: "http://127.0.0.1:4010/hits", reuseExistingServer: true },
    { command: "npm run start", url: "http://localhost:3000/api/health", reuseExistingServer: true },
  ],
});
