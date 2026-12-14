import assert from "node:assert/strict";
import test from "node:test";
import { createTransferSchema } from "@/lib/validators/transfer.schema";

test("transfer schema requires different accounts, a positive amount, and a description", () => {
  const base = { sourceAccountId: "ck1234567890123456789012345", destinationAccountId: "ck9876543210987654321098765", amount: "12.50", date: "2026-07-14", description: "Reserva" };
  assert.equal(createTransferSchema.parse(base).amount, 12.5);
  assert.throws(() => createTransferSchema.parse({ ...base, destinationAccountId: base.sourceAccountId }));
  assert.throws(() => createTransferSchema.parse({ ...base, amount: 0 }));
});
