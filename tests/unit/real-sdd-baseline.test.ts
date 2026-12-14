import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("REAL SDD exposes deterministic verification commands", async () => {
  const pkg = JSON.parse(await readFile("package.json", "utf8"));
  assert.equal(pkg.scripts["env:ready"], "node scripts/ensure-local-postgres.mjs");
  assert.match(pkg.scripts.verify, /typecheck/);
  assert.match(pkg.scripts.verify, /lint/);
  assert.match(pkg.scripts.verify, /test/);
  assert.match(pkg.scripts.verify, /prisma validate/);
});
