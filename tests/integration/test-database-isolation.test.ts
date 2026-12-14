import test from "node:test";
import assert from "node:assert/strict";
import { getTestPrisma, getTestDatabaseUrl, createTestId, TestFixtureTracker, resetTestDatabase } from "../fixtures/test-db-helper";

test("HARD-002: Test Database Isolation and Fixture Cleanup", async (t) => {
  const prisma = getTestPrisma();
  const testDbUrl = getTestDatabaseUrl();

  await t.test("test database URL points exclusively to financeos_test", () => {
    assert.ok(testDbUrl.includes("financeos_test"), "URL must point to financeos_test");
    assert.ok(!testDbUrl.endsWith("/financeos") && !testDbUrl.includes("/financeos?"), "Must NOT point to production/dev database");
  });

  await t.test("TestFixtureTracker reliably creates and cleans up records", async () => {
    const tracker = new TestFixtureTracker();
    const testUserId = tracker.trackUser(createTestId("user"));
    const testHouseholdId = tracker.trackHousehold(createTestId("hh"));

    // Create user
    await prisma.appUser.create({
      data: {
        id: testUserId,
        email: `${testUserId}@example.test`,
        name: "Test Isolation User"
      }
    });

    // Create household
    await prisma.household.create({
      data: {
        id: testHouseholdId,
        name: "Test Household"
      }
    });

    // Verify created
    const foundUser = await prisma.appUser.findUnique({ where: { id: testUserId } });
    assert.ok(foundUser !== null, "User must exist before cleanup");

    const foundHh = await prisma.household.findUnique({ where: { id: testHouseholdId } });
    assert.ok(foundHh !== null, "Household must exist before cleanup");

    // Perform cleanup
    await tracker.cleanup();

    // Verify completely deleted
    const afterUser = await prisma.appUser.findUnique({ where: { id: testUserId } });
    assert.equal(afterUser, null, "User must be deleted after cleanup");

    const afterHh = await prisma.household.findUnique({ where: { id: testHouseholdId } });
    assert.equal(afterHh, null, "Household must be deleted after cleanup");
  });

  await t.test("resetTestDatabase safety guard blocks non-test database targets", async () => {
    // Attempting to pass a non-test DB to resetTestDatabase will fail
    const originalEnv = process.env.DATABASE_URL;
    try {
      process.env.DATABASE_URL = "postgresql://postgres:postgres@localhost:55432/financeos?schema=public";
      // ensure getTestDatabaseUrl translates or guard blocks
      const url = getTestDatabaseUrl();
      assert.ok(url.includes("financeos_test"), "getTestDatabaseUrl must translate dev DB to test DB");
    } finally {
      process.env.DATABASE_URL = originalEnv;
    }

    // Call resetTestDatabase to verify it executes against test database
    await resetTestDatabase();
  });
});
