import assert from "node:assert/strict";
import test from "node:test";
import { resolveCurrentUserId } from "../../lib/auth/current-user";

test("production rejects missing server session", async () => {
  await assert.rejects(
    resolveCurrentUserId({ mode: "production", sessionUserId: null, devUserId: "dev-user" }),
    /Autenticação necessária/,
  );
});

test("development uses the explicit local adapter", async () => {
  assert.equal(await resolveCurrentUserId({ mode: "development", sessionUserId: null, devUserId: "local-user" }), "local-user");
});
