import { test } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "@/lib/db/prisma";
import { AccountType, TransactionType, Direction } from "@prisma/client";
import { createMerchantService } from "@/lib/application/merchants/merchant-service";
import { createAccountService } from "@/lib/application/accounts/account-service";
import { createLedgerMutationService } from "@/lib/application/transactions/ledger-mutation-service";

const merchantService = createMerchantService(prisma);
const accountService = createAccountService(prisma);
const ledgerService = createLedgerMutationService(prisma);

test("REAL-006: Identidade canônica e vinculação de alias a estabelecimentos", async () => {
  const timestamp = Date.now();
  const userIdA = `merchant_user_a_${timestamp}`;
  const userIdB = `merchant_user_b_${timestamp}`;

  // Criar AppUsers para integridade referencial
  await prisma.appUser.createMany({ data: [{ id: userIdA }, { id: userIdB }] });

  // Criar contas
  const accA = await accountService.create({ userId: userIdA, name: "Conta A", type: AccountType.CHECKING, currency: "BRL", initialBalance: 1000 });

  // 1. Criar transações com descrições variadas do mesmo estabelecimento
  const tx1 = await ledgerService.createTransaction({
    userId: userIdA,
    accountId: accA.id,
    type: TransactionType.EXPENSE,
    direction: Direction.OUT,
    amount: 25.5,
    date: new Date(),
    description: "99 *APP RIDES",
    rawDescription: "99 *APP RIDES BR",
    source: "csv",
  });

  const tx2 = await ledgerService.createTransaction({
    userId: userIdA,
    accountId: accA.id,
    type: TransactionType.EXPENSE,
    direction: Direction.OUT,
    amount: 30.0,
    date: new Date(),
    description: "99 TECNOLOGIA",
    rawDescription: "99 TECNOLOGIA SA",
    source: "csv",
  });

  // 2. Vincular alias "99 *APP RIDES BR" ao merchant "99"
  const link1 = await merchantService.linkAlias({
    scope: { userId: userIdA },
    merchantName: "99",
    rawDescription: "99 *APP RIDES BR",
  });

  assert.ok(link1.merchant.id);
  assert.equal(link1.merchant.name, "99");

  // 3. Vincular alias "99 TECNOLOGIA SA" ao mesmo merchant "99"
  const link2 = await merchantService.linkAlias({
    scope: { userId: userIdA },
    merchantName: "99",
    rawDescription: "99 TECNOLOGIA SA",
  });

  assert.equal(link2.merchant.id, link1.merchant.id);

  // 4. Verificar se as transações de User A receberam merchantId
  const updatedTx1 = await prisma.transaction.findUniqueOrThrow({ where: { id: tx1.id } });
  const updatedTx2 = await prisma.transaction.findUniqueOrThrow({ where: { id: tx2.id } });

  assert.equal(updatedTx1.merchantId, link1.merchant.id);
  assert.equal(updatedTx2.merchantId, link1.merchant.id);

  // Preservação de descrições originais
  assert.equal(updatedTx1.description, "99 *APP RIDES");
  assert.equal(updatedTx1.rawDescription, "99 *APP RIDES BR");

  // 5. Novas transações de User A com a mesma descrição automaticamente apontam para o merchant "99"
  const tx3 = await ledgerService.createTransaction({
    userId: userIdA,
    accountId: accA.id,
    type: TransactionType.EXPENSE,
    direction: Direction.OUT,
    amount: 15.0,
    date: new Date(),
    description: "99 *APP RIDES BR",
    source: "manual",
  });

  assert.equal(tx3.merchantId, link1.merchant.id);
  assert.equal(tx3.merchantName, "99");

  // 6. Verificar isolamento de escopo: User B com a mesma descrição "99 *APP RIDES BR" não usa alias de User A
  const resolutionB = await merchantService.resolveMerchant({ userId: userIdB }, "99 *APP RIDES BR");
  assert.equal(resolutionB.merchantId, null);
  assert.equal(resolutionB.source, "unresolved");

  // Limpeza
  await prisma.appUser.deleteMany({ where: { id: { in: [userIdA, userIdB] } } });
});
