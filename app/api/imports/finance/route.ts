import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { applyRestore, previewRestore } from "@/lib/application/exports/finance-import";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const userId = await requireCurrentUserId();
  const body = await req.json();

  const previewOnly = req.headers.get("x-preview-only") === "true";
  const preview = previewRestore(body);

  if (previewOnly || !preview.canApply) {
    return NextResponse.json(preview, { status: preview.canApply ? 200 : 400 });
  }

  const result = await applyRestore(prisma, userId, body);
  return NextResponse.json(result, { status: 200 });
}
