import assert from "node:assert/strict";
import test from "node:test";
import { Direction, TransactionType } from "@prisma/client";
import { inferTransactionType, inferDirection, inferFromAmount, toCanonicalAmount } from "@/lib/finance/inference";
import { createTransactionSchema } from "@/lib/validators/transaction.schema";

test("inferTransactionType returns INCOME for positive amounts", () => {
  assert.equal(inferTransactionType(100), TransactionType.INCOME);
  assert.equal(inferTransactionType(0.01), TransactionType.INCOME);
  assert.equal(inferTransactionType(999999.99), TransactionType.INCOME);
});

test("inferTransactionType returns EXPENSE for negative amounts", () => {
  assert.equal(inferTransactionType(-1), TransactionType.EXPENSE);
  assert.equal(inferTransactionType(-0.01), TransactionType.EXPENSE);
  assert.equal(inferTransactionType(-42.9), TransactionType.EXPENSE);
  assert.equal(inferTransactionType(-999999.99), TransactionType.EXPENSE);
});

test("inferDirection returns IN for positive amounts", () => {
  assert.equal(inferDirection(100), Direction.IN);
  assert.equal(inferDirection(0.01), Direction.IN);
  assert.equal(inferDirection(999999.99), Direction.IN);
});

test("inferDirection returns OUT for negative amounts", () => {
  assert.equal(inferDirection(-1), Direction.OUT);
  assert.equal(inferDirection(-0.01), Direction.OUT);
  assert.equal(inferDirection(-42.9), Direction.OUT);
  assert.equal(inferDirection(-999999.99), Direction.OUT);
});

test("inferFromAmount returns correct pair for positive amount", () => {
  const result = inferFromAmount(100);
  assert.equal(result.type, TransactionType.INCOME);
  assert.equal(result.direction, Direction.IN);
});

test("inferFromAmount returns correct pair for negative amount", () => {
  const result = inferFromAmount(-50);
  assert.equal(result.type, TransactionType.EXPENSE);
  assert.equal(result.direction, Direction.OUT);
});

test("inference never returns TRANSFER", () => {
  assert.notEqual(inferTransactionType(100), TransactionType.TRANSFER);
  assert.notEqual(inferTransactionType(-50), TransactionType.TRANSFER);
  assert.notEqual(inferTransactionType(0), TransactionType.TRANSFER);
});

test("inference never returns INVESTMENT", () => {
  assert.notEqual(inferTransactionType(100), TransactionType.INVESTMENT);
  assert.notEqual(inferTransactionType(-50), TransactionType.INVESTMENT);
  assert.notEqual(inferTransactionType(0), TransactionType.INVESTMENT);
});

test("inference never returns GOAL_CONTRIBUTION", () => {
  assert.notEqual(inferTransactionType(100), TransactionType.GOAL_CONTRIBUTION);
  assert.notEqual(inferTransactionType(-50), TransactionType.GOAL_CONTRIBUTION);
  assert.notEqual(inferTransactionType(0), TransactionType.GOAL_CONTRIBUTION);
});

test("inference never returns REFUND", () => {
  assert.notEqual(inferTransactionType(100), TransactionType.REFUND);
  assert.notEqual(inferTransactionType(-50), TransactionType.REFUND);
  assert.notEqual(inferTransactionType(0), TransactionType.REFUND);
});

test("toCanonicalAmount returns absolute value", () => {
  assert.equal(toCanonicalAmount(-42.9), 42.9);
  assert.equal(toCanonicalAmount(42.9), 42.9);
  assert.equal(toCanonicalAmount(-0.01), 0.01);
  assert.equal(toCanonicalAmount(0.01), 0.01);
  assert.equal(toCanonicalAmount(-999999.99), 999999.99);
});

test("createTransactionSchema rejects zero amount", () => {
  assert.throws(
    () => createTransactionSchema.parse({
      accountId: "acc-1",
      amount: 0,
      date: new Date(),
      description: "Test",
    }),
    /Valor não pode ser zero/
  );
});

test("createTransactionSchema rejects NaN amount", () => {
  assert.throws(
    () => createTransactionSchema.parse({
      accountId: "acc-1",
      amount: NaN,
      date: new Date(),
      description: "Test",
    })
  );
});

test("createTransactionSchema accepts negative amount", () => {
  const result = createTransactionSchema.parse({
    accountId: "acc-1",
    amount: -42.9,
    date: new Date(),
    description: "Test",
  });
  assert.equal(result.amount, -42.9);
});
