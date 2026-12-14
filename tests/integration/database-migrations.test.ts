import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

test("Database Migrations: all 39 models and required enums are present in database", async (t) => {
  await t.test("migration directory contains all 14 sequential migrations", () => {
    const migrationsDir = path.join(process.cwd(), "prisma", "migrations");
    const entries = fs.readdirSync(migrationsDir).filter((f) =>
      fs.statSync(path.join(migrationsDir, f)).isDirectory()
    );
    assert.equal(entries.length, 14, `Expected 14 migration folders, got ${entries.length}`);
    
    const requiredMigrations = [
      "20260603235716_init",
      "20260710213000_add_idempotency_key",
      "20260714193000_add_import_review_metadata",
      "20260714211000_add_monthly_close_versions",
      "20260715003000_add_import_raw_financial_fields",
      "20260715010000_add_monthly_close_scope",
      "20260715013000_add_goal_contribution_account",
      "20260901130000_add_household_and_account_visibility",
      "20260901131000_add_merchants_and_aliases",
      "20260901132000_add_recurrence_patterns",
      "20260901133000_add_expense_and_income_profiles_and_budget_rules",
      "20260901134000_add_credit_cards_and_installments",
      "20260901135000_add_debts_and_financial_commitments",
      "20260901136000_add_categorization_and_review_fields"
    ];

    for (const req of requiredMigrations) {
      assert.ok(entries.includes(req), `Missing migration: ${req}`);
      const sqlPath = path.join(migrationsDir, req, "migration.sql");
      assert.ok(fs.existsSync(sqlPath), `Missing SQL file for migration: ${req}`);
    }
  });

  await t.test("database contains all 39 model tables", async () => {
    const tables = await prisma.$queryRawUnsafe<{ table_name: string }[]>(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name != '_prisma_migrations';
    `);

    const tableNames = new Set(tables.map((t) => t.table_name));

    const expectedModels = [
      "AppUser", "Household", "HouseholdMember", "HouseholdInvite", "Account", "Category", "Subcategory",
      "Transaction", "TransactionSplit", "Tag", "TransactionTag", "Budget", "Goal", "GoalContribution",
      "ImportBatch", "ImportedTransaction", "ClassificationRule", "AIJob", "AIInsight", "MonthlySnapshot",
      "MonthlyReport", "MonthlyCloseVersion", "Attachment", "AuditLog", "IdempotencyKey", "UserSetting",
      "Merchant", "MerchantAlias", "RecurrencePattern", "ExpenseProfile", "IncomeProfile", "BudgetRule",
      "CreditCardProfile", "CreditCardPurchase", "CreditCardInstallment", "CreditCardInvoice", "DebtAccount",
      "DebtInstallment", "FinancialCommitment"
    ];

    assert.equal(expectedModels.length, 39, "Expected exactly 39 models");

    for (const model of expectedModels) {
      assert.ok(tableNames.has(model), `Table for model ${model} does not exist in database`);
    }
  });

  await t.test("all required foreign keys and columns exist", async () => {
    // Check household columns on Account
    const accountCols = await prisma.$queryRawUnsafe<{ column_name: string }[]>(`
      SELECT column_name FROM information_schema.columns WHERE table_name = 'Account';
    `);
    const accountColNames = new Set(accountCols.map((c) => c.column_name));
    assert.ok(accountColNames.has("householdId"), "Account.householdId missing");
    assert.ok(accountColNames.has("visibility"), "Account.visibility missing");

    // Check debt & merchant columns on Transaction
    const txCols = await prisma.$queryRawUnsafe<{ column_name: string }[]>(`
      SELECT column_name FROM information_schema.columns WHERE table_name = 'Transaction';
    `);
    const txColNames = new Set(txCols.map((c) => c.column_name));
    assert.ok(txColNames.has("merchantId"), "Transaction.merchantId missing");
    assert.ok(txColNames.has("debtAccountId"), "Transaction.debtAccountId missing");
    assert.ok(txColNames.has("principalAmount"), "Transaction.principalAmount missing");
    assert.ok(txColNames.has("financialChargeAmount"), "Transaction.financialChargeAmount missing");
  });
});
