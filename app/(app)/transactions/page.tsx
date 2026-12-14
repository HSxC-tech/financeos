import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { Direction, TransactionType, ReviewStatus } from "@prisma/client";
import { createTransactionSchema } from "@/lib/validators/transaction.schema";
import { createLedgerMutationService, LedgerMutationServiceError } from "@/lib/application/transactions/ledger-mutation-service";
import { createTransferService, TransferServiceError } from "@/lib/application/transfers/transfer-service";
import { createTransferSchema } from "@/lib/validators/transfer.schema";
import { PageHeader } from "@/components/layout/page-header";
import { pageContent } from "@/lib/content/pt-BR/pages";
import { EmptyState } from "@/components/layout/empty-state";
import { emptyStateContent } from "@/lib/content/pt-BR/empty-states";
import { AccountScopeSelector } from "@/components/accounts/account-scope-selector";
import { resolveAccountScope } from "@/lib/finance/account-scope";
import { inferFromAmount, toCanonicalAmount } from "@/lib/finance/inference";
import { buildTransactionListWhere, resolveTransactionListFilters, resolveTransactionPagination, type TransactionListQuery } from "@/lib/finance/transaction-list-filters";
import { TransactionTableRow } from "@/components/transactions/transaction-table-row";
import { TransactionFilterForm } from "@/components/transactions/transaction-filter-form";
import { TransactionPaginationControls } from "@/components/transactions/transaction-pagination-controls";
import { CreateTransactionForm } from "@/components/transactions/create-transaction-form";
import { CreateTransferForm } from "@/components/transactions/create-transfer-form";

export const dynamic = "force-dynamic";

const ledgerMutationService = createLedgerMutationService();
const transferService = createTransferService();

async function createTransferAction(formData: FormData) {
  "use server";
  try {
    const userId = await requireCurrentUserId();
    const input = createTransferSchema.parse({
      sourceAccountId: String(formData.get("sourceAccountId") || ""),
      destinationAccountId: String(formData.get("destinationAccountId") || ""),
      amount: String(formData.get("amount") || ""),
      date: String(formData.get("date") || ""),
      description: String(formData.get("description") || ""),
    });
    await transferService.create({ userId, ...input });
    revalidatePath("/transactions");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    if (error instanceof TransferServiceError) return { success: false, error: "Contas de transferência inválidas." };
    return { success: false, error: "Não foi possível realizar a transferência." };
  }
}

async function createTransactionAction(formData: FormData) {
  "use server";

  try {
    const userId = await requireCurrentUserId();
    const raw = {
      accountId: String(formData.get("accountId") || ""),
      categoryId: String(formData.get("categoryId") || "") || null,
      type: String(formData.get("type") || "") || null,
      direction: String(formData.get("direction") || "") || null,
      amount: Number(formData.get("amount")),
      date: new Date(String(formData.get("date"))),
      description: String(formData.get("description") || ""),
      notes: String(formData.get("notes") || "") || null,
    };

    const input = createTransactionSchema.parse(raw);
    const signedAmount = input.amount;
    const canonicalAmount = toCanonicalAmount(signedAmount);

    const hasType = Boolean(input.type);
    const hasDirection = Boolean(input.direction);
    const kind = String(formData.get("transactionKind") || "");

    let type: TransactionType;
    let direction: Direction;

    if (hasType && hasDirection) {
      type = input.type as TransactionType;
      direction = input.direction as Direction;
    } else if (hasType || hasDirection) {
      return { success: false, error: "Tipo e movimentação devem ser definidos juntos em Controles avançados." };
    } else if (kind === "EXPENSE") {
      type = TransactionType.EXPENSE;
      direction = Direction.OUT;
    } else if (kind === "INCOME") {
      type = TransactionType.INCOME;
      direction = Direction.IN;
    } else {
      const inferred = inferFromAmount(signedAmount);
      type = inferred.type;
      direction = inferred.direction;
    }

    await ledgerMutationService.createTransaction({
      userId,
      accountId: input.accountId,
      categoryId: input.categoryId,
      type,
      direction,
      amount: canonicalAmount,
      date: input.date,
      description: input.description,
      notes: input.notes,
      reviewStatus: ReviewStatus.REVIEWED,
      source: "manual",
    });

    revalidatePath("/transactions");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    if (error instanceof LedgerMutationServiceError) {
      return { success: false, error: "Conta, categoria ou transação não encontrada." };
    }
    return { success: false, error: "Não foi possível criar a transação. Verifique os campos." };
  }
}

async function updateTransactionAction(formData: FormData) {
  "use server";

  try {
    const userId = await requireCurrentUserId();
    const raw = {
      transactionId: String(formData.get("transactionId") || ""),
      accountId: String(formData.get("accountId") || ""),
      categoryId: String(formData.get("categoryId") || "") || null,
      type: String(formData.get("type") || "") || null,
      direction: String(formData.get("direction") || "") || null,
      amount: Number(formData.get("amount")),
      date: new Date(String(formData.get("date"))),
      description: String(formData.get("description") || ""),
      notes: String(formData.get("notes") || "") || null,
    };

    if (!raw.transactionId) {
      return { success: false, error: "Transação não encontrada." };
    }

    const updateData: {
      accountId?: string;
      categoryId?: string | null;
      type?: TransactionType;
      direction?: Direction;
      amount?: number;
      date?: Date;
      description?: string;
      notes?: string | null;
    } = {
      accountId: raw.accountId,
      description: raw.description,
      notes: raw.notes,
      date: raw.date,
      amount: raw.amount ? Math.abs(raw.amount) : undefined,
    };

    updateData.categoryId = raw.categoryId;
    if (raw.type && raw.direction) {
      updateData.type = raw.type as TransactionType;
      updateData.direction = raw.direction as Direction;
    } else if (raw.type || raw.direction) {
      return { success: false, error: "Tipo e movimentação devem ser definidos juntos em Controles avançados." };
    }

    await ledgerMutationService.updateTransaction({
      userId,
      transactionId: raw.transactionId,
      ...updateData,
    });

    revalidatePath("/transactions");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    if (error instanceof LedgerMutationServiceError) {
      return { success: false, error: "Transação não encontrada ou não autorizada." };
    }
    return { success: false, error: "Não foi possível atualizar a transação." };
  }
}

