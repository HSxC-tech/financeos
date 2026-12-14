import { z } from "zod";

export const goalSchema = z.object({ name: z.string().trim().min(1).max(120), targetAmount: z.coerce.number().finite().positive(), targetDate: z.coerce.date().nullable().optional() });
export const contributionSchema = z.object({ goalId: z.string().trim().min(1).max(120), accountId: z.string().cuid().nullable().optional(), amount: z.coerce.number().finite().positive(), date: z.coerce.date(), notes: z.string().trim().max(500).nullable().optional() });
