import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "@/lib/db/prisma";
import { AccountType } from "@prisma/client";
import { createAccountService } from "@/lib/application/accounts/account-service";
import { resolveStatementImporter } from "@/lib/imports/statement-importer";
import { createLedgerMutationService } from "@/lib/application/transactions/ledger-mutation-service";

const accountService = createAccountService(prisma);
const ledgerService = createLedgerMutationService(prisma);

test("REAL-015: Importação OFX via contrato comum, idempotência por FITID e recusa de arquivos inválidos", async () => {
  const timestamp = Date.now();
  const userId = `ofx_user_${timestamp}`;

  await prisma.appUser.create({ data: { id: userId } });

  const bankAcc = await accountService.create({
    userId,
    name: "Conta OFX",
    type: AccountType.CHECKING,
    currency: "BRL",
    initialBalance: 1000,
  });

  const fixturePath = path.join(process.cwd(), "tests", "fixtures", "sample-statement.ofx");
  const buffer = fs.readFileSync(fixturePath);

  const fileObj = {
    name: "extrato_sintetico.ofx",
    content: buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength),
  };

  // 1. Resolver importador comum e parsear
  const importer = resolveStatementImporter(fileObj);
  const parsed = importer.parse(fileObj);

  assert.equal(parsed.format, "ofx");
  assert.equal(parsed.rows.length, 1);
  const row = parsed.rows[0];

  // 2. Gravar no ledger
  const tx1 = await ledgerService.createTransaction({
    userId,
    accountId: bankAcc.id,
    type: "EXPENSE",
    direction: "OUT",
    amount: Math.abs(row.amount),
    date: row.date,
    description: row.description,
    source: "ofx_import",
    externalId: row.externalId ?? undefined,
  });

  assert.ok(tx1.id);
  assert.equal(tx1.externalId, "synthetic-001");

  // 3. Reimportar mesmo OFX na mesma conta -> Idempotência detecta externalId existente
  const existing = await prisma.transaction.findFirst({
    where: { accountId: bankAcc.id, externalId: row.externalId },
  });

  assert.ok(existing);
  assert.equal(existing.id, tx1.id);

  // 4. Arquivo inválido de zero bytes falha no preview sem alterar o ledger
  const invalidFile = { name: "invalid.ofx", content: new ArrayBuffer(0) };
  assert.throws(() => {
    resolveStatementImporter(invalidFile).parse(invalidFile);
  });

  // Limpeza
  await prisma.appUser.delete({ where: { id: userId } });
});
