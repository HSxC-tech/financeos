import { test } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "@/lib/db/prisma";
import { AccountVisibility, AccountType, HouseholdRole, TransactionType, Direction } from "@prisma/client";
import { createHouseholdService } from "@/lib/application/households/household-service";
import { createAccountService } from "@/lib/application/accounts/account-service";
import { resolveAccountScope, AccountScopeError } from "@/lib/finance/account-scope";
import { createLedgerMutationService, LedgerMutationServiceError } from "@/lib/application/transactions/ledger-mutation-service";

const householdService = createHouseholdService(prisma);
const accountService = createAccountService(prisma);
const ledgerService = createLedgerMutationService(prisma);

test("REAL-005: Integração de escopo de conta privada vs compartilhada na família", async () => {
  const timestamp = Date.now();
  const userA = `user_a_${timestamp}`;
  const userB = `user_b_${timestamp}`;
  const userViewer = `user_v_${timestamp}`;

  // 1. Criar família e membros
  const { id: householdId } = await householdService.create({ actorUserId: userA, name: "Família Integração" });

  const inviteB = await householdService.invite({ actorUserId: userA, householdId, email: `b_${timestamp}@test.com`, role: HouseholdRole.MEMBER });
  await householdService.acceptInvite({ userId: userB, token: inviteB.token });

  const inviteV = await householdService.invite({ actorUserId: userA, householdId, email: `v_${timestamp}@test.com`, role: HouseholdRole.VIEWER });
  await householdService.acceptInvite({ userId: userViewer, token: inviteV.token });

  // 2. User A cria conta privada e conta compartilhada na família
  const accPrivateA = await accountService.create({
    userId: userA,
    name: "Conta Privada A",
    type: AccountType.CHECKING,
    currency: "BRL",
    initialBalance: 1000,
    visibility: AccountVisibility.PRIVATE,
  });

  const accShared = await accountService.create({
    userId: userA,
    name: "Conta Familiar Compartilhada",
    type: AccountType.CHECKING,
    currency: "BRL",
    initialBalance: 5000,
    visibility: AccountVisibility.HOUSEHOLD,
    householdId,
  });

  // 3. User B resolve o escopo de leitura (deve incluir apenas a conta compartilhada, sem a privada de A)
  const userBReadable = await resolveAccountScope(prisma, { userId: userB }, "read");
  assert.ok(userBReadable.includes(accShared.id));
  assert.equal(userBReadable.includes(accPrivateA.id), false);

  // 4. User B tenta forçar a leitura da conta privada de A por ID -> deve lançar erro genérico
  await assert.rejects(
    async () => resolveAccountScope(prisma, { userId: userB, accountIds: [accPrivateA.id] }, "read"),
    AccountScopeError,
  );

  // 5. User B (MEMBER) pode lançar transação na conta compartilhada
  const txB = await ledgerService.createTransaction({
    userId: userB,
    accountId: accShared.id,
    type: TransactionType.EXPENSE,
    direction: Direction.OUT,
    amount: 100,
    date: new Date(),
    description: "Mercado Família pelo Membro B",
    source: "test",
  });
  assert.ok(txB);
  assert.equal(txB.userId, userB);
  assert.equal(txB.accountId, accShared.id);

  // 6. User Viewer (VIEWER) resolve leitura ok, mas falha ao tentar escrever
  const viewerReadable = await resolveAccountScope(prisma, { userId: userViewer }, "read");
  assert.ok(viewerReadable.includes(accShared.id));

  await assert.rejects(
    async () =>
      ledgerService.createTransaction({
        userId: userViewer,
        accountId: accShared.id,
        type: TransactionType.EXPENSE,
        direction: Direction.OUT,
        amount: 50,
        date: new Date(),
        description: "Tentativa de escrita pelo Viewer",
        source: "test",
      }),
    LedgerMutationServiceError,
  );
});
