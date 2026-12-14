import { z } from "zod";

export const classifyRequestSchema = z.object({
  description: z.string().trim().min(2).max(240),
  amount: z.coerce.number().finite(),
});

export const routeIdSchema = z.object({
  id: z.string().trim().min(8).max(128),
});

export const completeJobRequestSchema = z.object({
  result: z.unknown().optional(),
});

export const failJobRequestSchema = z.object({
  error: z.string().trim().min(1).max(1000).default("Unknown error"),
});
