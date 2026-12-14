import assert from "node:assert/strict";
import test from "node:test";
import { duplicateReason } from "@/lib/imports/deduplication";

test("duplicate reason requires the same account, booking date, amount, and normalized description", () => {
  const candidate = { accountId: "account-a", date: new Date("2026-07-14T12:00:00Z"), amount: -42.5, normalizedDescription: "PIX UBER" };
  assert.equal(duplicateReason(candidate, [{ ...candidate, normalizedDescription: "pix   uber" }]), "same_account_date_amount_description");
  assert.equal(duplicateReason(candidate, [{ ...candidate, accountId: "account-b" }]), null);
});
