import test from "node:test";
import assert from "node:assert/strict";
import {
  createLedgerMutationService,
  LedgerMutationServiceError,
  CreateLedgerMutationInput,
  UpdateLedgerMutationInput,
  SoftDeleteLedgerMutationInput,
} from "@/lib/application/transactions/ledger-mutation-service";
import { Direction, TransactionType } from "@prisma/client";
import { createFakeLedgerState, createFakeLedgerPrismaClient } from "../fixtures/fake-ledger-mutation-db";

test("Ledger Mutation Service Unit Tests", async () => {
  let state: ReturnType<typeof createFakeLedgerState>;
  let service: ReturnType<typeof createLedgerMutationService>;

  test.beforeEach(() => {
    state = createFakeLedgerState();
    const client = createFakeLedgerPrismaClient(state);
    service = createLedgerMutationService(client);
  });

  test("should create a transaction and update account balance", async () => {
    const input: CreateLedgerMutationInput = {
      userId: "user-1",
      accountId: "account-1",
      type: TransactionType.EXPENSE,
      direction: Direction.OUT,
      amount: 50.0,
      date: new Date("2024-01-01"),
      description: "Test transaction",
      source: "manual",
    };

    const result = await service.createTransaction(input);

    assert.ok(result);
    assert.strictEqual(result.userId, "user-1");
    assert.strictEqual(state.accounts[0].currentBalance.toString(), "50"); // 100 - 50
  });

  test("should handle income transactions correctly", async () => {
    const input: CreateLedgerMutationInput = {
      userId: "user-1",
      accountId: "account-2",
      type: TransactionType.INCOME,
      direction: Direction.IN,
      amount: 30.0,
      date: new Date("2024-01-01"),
      description: "Income transaction",
      source: "manual",
    };

    await service.createTransaction(input);

    assert.strictEqual(state.accounts[1].currentBalance.toString(), "55"); // 25 + 30
  });

  test("should throw error for foreign account", async () => {
    const input: CreateLedgerMutationInput = {
      userId: "user-1",
      accountId: "foreign-account",
      type: TransactionType.EXPENSE,
      direction: Direction.OUT,
      amount: 10.0,
      date: new Date("2024-01-01"),
      description: "Foreign account",
      source: "manual",
    };

    await assert.rejects(
      () => service.createTransaction(input),
      (err: Error) => {
        return err instanceof LedgerMutationServiceError;
      }
    );
  });

  test("should handle idempotency keys", async () => {
    const input: CreateLedgerMutationInput = {
      userId: "user-1",
      accountId: "account-1",
      type: TransactionType.EXPENSE,
      direction: Direction.OUT,
      amount: 20.0,
      date: new Date("2024-01-01"),
      description: "Idempotent transaction",
      source: "manual",
      idempotencyKey: "key-1",
    };

    const result1 = await service.createTransaction(input);
    const result2 = await service.createTransaction(input);

    assert.strictEqual(result1.id, result2.id);
    assert.strictEqual(state.transactions.length, 1);
  });

  test("should create audit log on creation", async () => {
    const input: CreateLedgerMutationInput = {
      userId: "user-1",
      accountId: "account-1",
      type: TransactionType.EXPENSE,
      direction: Direction.OUT,
      amount: 25.0,
      date: new Date("2024-01-01"),
      description: "Audit test",
      source: "manual",
    };

    await service.createTransaction(input);

    const auditLogs = state.auditLogs.filter(log => log.action === "create");
    assert.strictEqual(auditLogs.length, 1);
  });

  test("should update transaction and adjust balance", async () => {
    // First create a transaction
    await service.createTransaction({
      userId: "user-1",
      accountId: "account-1",
      type: TransactionType.EXPENSE,
      direction: Direction.OUT,
      amount: 40.0,
      date: new Date("2024-01-01"),
      description: "Original transaction",
      source: "manual",
    });

    const input: UpdateLedgerMutationInput = {
      userId: "user-1",
      transactionId: state.transactions[0].id,
      amount: 60.0, // Change from 40 to 60
    };

    await service.updateTransaction(input);

    // Balance adjustment: original expense was -40, new is -60 → delta = -20
    // Starting balance: 100 → after creation: 60 → after update: 60 (100 - 60)
    assert.strictEqual(state.accounts[0].currentBalance.toString(), "60");
  });

  test("should throw error for foreign transaction", async () => {
    const input: UpdateLedgerMutationInput = {
      userId: "user-1",
      transactionId: "non-existent-id",
    };

    await assert.rejects(
      () => service.updateTransaction(input),
      (err: Error) => {
        return err instanceof LedgerMutationServiceError;
      }
    );
  });

  test("should soft delete and revert balance", async () => {
    // First create a transaction
    await service.createTransaction({
      userId: "user-1",
      accountId: "account-1",
      type: TransactionType.EXPENSE,
      direction: Direction.OUT,
      amount: 35.0,
      date: new Date("2024-01-01"),
      description: "To be deleted",
      source: "manual",
    });

    const input: SoftDeleteLedgerMutationInput = {
      userId: "user-1",
      transactionId: state.transactions[0].id,
    };

    await service.softDeleteTransaction(input);

    assert.strictEqual(state.accounts[0].currentBalance.toString(), "100"); // Reverted to original
  });

  test("should set deletedAt and status", async () => {
    const input: CreateLedgerMutationInput = {
      userId: "user-1",
      accountId: "account-1",
      type: TransactionType.EXPENSE,
      direction: Direction.OUT,
      amount: 20.0,
      date: new Date("2024-01-01"),
      description: "Delete me",
      source: "manual",
    };

    const created = await service.createTransaction(input);

    const deleted = await service.softDeleteTransaction({
      userId: "user-1",
      transactionId: created.id,
    });

    assert.ok(deleted.deletedAt);
    assert.strictEqual(deleted.status, "DELETED");
  });
});
