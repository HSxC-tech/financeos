import { NextResponse } from "next/server";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { createMonthClosingService } from "@/lib/application/reports/month-closing-service";
export async function POST(request: Request, context: { params: Promise<{ month: string }> }) { try { const userId = await requireCurrentUserId(); const { month } = await context.params; const body = await request.json().catch(() => ({})); return NextResponse.json(await createMonthClosingService().close({ userId, month, confirmReclose: body.confirmReclose === true })); } catch { return NextResponse.json({ error: "Fechamento indisponível." }, { status: 400 }); } }
