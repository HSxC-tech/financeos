import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Direction, ImportStatus, ReviewStatus, TransactionType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { resolveStatementImporter } from "@/lib/imports/statement-importer";
import { duplicateReason } from "@/lib/imports/deduplication";
import { csvMappingSchema } from "@/lib/validators/import.schema";
import { createLedgerMutationService } from "@/lib/application/transactions/ledger-mutation-service";
import { classifyByBasicHeuristic, classifyWithRules } from "@/lib/finance/classification";
import { formatBankDescription, normalizeDescription } from "@/lib/finance/normalizer";
import { formatBRL, toNumber } from "@/lib/finance/money";
import { getDefaultTypeFromDirection, getDirectionFromAmount } from "@/lib/finance/transactions";
import { importStatusLabel, transactionTypeLabel } from "@/lib/content/pt-BR/finance";
import { formatDateBR } from "@/lib/finance/dates";
import { PageHeader } from "@/components/layout/page-header";
import { pageContent } from "@/lib/content/pt-BR/pages";
import { EmptyState } from "@/components/layout/empty-state";
import { emptyStateContent } from "@/lib/content/pt-BR/empty-states";
import { ConfirmSubmitButton, SubmitButton } from "@/components/forms/submit-button";
import { AccountScopeSelector } from "@/components/accounts/account-scope-selector";
import { BulkReviewControls } from "@/components/imports/bulk-selection-count";
import { reconcileBalances } from "@/lib/imports/reconciliation";
import { resolveAccountScope } from "@/lib/finance/account-scope";
import { createImportReviewService } from "@/lib/application/imports/import-review-service";
import { buildReviewSearchWhere, reviewFilterWhere, reviewFilters } from "@/lib/imports/review-filters";
import { ImportReviewDrawer } from "@/components/imports/import-review-drawer";
import { buildDuplicateReviewIndex } from "@/lib/imports/duplicate-review-index";
import { ImportPreview, ImportStepper, ImportSummary, UploadDrop } from "@/components/elements/import-preview";

const MAX_CSV_BYTES = 1024 * 1024;

export const dynamic = "force-dynamic";

const ledgerMutationService = createLedgerMutationService();
const importReviewService = createImportReviewService();

