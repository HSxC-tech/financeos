import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export default async function globalTeardown() {
  await prisma.appUser.deleteMany({ where: { id: "e2e-user" } });
  await prisma.$disconnect();
}
