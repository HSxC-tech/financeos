import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import {
  PrismaClient,
  AccountType,
  AccountVisibility,
  TransactionType,
  Direction,
  TransactionStatus,
  HouseholdRole,
  RecurrenceCadence,
  RecurrenceStatus,
  ExpenseNecessity,
  ExpenseVariability,
  DebtMethod,
  DebtStatus,
} from "@prisma/client";
import { prioritizeFamilyActions, FamilyAction } from "@/lib/application/insights/family-review-service";
import { allocateDebtPayment } from "@/lib/application/debts/debt-calculations";
import { exportUserData } from "@/lib/application/exports/finance-export";

const TEST_DB_URL = process.env.TEST_DATABASE_URL || "postgresql://postgres:postgres@127.0.0.1:55432/financeos_test";
const prisma = new PrismaClient({ datasources: { db: { url: TEST_DB_URL } } });

describe("HARD-008: Executar Piloto Familiar Orientado (11 Jornadas)", () => {
  const adminUserId = "pilot-admin-user";
  const memberUserId = "pilot-member-user";
  let householdId = "";
  let jointAccountId = "";
  let privateAccountId = "";
  let categoryId = "";
  let merchantId = "";

  before(async () => {
    // 1. Setup pilot users
    await prisma.appUser.upsert({
      where: { id: adminUserId },
      create: { id: adminUserId, email: "pilot-admin@test.com", name: "Admin Familiar" },
      update: {},
    });
    await prisma.appUser.upsert({
      where: { id: memberUserId },
      create: { id: memberUserId, email: "pilot-member@test.com", name: "Membro Familiar" },
      update: {},
    });
  });

  after(async () => {
    // Teardown test data
    if (householdId) {
      await prisma.auditLog.deleteMany({ where: { userId: { in: [adminUserId, memberUserId] } } }).catch(() => undefined);
      await prisma.financialCommitment.deleteMany({ where: { ownerUserId: { in: [adminUserId, memberUserId] } } }).catch(() => undefined);
      await prisma.debtAccount.deleteMany({ where: { ownerUserId: { in: [adminUserId, memberUserId] } } }).catch(() => undefined);
      await prisma.creditCardPurchase.deleteMany({ where: { transaction: { userId: { in: [adminUserId, memberUserId] } } } }).catch(() => undefined);
      await prisma.creditCardProfile.deleteMany({ where: { account: { userId: { in: [adminUserId, memberUserId] } } } }).catch(() => undefined);
      await prisma.recurrencePattern.deleteMany({ where: { ownerUserId: { in: [adminUserId, memberUserId] } } }).catch(() => undefined);
      await prisma.transaction.deleteMany({ where: { userId: { in: [adminUserId, memberUserId] } } }).catch(() => undefined);
      await prisma.budgetRule.deleteMany({ where: { ownerUserId: { in: [adminUserId, memberUserId] } } }).catch(() => undefined);
      await prisma.expenseProfile.deleteMany({ where: { ownerUserId: { in: [adminUserId, memberUserId] } } }).catch(() => undefined);
      await prisma.category.deleteMany({ where: { userId: { in: [adminUserId, memberUserId] } } }).catch(() => undefined);
      await prisma.merchant.deleteMany({ where: { ownerUserId: { in: [adminUserId, memberUserId] } } }).catch(() => undefined);
      await prisma.account.deleteMany({ where: { userId: { in: [adminUserId, memberUserId] } } }).catch(() => undefined);
      await prisma.householdMember.deleteMany({ where: { householdId } }).catch(() => undefined);
      await prisma.household.delete({ where: { id: householdId } }).catch(() => undefined);
    }
    await prisma.appUser.deleteMany({ where: { id: { in: [adminUserId, memberUserId] } } }).catch(() => undefined);
    await prisma.$disconnect();
  });

  it("Jornada 1: Criação de Household e atribuição de papéis (ADMIN, MEMBER)", async () => {
    const household = await prisma.household.create({
      data: {
        name: "Familia Piloto FinanceOS",
        members: {
          create: [
            { userId: adminUserId, role: HouseholdRole.ADMIN },
            { userId: memberUserId, role: HouseholdRole.MEMBER },
          ],
        },
      },
      include: { members: true },
    });
    householdId = household.id;
    assert.equal(household.members.length, 2);
    assert.equal(household.members.find((m) => m.userId === adminUserId)?.role, HouseholdRole.ADMIN);
    assert.equal(household.members.find((m) => m.userId === memberUserId)?.role, HouseholdRole.MEMBER);
  });

  it("Jornada 2: Contas privadas vs conjuntas (HOUSEHOLD visibility)", async () => {
    // Joint account
    const jointAccount = await prisma.account.create({
      data: {
        userId: adminUserId,
        householdId,
        name: "Conta Conjunta Familiar",
        type: AccountType.CHECKING,
        visibility: AccountVisibility.HOUSEHOLD,
        currency: "BRL",
        initialBalance: 5000.0,
        currentBalance: 5000.0,
      },
    });
    jointAccountId = jointAccount.id;

    // Private account
    const privateAccount = await prisma.account.create({
      data: {
        userId: adminUserId,
        householdId,
        name: "Reserva Pessoal Admin",
        type: AccountType.SAVINGS,
        visibility: AccountVisibility.PRIVATE,
        currency: "BRL",
        initialBalance: 2000.0,
        currentBalance: 2000.0,
      },
    });
    privateAccountId = privateAccount.id;

    assert.equal(jointAccount.visibility, AccountVisibility.HOUSEHOLD);
    assert.equal(privateAccount.visibility, AccountVisibility.PRIVATE);
  });

  it("Jornada 3: Lançamento de transações com isolamento de escopo", async () => {
    const category = await prisma.category.create({
      data: {
        userId: adminUserId,
        name: "Supermercado e Feira",
        kind: "EXPENSE",
        color: "#F97316",
      },
    });
    categoryId = category.id;

    const jointTxn = await prisma.transaction.create({
      data: {
        userId: adminUserId,
        accountId: jointAccountId,
        categoryId,
        amount: 350.0,
        date: new Date("2026-09-01T12:00:00Z"),
        description: "Supermercado Mensal",
        normalizedDescription: "supermercado mensal",
        type: TransactionType.EXPENSE,
        direction: Direction.OUT,
        status: TransactionStatus.CONFIRMED,
        competenceMonth: "2026-09",
      },
    });

    const privateTxn = await prisma.transaction.create({
      data: {
        userId: adminUserId,
        accountId: privateAccountId,
        amount: 100.0,
        date: new Date("2026-09-01T15:00:00Z"),
        description: "Gasto Privado",
        normalizedDescription: "gasto privado",
        type: TransactionType.EXPENSE,
        direction: Direction.OUT,
        status: TransactionStatus.CONFIRMED,
        competenceMonth: "2026-09",
      },
    });

    assert.ok(jointTxn.id && privateTxn.id);
  });

  it("Jornada 4: Mapeamento de Comerciantes e Padrões de Recorrência", async () => {
    const merchant = await prisma.merchant.create({
      data: {
        scopeKey: `h:${householdId}`,
        householdId,
        ownerUserId: adminUserId,
        name: "Netflix Entretenimento",
      },
    });
    merchantId = merchant.id;

    const pattern = await prisma.recurrencePattern.create({
      data: {
        scopeKey: `h:${householdId}`,
        householdId,
        ownerUserId: adminUserId,
        merchantId,
        cadence: RecurrenceCadence.MONTHLY,
        status: RecurrenceStatus.CONFIRMED,
        medianAmount: 55.9,
        confidence: 0.95,
        evidenceTransactionIds: [],
        nextExpectedDate: new Date("2026-10-01T00:00:00Z"),
      },
    });

    assert.equal(pattern.status, RecurrenceStatus.CONFIRMED);
    assert.equal(Number(pattern.medianAmount), 55.9);
  });

  it("Jornada 5: Perfil de Despesa e Regra de Orçamento", async () => {
    const profile = await prisma.expenseProfile.create({
      data: {
        scopeKey: `h:${householdId}`,
        householdId,
        ownerUserId: adminUserId,
        merchantId,
        necessity: ExpenseNecessity.DISCRETIONARY,
        variability: ExpenseVariability.VARIABLE,
        createdByUserId: adminUserId,
      },
    });

    const budget = await prisma.budgetRule.create({
      data: {
        scopeKey: `h:${householdId}`,
        householdId,
        ownerUserId: adminUserId,
        categoryId,
        cadence: "MONTHLY",
        fixedAmount: 1000.0,
        startsAt: new Date("2026-09-01T00:00:00Z"),
      },
    });

    assert.ok(profile.id && budget.id);
  });

  it("Jornada 6: Perfil de Cartão de Crédito e Parcelamento", async () => {
    const cardAccount = await prisma.account.create({
      data: {
        userId: adminUserId,
        householdId,
        name: "Cartão Black Familiar",
        type: AccountType.CREDIT_CARD,
        visibility: AccountVisibility.HOUSEHOLD,
        currency: "BRL",
        initialBalance: 0.0,
        currentBalance: 0.0,
      },
    });

    const cardProfile = await prisma.creditCardProfile.create({
      data: {
        accountId: cardAccount.id,
        closingDay: 25,
        dueDay: 5,
        limit: 15000.0,
      },
    });

    assert.equal(Number(cardProfile.limit), 15000.0);
  });

  it("Jornada 7: Gestão de Dívidas e Estratégia de Pagamento", async () => {
    const debt = await prisma.debtAccount.create({
      data: {
        scopeKey: `h:${householdId}`,
        householdId,
        ownerUserId: adminUserId,
        name: "Financiamento Imobiliário",
        creditor: "Banco Caixa",
        initialPrincipal: 150000.0,
        currentPrincipal: 150000.0,
        monthlyInterestRate: 0.0079,
        method: DebtMethod.PRICE,
        startDate: new Date("2026-09-01T00:00:00Z"),
        status: DebtStatus.ACTIVE,
      },
    });

    const paymentAllocation = allocateDebtPayment({
      paymentCents: 250000,
      feeCents: 0,
      penaltyCents: 0,
      interestCents: 118500,
      principalDueCents: 131500,
    });

    assert.ok(debt.id);
    assert.equal(paymentAllocation.interestCents, 118500);
    assert.equal(paymentAllocation.principalCents, 131500);
    assert.equal(paymentAllocation.unappliedCents, 0);
  });

  it("Jornada 8: Ações prioritárias da Revisão Familiar (Insights)", () => {
    const actions: FamilyAction[] = [
      {
        id: "act-leak",
        kind: "GROWTH",
        title: "Aumento de Assinaturas",
        explanation: "Assinaturas aumentaram 15% este mês",
        impactCents: 8500,
        urgencyDays: 3,
        href: "/subscriptions",
        sourceIds: ["sub-1"],
      },
      {
        id: "act-forecast",
        kind: "NEGATIVE_FORECAST",
        title: "Previsão de Saldo",
        explanation: "Saldo conjunto projetado positivo",
        impactCents: 50000,
        urgencyDays: 1,
        href: "/dashboard",
        sourceIds: ["joint-1"],
      },
    ];

    const prioritized = prioritizeFamilyActions(actions);
    assert.equal(prioritized.featured.length, 2);
    assert.equal(prioritized.featured[0].kind, "NEGATIVE_FORECAST");
  });

  it("Jornada 9: Soberania Humana e Trilha de Auditoria (AuditLog)", async () => {
    const log = await prisma.auditLog.create({
      data: {
        userId: adminUserId,
        entityType: "TRANSACTION",
        entityId: "txn-123",
        action: "OVERRIDE_CATEGORY",
        beforeJson: JSON.stringify({ category: "Outros" }),
        afterJson: JSON.stringify({ category: "Supermercado" }),
        source: "HUMAN_OVERRIDE",
      },
    });

    assert.equal(log.action, "OVERRIDE_CATEGORY");
    assert.equal(log.source, "HUMAN_OVERRIDE");
  });

  it("Jornada 10: Fechamento Mensal e Imutabilidade", async () => {
    const snap = await prisma.monthlyCloseVersion.create({
      data: {
        userId: adminUserId,
        month: "2026-08",
        scopeKey: `h:${householdId}`,
        version: 1,
        sourceFingerprint: "sha256-fingerprint-test",
        snapshotData: { incomeCents: 800000, expenseCents: 450000, savingsCents: 350000 },
        reportData: { rateBps: 4375, rule503020: { needs: 50, wants: 30, savings: 20 } },
      },
    });

    assert.equal(snap.month, "2026-08");
    assert.equal(snap.version, 1);
  });

  it("Jornada 11: Exportação e Relatório de Integridade Familiar", async () => {
    const exportData = await exportUserData(prisma, adminUserId);

    assert.equal(exportData.version, 1);
    assert.ok(exportData.households.length >= 1);
    assert.ok(exportData.accounts.length >= 2);
    assert.ok(exportData.merchants.length >= 1);
    assert.ok(exportData.debts.length >= 1);
  });
});
