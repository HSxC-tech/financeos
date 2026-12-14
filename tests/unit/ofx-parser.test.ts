import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { parseOfx } from "@/lib/imports/ofx-parser";

test("REAL-015: Extração determinística de transações e saldo de extrato OFX SGML/XML", () => {
  const fixturePath = path.join(process.cwd(), "tests", "fixtures", "sample-statement.ofx");
  const content = fs.readFileSync(fixturePath, "utf-8");

  const result = parseOfx(content);

  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].amount, -25.5);
  assert.equal(result.rows[0].externalId, "synthetic-001");
  assert.equal(result.rows[0].description, "MERCADO TESTE");
  assert.equal(result.rows[0].date.toISOString().slice(0, 10), "2026-08-10");
  assert.equal(result.ledgerBalance, 974.5);
});
