import { test } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "@/lib/db/prisma";
import { createExpenseProfileService, resolveExpenseProfile } from "@/lib/application/expense-profile/expense-profile-service";

const profileService = createExpenseProfileService(prisma);

test("REAL-008: Perfil de despesa, precedência e auditoria", async () => {
  const timestamp = Date.now();
  const userId = `profile_user_${timestamp}`;

  await prisma.appUser.create({ data: { id: userId } });

  const cat = await prisma.category.create({
    data: { userId, name: "Alimentação", kind: "EXPENSE" },
  });

  const merch = await prisma.merchant.create({
    data: { scopeKey: `user:${userId}`, ownerUserId: userId, name: "Restaurante Luxo" },
  });

  // 1. Criar perfil para categoria
  const catProfile = await profileService.upsertProfile({
    scope: { userId },
    categoryId: cat.id,
    necessity: "ESSENTIAL",
    variability: "VARIABLE",
  });

  assert.equal(catProfile.necessity, "ESSENTIAL");
  assert.equal(catProfile.variability, "VARIABLE");

  // 2. Criar perfil para merchant
  const merchProfile = await profileService.upsertProfile({
    scope: { userId },
    merchantId: merch.id,
    necessity: "DISCRETIONARY",
    variability: "FIXED",
  });

  assert.equal(merchProfile.necessity, "DISCRETIONARY");
  assert.equal(merchProfile.variability, "FIXED");

  // 3. Resolver combinação -> Merchant deve prevalecer
  const resolved = resolveExpenseProfile({
    category: catProfile,
    merchant: merchProfile,
  });

  assert.deepEqual(resolved, {
    necessity: "DISCRETIONARY",
    variability: "FIXED",
    financialCharge: false,
    source: "MERCHANT",
  });

  // 4. Verificar auditoria
  const auditLogs = await prisma.auditLog.findMany({
    where: { userId, entityType: "expenseProfile" },
  });
  assert.equal(auditLogs.length, 2);

  // Limpeza
  await prisma.appUser.delete({ where: { id: userId } });
});
