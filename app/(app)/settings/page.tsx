import { PageHeader } from "@/components/layout/page-header";
import { pageContent } from "@/lib/content/pt-BR/pages";
import Link from "next/link";
import { ArrowRight, ShieldCheck, Wallet } from "lucide-react";

export default async function SettingsPage() {
  return (
    <div className="grid gap-6">
      <PageHeader content={pageContent.settings} />

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-neutral-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-md bg-neutral-100 text-neutral-700">
              <Wallet className="size-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">Orçamentos e Metas</h2>
              <p className="text-[13px] text-neutral-500">Limites por categoria e objetivos de patrimônio</p>
            </div>
          </div>
          <div className="mt-4 flex gap-3">
            <Link
              href="/budgets"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-900 underline underline-offset-4 hover:text-neutral-600"
            >
              Ir para Orçamentos <ArrowRight className="size-3" />
            </Link>
            <Link
              href="/goals"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-900 underline underline-offset-4 hover:text-neutral-600"
            >
              Ir para Metas <ArrowRight className="size-3" />
            </Link>
          </div>
        </div>

        <div className="rounded-lg border border-neutral-200 bg-white p-5">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-md bg-neutral-100 text-neutral-700">
              <ShieldCheck className="size-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">Segurança e Backup</h2>
              <p className="text-[13px] text-neutral-500">Exportação cifrada e integridade da base local</p>
            </div>
          </div>
          <div className="mt-4">
            <a
              href="/api/exports/finance"
              download
              className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-900 underline underline-offset-4 hover:text-neutral-600"
            >
              Baixar backup JSON da base <ArrowRight className="size-3" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
