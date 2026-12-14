import { test } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "@/lib/db/prisma";
import { createHouseholdService, HouseholdPermissionError } from "@/lib/application/households/household-service";
import { HouseholdRole } from "@prisma/client";

const service = createHouseholdService(prisma);

test("REAL-004 C1: Usuário cria uma família e se torna OWNER atomicamente com AuditLog", async () => {
  const userId = `user_owner_${Date.now()}`;
  const { id: householdId } = await service.create({ actorUserId: userId, name: "Família Silva" });

  assert.ok(householdId);
  const member = await prisma.householdMember.findUnique({
    where: { householdId_userId: { householdId, userId } },
  });
  assert.ok(member);
  assert.equal(member.role, HouseholdRole.OWNER);

  const audit = await prisma.auditLog.findFirst({
    where: { userId, entityType: "household", entityId: householdId, action: "create_household" },
  });
  assert.ok(audit);
});

test("REAL-004 C2 & C3: Regras de permissão de papéis e isolamento por ID", async () => {
  const ownerId = `user_owner_perm_${Date.now()}`;
  const adminId = `user_admin_perm_${Date.now()}`;
  const memberId = `user_member_perm_${Date.now()}`;
  const viewerId = `user_viewer_perm_${Date.now()}`;
  const strangerId = `user_stranger_${Date.now()}`;

  const { id: householdId } = await service.create({ actorUserId: ownerId, name: "Família Permissões" });

  // OWNER convida ADMIN, MEMBER, VIEWER
  const inviteAdmin = await service.invite({ actorUserId: ownerId, householdId, email: "ADMIN@Test.com", role: HouseholdRole.ADMIN });
  await service.acceptInvite({ userId: adminId, token: inviteAdmin.token });

  const inviteMember = await service.invite({ actorUserId: ownerId, householdId, email: "member@test.com", role: HouseholdRole.MEMBER });
  await service.acceptInvite({ userId: memberId, token: inviteMember.token });

  const inviteViewer = await service.invite({ actorUserId: ownerId, householdId, email: "viewer@test.com", role: HouseholdRole.VIEWER });
  await service.acceptInvite({ userId: viewerId, token: inviteViewer.token });

  // Listagem isolada
  const ownerHouseholds = await service.listForUser(ownerId);
  assert.equal(ownerHouseholds.length, 1);
  assert.equal(ownerHouseholds[0].role, HouseholdRole.OWNER);

  const strangerHouseholds = await service.listForUser(strangerId);
  assert.equal(strangerHouseholds.length, 0);

  // ADMIN tenta remover OWNER (deve falhar)
  await assert.rejects(
    async () => service.removeMember({ actorUserId: adminId, householdId, memberUserId: ownerId }),
    HouseholdPermissionError,
  );

  // ADMIN pode remover MEMBER (deve suceder)
  await service.removeMember({ actorUserId: adminId, householdId, memberUserId: memberId });
  const removedMember = await prisma.householdMember.findUnique({
    where: { householdId_userId: { householdId, userId: memberId } },
  });
  assert.equal(removedMember, null);

  // MEMBER não pode alterar papéis
  await assert.rejects(
    async () => service.changeRole({ actorUserId: viewerId, householdId, memberUserId: adminId, role: HouseholdRole.MEMBER }),
    HouseholdPermissionError,
  );

  // Stranger tenta convidar em família alheia (deve falhar)
  await assert.rejects(
    async () => service.invite({ actorUserId: strangerId, householdId, email: "stranger@test.com", role: HouseholdRole.MEMBER }),
    HouseholdPermissionError,
  );
});

test("REAL-004 C4: Convite usa e-mail normalizado, expiração e tokenHash. Reutilização falha.", async () => {
  const ownerId = `user_owner_invite_${Date.now()}`;
  const inviteeId = `user_invitee_${Date.now()}`;

  const { id: householdId } = await service.create({ actorUserId: ownerId, name: "Família Convites" });

  const { token, expiresAt } = await service.invite({
    actorUserId: ownerId,
    householdId,
    email: "   MARIA.SILVA@EXEMPLO.COM  ",
    role: HouseholdRole.MEMBER,
  });

  assert.ok(token);
  assert.ok(expiresAt > new Date());

  const storedInvite = await prisma.householdInvite.findFirst({
    where: { householdId, emailNormalized: "maria.silva@exemplo.com" },
  });
  assert.ok(storedInvite);
  assert.notEqual(storedInvite.tokenHash, token); // tokenHash é salvo, não a string aberta

  // Aceitar primeira vez
  const res = await service.acceptInvite({ userId: inviteeId, token });
  assert.equal(res.householdId, householdId);

  // Tentar aceitar segunda vez (deve falhar)
  await assert.rejects(
    async () => service.acceptInvite({ userId: inviteeId, token }),
    HouseholdPermissionError,
  );
});
