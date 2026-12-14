import { NextResponse } from "next/server";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { createCategoryService } from "@/lib/application/categories/category-service";
import { readJsonLimited, PayloadTooLargeError } from "@/lib/http/request";
import { apiError, safeRouteError } from "@/lib/http/api-response";
import { createCategorySchema } from "@/lib/validators/category.schema";

const service = createCategoryService();

export async function GET() {
  const userId = await requireCurrentUserId();
  return NextResponse.json({ categories: await service.list(userId) });
}

export async function POST(request: Request) {
  try {
    const userId = await requireCurrentUserId();
    const input = createCategorySchema.parse(await readJsonLimited(request));
    const category = await service.create({ userId, ...input });
    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    if (error instanceof PayloadTooLargeError) return apiError("PAYLOAD_TOO_LARGE", "Request body too large", 413);
    return safeRouteError(error);
  }
}
