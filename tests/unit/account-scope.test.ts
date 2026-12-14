import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveAccountAccessRule } from "@/lib/application/households/household-context";
import { AccountVisibility, HouseholdRole } from "@prisma/client";

test("matriz de acesso a contas privadas e compartilhadas", () => {
  const cases = [
    { role: HouseholdRole.OWNER, visibility: AccountVisibility.PRIVATE, owns: true, read: true, write: true },
    { role: HouseholdRole.MEMBER, visibility: AccountVisibility.PRIVATE, owns: false, read: false, write: false },
    { role: HouseholdRole.MEMBER, visibility: AccountVisibility.HOUSEHOLD, owns: false, read: true, write: true },
    { role: HouseholdRole.VIEWER, visibility: AccountVisibility.HOUSEHOLD, owns: false, read: true, write: false },
  ] as const;

  for (const c of cases) {
    const result = resolveAccountAccessRule({
      accountUserId: c.owns ? "actor_user" : "other_user",
      accountVisibility: c.visibility,
      accountHouseholdId: c.visibility === AccountVisibility.HOUSEHOLD ? "household_1" : null,
      actorUserId: "actor_user",
      actorHouseholdRole: c.role,
    });

    assert.equal(result.read, c.read, `Caso ${c.role}/${c.visibility} esperava read=${c.read}`);
    assert.equal(result.write, c.write, `Caso ${c.role}/${c.visibility} esperava write=${c.write}`);
  }
});
