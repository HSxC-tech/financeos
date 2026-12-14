import { NextResponse } from "next/server";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { CategoryLifecycleError, createCategoryService } from "@/lib/application/categories/category-service";
import { readJsonLimited, PayloadTooLargeError } from "@/lib/http/request";
import { apiError, safeRouteError } from "@/lib/http/api-response";
import { archiveCategorySchema, renameCategorySchema } from "@/lib/validators/category.schema";

const service = createCategoryService();
type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const userId = await requireCurrentUserId();
    const input = renameCategorySchema.parse(await readJsonLimited(request));
    return NextResponse.json({ category: await service.rename({ userId, categoryId: id, ...input }) });
  } catch (error) {
    return routeError(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const userId = await requireCurrentUserId();
    archiveCategorySchema.parse(await readJsonLimited(request));
    return NextResponse.json({ category: await service.archive({ userId, categoryId: id }) });
  } catch (error) {
    return routeError(error);
  }
}

function routeError(error: unknown) {
  if (error instanceof CategoryLifecycleError) return apiError("NOT_FOUND", error.message, 404);
  if (error instanceof PayloadTooLargeError) return apiError("PAYLOAD_TOO_LARGE", "Request body too large", 413);
  return safeRouteError(error);
}
