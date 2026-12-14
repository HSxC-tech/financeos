import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { JobType } from "@prisma/client";
import { apiError } from "@/lib/http/api-response";
import { env } from "@/lib/env";

export async function GET(request: Request) {
  const token = request.headers.get("authorization")?.replace("Bearer ", "");
  if (token !== env.CRON_SECRET) {
    return apiError("UNAUTHORIZED", "Unauthorized", 401);
  }

  const userId = await requireCurrentUserId();
  const job = await prisma.aIJob.create({
    data: {
      userId,
      type: JobType.FINANCIAL_SCORE,
      payload: { source: "daily-cron", createdAt: new Date().toISOString() },
    },
  });

  return NextResponse.json({ ok: true, jobId: job.id });
}
