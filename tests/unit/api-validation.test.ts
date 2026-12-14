import assert from "node:assert/strict";
import test from "node:test";
import { readJsonLimited, PayloadTooLargeError } from "@/lib/http/request";
import { classifyRequestSchema, failJobRequestSchema } from "@/lib/validators/api.schema";

test("classifyRequestSchema bounds description length and coerces amount", () => {
  const parsed = classifyRequestSchema.parse({ description: "Mercado", amount: "42.50" });

  assert.equal(parsed.description, "Mercado");
  assert.equal(parsed.amount, 42.5);
  assert.throws(() => classifyRequestSchema.parse({ description: "x", amount: 1 }));
  assert.throws(() => classifyRequestSchema.parse({ description: "x".repeat(241), amount: 1 }));
});

test("failJobRequestSchema limits worker error text", () => {
  assert.equal(failJobRequestSchema.parse({ error: "failed" }).error, "failed");
  assert.throws(() => failJobRequestSchema.parse({ error: "x".repeat(1001) }));
});

test("readJsonLimited accepts valid JSON under limit", async () => {
  const request = new Request("http://financeos.local", {
    method: "POST",
    body: JSON.stringify({ description: "x".repeat(30) }),
  });

  await assert.doesNotReject(() => readJsonLimited(request, 128));
});

test("readJsonLimited rejects oversized request bodies", async () => {
  const request = new Request("http://financeos.local", {
    method: "POST",
    body: JSON.stringify({ description: "x".repeat(32) }),
  });

  await assert.rejects(() => readJsonLimited(request, 8), PayloadTooLargeError);
});
