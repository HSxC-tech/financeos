import { AccountType, CategoryKind, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const userId = "e2e-user";

export default async function globalSetup() {
  await prisma.appUser.deleteMany({ where: { id: userId } });
  await prisma.appUser.create({ data: { id: userId, email: "e2e@financeos.local", name: "E2E FinanceOS" } });

  await prisma.account.createMany({
    data: [
      { userId, name: "Conta E2E", type: AccountType.CHECKING, initialBalance: 1200, currentBalance: 1200 },
      { userId, name: "Reserva E2E", type: AccountType.SAVINGS, initialBalance: 500, currentBalance: 500 },
    ],
  });
  await prisma.category.create({ data: { userId, name: "Categoria E2E", kind: CategoryKind.EXPENSE, isActive: true } });
}
