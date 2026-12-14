import assert from "node:assert/strict";
import test from "node:test";
import { AccountType, Direction, ImportStatus, TransactionType } from "@prisma/client";
import { accountTypeLabel, directionLabel, importStatusLabel, transactionTypeLabel } from "@/lib/content/pt-BR/finance";
import { formatDateBR } from "@/lib/finance/dates";

test("PT-BR labels translate account, transaction, direction and import enums", () => {
  assert.equal(accountTypeLabel(AccountType.CHECKING), "Conta corrente");
  assert.equal(transactionTypeLabel(TransactionType.EXPENSE), "Despesa");
  assert.equal(directionLabel(Direction.OUT), "Saída");
  assert.equal(importStatusLabel(ImportStatus.REVIEWING), "Em revisão");
});

test("PT-BR date formatter always uses the Brazilian numeric format", () => {
  assert.equal(formatDateBR(new Date("2026-07-04T12:00:00.000Z")), "04/07/2026");
});
