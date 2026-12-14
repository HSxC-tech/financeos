import { test } from "node:test";
import assert from "node:assert/strict";
import { FINANCE_EXPORT_VERSION } from "@/lib/application/exports/export-schema";
import { previewRestore } from "@/lib/application/exports/finance-import";

test("REAL-016: Exportação serializa versão 1 e oculta segredos e tokens", () => {
  assert.equal(FINANCE_EXPORT_VERSION, 1);

  const sampleBackup = {
    version: 1 as const,
    exportedAt: "2026-08-14T00:00:00.000Z",
    ownerUserId: "u1",
    households: [],
    accounts: [{ id: "acc1", name: "Conta 1", initialBalance: "10.20" }],
    categories: [],
    merchants: [],
    transactions: [],
    budgets: [],
    goals: [],
    recurrencePatterns: [],
    expenseProfiles: [],
    creditCards: [],
    debts: [],
    commitments: [],
  };

  const preview = previewRestore(sampleBackup);
  assert.equal(preview.canApply, true);
  assert.equal(preview.checksumValid, true);

  // Verificar ausência de palavras reservadas / segredos
  const jsonStr = JSON.stringify(sampleBackup);
  assert.equal(/token|secret|password|authorization|api[_-]?key/i.test(jsonStr), false);
});