async function uploadCsv(formData: FormData) {
  "use server";

  const userId = await requireCurrentUserId();
  const accountId = String(formData.get("accountId") || "");
  const source = String(formData.get("source") || "csv").trim() || "csv";
  const file = formData.get("file");

  if (!accountId || !(file instanceof File) || file.size === 0) {
    throw new Error("Selecione uma conta e um arquivo CSV.");
  }

  if (file.size > MAX_CSV_BYTES) {
    throw new Error("CSV acima de 1 MB. Divida o arquivo antes de importar.");
  }

  const account = await prisma.account.findFirst({ where: { id: accountId, userId, deletedAt: null } });
  if (!account) throw new Error("Conta invalida para importacao.");

  const fileContent = await file.arrayBuffer();
  const fileObj = { name: file.name, mimeType: file.type, content: fileContent };
  const importer = resolveStatementImporter(fileObj);
  const initialStatement = importer.parse(fileObj);
  const inferredMapping = initialStatement.suggestedMapping ?? { date: "", description: "" };
  const requestedMapping = Object.fromEntries(["date", "description", "amount", "debit", "credit", "history", "balance"].map((field) => [field, String(formData.get(`${field}Column`) || "").trim()]));
  const mappingResult = initialStatement.format === "csv" ? csvMappingSchema.safeParse({
    date: requestedMapping.date || inferredMapping.date,
    description: requestedMapping.description || inferredMapping.description,
    amount: requestedMapping.amount || inferredMapping.amount || undefined,
    debit: requestedMapping.debit || inferredMapping.debit || undefined,
    credit: requestedMapping.credit || inferredMapping.credit || undefined,
    history: requestedMapping.history || inferredMapping.history || undefined,
    balance: requestedMapping.balance || inferredMapping.balance || undefined,
  }) : { success: true, data: { date: "date", description: "description" } };
  if (!mappingResult.success) redirect("/imports?error=mapping");
  const mapping = mappingResult.data;
  const parsedStatement = importer.parse(fileObj, mapping);
  const parsedRows = parsedStatement.rows;
  if (parsedRows.length === 0) throw new Error("Nenhuma linha valida encontrada no CSV.");

  const validRows = parsedRows.filter((row) => row.valid);
  const reconciliation = reconcileBalances(parsedRows.filter((row) => row.valid).map((row) => ({ amount: row.amount, balanceAfter: row.balanceAfter, rowNumber: row.rowNumber })));
  const dates = validRows.map((row) => row.date.getTime());
  const existingTransactions = await prisma.transaction.findMany({
    where: {
      userId,
      accountId,
      deletedAt: null,
      ...(dates.length > 0 ? { date: {
        gte: new Date(Math.min(...dates) - 24 * 60 * 60 * 1000),
        lte: new Date(Math.max(...dates) + 24 * 60 * 60 * 1000),
      } } : {}),
    },
    select: { amount: true, date: true, normalizedDescription: true },
  });

  const [categories, rules] = await Promise.all([
    prisma.category.findMany({ where: { userId, isActive: true } }),
    prisma.classificationRule.findMany({ where: { userId, active: true }, orderBy: { confidence: "desc" } }),
  ]);

  const batch = await prisma.importBatch.create({
    data: {
      userId,
      accountId,
      fileName: file.name,
      source,
      status: ImportStatus.REVIEWING,
      totalRows: parsedRows.length,
      invalidRows: parsedRows.length - validRows.length,
      delimiter: parsedStatement.delimiter,
      mappingJson: mapping,
      importedTransactions: {
        create: parsedRows.map((row) => {
          const normalizedDescription = row.description ? normalizeDescription(row.description) : null;
          const direction = row.valid ? getDirectionFromAmount(row.amount) : Direction.NEUTRAL;
          const fallbackType = getDefaultTypeFromDirection(direction);
          const classification =
            classifyWithRules({ description: row.description, amount: row.amount }, rules) ||
            classifyByBasicHeuristic({ description: row.description, amount: row.amount }, categories);
          const reason = row.valid ? duplicateReason({ accountId, date: row.date, amount: row.amount, normalizedDescription }, existingTransactions.map((transaction) => ({ accountId, date: transaction.date, amount: toNumber(transaction.amount), normalizedDescription: transaction.normalizedDescription }))) : null;

          return {
            rawData: { ...row.raw, rowNumber: row.rowNumber },
            parsedDate: row.valid ? row.date : null,
            parsedAmount: row.valid ? row.amount : null,
            parsedDescription: row.description || null,
            history: row.history || null,
            rawDescription: row.description || null,
            rawHistory: row.history || null,
            displayDescription: row.description ? formatBankDescription(row.description) : null,
            balanceAfter: row.balanceAfter,
            rawPayload: row.raw,
            normalizedDescription,
            duplicateProbability: reason ? 1 : 0,
            duplicateReason: reason,
            suggestedCategoryId: classification.categoryId,
            suggestedType: classification.type || fallbackType,
            confidenceScore: classification.confidence,
            needsReview: !row.valid || classification.needsReview || Boolean(reason),
            isValid: row.valid,
            included: row.valid,
            ignored: false,
          };
        }),
      },
    },
  });

  await prisma.auditLog.create({
    data: {
      userId,
      entityType: "importBatch",
      entityId: batch.id,
      action: "upload_csv",
      afterJson: { fileName: file.name, totalRows: parsedRows.length, source, reconciliation },
    },
  });

  revalidatePath("/imports");
}

