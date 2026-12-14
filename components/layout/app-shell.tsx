"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ArrowLeftRight, ChartNoAxesCombined, Coins, CreditCard, FileUp, Landmark, LayoutDashboard, Menu, Sparkles, Tags, X, type LucideIcon } from "lucide-react";
import { isNavigationItemActive, navigationGroups, navigationItems } from "@/lib/content/pt-BR/navigation";

const icons: Record<(typeof navigationItems)[number]["icon"], LucideIcon> = { LayoutDashboard, ArrowLeftRight, Landmark, CreditCard, Tags, ChartNoAxesCombined, Coins, Sparkles, FileUp };

function NavigationLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="grid gap-5" aria-label="Navegação principal">
      {navigationGroups.map((group) => (
        <section key={group} className="grid gap-1" aria-label={group}>
          <h2 className="px-3 text-xs font-bold uppercase tracking-wider text-slate-400">{group}</h2>
          {navigationItems.filter((item) => item.group === group).map((item) => {
            const active = isNavigationItemActive(pathname, item.href);
            const Icon = icons[item.icon];
            return (
              <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} onClick={onNavigate}
                className={`flex items-center gap-3 rounded-r-xl border-l-4 px-3 py-2.5 text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950 ${active ? "border-slate-950 bg-slate-100 font-black text-slate-950" : "border-transparent font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-950"}`}>
                <Icon aria-hidden="true" className={`size-4 ${active ? "text-slate-950" : "text-slate-500"}`} />
                <span className="flex-1">{item.label}</span>
                {"badge" in item && <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600">{item.badge}</span>}
              </Link>
            );
          })}
        </section>
      ))}
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950 flex flex-col md:flex-row overflow-x-hidden w-full max-w-full">
      <header className="md:hidden flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <Link href="/dashboard" className="font-black text-lg text-slate-900">FinanceOS</Link>
        <button type="button" aria-label="Abrir menu" onClick={() => setMobileMenuOpen(true)} className="rounded-lg p-2 hover:bg-slate-100">
          <Menu className="size-6" />
        </button>
      </header>

      {mobileMenuOpen && (
        <aside className="fixed inset-0 z-50 bg-slate-900/50 flex flex-col justify-end md:hidden">
          <div className="bg-white p-5 rounded-t-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <span className="font-black text-lg">Menu</span>
              <button type="button" aria-label="Fechar menu" onClick={() => setMobileMenuOpen(false)} className="rounded-lg p-2 hover:bg-slate-100">
                <X className="size-6" />
              </button>
            </div>
            <NavigationLinks onNavigate={() => setMobileMenuOpen(false)} />
          </div>
        </aside>
      )}

      <aside className="hidden md:block w-64 border-r border-slate-200 bg-white p-5 shrink-0">
        <Link href="/dashboard" className="font-black text-xl text-slate-900 block mb-8">FinanceOS</Link>
        <NavigationLinks />
      </aside>

      <main className="flex-1 p-4 md:p-8 max-w-7xl mx-auto w-full min-w-0 overflow-x-hidden">
        {children}
      </main>
    </div>
  );
}
