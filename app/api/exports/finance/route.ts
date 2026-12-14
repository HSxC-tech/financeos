import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { exportUserData } from "@/lib/application/exports/finance-export";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await requireCurrentUserId();
  const data = await exportUserData(prisma, userId);

  return new NextResponse(JSON.stringify(data, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="financeos-backup-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
