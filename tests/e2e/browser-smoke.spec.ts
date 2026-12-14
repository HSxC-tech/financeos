import { expect, test } from "@playwright/test";

test("browser test runner renders a deterministic FinanceOS smoke page", async ({ page }) => {
  await page.setContent(`
    <main>
      <h1>FinanceOS</h1>
      <button aria-label="Confirmar importacao">Confirmar</button>
    </main>
  `);

  await expect(page.getByRole("heading", { name: "FinanceOS" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirmar importacao" })).toBeVisible();
});
