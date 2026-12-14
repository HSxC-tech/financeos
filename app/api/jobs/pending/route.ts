import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { JobStatus } from "@prisma/client";

function authorize(request: Request) {
  const expected = process.env.WORKER_TOKEN;
  const received = request.headers.get("authorization")?.replace("Bearer ", "");
  return Boolean(expected && received && expected === received);
}

export async function GET(request: Request) {
  if (!authorize(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const job = await prisma.aIJob.findFirst({
    where: { status: JobStatus.PENDING },
    orderBy: { createdAt: "asc" },
  });

  if (!job) return NextResponse.json({ job: null });

  const locked = await prisma.aIJob.update({
    where: { id: job.id },
    data: { status: JobStatus.PROCESSING, lockedAt: new Date() },
  });

  return NextResponse.json({ job: locked });
}
