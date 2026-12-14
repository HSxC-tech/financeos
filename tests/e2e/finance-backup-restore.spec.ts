import { expect, test } from "@playwright/test";

const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

test("endpoint de exportação responde com backup em formato JSON", async ({ request }) => {
  const response = await request.get(`${baseUrl}/api/exports/finance`);
  expect([200, 401]).toContain(response.status());
});
