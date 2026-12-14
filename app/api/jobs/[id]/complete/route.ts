import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { JobStatus } from "@prisma/client";
import { apiError, safeRouteError } from "@/lib/http/api-response";
import { PayloadTooLargeError, readJsonLimited } from "@/lib/http/request";
import { completeJobRequestSchema, routeIdSchema } from "@/lib/validators/api.schema";

function authorize(request: Request) {
  const expected = process.env.WORKER_TOKEN;
  const received = request.headers.get("authorization")?.replace("Bearer ", "");
  return Boolean(expected && received && expected === received);
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!authorize(request)) return apiError("UNAUTHORIZED", "Unauthorized", 401);

  try {
    const { id } = routeIdSchema.parse(await params);
    const body = completeJobRequestSchema.parse(await readJsonLimited(request, 65_536));
    const job = await prisma.aIJob.update({
      where: { id },
      data: { status: JobStatus.COMPLETED, result: body.result ?? body, completedAt: new Date() },
    });

    return NextResponse.json({ job });
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      return apiError("PAYLOAD_TOO_LARGE", "Request body is too large", 413);
    }

    return safeRouteError(error);
  }
}