async function softDeleteTransactionAction(formData: FormData) {
  "use server";

  try {
    const userId = await requireCurrentUserId();
    const transactionId = String(formData.get("transactionId") || "");

    if (!transactionId) {
      return { success: false, error: "Transação não encontrada." };
    }

    await ledgerMutationService.softDeleteTransaction({
      userId,
      transactionId,
    });

    revalidatePath("/transactions");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    if (error instanceof LedgerMutationServiceError) {
      return { success: false, error: "Transação não encontrada ou não autorizada." };
    }
    return { success: false, error: "Não foi possível excluir a transação." };
  }
}

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<TransactionListQuery> }) {
  const userId = await requireCurrentUserId();
  const today = new Date().toISOString().slice(0, 10);
  const query = await searchParams;
  const filters = resolveTransactionListFilters(query);
  const selectedAccountIds = await resolveAccountScope(prisma, { userId, accountIds: filters.accountIds });
  const where = buildTransactionListWhere(userId, selectedAccountIds, filters);
  const exportParams = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    const resolved = Array.isArray(value) ? value[0] : value;
    if (resolved && key !== "page" && key !== "pageSize") exportParams.set(key, resolved);
  }
  const exportHref = `/api/transactions/export?${exportParams.toString()}`;
  const [accounts, categories, total] = await Promise.all([
    prisma.account.findMany({ where: { userId, deletedAt: null }, orderBy: { name: "asc" } }),
    prisma.category.findMany({ where: { userId, isActive: true }, orderBy: { name: "asc" } }),
    prisma.transaction.count({ where }),
  ]);
  const pagination = resolveTransactionPagination(total, filters);
  const transactions = await prisma.transaction.findMany({
    where,
    include: { account: true, category: true },
    orderBy: { date: "desc" },
    skip: (pagination.page - 1) * pagination.pageSize,
    take: pagination.pageSize,
  });

  const accountOptions = accounts.map(({ id, name }) => ({ id, name }));
  const accountOptionsWithActive = accounts.map(({ id, name, isActive }) => ({ id, name, isActive }));
  const categoryOptions = categories.map(({ id, name, color, kind }) => ({ id, name, color, kind }));

  const serializedTransactions = transactions.map((tx) => ({
    id: tx.id,
    date: tx.date,
    description: tx.description,
    displayDescription: tx.displayDescription,
    history: tx.history,
    notes: tx.notes,
    rawDescription: tx.rawDescription,
    rawHistory: tx.rawHistory,
    accountId: tx.accountId,
    account: { id: tx.account.id, name: tx.account.name },
    categoryId: tx.categoryId,
    category: tx.category ? { id: tx.category.id, name: tx.category.name, color: tx.category.color } : null,
    type: tx.type,
    direction: tx.direction,
    amount: Number(tx.amount),
    categorizationSource: tx.categorizationSource,
  }));

  return (
    <div className="grid gap-6">
      <PageHeader content={pageContent.transactions} action={<AccountScopeSelector accounts={accountOptions} selectedIds={selectedAccountIds} />} />

      <CreateTransactionForm
        accounts={accountOptions}
        categories={categoryOptions}
        today={today}
        onCreateAction={createTransactionAction}
      />

      <CreateTransferForm
        accounts={accountOptionsWithActive}
        today={today}
        onCreateTransferAction={createTransferAction}
      />

      <TransactionFilterForm
        accountsQuery={query.accounts ? String(query.accounts) : ""}
        preset={filters.period.preset}
        from={filters.period.from || ""}
        to={filters.period.to || ""}
        categoryId={filters.categoryId}
        type={filters.type}
        status={filters.status}
        search={filters.search}
        categories={categoryOptions}
      />

      <div className="flex justify-end">
        <a className="button-secondary" href={exportHref}>
          Exportar transações filtradas
        </a>
      </div>

      <TransactionPaginationControls
        total={pagination.total}
        page={pagination.page}
        totalPages={pagination.totalPages}
        pageSize={pagination.pageSize}
        exportParams={Array.from(exportParams.entries())}
      />

      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-neutral-200 text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-500">
              <th className="py-3 pl-4 pr-3">Data</th>
              <th className="px-3 py-3">Descrição</th>
              <th className="px-3 py-3">Conta</th>
              <th className="px-3 py-3">Categoria</th>
              <th className="px-3 py-3">Tipo</th>
              <th className="px-3 py-3 text-right">Valor</th>
              <th className="py-3 pl-3 pr-4">Ações</th>
            </tr>
          </thead>
          <tbody>
            {serializedTransactions.length === 0 && (
              <tr>
                <td colSpan={7} className="p-4">
                  <EmptyState {...emptyStateContent.transactions} />
                </td>
              </tr>
            )}
            {serializedTransactions.map((transaction) => (
              <TransactionTableRow
                key={transaction.id}
                transaction={transaction}
                accounts={accountOptions}
                categories={categoryOptions}
                onUpdateAction={updateTransactionAction}
                onDeleteAction={softDeleteTransactionAction}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
