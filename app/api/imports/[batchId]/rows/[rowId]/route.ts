import { NextResponse } from "next/server";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db/prisma";
import { formatBankDescription, normalizeDescription } from "@/lib/finance/normalizer";
import { getDefaultTypeFromDirection, getDirectionFromAmount } from "@/lib/finance/transactions";
import { toNumber } from "@/lib/finance/money";
import { duplicateReason } from "@/lib/imports/deduplication";
import { apiError, safeRouteError } from "@/lib/http/api-response";
import { PayloadTooLargeError, readJsonLimited } from "@/lib/http/request";
import { importRowReviewSchema } from "@/lib/validators/import.schema";

type Context = { params: Promise<{ batchId: string; rowId: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    const userId = await requireCurrentUserId();
    const { batchId, rowId } = await context.params;
    const input = importRowReviewSchema.parse(await readJsonLimited(request));
    const row = await prisma.importedTransaction.findFirst({ where: { id: rowId, importBatchId: batchId, importBatch: { userId } }, include: { importBatch: true } });
    if (!row) return apiError("NOT_FOUND", "Import row not found", 404);

    if (input.suggestedCategoryId) {
      const category = await prisma.category.findFirst({ where: { id: input.suggestedCategoryId, userId, isActive: true } });
      if (!category) return apiError("NOT_FOUND", "Import row not found", 404);
    }

    const date = input.parsedDate ?? row.parsedDate;
    const amount = input.parsedAmount ?? (row.parsedAmount ? toNumber(row.parsedAmount) : null);
    const description = input.parsedDescription ?? row.parsedDescription;
    const valid = Boolean(date && description && amount !== null && Number.isFinite(amount) && amount !== 0);
    const normalizedDescription = description ? normalizeDescription(description) : null;
    const existing = valid
      ? await prisma.transaction.findMany({ where: { userId, accountId: row.importBatch.accountId, deletedAt: null, date: { gte: new Date(date!.getTime() - 24 * 60 * 60 * 1000), lte: new Date(date!.getTime() + 24 * 60 * 60 * 1000) } }, select: { date: true, amount: true, normalizedDescription: true } })
      : [];
    const reason = valid ? duplicateReason({ accountId: row.importBatch.accountId, date: date!, amount: amount!, normalizedDescription }, existing.map((item) => ({ accountId: row.importBatch.accountId, date: item.date, amount: toNumber(item.amount), normalizedDescription: item.normalizedDescription }))) : null;
    const duplicateOverride = input.duplicateOverride ?? row.duplicateOverride;

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.importedTransaction.update({ where: { id: row.id }, data: {
        parsedDate: date,
        parsedAmount: amount,
        parsedDescription: description,
        displayDescription: description ? formatBankDescription(description) : null,
        normalizedDescription,
        isValid: valid,
        included: input.included ?? row.included,
        ignored: input.ignored ?? row.ignored,
        duplicateOverride,
        duplicateReason: reason,
        duplicateProbability: reason ? 1 : 0,
        suggestedCategoryId: input.suggestedCategoryId === undefined ? row.suggestedCategoryId : input.suggestedCategoryId,
        suggestedType: input.suggestedType === undefined ? (row.suggestedType || (amount === null ? null : getDefaultTypeFromDirection(getDirectionFromAmount(amount)))) : input.suggestedType,
        needsReview: !valid || Boolean(reason && !duplicateOverride),
      } });
      if (input.duplicateOverride === true) await tx.auditLog.create({ data: { userId, entityType: "importRow", entityId: row.id, action: "duplicate_override", afterJson: { batchId, duplicateReason: reason } } });
      return result;
    });

    return NextResponse.json({ row: updated });
  } catch (error) {
    if (error instanceof PayloadTooLargeError) return apiError("PAYLOAD_TOO_LARGE", "Request body too large", 413);
    return safeRouteError(error);
  }
}
