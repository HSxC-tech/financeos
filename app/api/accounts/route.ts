import { NextResponse } from "next/server";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { createAccountService } from "@/lib/application/accounts/account-service";
import { readJsonLimited, PayloadTooLargeError } from "@/lib/http/request";
import { apiError, safeRouteError } from "@/lib/http/api-response";
import { createAccountSchema } from "@/lib/validators/account.schema";

const service = createAccountService();

export async function GET() {
  const userId = await requireCurrentUserId();
  return NextResponse.json({ accounts: await service.list(userId) });
}

export async function POST(request: Request) {
  try {
    const userId = await requireCurrentUserId();
    const input = createAccountSchema.parse(await readJsonLimited(request));
    const account = await service.create({ userId, ...input });
    return NextResponse.json({ account }, { status: 201 });
  } catch (error) {
    if (error instanceof PayloadTooLargeError) return apiError("PAYLOAD_TOO_LARGE", "Request body too large", 413);
    return safeRouteError(error);
  }
}
