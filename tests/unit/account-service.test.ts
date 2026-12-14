import assert from "node:assert/strict";
import test from "node:test";
import { createAccountSchema, renameAccountSchema } from "@/lib/validators/account.schema";

test("account create schema normalizes currency and bounds input", () => {
  const input = createAccountSchema.parse({ name: " Conta principal ", type: "CHECKING", currency: "brl", initialBalance: "10.25" });
  assert.deepEqual(input, { name: "Conta principal", type: "CHECKING", currency: "BRL", initialBalance: 10.25 });
  assert.throws(() => createAccountSchema.parse({ name: "", type: "CHECKING", currency: "BRL", initialBalance: 0 }));
});

test("account rename schema cannot mutate initial balance", () => {
  assert.deepEqual(renameAccountSchema.parse({ name: "Renomeada" }), { name: "Renomeada" });
  assert.throws(() => renameAccountSchema.parse({ name: "Renomeada", initialBalance: 500 }));
});
