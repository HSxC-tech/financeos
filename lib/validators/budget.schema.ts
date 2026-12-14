import { z } from "zod";

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
export const budgetSchema = z.object({ categoryId: z.string().trim().min(1).max(120), month, limit: z.coerce.number().finite().positive() });
