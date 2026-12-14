import { defineConfig, devices } from "@playwright/test";

const db = new URL(process.env.DATABASE_URL || "file:///");
if (!["127.0.0.1", "localhost"].includes(db.hostname) || db.pathname !== "/financeos_test" ||
    db.port !== (process.env.LOCAL_POSTGRES_PORT || "55432")) {
  throw new Error("Playwright requires a local financeos_test database");
}
const port = process.env.E2E_PORT || "3001";
process.env.E2E_BASE_URL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 45_000,
  expect: {
    timeout: 12_000,
  },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report", open: "never" }],
  ],
  globalSetup: "./tests/e2e/global-setup.ts",
  globalTeardown: "./tests/e2e/global-teardown.ts",
  use: {
    baseURL: process.env.E2E_BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    ...devices["Desktop Chrome"],
  },
  webServer: {
    command: "node node_modules/next/dist/bin/next dev -H 127.0.0.1",
    env: { ...process.env, DEV_USER_ID: "e2e-user", PORT: port, NEXT_DIST_DIR: ".next-e2e" },
    url: process.env.E2E_BASE_URL,
    timeout: 45_000,
    reuseExistingServer: false,
  },
  projects: [
    {
      name: "core",
      testMatch: [
        "account-cards.spec.ts",
        "account-category-lifecycle.spec.ts",
        "account-dashboard.spec.ts",
        "account-scope-selector.spec.ts",
        "ai-deferred.spec.ts",
        "auth-boundary.spec.ts",
        "browser-smoke.spec.ts",
        "dashboard-projection-summary.spec.ts",
        "empty-states.spec.ts",
        "month-closing.spec.ts",
        "projection.spec.ts",
        "navigation-active.spec.ts",
        "organized-pages.spec.ts",
        "page-header.spec.ts",
        "responsive-operational-pages.spec.ts",
        "transaction-description-notes.spec.ts",
        "transaction-filters-export.spec.ts",
        "transaction-form.spec.ts",
        "transaction-form-elements.spec.ts",
        "transaction-table-elements.spec.ts",
        "transfer-pairing.spec.ts",
      ],
    },
    {
      name: "analytics",
      testMatch: [
        "analytics-accounts.spec.ts",
        "analytics-dashboard.spec.ts",
        "analytics-filters.spec.ts",
        "analytics-reports.spec.ts",
        "chart-foundation.spec.ts",
      ],
    },
    {
      name: "family",
      testMatch: [
        "household-account-scope.spec.ts",
        "family-review.spec.ts",
        "expense-profile.spec.ts",
      ],
    },
    {
      name: "planning",
      testMatch: [
        "budget-goal-management.spec.ts",
        "budget-planning.spec.ts",
        "cash-forecast.spec.ts",
        "credit-card-billing.spec.ts",
        "debt-tracking.spec.ts",
        "recurrence-review.spec.ts",
      ],
    },
    {
      name: "imports",
      testMatch: [
        "import-bulk-review.spec.ts",
        "import-duplicate-decision.spec.ts",
        "import-mobile-review.spec.ts",
        "import-ofx.spec.ts",
        "import-pagination.spec.ts",
        "import-review-confirmation.spec.ts",
        "imported-transaction-lifecycle.spec.ts",
      ],
    },
    {
      name: "backup",
      testMatch: [
        "finance-backup-restore.spec.ts",
      ],
    },
  ],
});
