"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type Account = { id: string; name: string };

export function AccountScopeSelector({ accounts, selectedIds }: { accounts: Account[]; selectedIds: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selected = new Set(selectedIds);
  const allSelected = selectedIds.length === accounts.length;
  const [, startTransition] = useTransition();
  const update = (nextIds: string[]) => {
    const params = new URLSearchParams(searchParams.toString());
    if (nextIds.length === 0 || nextIds.length === accounts.length) params.delete("accounts"); else params.set("accounts", nextIds.join(","));
    startTransition(() => {
      router.replace(params.size ? `${pathname}?${params}` : pathname, { scroll: false });
    });
  };

  return (
    <fieldset className="card grid gap-3 text-sm">
      <legend className="font-bold px-1">Contas incluídas</legend>
      <label className="flex items-center gap-2 px-1"><input type="checkbox" checked={allSelected} onChange={() => update([])} /> Todas as contas</label>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {accounts.map((account) => (
          <label key={account.id} className="flex items-center gap-2 px-1"><input type="checkbox" checked={selected.has(account.id)} onChange={() => update(selected.has(account.id) ? selectedIds.filter((id) => id !== account.id) : [...selectedIds, account.id])} /> {account.name}</label>
        ))}
      </div>
      <span className="text-xs text-slate-500 px-1">{allSelected ? "Todas as contas selecionadas" : `${selectedIds.length} conta${selectedIds.length === 1 ? "" : "s"} selecionada${selectedIds.length === 1 ? "" : "s"}`}</span>
    </fieldset>
  );
}
