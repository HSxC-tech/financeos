"use client";

import { useState, useEffect, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { formatPeriodDisplay, parseFiltersFromUrl, serializeFiltersToUrl, PERIOD_SHORTCUTS, resolveShortcut, type PeriodShortcut } from "@/lib/analytics/analytics-filters";
import type { AnalyticsFilters } from "@/lib/analytics/analytics-filters";
import { AccountScopeSelector } from "@/components/accounts/account-scope-selector";

type Props = {
  accounts: { id: string; name: string }[];
  basePath?: string;
};

export function AnalyticsFilterBar({ accounts, basePath = "" }: Props) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [, startTransition] = useTransition();
  const [filters, setFilters] = useState<AnalyticsFilters>({ startDate: "", endDate: "", accountIds: undefined, granularity: "monthly", status: undefined });
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    const params = Object.fromEntries(searchParams.entries());
    const parsed = parseFiltersFromUrl(params);
    setFilters(parsed);
  }, [searchParams]);

  const updateUrl = (newFilters: AnalyticsFilters) => {
    const params = serializeFiltersToUrl(newFilters);
    const url = basePath ? `${basePath}?${params.toString()}` : `${params.toString()}`;
    startTransition(() => {
      router.push(url, { scroll: false });
    });
  };

  const handlePeriodChange = (start: string, end: string) => {
    const newFilters = { ...filters, startDate: start, endDate: end };
    updateUrl(newFilters);
  };

  const handleGranularityChange = (granularity: "daily" | "monthly") => {
    const newFilters = { ...filters, granularity };
    updateUrl(newFilters);
  };

  const handleStatusChange = (status: AnalyticsFilters["status"]) => {
    const newFilters = { ...filters, status };
    updateUrl(newFilters);
  };

  const handleShortcut = (shortcut: PeriodShortcut) => {
    const { start, end } = resolveShortcut(shortcut);
    handlePeriodChange(start, end);
  };

  const handleClearFilters = () => {
    const url = basePath ? basePath : pathname;
    startTransition(() => {
      router.push(url, { scroll: false });
    });
  };

  const selectedAccountIds = filters.accountIds || accounts.map((a) => a.id);
  const accountsSelectedCount = selectedAccountIds.length;

  return (
    <div className="card">
      <div className="flex flex-col gap-4">
        {/* Linha 1: Contas e Atalhos */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label id="accounts-label" className="mb-1 block text-sm font-bold">Contas incluídas</label>
            <AccountScopeSelector accounts={accounts} selectedIds={selectedAccountIds} />
            {accountsSelectedCount === accounts.length ? (
              <p className="mt-1 text-xs text-slate-500">Todas as contas selecionadas</p>
            ) : (
              <p className="mt-1 text-xs text-slate-500">{accountsSelectedCount} conta{accountsSelectedCount !== 1 ? "s" : ""} selecionada{accountsSelectedCount !== 1 ? "s" : ""}</p>
            )}
          </div>

          <div className="sm:w-48">
            <label id="shortcuts-label" className="mb-1 block text-sm font-bold">Atalhos</label>
            <select
              id="shortcuts-select"
              className="input w-full"
              value=""
              onChange={(e) => {
                if (e.target.value) {
                  handleShortcut(e.target.value as PeriodShortcut);
                }
              }}
            >
              <option value="">Selecione um atalho...</option>
              {PERIOD_SHORTCUTS.map((shortcut) => (
                <option key={shortcut.value} value={shortcut.value}>
                  {shortcut.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Linha 2: Período e Granularidade */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label id="period-label" className="mb-1 block text-sm font-bold">Período</label>
            <div className="flex gap-2">
              <div className="flex-1">
                <input
                  id="start-date"
                  className="input w-full"
                  type="date"
                  value={filters.startDate}
                  onChange={(e) => handlePeriodChange(e.target.value, filters.endDate)}
                />
              </div>
              <div className="flex-1">
                <input
                  id="end-date"
                  className="input w-full"
                  type="date"
                  value={filters.endDate}
                  onChange={(e) => handlePeriodChange(filters.startDate, e.target.value)}
                />
              </div>
            </div>
            <p className="mt-1 text-xs text-slate-500">{formatPeriodDisplay(filters.startDate, filters.endDate)}</p>
          </div>

          <div className="sm:w-40">
            <label id="granularity-label" className="mb-1 block text-sm font-bold">Granularidade</label>
            <select
              id="granularity-select"
              className="input w-full"
              value={filters.granularity}
              onChange={(e) => handleGranularityChange(e.target.value as "daily" | "monthly")}
            >
              <option value="daily">Diário</option>
              <option value="monthly">Mensal</option>
            </select>
          </div>
        </div>

        {/* Linha 3: Status e Ações */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label id="status-label" className="mb-1 block text-sm font-bold">Status</label>
            <select
              id="status-select"
              className="input w-full"
              value={filters.status || ""}
              onChange={(e) => handleStatusChange(e.target.value as AnalyticsFilters["status"])}
            >
              <option value="">Todas</option>
              <option value="confirmed">Confirmadas</option>
              <option value="reviewing">Em revisão</option>
              <option value="pending">Pendentes</option>
              <option value="ignored">Ignoradas</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              className="btn btn-ghost text-sm"
              onClick={handleClearFilters}
              title="Limpar filtros"
            >
              Limpar filtros
            </button>
          </div>
        </div>

        {/* Linha 4: Comparação (opcional) */}
        {isExpanded && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end border-t border-slate-200 pt-4">
            <div className="flex-1">
              <label id="compare-label" className="mb-1 block text-sm font-bold">Comparar com</label>
              <select
                id="compare-input"
                className="input w-full"
                value={filters.compareWith || ""}
                onChange={(e) => {
                  const newFilters = { ...filters, compareWith: (e.target.value || undefined) as AnalyticsFilters["compareWith"] };
                  updateUrl(newFilters);
                }}
              >
                <option value="">Nenhuma comparação</option>
                <option value="previous">Período anterior</option>
                <option value="yearAgo">Mesmo período do ano anterior</option>
              </select>
            </div>
          </div>
        )}

        {/* Botão expandir/colapsar */}
        <button
          type="button"
          className="text-sm font-semibold text-slate-600 hover:text-slate-900"
          onClick={() => setIsExpanded(!isExpanded)}
        >
          {isExpanded ? "Menos opções" : "Mais opções"}
        </button>
      </div>
    </div>
  );
}
