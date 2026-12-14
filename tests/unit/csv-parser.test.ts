import assert from "node:assert/strict";
import test from "node:test";
import { getCsvDelimiter, getCsvHeaders, inferColumnMapping, parseMappedCsv, parseSimpleCsv } from "@/lib/imports/csv-parser";
import { fixtureCsv } from "../fixtures/finance-fixtures";

test("parseSimpleCsv accepts ISO and Brazilian dates with decimal comma amounts", () => {
  const rows = parseSimpleCsv(fixtureCsv);

  assert.equal(rows.length, 2);
  assert.equal(rows[0].description, "PIX UBER");
  assert.equal(rows[0].amount, -25.5);
  assert.equal(rows[0].rowNumber, 2);
  assert.equal(rows[1].description, "PIX CLIENTE");
  assert.equal(rows[1].amount, 150);
  assert.equal(rows[1].date.toISOString(), "2026-06-06T12:00:00.000Z");
});

test("parseMappedCsv supports semicolon exports and retains invalid rows for review", () => {
  const rows = parseMappedCsv("Data;Historico;Debito;Credito\n14/07/2026;PIX UBER;25,50;\n15/07/2026;;bad;", { date: "data", description: "historico", debit: "debito", credit: "credito" });
  assert.equal(rows[0].amount, -25.5);
  assert.equal(rows[0].valid, true);
  assert.equal(rows[1].valid, false);
  assert.deepEqual(rows[1].errors.sort(), ["invalid_amount", "missing_description"]);
});

test("recognizes a bank statement table after informational preamble rows", () => {
  const statement = [
    "Extrato Conta Corrente",
    "Conta ;154111473",
    "Período ;01/01/2026 a 14/07/2026",
    "Saldo ;109,25",
    "",
    "Data Lançamento;Histórico;Descrição;Valor;Saldo",
    "14/07/2026;Pix Automático enviado;Ebanx;-103,40;109,25",
  ].join("\n");

  const mapping = inferColumnMapping(getCsvHeaders(statement));
  const rows = parseMappedCsv(statement, mapping);

  assert.deepEqual(mapping, { date: "Data Lançamento", description: "Descrição", amount: "Valor", debit: "", credit: "", history: "Histórico", balance: "Saldo" });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].rowNumber, 7);
  assert.equal(rows[0].description, "Ebanx");
  assert.equal(rows[0].amount, -103.4);
  assert.equal(rows[0].history, "Pix Automático enviado");
  assert.equal(rows[0].balanceAfter, 109.25);
  assert.equal(rows[0].raw["saldo"], "109,25");
  assert.equal(rows[0].valid, true);
});

test("accepts UTF-8 BOM and tab-delimited Brazilian statement columns", () => {
  const statement = "\uFEFFData\tHistórico\tDescrição\tValor\tSaldo\n14/07/2026\tCrédito Evento B3\tRendimento MXRF11\t2,10\t111,35";
  const mapping = inferColumnMapping(getCsvHeaders(statement));
  const rows = parseMappedCsv(statement, mapping);
  assert.equal(getCsvDelimiter(statement), "\t");
  assert.equal(mapping.history, "Histórico");
  assert.equal(mapping.balance, "Saldo");
  assert.equal(rows[0].amount, 2.1);
  assert.equal(rows[0].balanceAfter, 111.35);
});
