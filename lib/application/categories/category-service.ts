import { PrismaClient, type CategoryKind } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export class CategoryLifecycleError extends Error {
  constructor(message = "Recurso nao encontrado.") {
    super(message);
    this.name = "CategoryLifecycleError";
  }
}

export function createCategoryService(client: PrismaClient = prisma) {
  return {
    list: (userId: string, activeOnly = false) => client.category.findMany({
      where: { userId, ...(activeOnly ? { isActive: true } : {}) },
      orderBy: { name: "asc" },
    }),
    create: (input: { userId: string; name: string; kind: CategoryKind; color?: string | null; icon?: string | null }) =>
      client.category.create({ data: input }),
    rename: async (input: { userId: string; categoryId: string; name: string; color?: string | null; icon?: string | null }) => {
      await requireOwnedCategory(client, input.userId, input.categoryId);
      return client.category.update({
        where: { id: input.categoryId },
        data: { name: input.name, color: input.color, icon: input.icon },
      });
    },
    archive: async (input: { userId: string; categoryId: string }) => {
      await requireOwnedCategory(client, input.userId, input.categoryId);
      return client.category.update({ where: { id: input.categoryId }, data: { isActive: false } });
    },
  };
}

async function requireOwnedCategory(client: Pick<PrismaClient, "category">, userId: string, categoryId: string) {
  const category = await client.category.findFirst({ where: { id: categoryId, userId } });
  if (!category) throw new CategoryLifecycleError();
  return category;
}
