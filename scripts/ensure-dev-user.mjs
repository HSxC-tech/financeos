import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const userId = process.env.DEV_USER_ID || "dev-user";

try {
  await prisma.appUser.upsert({
    where: { id: userId },
    update: {},
    create: { id: userId, email: `${userId}@financeos.local`, name: "Usuário local" },
  });
  console.log(`Usuário local ${userId} está disponível.`);
} finally {
  await prisma.$disconnect();
}
