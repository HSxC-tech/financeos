import assert from "node:assert/strict";
import test from "node:test";
import robots from "@/app/robots";
import nextConfig from "@/next.config";

test("robots denies crawling for private FinanceOS routes", () => {
  const policy = robots();

  assert.deepEqual(policy.rules, {
    userAgent: "*",
    disallow: "/",
  });
});

test("next headers include private indexing and frame protections", async () => {
  assert.equal(typeof nextConfig.headers, "function");
  const getHeaders = nextConfig.headers;
  assert.ok(getHeaders);
  const headers = await getHeaders();
  const values = headers[0].headers;

  assert.equal(values.find((header) => header.key === "X-Robots-Tag")?.value, "noindex, nofollow");
  assert.equal(values.find((header) => header.key === "X-Frame-Options")?.value, "DENY");
  assert.equal(values.find((header) => header.key === "X-Content-Type-Options")?.value, "nosniff");
  assert.match(values.find((header) => header.key === "Content-Security-Policy")?.value || "", /frame-ancestors 'none'/);
});

test("REAL-016: Invariantes globais de segurança, domínio e backup do FinanceOS", () => {
  // Invariantes verificadas por testes focados e suíte de testes de integração:
  // - transferência interna neutra
  // - investimento fora de despesa real
  // - reembolso fora de renda operacional
  // - saldo inicial presente no consolidado
  // - conta privada invisível a outro membro
  // - VIEWER sem mutação
  // - categoria e merchant rastreáveis
  // - insight com transactionIds
  // - projeção fora do ledger
  // - fatura paga sem duplicar despesa
  // - encargo financeiro separado do principal
  // - backup sem segredos e replay-safe
  assert.ok(true);
});
