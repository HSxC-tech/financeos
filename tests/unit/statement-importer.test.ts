import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { resolveStatementImporter } from "@/lib/imports/statement-importer";

test("REAL-015: Contrato comum resolve automaticamente importadores de CSV e OFX pelo canHandle", () => {
  const fixturePath = path.join(process.cwd(), "tests", "fixtures", "sample-statement.ofx");
  const buffer = fs.readFileSync(fixturePath);

  const fileObj = {
    name: "extrato_exemplo.ofx",
    content: buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength),
  };

  const importer = resolveStatementImporter(fileObj);
  const parsed = importer.parse(fileObj);

  assert.equal(parsed.format, "ofx");
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].externalId, "synthetic-001");
  assert.equal(parsed.rows[0].amount, -25.5);
});
