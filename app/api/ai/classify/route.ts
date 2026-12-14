import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { classifyWithRules, classifyByBasicHeuristic } from "@/lib/finance/classification";
import { classifyTransactionWithAI } from "@/lib/ai/ai-gateway";
import { apiError, safeRouteError } from "@/lib/http/api-response";
import { readJsonLimited, PayloadTooLargeError } from "@/lib/http/request";
import { classifyRequestSchema } from "@/lib/validators/api.schema";

export async function POST(request: Request) {
  try {
    const userId = await requireCurrentUserId();
    const body = classifyRequestSchema.parse(await readJsonLimited(request));
    const { description, amount } = body;

    const [rules, categories] = await Promise.all([
      prisma.classificationRule.findMany({ where: { userId, active: true } }),
      prisma.category.findMany({ where: { userId, isActive: true } }),
    ]);

    const byRule = classifyWithRules({ description, amount }, rules);
    if (byRule && byRule.confidence >= 0.8) return NextResponse.json(byRule);

    const heuristic = classifyByBasicHeuristic({ description, amount }, categories);
    if (heuristic.confidence >= 0.8) return NextResponse.json(heuristic);

    const ai = await classifyTransactionWithAI({
      description,
      amount,
      date: new Date().toISOString(),
      categories: categories.map((c) => c.name),
    });

    const matchedCategory = ai.categoryName ? categories.find((c) => c.name.toLowerCase() === ai.categoryName?.toLowerCase()) : undefined;

    return NextResponse.json({
      type: ai.type,
      categoryId: matchedCategory?.id,
      confidence: ai.confidence,
      needsReview: ai.needsReview,
      explanation: ai.explanation,
      source: process.env.AI_PROVIDER || "mock",
    });
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      return apiError("PAYLOAD_TOO_LARGE", "Request body is too large", 413);
    }

    return safeRouteError(error);
  }
}
