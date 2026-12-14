import assert from "node:assert/strict";
import test from "node:test";
import { formatBankDescription, normalizeDescription } from "@/lib/finance/normalizer";

test("formats bank descriptions deterministically without altering raw semantics", () => {
  assert.equal(formatBankDescription("* Prov * Rendimento 21                 Mxrf11"), "Rendimento MXRF11");
  assert.equal(formatBankDescription("99 Food"), "99 Food");
  assert.equal(formatBankDescription("99 Tecnologia Ltda"), "99 Tecnologia Ltda");
  assert.equal(formatBankDescription("Ebanx"), "Ebanx");
  assert.equal(normalizeDescription("99 Food"), "99 FOOD");
});