async function bulkReview(formData: FormData) {
  "use server";
  const userId = await requireCurrentUserId();
  const batchId = String(formData.get("batchId") || "");
  const action = String(formData.get("bulkAction") || "") as "include" | "ignore" | "category" | "type";
  const categoryId = String(formData.get("bulkCategoryId") || "").trim();
  const suggestedType = String(formData.get("bulkSuggestedType") || "").trim();
  const rowIds = formData.getAll("rowId").map(String).filter(Boolean);
  try {
    if (!["include", "ignore", "category", "type"].includes(action)) throw new Error("Ação em lote inválida.");
    await importReviewService.bulkReview({
      userId,
      batchId,
      rowIds,
      action,
      categoryId: categoryId || undefined,
      suggestedType: suggestedType ? suggestedType as TransactionType : undefined,
    });
  } catch {
    redirect("/imports?error=bulk");
  }
  revalidatePath("/imports");
}

async function resolveDuplicate(formData: FormData) {
  "use server";
  const userId = await requireCurrentUserId();
  const decision = String(formData.get("duplicateDecision") || "") as "keep_new" | "ignore_new" | "not_duplicate" | "review";
  try {
    await importReviewService.resolveDuplicate({
      userId,
      batchId: String(formData.get("batchId") || ""),
      rowId: String(formData.get("rowId") || ""),
      decision,
    });
  } catch {
    redirect("/imports?error=duplicate");
  }
  revalidatePath("/imports");
}

async function confirmBatch(formData: FormData) {
  "use server";

  const userId = await requireCurrentUserId();
  const batchId = String(formData.get("batchId") || "");
  if (!batchId) throw new Error("Lote invalido.");

  const batch = await prisma.importBatch.findFirst({
    where: { id: batchId, userId },
    include: { importedTransactions: true },
  });

  if (!batch) throw new Error("Lote nao encontrado.");
  if (batch.status === ImportStatus.CONFIRMED) return;

  const importableRows = batch.importedTransactions.filter(
    (row) => row.included && !row.ignored && row.isValid && row.parsedDate && row.parsedAmount && row.parsedDescription,
  );

  for (const row of importableRows) {
    const amount = toNumber(row.parsedAmount);
    const direction = getDirectionFromAmount(amount);

    await ledgerMutationService.createTransaction({
      userId,
      accountId: batch.accountId,
      categoryId: row.suggestedCategoryId,
      type: row.suggestedType || getDefaultTypeFromDirection(direction),
      direction,
      amount,
      date: row.parsedDate as Date,
      description: row.parsedDescription as string,
      history: row.history,
      rawDescription: row.rawDescription,
      rawHistory: row.rawHistory,
      displayDescription: row.displayDescription,
      balanceAfter: row.balanceAfter ? toNumber(row.balanceAfter) : null,
      rawPayload: row.rawPayload as never,
      source: batch.source,
      importBatchId: batch.id,
      externalId: `csv:${batch.id}:${row.id}`,
      confidenceScore: row.confidenceScore || undefined,
      reviewStatus: row.needsReview ? ReviewStatus.NEEDS_REVIEW : ReviewStatus.AUTO_CONFIRMED,
      idempotencyKey: `csv:${batch.id}:${row.id}`,
    });
  }

  await prisma.$transaction(async (tx) => {
    await tx.importBatch.update({
      where: { id: batch.id },
      data: {
        status: ImportStatus.CONFIRMED,
        importedRows: importableRows.length,
        errorRows: batch.importedTransactions.filter((row) => !row.isValid).length,
        invalidRows: batch.importedTransactions.filter((row) => !row.isValid).length,
        ignoredRows: batch.importedTransactions.filter((row) => row.ignored || !row.included).length,
        duplicateOverrideRows: batch.importedTransactions.filter((row) => row.duplicateOverride).length,
      },
    });

    await tx.auditLog.create({
      data: {
        userId,
        entityType: "importBatch",
        entityId: batch.id,
        action: "confirm_csv",
        afterJson: { importedRows: importableRows.length, skippedRows: batch.importedTransactions.length - importableRows.length },
      },
    });
  });

  revalidatePath("/imports");
  revalidatePath("/transactions");
  revalidatePath("/dashboard");
}

