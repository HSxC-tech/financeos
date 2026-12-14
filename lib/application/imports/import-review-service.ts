import { PrismaClient, TransactionType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { auditLogWithClient } from "@/lib/security/audit";

export type BulkReviewAction = "include" | "ignore" | "category" | "type";
export type DuplicateDecision = "keep_new" | "ignore_new" | "not_duplicate" | "review";

export type BulkReviewInput = {
  userId: string;
  batchId: string;
  rowIds: string[];
  action: BulkReviewAction;
  categoryId?: string;
  suggestedType?: TransactionType;
};

export class ImportReviewError extends Error {
  constructor(message = "Não foi possível revisar as linhas selecionadas.") {
    super(message);
    this.name = "ImportReviewError";
  }
}

export function createImportReviewService(client: PrismaClient = prisma) {
  return {
    async bulkReview(input: BulkReviewInput) {
      const rowIds = [...new Set(input.rowIds.filter(Boolean))];
      if (!input.batchId || rowIds.length === 0) {
        throw new ImportReviewError("Selecione ao menos uma linha para revisar.");
      }
      if (!(["include", "ignore", "category", "type"] as string[]).includes(input.action)) {
        throw new ImportReviewError("Ação em lote inválida.");
      }

      const batch = await client.importBatch.findFirst({
        where: { id: input.batchId, userId: input.userId },
        select: { id: true },
      });
      if (!batch) throw new ImportReviewError("Lote de importação não encontrado.");

      if (input.action === "category") {
        if (!input.categoryId) throw new ImportReviewError("Selecione uma categoria válida.");
        const category = await client.category.findFirst({
          where: { id: input.categoryId, userId: input.userId, isActive: true },
          select: { id: true },
        });
        if (!category) throw new ImportReviewError("Categoria inválida para a revisão.");
      }

      if (input.action === "type" && (!input.suggestedType || !Object.values(TransactionType).includes(input.suggestedType))) {
        throw new ImportReviewError("Selecione um tipo de transação válido.");
      }

      const rows = await client.importedTransaction.findMany({
        where: { id: { in: rowIds }, importBatchId: batch.id },
        select: { id: true },
      });
      if (rows.length !== rowIds.length) {
        throw new ImportReviewError("Uma ou mais linhas selecionadas não pertencem a este lote.");
      }

      const data = input.action === "ignore"
        ? { included: false, ignored: true }
        : input.action === "include"
          ? { included: true, ignored: false }
          : input.action === "category"
            ? { suggestedCategoryId: input.categoryId }
            : { suggestedType: input.suggestedType };

      await client.$transaction(async (tx) => {
        await tx.importedTransaction.updateMany({ where: { id: { in: rowIds }, importBatchId: batch.id }, data });
        await auditLogWithClient(tx, {
          userId: input.userId,
          entityType: "importBatch",
          entityId: batch.id,
          action: `bulk_${input.action}`,
          afterJson: { rowIds },
        });
      });

      return { rowIds };
    },
    async resolveDuplicate(input: { userId: string; batchId: string; rowId: string; decision: DuplicateDecision }) {
      if (!(["keep_new", "ignore_new", "not_duplicate", "review"] as string[]).includes(input.decision)) {
        throw new ImportReviewError("Decisão de duplicata inválida.");
      }
      const row = await client.importedTransaction.findFirst({
        where: { id: input.rowId, importBatchId: input.batchId, importBatch: { userId: input.userId } },
        select: { id: true, duplicateReason: true },
      });
      if (!row) throw new ImportReviewError("Linha de importação não encontrada.");
      if (!row.duplicateReason) throw new ImportReviewError("Esta linha não possui candidato a duplicata.");

      const data = input.decision === "ignore_new"
        ? { included: false, ignored: true, needsReview: false }
        : input.decision === "review"
          ? undefined
          : { included: true, ignored: false, duplicateOverride: true, needsReview: false };

      await client.$transaction(async (tx) => {
        if (data) await tx.importedTransaction.update({ where: { id: row.id }, data });
        await auditLogWithClient(tx, {
          userId: input.userId,
          entityType: "importRow",
          entityId: row.id,
          action: `duplicate_${input.decision}`,
          afterJson: { batchId: input.batchId, duplicateReason: row.duplicateReason },
        });
      });
      return { rowId: row.id, decision: input.decision };
    },
  };
}
