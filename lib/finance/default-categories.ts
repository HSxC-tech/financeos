import { CategoryKind, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export interface DefaultCategory {
  name: string;
  kind: CategoryKind;
  color?: string | null;
  icon?: string | null;
}

export const defaultCategories: DefaultCategory[] = [
  // Receitas (INCOME)
  { name: "Salario e Renda", kind: CategoryKind.INCOME, color: "#10b981", icon: "briefcase" },
  { name: "Rendimentos de Investimento", kind: CategoryKind.INCOME, color: "#06b6d4", icon: "trending-up" },
  { name: "Outras receitas", kind: CategoryKind.INCOME, color: "#84cc16", icon: "plus-circle" },

  // Despesas (EXPENSE)
  { name: "Alimentacao", kind: CategoryKind.EXPENSE, color: "#f97316", icon: "utensils" },
  { name: "Moradia e Contas", kind: CategoryKind.EXPENSE, color: "#3b82f6", icon: "home" },
  { name: "Transporte", kind: CategoryKind.EXPENSE, color: "#6366f1", icon: "car" },
  { name: "Saude e Cuidados", kind: CategoryKind.EXPENSE, color: "#ec4899", icon: "heart-pulse" },
  { name: "Compras e Pessoal", kind: CategoryKind.EXPENSE, color: "#a855f7", icon: "shopping-bag" },
  { name: "Lazer e Viagens", kind: CategoryKind.EXPENSE, color: "#eab308", icon: "palmtree" },
  { name: "Assinaturas e Servicos", kind: CategoryKind.EXPENSE, color: "#14b8a6", icon: "smartphone" },
  { name: "Educacao", kind: CategoryKind.EXPENSE, color: "#8b5cf6", icon: "graduation-cap" },
  { name: "Outros e Impostos", kind: CategoryKind.EXPENSE, color: "#64748b", icon: "tag" },
];

export async function bootstrapDefaultCategories(userId: string, client: Pick<PrismaClient, "category"> = prisma) {
  for (const cat of defaultCategories) {
    await client.category.upsert({
      where: { userId_name_kind: { userId, name: cat.name, kind: cat.kind } },
      update: {},
      create: {
        userId,
        name: cat.name,
        kind: cat.kind,
        color: cat.color,
        icon: cat.icon,
        isDefault: true,
      },
    });
  }
}
