import { NextResponse } from "next/server";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { AccountLifecycleError, createAccountService } from "@/lib/application/accounts/account-service";
import { readJsonLimited, PayloadTooLargeError } from "@/lib/http/request";
import { apiError, safeRouteError } from "@/lib/http/api-response";
import { archiveAccountSchema, renameAccountSchema } from "@/lib/validators/account.schema";

const service = createAccountService();
type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const userId = await requireCurrentUserId();
    const input = renameAccountSchema.parse(await readJsonLimited(request));
    return NextResponse.json({ account: await service.rename({ userId, accountId: id, ...input }) });
  } catch (error) {
    return routeError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const userId = await requireCurrentUserId();
    archiveAccountSchema.parse(await readJsonLimited(request));
    return NextResponse.json({ account: await service.archive({ userId, accountId: id }) });
  } catch (error) {
    return routeError(error);
  }
}

function routeError(error: unknown) {
  if (error instanceof AccountLifecycleError) return apiError("NOT_FOUND", error.message, 404);
  if (error instanceof PayloadTooLargeError) return apiError("PAYLOAD_TOO_LARGE", "Request body too large", 413);
  return safeRouteError(error);
}
