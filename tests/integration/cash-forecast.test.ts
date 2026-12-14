import { test } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "@/lib/db/prisma";
import { AccountType, Direction, RecurrenceCadence } from "@prisma/client";
import { createAccountService } from "@/lib/application/accounts/account-service";
import { createCommitmentService } from "@/lib/application/planning/commitment-service";
import { buildCashForecast, ForecastEvent } from "@/lib/application/planning/cash-forecast";

const accountService = createAccountService(prisma);
const commitmentService = createCommitmentService(prisma);

test("REAL-013: Integração de fontes para projeção de saldo em 90 dias", async () => {
  const timestamp = Date.now();
  const userId = `forecast_user_${timestamp}`;

  await prisma.appUser.create({ data: { id: userId } });

  const bankAcc = await accountService.create({
    userId,
    name: "Conta Principal",
    type: AccountType.CHECKING,
    currency: "BRL",
    initialBalance: 10000,
  });

  assert.ok(bankAcc.id);

  // 1. Criar compromisso manual recorrente (Aluguel R$ 2.000 dia 10/09/2026)
  const commitment = await commitmentService.createCommitment({
    actorUserId: userId,
    name: "Aluguel",
    direction: Direction.OUT,
    amount: 2000,
    cadence: RecurrenceCadence.MONTHLY,
    nextDate: new Date("2026-09-10T12:00:00Z"),
  });

  // 2. Coletar eventos do banco para o período de 30 dias a partir de 2026-09-01
  const events: ForecastEvent[] = [];

  // Adicionar o compromisso manual cadastrado
  if (commitment) {
    events.push({
      date: commitment.nextDate.toISOString().slice(0, 10),
      deltaCents: -Math.round(Number(commitment.amount.toString()) * 100),
      source: "COMMITMENT",
      sourceId: commitment.id,
      confidence: 1,
    });
  }

  // Obter saldo inicial consolidado das contas líquidas
  const accounts = await prisma.account.findMany({
    where: { userId, deletedAt: null, type: { not: AccountType.CREDIT_CARD } },
  });

  const openingBalanceCents = accounts.reduce(
    (sum, acc) => sum + Math.round(Number(acc.currentBalance.toString()) * 100),
    0,
  );

  assert.equal(openingBalanceCents, 1000000); // R$ 10.000,00 em centavos

  // 3. Executar o construtor da projeção
  const forecast = buildCashForecast({
    openingBalanceCents,
    from: "2026-09-01",
    days: 30,
    events,
  });

  assert.equal(forecast.length, 30);
  assert.equal(forecast[0].openingBalanceCents, 1000000);
  assert.equal(forecast.at(-1)?.closingBalanceCents, 800000); // R$ 8.000,00 após aluguel de R$ 2.000,00

  // Limpeza
  await prisma.appUser.delete({ where: { id: userId } });
});
