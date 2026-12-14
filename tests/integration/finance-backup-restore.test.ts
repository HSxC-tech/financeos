import { test } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "@/lib/db/prisma";
import { exportUserData } from "@/lib/application/exports/finance-export";
import { applyRestore, previewRestore } from "@/lib/application/exports/finance-import";

test("REAL-016: Exportação, preview e restauração determinísticos com idempotência", async () => {
  const timestamp = Date.now();
  const userId = `backup_user_${timestamp}`;

  await prisma.appUser.create({ data: { id: userId } });
  await prisma.account.create({
    data: {
      id: `acc_bkp_${timestamp}`,
      userId,
      name: "Conta Backup",
      type: "CHECKING",
      currency: "BRL",
      initialBalance: 500,
      currentBalance: 500,
    },
  });

  // 1. Exportar
  const exported = await exportUserData(prisma, userId);
  assert.equal(exported.version, 1);
  assert.equal(exported.accounts.length, 1);

  // 2. Preview
  const preview = previewRestore(exported);
  assert.equal(preview.canApply, true);
  assert.equal(preview.counts.accounts, 1);

  // 3. Aplicar restauração
  const result = await applyRestore(prisma, userId, exported);
  assert.equal(result.success, true);

  // 4. Idempotência: aplicar uma segunda vez não duplica a conta
  await applyRestore(prisma, userId, exported);
  const totalAccounts = await prisma.account.count({ where: { userId } });
  assert.equal(totalAccounts, 1);

  // Limpeza
  await prisma.appUser.delete({ where: { id: userId } });
});