export default async function ImportsPage({ searchParams }: { searchParams: Promise<{ error?: string; accounts?: string; filter?: string; q?: string; page?: string }> }) {
  const { error, accounts: accountsQuery, filter = "all", q = "" } = await searchParams;
  const queryPage = Number((await searchParams).page || "1"); const page = Number.isInteger(queryPage) && queryPage > 0 ? queryPage : 1; const pageSize = 100;
  const userId = await requireCurrentUserId();
  const selectedAccountIds = await resolveAccountScope(prisma, { userId, accountIds: accountsQuery?.split(",").filter(Boolean) });
  const rowWhere = reviewFilterWhere(filter);
  const searchWhere = buildReviewSearchWhere(q);
  const reviewScope = { importBatch: { userId, accountId: { in: selectedAccountIds } }, ...searchWhere };
  const [accounts, categories, batches, ...countResults] = await Promise.all([
    prisma.account.findMany({ where: { userId, deletedAt: null }, orderBy: { name: "asc" } }),
    prisma.category.findMany({ where: { userId, isActive: true }, orderBy: { name: "asc" } }),
    prisma.importBatch.findMany({
      where: { userId, accountId: { in: selectedAccountIds } },
      include: {
        account: true,
        importedTransactions: { where: { ...rowWhere, ...searchWhere }, orderBy: { createdAt: "asc" }, skip: (page - 1) * pageSize, take: pageSize },
        _count: { select: { importedTransactions: { where: { ...rowWhere, ...searchWhere } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    ...reviewFilters.map((item) => prisma.importedTransaction.count({ where: { ...reviewScope, ...reviewFilterWhere(item.value) } })),
  ]);
  const reviewCounts = Object.fromEntries(reviewFilters.map((item, index) => [item.value, countResults[index] as number]));
  const batchAccountIds = [...new Set(batches.map((batch) => batch.accountId))];
  const existingForDuplicateReview = batchAccountIds.length ? await prisma.transaction.findMany({ where: { userId, accountId: { in: batchAccountIds }, deletedAt: null }, select: { accountId: true, date: true, amount: true, normalizedDescription: true, description: true } }) : [];
  const duplicateReviewIndex = buildDuplicateReviewIndex(existingForDuplicateReview.map((transaction) => ({
    accountId: transaction.accountId,
    date: transaction.date,
    amount: Number(transaction.amount),
    normalizedDescription: transaction.normalizedDescription,
    description: transaction.description,
  })));
  const duplicateCandidate = (accountId: string, row: { parsedDate: Date | null; parsedAmount: { toString(): string } | null; normalizedDescription: string | null }) =>
    duplicateReviewIndex.find({
      accountId,
      parsedDate: row.parsedDate,
      parsedAmount: row.parsedAmount ? Number(row.parsedAmount) : null,
      normalizedDescription: row.normalizedDescription,
    });

  return (
    <div className="grid gap-6">
      <PageHeader content={pageContent.imports} action={<AccountScopeSelector accounts={accounts.map(({ id, name }) => ({ id, name }))} selectedIds={selectedAccountIds} />} />

      <ImportStepper current={batches.length === 0 ? 1 : batches[0].status === ImportStatus.CONFIRMED ? 3 : 2} />

      {error === "mapping" && <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-800">Não reconheci as colunas do CSV. Informe no mapeamento os nomes exatos de Data, Descrição e Valor (ou Débito/Crédito) e envie novamente.</p>}
      {error === "bulk" && <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-800">Nenhuma linha foi alterada. Selecione linhas do lote e informe uma categoria ou tipo válido quando essa for a ação escolhida.</p>}
      {error === "duplicate" && <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-800">Não foi possível registrar a decisão sobre a duplicata. Atualize a página e tente novamente.</p>}

      <form className="grid grid-cols-1 gap-3 rounded-lg border border-neutral-200 bg-white p-3 sm:grid-cols-3" method="get">
        <input type="hidden" name="accounts" value={accountsQuery || ""}/>
        <input type="hidden" name="page" value="1"/>
        <select className="h-9 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none w-full" name="filter" defaultValue={filter}>
          {reviewFilters.map((item) => <option key={item.value} value={item.value}>{item.label} ({reviewCounts[item.value]})</option>)}
        </select>
        <input className="h-9 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none w-full" name="q" defaultValue={q} placeholder="Descrição, histórico, valor ou dd/mm/aaaa"/>
        <button className="h-9 px-3.5 text-sm font-medium rounded-md border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-50 cursor-pointer whitespace-nowrap w-full sm:w-auto" type="submit">
          Filtrar
        </button>
      </form>

      <form action={uploadCsv} className="grid gap-4 rounded-lg border border-neutral-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="grid gap-1.5">
          <label className="text-[13px] font-medium text-neutral-700">Conta</label>
          <select className="h-9 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none" name="accountId" required>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5">
          <label className="text-[13px] font-medium text-neutral-700">Origem</label>
          <input className="h-9 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none" name="source" defaultValue="csv" />
        </div>
        <div className="sm:col-span-2 lg:col-span-2">
          <UploadDrop><input className="h-9 rounded-md border border-neutral-300 bg-white px-3 text-sm text-neutral-900 max-w-sm" name="file" type="file" accept=".csv,text/csv" required /></UploadDrop>
        </div>
        <div className="flex items-end">
          <SubmitButton className="h-9 px-3.5 text-sm font-medium rounded-md bg-neutral-900 text-white hover:bg-neutral-800 cursor-pointer w-full" label="Carregar extrato" pendingLabel="Analisando extrato..." disabled={accounts.length === 0} />
        </div>
        <div className="sm:col-span-2 lg:col-span-4 grid gap-3 border-t border-neutral-200 pt-4">
          <p className="text-[13px] text-neutral-500">O sistema reconhece automaticamente os cabeçalhos e extratos com linhas iniciais. Use o mapeamento abaixo somente se a sua instituição usar nomes fora do comum.</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7">
            {[["dateColumn", "Data"], ["descriptionColumn", "Descrição"], ["amountColumn", "Valor"], ["debitColumn", "Débito"], ["creditColumn", "Crédito"], ["historyColumn", "Histórico"], ["balanceColumn", "Saldo"]].map(([name, label]) => (
              <div key={name} className="grid gap-1">
                <label className="text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-500">{label}</label>
                <input className="h-8 rounded-md border border-neutral-300 bg-white px-2.5 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none" name={name} placeholder={`Coluna de ${label.toLowerCase()}`} />
              </div>
            ))}
          </div>
        </div>
      </form>

      {batches.length === 0 && <EmptyState {...emptyStateContent.imports} />}
      {batches.map((batch) => {
        const totalRowsInReview = batch._count.importedTransactions;
        const pageStart = totalRowsInReview === 0 ? 0 : (page - 1) * pageSize + 1;
        const pageEnd = Math.min(page * pageSize, totalRowsInReview);
        const hasPreviousPage = page > 1;
        const hasNextPage = page * pageSize < totalRowsInReview;
        const pageHref = (targetPage: number) => `/imports?${new URLSearchParams({ ...(accountsQuery ? { accounts: accountsQuery } : {}), filter, ...(q ? { q } : {}), page: String(targetPage) })}`;
        const importableRows = batch.importedTransactions.filter((row) => row.included && row.isValid && !row.ignored).length;
        const reconciliation = reconcileBalances(batch.importedTransactions.filter((row) => row.parsedAmount).map((row, index) => ({ amount: toNumber(row.parsedAmount!), balanceAfter: row.balanceAfter ? toNumber(row.balanceAfter) : null, rowNumber: index + 1 })));
        return (
          <section key={batch.id} data-testid="import-batch" className="grid gap-4 rounded-lg border border-neutral-200 bg-white p-5">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-base font-semibold text-neutral-900">{batch.fileName}</h2>
                <p className="text-[13px] text-neutral-500">
                  {batch.account.name} · {importStatusLabel(batch.status)} · {batch.totalRows} linhas · {batch.invalidRows} inválidas · {batch.ignoredRows} ignoradas · {batch.duplicateOverrideRows} duplicatas aprovadas
                </p>
              </div>
              {reconciliation.checked > 0 && <p className={`text-[13px] ${reconciliation.discrepancies.length ? "text-amber-700" : "text-emerald-700"}`}>{reconciliation.discrepancies.length ? `${reconciliation.discrepancies.length} divergência(s) de saldo encontradas; a importação continua disponível para revisão.` : `Saldo reconciliado em ${reconciliation.checked} sequência(s).`}</p>}
              {batch.status !== ImportStatus.CONFIRMED && (
                <form action={confirmBatch}>
                  <input type="hidden" name="batchId" value={batch.id} />
                  <ConfirmSubmitButton label={`Confirmar ${importableRows} transações`} pendingLabel="Confirmando transações..." confirmation={`Confirmar ${importableRows} transações selecionadas? Esta ação incluirá os lançamentos no controle financeiro.`} disabled={importableRows === 0} />
                </form>
              )}
            </div>

            <ImportSummary total={batch.importedTransactions.length} categorized={batch.importedTransactions.filter((row) => !row.needsReview && row.included && !row.ignored).length} needsReview={batch.importedTransactions.filter((row) => row.needsReview).length} />
            <ImportPreview className="max-h-[70vh] overflow-auto">
              {batch.importedTransactions.length === 0 && <p className="rounded-md border border-neutral-200 bg-neutral-50 p-4 text-[13px] text-neutral-600">Nenhuma linha corresponde aos filtros atuais. Altere o estado, a busca ou as contas incluídas para continuar a revisão.</p>}
              {batch.status !== ImportStatus.CONFIRMED && batch.importedTransactions.length > 0 && <form id={`bulk-${batch.id}`} action={bulkReview} className="sticky top-0 z-20 mb-3 flex flex-wrap items-center gap-2 border-b border-neutral-200 bg-white py-3"><input type="hidden" name="batchId" value={batch.id}/><span className="text-[13px] font-medium text-neutral-700">Ações:</span><BulkReviewControls formId={`bulk-${batch.id}`} categories={categories.map(({ id, name }) => ({ id, name }))} transactionTypes={Object.values(TransactionType).map((type) => ({ value: type, label: transactionTypeLabel(type) }))} /></form>}
              <div className="grid gap-3 md:hidden">
                {batch.importedTransactions.map((row) => (
                  <article key={row.id} className="rounded-lg border border-neutral-200 p-3 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <label className="flex items-start gap-2"><input form={`bulk-${batch.id}`} data-bulk-row="true" type="checkbox" value={row.id} aria-label={`Selecionar ${row.displayDescription || row.parsedDescription || "linha"}`} disabled={batch.status === ImportStatus.CONFIRMED} /><span><span className="block font-medium text-neutral-900">{row.displayDescription || row.parsedDescription || "-"}</span>{row.history && <span className="block text-xs text-neutral-500">{row.history}</span>}</span></label>
                      <span className="font-semibold tabular-nums text-neutral-900">{row.parsedAmount ? formatBRL(toNumber(row.parsedAmount)) : "-"}</span>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs"><div><dt className="text-neutral-500">Data</dt><dd className="tabular-nums">{row.parsedDate ? formatDateBR(row.parsedDate) : "-"}</dd></div><div><dt className="text-neutral-500">Revisão</dt><dd>{row.needsReview ? "Em revisão" : "Pronta"}</dd></div><div><dt className="text-neutral-500">Categoria</dt><dd>{categories.find((category) => category.id === row.suggestedCategoryId)?.name || "Sem categoria"}</dd></div><div><dt className="text-neutral-500">Tipo</dt><dd>{row.suggestedType ? transactionTypeLabel(row.suggestedType) : "-"}</dd></div></dl>
                    {row.duplicateReason && <div className="mt-3 grid gap-2 text-xs text-amber-700"><span>Possível duplicata: {row.duplicateReason}</span>{!row.duplicateOverride && !row.ignored && batch.status !== ImportStatus.CONFIRMED && <form action={resolveDuplicate} className="flex flex-wrap gap-2"><input type="hidden" name="batchId" value={batch.id}/><input type="hidden" name="rowId" value={row.id}/><button className="h-8 px-3 text-xs rounded-md border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-50 cursor-pointer font-medium" type="submit" name="duplicateDecision" value="keep_new">Manter nova</button><ConfirmSubmitButton className="h-8 px-3 text-xs rounded-md border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-50 cursor-pointer font-medium" label="Ignorar nova" pendingLabel="Ignorando..." confirmation="Ignorar esta nova transação? Você poderá incluí-la novamente antes da confirmação final." /><input type="hidden" name="duplicateDecision" value="ignore_new"/><button className="h-8 px-3 text-xs rounded-md border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-50 cursor-pointer font-medium" type="submit" name="duplicateDecision" value="not_duplicate">Não é duplicata</button><button className="h-8 px-3 text-xs rounded-md border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-50 cursor-pointer font-medium" type="submit" name="duplicateDecision" value="review">Revisar manualmente</button></form>}</div>}
                    {row.ignored && <p className="mt-2 text-xs text-amber-700">Ignorada pelo usuário</p>}
                    {!row.isValid && <p className="mt-2 text-xs text-red-700">Linha inválida</p>}
                    <div className="mt-3">{batch.status === ImportStatus.CONFIRMED ? "Confirmada" : <ImportReviewDrawer batchId={batch.id} row={{ id: row.id, parsedDate: row.parsedDate?.toISOString().slice(0, 10) || null, parsedDescription: row.parsedDescription, parsedAmount: row.parsedAmount ? toNumber(row.parsedAmount) : null, suggestedCategoryId: row.suggestedCategoryId, suggestedType: row.suggestedType, included: row.included, ignored: row.ignored, rawDescription: row.rawDescription, rawHistory: row.rawHistory }} categories={categories.map(({ id, name }) => ({ id, name }))} transactionTypes={Object.values(TransactionType).map((item) => ({ value: item, label: transactionTypeLabel(item) }))} />}</div>
                  </article>
                ))}
              </div>
              <table className="hidden w-full text-left text-sm md:table">
                <thead className="sticky top-0 z-10 bg-white">
                  <tr className="border-b border-neutral-200 text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-500">
                    <th className="py-3 pl-3"><span className="sr-only">Selecionar</span></th>
                    <th className="py-3 px-3">Data</th>
                    <th className="px-3">Descrição</th>
                    <th className="px-3">Categoria</th>
                    <th className="px-3">Tipo</th>
                    <th className="px-3">Revisão</th>
                    <th className="px-3 text-right">Valor</th>
                    <th className="py-3 pr-3">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {batch.importedTransactions.map((row) => (
                    <tr key={row.id} className="transition-colors duration-150 hover:bg-neutral-50/70">
                      <td className="py-3 pl-3">{batch.status !== ImportStatus.CONFIRMED && <input form={`bulk-${batch.id}`} data-bulk-row="true" type="checkbox" value={row.id} aria-label={`Selecionar ${row.displayDescription || row.parsedDescription || "linha"}`} className="size-4 cursor-pointer accent-neutral-900" />}</td>
                      <td className="py-3 px-3 tabular-nums text-[13px] text-neutral-600">{row.parsedDate ? formatDateBR(row.parsedDate) : "-"}</td>
                      <td className="px-3">
                        <div className="font-medium text-neutral-900">{row.displayDescription || row.parsedDescription || "-"}</div>
                        {row.history && <div className="text-xs text-neutral-500 mt-0.5">{row.history}</div>}
                        {!row.isValid && <div className="text-xs text-red-600 mt-0.5">Linha inválida</div>}
                        {row.duplicateReason && <div className="grid gap-1.5 text-xs text-amber-700 mt-1"><span>Possível duplicata: {row.duplicateReason}{(() => { const candidate = duplicateCandidate(batch.accountId, row); return candidate ? ` — comparada com ${formatDateBR(candidate.date)}: ${candidate.description}` : ""; })()}</span>{!row.duplicateOverride && !row.ignored && <form action={resolveDuplicate} className="flex flex-wrap gap-2"><input type="hidden" name="batchId" value={batch.id}/><input type="hidden" name="rowId" value={row.id}/><button className="h-7 px-2.5 text-xs rounded-md border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-50 cursor-pointer font-medium" type="submit" name="duplicateDecision" value="keep_new">Manter nova</button><ConfirmSubmitButton className="h-7 px-2.5 text-xs rounded-md border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-50 cursor-pointer font-medium" label="Ignorar nova" pendingLabel="Ignorando..." confirmation="Ignorar esta nova transação? Você poderá incluí-la novamente antes da confirmação final." /><input type="hidden" name="duplicateDecision" value="ignore_new"/><button className="h-7 px-2.5 text-xs rounded-md border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-50 cursor-pointer font-medium" type="submit" name="duplicateDecision" value="not_duplicate">Não é duplicata</button><button className="h-7 px-2.5 text-xs rounded-md border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-50 cursor-pointer font-medium" type="submit" name="duplicateDecision" value="review">Revisar manualmente</button></form>}</div>}
                        {row.ignored && <div className="text-xs text-amber-700 mt-0.5">Ignorada pelo usuário</div>}
                      </td>
                      <td className="px-3 text-[13px] text-neutral-700">{categories.find((category) => category.id === row.suggestedCategoryId)?.name || "Sem categoria"}</td>
                      <td className="px-3 text-[13px] text-neutral-700">{row.suggestedType ? transactionTypeLabel(row.suggestedType) : "-"}</td>
                      <td className="px-3"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${row.needsReview ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>{row.needsReview ? "Em revisão" : "Pronta"}</span></td>
                      <td className="px-3 text-right font-medium tabular-nums text-neutral-900">{row.parsedAmount ? formatBRL(toNumber(row.parsedAmount)) : "-"}</td>
                      <td className="py-3 pr-3">{batch.status === ImportStatus.CONFIRMED ? "Confirmada" : <ImportReviewDrawer batchId={batch.id} row={{ id: row.id, parsedDate: row.parsedDate?.toISOString().slice(0, 10) || null, parsedDescription: row.parsedDescription, parsedAmount: row.parsedAmount ? toNumber(row.parsedAmount) : null, suggestedCategoryId: row.suggestedCategoryId, suggestedType: row.suggestedType, included: row.included, ignored: row.ignored, rawDescription: row.rawDescription, rawHistory: row.rawHistory }} categories={categories.map(({ id, name }) => ({ id, name }))} transactionTypes={Object.values(TransactionType).map((item) => ({ value: item, label: transactionTypeLabel(item) }))} />}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ImportPreview>
            {totalRowsInReview > 0 && <nav className="flex items-center justify-between gap-3 border-t border-neutral-200 pt-3" aria-label={`Paginação do lote ${batch.fileName}`}><a className={`h-8 px-3 text-xs rounded-md border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-50 inline-flex items-center font-medium ${hasPreviousPage ? "" : "pointer-events-none opacity-50"}`} aria-disabled={!hasPreviousPage} href={pageHref(Math.max(1, page - 1))}>Página anterior</a><span className="text-[13px] text-neutral-600">Linhas {pageStart}–{pageEnd} de {totalRowsInReview}</span><a className={`h-8 px-3 text-xs rounded-md border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-50 inline-flex items-center font-medium ${hasNextPage ? "" : "pointer-events-none opacity-50"}`} aria-disabled={!hasNextPage} href={pageHref(page + 1)}>Próxima página</a></nav>}
          </section>
        );
      })}
    </div>
  );
}
