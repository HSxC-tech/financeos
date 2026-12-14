import { z } from "zod";

export const householdRoleValues = ["OWNER", "ADMIN", "MEMBER", "VIEWER"] as const;
export type HouseholdRoleValue = (typeof householdRoleValues)[number];

export function canManageMembers(actor: string, target: string): boolean {
  if (actor === "OWNER") return target !== "OWNER";
  if (actor === "ADMIN") return target === "MEMBER" || target === "VIEWER";
  return false;
}

export const createHouseholdSchema = z.object({
  name: z.string().trim().min(1, "Nome da família é obrigatório.").max(100, "Nome muito longo."),
});

export const inviteHouseholdMemberSchema = z.object({
  email: z.string().trim().email("E-mail inválido.").transform((val) => val.toLowerCase()),
  role: z.enum(["ADMIN", "MEMBER", "VIEWER"]),
});

export const changeHouseholdRoleSchema = z.object({
  memberUserId: z.string().trim().min(1),
  role: z.enum(["ADMIN", "MEMBER", "VIEWER"]),
});

export const removeHouseholdMemberSchema = z.object({
  memberUserId: z.string().trim().min(1),
});
