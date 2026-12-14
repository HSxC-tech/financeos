import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";

test("integration tests document the local database boundary", () => {
  assert.equal(existsSync("prisma/schema.prisma"), true);
  assert.equal(existsSync("prisma/migrations/migration_lock.toml"), true);
});

test("integration tests must not rely on production database URLs", () => {
  const databaseUrl = process.env.DATABASE_URL || "";

  assert.equal(databaseUrl.includes("supabase.co"), false);
  if (databaseUrl) {
    const url = new URL(databaseUrl);
    assert.ok(["localhost", "127.0.0.1"].includes(url.hostname));
    assert.equal(url.port, process.env.LOCAL_POSTGRES_PORT || "55432");
    assert.equal(url.pathname, "/financeos_test");
  }
});
