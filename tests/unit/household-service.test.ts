import { test } from "node:test";
import assert from "node:assert/strict";
import { canManageMembers, householdRoleValues } from "@/lib/validators/household.schema";

test("matriz completa de 16 combinações de papéis de gestão de membros", () => {
  const expectedMatrix: Record<string, Record<string, boolean>> = {
    OWNER: {
      OWNER: false,
      ADMIN: true,
      MEMBER: true,
      VIEWER: true,
    },
    ADMIN: {
      OWNER: false,
      ADMIN: false,
      MEMBER: true,
      VIEWER: true,
    },
    MEMBER: {
      OWNER: false,
      ADMIN: false,
      MEMBER: false,
      VIEWER: false,
    },
    VIEWER: {
      OWNER: false,
      ADMIN: false,
      MEMBER: false,
      VIEWER: false,
    },
  };

  for (const actor of householdRoleValues) {
    for (const target of householdRoleValues) {
      const allowed = canManageMembers(actor, target);
      const expected = expectedMatrix[actor][target];
      assert.equal(
        allowed,
        expected,
        `Combinação actor=${actor}, target=${target} esperava ${expected}, mas obteve ${allowed}`,
      );
    }
  }
});
