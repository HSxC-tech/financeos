import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { Direction, PrismaClient, TransactionType } from "@prisma/client";
import {
  createLedgerMutationService,
  createTransactionInTx,
  LedgerMutationServiceError,
  type CreateLedgerMutationInput,
} from "@/lib/application/transactions/ledger-mutation-service";

const prisma = new PrismaClient();
const runId = `spec012-${randomUUID()}`;
const createdUserIds: string[] = [];

async function createFixture(label: string, initialBalance = 100) {
  const userId = `${runId}-${label}-user`;
  const accountId = `${runId}-${label}-account`;
  createdUserIds.push(userId);

  await prisma.appUser.create({
    data: {
      id: userId,
      accounts: {
        create: {
          id: accountId,
          name: `SPEC-012 ${label}`,
          type: "CHECKING",
          initialBalance,
          currentBalance: initialBalance,
        },
      },
    },
  });

  return { userId, accountId };
}

function createInput(
  fixture: { userId: string; accountId: string },
  idempotencyKey?: string,
): CreateLedgerMutationInput {
  return {
    ...fixture,
    type: TransactionType.EXPENSE,
    direction: Direction.OUT,
    amount: 25,
    date: new Date("2026-07-11T12:00:00.000Z"),
    description: "SPEC-012 isolated integration transaction",
    source: "integration-test",
    idempotencyKey,
  };
}

test.after(async () => {
  await prisma.appUser.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.$disconnect();
});

test("ledger mutation persists transaction, balance, audit and sequential replay atomically", async () => {
  const fixture = await createFixture("sequential");
  const service = createLedgerMutationService(prisma);
  const input = createInput(fixture, `${runId}-sequential-key`);

  const first = await service.createTransaction(input);
  const replay = await service.createTransaction(input);

  assert.equal(replay.id, first.id);
  assert.equal(await prisma.transaction.count({ where: { userId: fixture.userId } }), 1);
  assert.equal(await prisma.auditLog.count({ where: { userId: fixture.userId, action: "create" } }), 1);
  assert.equal(await prisma.idempotencyKey.count({ where: { userId: fixture.userId } }), 1);
  const account = await prisma.account.findUniqueOrThrow({ where: { id: fixture.accountId } });
  assert.equal(account.currentBalance.toString(), "75");
});

test("forced failure rolls transaction, balance, audit and idempotency key back", async () => {
  const fixture = await createFixture("rollback");
  const input = createInput(fixture, `${runId}-rollback-key`);

  await assert.rejects(
    prisma.$transaction(async (tx) => {
      await createTransactionInTx(tx, input);
      throw new Error("SPEC012_FORCED_ROLLBACK");
    }),
    /SPEC012_FORCED_ROLLBACK/,
  );

  assert.equal(await prisma.transaction.count({ where: { userId: fixture.userId } }), 0);
  assert.equal(await prisma.auditLog.count({ where: { userId: fixture.userId } }), 0);
  assert.equal(await prisma.idempotencyKey.count({ where: { userId: fixture.userId } }), 0);
  const account = await prisma.account.findUniqueOrThrow({ where: { id: fixture.accountId } });
  assert.equal(account.currentBalance.toString(), "100");
});

test("foreign account rejection uses the generic safe error and writes nothing", async () => {
  const owner = await createFixture("owner");
  const foreign = await createFixture("foreign");
  const service = createLedgerMutationService(prisma);

  await assert.rejects(
    service.createTransaction(createInput({ userId: owner.userId, accountId: foreign.accountId })),
    (error: unknown) =>
      error instanceof LedgerMutationServiceError && error.message === "Recurso nao encontrado.",
  );

  assert.equal(await prisma.transaction.count({ where: { userId: owner.userId } }), 0);
  assert.equal(await prisma.auditLog.count({ where: { userId: owner.userId } }), 0);
  const foreignAccount = await prisma.account.findUniqueOrThrow({ where: { id: foreign.accountId } });
  assert.equal(foreignAccount.currentBalance.toString(), "100");
});

test("concurrent identical keys return one committed ledger mutation", async () => {
  const fixture = await createFixture("concurrent");
  const service = createLedgerMutationService(prisma);
  const input = createInput(fixture, `${runId}-concurrent-key`);

  const [first, second] = await Promise.all([
    service.createTransaction(input),
    service.createTransaction(input),
  ]);

  assert.equal(second.id, first.id);
  assert.equal(await prisma.transaction.count({ where: { userId: fixture.userId } }), 1);
  assert.equal(await prisma.auditLog.count({ where: { userId: fixture.userId, action: "create" } }), 1);
  assert.equal(await prisma.idempotencyKey.count({ where: { userId: fixture.userId } }), 1);
  const account = await prisma.account.findUniqueOrThrow({ where: { id: fixture.accountId } });
  assert.equal(account.currentBalance.toString(), "75");
});
