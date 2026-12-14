export const navigationItems = [
  { group: "Visão geral", label: "Dashboard", href: "/dashboard", icon: "LayoutDashboard" },
  { group: "Visão geral", label: "Projeção", href: "/projection", icon: "ChartNoAxesCombined" },
  { group: "Movimentações", label: "Transações", href: "/transactions", icon: "ArrowLeftRight" },
  { group: "Movimentações", label: "Importar extrato", href: "/imports", icon: "FileUp" },
  { group: "Organização", label: "Contas", href: "/accounts", icon: "Landmark" },
  { group: "Organização", label: "Cartões", href: "/credit-cards", icon: "CreditCard" },
  { group: "Organização", label: "Categorias", href: "/categories", icon: "Tags" },
  { group: "Organização", label: "Orçamentos", href: "/budgets", icon: "ChartNoAxesCombined" },
  { group: "Organização", label: "Dívidas", href: "/debts", icon: "Coins" },
  { group: "Organização", label: "Metas", href: "/goals", icon: "ChartNoAxesCombined" },
  { group: "Fechamento e análise", label: "Relatórios", href: "/reports", icon: "ChartNoAxesCombined" },
  { group: "Fechamento e análise", label: "Fechamento mensal", href: "/closing", icon: "ChartNoAxesCombined" },
  { group: "Fechamento e análise", label: "IA", href: "/ai", icon: "Sparkles", badge: "Em breve" },
] as const;

export const navigationGroups = ["Visão geral", "Movimentações", "Organização", "Fechamento e análise"] as const;

export function isNavigationItemActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
