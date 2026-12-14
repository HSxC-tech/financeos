import assert from "node:assert/strict";
import test from "node:test";
import { redactValue } from "@/lib/observability/redaction";

test("redactValue removes secrets recursively", () => {
  assert.deepEqual(
    redactValue({
      authorization: "Bearer secret",
      nested: { workerToken: "abc", apiKey: "def" },
    }),
    {
      authorization: "[REDACTED]",
      nested: { workerToken: "[REDACTED]", apiKey: "[REDACTED]" },
    }
  );
});

test("redactValue removes raw financial descriptions", () => {
  assert.deepEqual(redactValue({ description: "PIX FARMACIA", amount: 45 }), {
    description: "[FINANCIAL_DATA_REDACTED]",
    amount: 45,
  });
});

test("redactValue redacts CRON_SECRET and WORKER_TOKEN fields", () => {
  assert.deepEqual(redactValue({ cronSecret: "cron", workerToken: "worker" }), {
    cronSecret: "[REDACTED]",
    workerToken: "[REDACTED]",
  });
});

test("redactValue redacts nested authorization fields", () => {
  assert.deepEqual(
    redactValue({
      headers: { Authorization: "Bearer token123", X_Cron_Secret: "cron-secret" },
      data: { workerToken: "nested-worker-token", apiKey: "nested-api-key" },
    }),
    {
      headers: { Authorization: "[REDACTED]", X_Cron_Secret: "[REDACTED]" },
      data: { workerToken: "[REDACTED]", apiKey: "[REDACTED]" },
    }
  );
});

test("redactValue handles empty objects", () => {
  assert.deepEqual(redactValue({}), {});
});
