import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireCurrentUserId } from "@/lib/auth/current-user";

export async function GET() {
  const userId = await requireCurrentUserId();
  const transactions = await prisma.transaction.findMany({
    where: { userId, deletedAt: null },
    include: { account: true, category: true },
    orderBy: { date: "desc" },
    take: 100,
  });

  return NextResponse.json({ transactions });
}
