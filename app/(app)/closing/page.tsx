import { revalidatePath } from "next/cache";
import { PageHeader } from "@/components/layout/page-header";
import { ConfirmSubmitButton } from "@/components/forms/submit-button";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { createMonthClosingService } from "@/lib/application/reports/month-closing-service";
import { ImportStatus, TransactionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { resolveAccountScope } from "@/lib/finance/account-scope";
import { AccountScopeSelector } from "@/components/accounts/account-scope-selector";
import { StatusPill } from "@/components/elements/primitives";
import { CheckCircle2 } from "lucide-react";

const closes = createMonthClosingService();

async function closeMonth(formData: FormData) {
  "use server";
  const userId = await requireCurrentUserId();
  await closes.close({
    userId,
    month: String(formData.get("month") || ""),
    confirmReclose: formData.get("confirmReclose") === "on",
    accountIds: String(formData.get("accountIds") || "").split(",").filter(Boolean),
  });
  revalidatePath("/closing");
}

export default async function ClosingPage({ searchParams }: { searchParams: Promise<{ accounts?: string }> }) {
  const userId = await requireCurrentUserId();
  const query = await searchParams;
  const month = new Date().toISOString().slice(0, 7);
  const accountIds = await resolveAccountScope(prisma, { userId, accountIds: query.accounts?.split(",").filter(Boolean) });

  const [accounts, close, uncategorized, pendingImports, duplicates] = await Promise.all([
    prisma.account.findMany({ where: { userId, isActive: true, deletedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    closes.latest(userId, month, accountIds),
    prisma.transaction.count({ where: { userId, accountId: { in: accountIds }, competenceMonth: month, status: TransactionStatus.CONFIRMED, categoryId: null, deletedAt: null } }),
    prisma.importBatch.count({ where: { userId, accountId: { in: accountIds }, status: { not: ImportStatus.CONFIRMED } } }),
    prisma.importedTransaction.count({ where: { importBatch: { userId, accountId: { in: accountIds } }, duplicateReason: { not: null }, duplicateOverride: false, ignored: false } }),
  ]);

  const hasPendencies = uncategorized > 0 || pendingImports > 0 || duplicates > 0;

  return (
    <div className="grid gap-6">
      <PageHeader
        content={{
          title: "Fechamento mensal",
          description: "Congele uma versão verificável do resumo financeiro do mês.",
          help: "Fechamentos são somente leitura. Uma nova versão exige confirmação quando os dados de origem mudarem.",
        }}
        action={<AccountScopeSelector accounts={accounts} selectedIds={accountIds} />}
      />

      <section className="rounded-lg border border-neutral-200 bg-white p-5">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="text-base font-semibold text-neutral-900">Pendências antes do fechamento</h2>
          <StatusPill tone={hasPendencies ? "warning" : "positive"}>
            {hasPendencies ? "Atenção necessária" : "Tudo em ordem"}
          </StatusPill>
        </div>
        <ul className="grid gap-2 text-[13px] text-neutral-700">
          <li className="flex items-center justify-between py-1 border-b border-neutral-100">
            <span>Transações sem categoria</span>
            <strong className="tabular-nums font-semibold text-neutral-900">{uncategorized}</strong>
          </li>
          <li className="flex items-center justify-between py-1 border-b border-neutral-100">
            <span>Importações não confirmadas</span>
            <strong className="tabular-nums font-semibold text-neutral-900">{pendingImports}</strong>
          </li>
          <li className="flex items-center justify-between py-1">
            <span>Possíveis duplicatas sem decisão</span>
            <strong className="tabular-nums font-semibold text-neutral-900">{duplicates}</strong>
          </li>
        </ul>
      </section>

      <form action={closeMonth} className="grid gap-4 rounded-lg border border-neutral-200 bg-white p-5 md:grid-cols-3 items-end">
        <input type="hidden" name="accountIds" value={accountIds.join(",")} />
        <div>
          <label className="text-[13px] font-medium text-neutral-700 block mb-1">Mês</label>
          <input className="h-9 w-full rounded-md border border-neutral-300 bg-white px-3 text-sm tabular-nums text-neutral-900 focus:border-neutral-900 focus:outline-none" name="month" type="month" defaultValue={month} required />
        </div>
        <div className="grid gap-2">
          <p className="text-[13px] text-neutral-600">Contas incluídas: <strong className="text-neutral-900">{accountIds.length}</strong></p>
          <label className="flex items-center gap-2 text-[13px] font-medium text-neutral-700 cursor-pointer">
            <input name="confirmReclose" type="checkbox" className="size-4 rounded border-neutral-300" />
            Confirmar nova versão
          </label>
        </div>
        <div>
          <ConfirmSubmitButton
            className="w-full h-9 px-3.5 text-sm font-medium rounded-md bg-neutral-900 text-white hover:bg-neutral-800 cursor-pointer"
            label={`Fechar mês (${accountIds.length} contas)`}
            pendingLabel="Fechando mês..."
            confirmation={`Confirmar o fechamento mensal de ${accountIds.length} contas?`}
          />
        </div>
      </form>

      {close && (
        <div className="flex items-center gap-2.5 rounded-lg border border-neutral-200 bg-white p-4 text-[13px] text-neutral-700">
          <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
          <span>Versão fechada atual: <strong className="text-neutral-900">{close.version}</strong></span>
        </div>
      )}
    </div>
  );
}
