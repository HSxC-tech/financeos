import { z } from "zod";

export const aiClassificationSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE", "TRANSFER", "INVESTMENT", "REDEMPTION", "GOAL_CONTRIBUTION", "REFUND", "ADJUSTMENT"]),
  categoryName: z.string().optional(),
  subcategoryName: z.string().optional(),
  confidence: z.number().min(0).max(1),
  needsReview: z.boolean(),
  explanation: z.string(),
});

export type AIClassification = z.infer<typeof aiClassificationSchema>;
