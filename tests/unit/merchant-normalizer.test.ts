import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeMerchantCandidate } from "@/lib/application/merchants/merchant-normalizer";

test("normalização de candidato a estabelecimento", () => {
  assert.equal(normalizeMerchantCandidate("  99 *APP  "), "99 APP");
  assert.equal(normalizeMerchantCandidate("MERCADO-SAO JOAO 1234"), "MERCADO SAO JOAO 1234");
  assert.equal(normalizeMerchantCandidate("PIX ENVIADO"), "PIX ENVIADO");
  assert.equal(normalizeMerchantCandidate("  PADARIA  SÃO  JOSÉ  "), "PADARIA SAO JOSE");
});
