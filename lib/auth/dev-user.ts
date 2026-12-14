import { prisma } from "@/lib/db/prisma";
import { bootstrapDefaultCategories } from "@/lib/finance/default-categories";

export function getDevUserId(): string {
  if (process.env.NODE_ENV === "production") {
    throw new Error("getDevUserId não pode ser executado em produção.");
  }
  return process.env.DEV_USER_ID || "dev-user";
}

export async function ensureDevUserInitialized(): Promise<string> {
  const userId = getDevUserId();
  await prisma.appUser.upsert({
    where: { id: userId },
    update: {},
    create: { id: userId, name: "FinanceOS" },
  });
  await bootstrapDefaultCategories(userId, prisma);
  return userId;
}
