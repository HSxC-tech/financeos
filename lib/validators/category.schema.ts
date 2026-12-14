import { CategoryKind } from "@prisma/client";
import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max).transform((value) => value || null).nullable().optional();

export const createCategorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  kind: z.nativeEnum(CategoryKind),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  icon: optionalText(40),
}).strict();

export const renameCategorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  icon: optionalText(40),
}).strict();

export const archiveCategorySchema = z.object({ archived: z.literal(true) }).strict();
