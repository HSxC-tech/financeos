import { randomUUID } from "node:crypto";
import { Direction, PrismaClient, TransactionType } from "@prisma/client";
import { expect, test } from "@playwright/test";
import { normalizeDescription } from "@/lib/finance/normalizer";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";
const userId = "e2e-user";
const prisma = new PrismaClient();
const suffix = randomUUID();
const description = `SPEC TXN 002 ${suffix}`;
let transactionId = "";

test.afterAll(async () => {
  if (transactionId) await prisma.transaction.delete({ where: { id: transactionId } }).catch(() => undefined);
  await prisma.$disconnect();
});

test("keeps reviewed description, notes, and original statement context visible", async ({ page }) => {
  const account = await prisma.account.findFirstOrThrow({ where: { userId, deletedAt: null, isActive: true }, orderBy: { name: "asc" } });
  const now = new Date();
  const transaction = await prisma.transaction.create({ data: {
    userId, accountId: account.id, type: TransactionType.EXPENSE, direction: Direction.OUT,
    amount: 42.9, date: now, competenceMonth: now.toISOString().slice(0, 7),
    description, displayDescription: `${description} revisada`, history: "Histórico revisado", notes: "Observação do usuário",
    rawDescription: "DESCRIÇÃO ORIGINAL DO EXTRATO", rawHistory: "HISTÓRICO ORIGINAL DO EXTRATO",
    normalizedDescription: normalizeDescription(description), source: "e2e-description-notes",
  } });
  transactionId = transaction.id;

  await page.goto(`${appUrl}/transactions?q=${encodeURIComponent(description)}`);
  const row = page.getByRole("row").filter({ hasText: `${description} revisada` });
  await expect(row).toContainText("Histórico revisado");
  await expect(row).toContainText("Observação: Observação do usuário");
  await row.getByText("Ver dados originais do extrato").click();
  await expect(row).toContainText("DESCRIÇÃO ORIGINAL DO EXTRATO");
  await expect(row).toContainText("HISTÓRICO ORIGINAL DO EXTRATO");
});
