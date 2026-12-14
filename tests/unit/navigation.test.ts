import assert from "node:assert/strict";
import test from "node:test";
import { isNavigationItemActive } from "@/lib/content/pt-BR/navigation";

test("active navigation matches exact routes and account subroutes only", () => {
  assert.equal(isNavigationItemActive("/dashboard", "/dashboard"), true);
  assert.equal(isNavigationItemActive("/accounts", "/accounts"), true);
  assert.equal(isNavigationItemActive("/accounts/account-123", "/accounts"), true);
  assert.equal(isNavigationItemActive("/accounts", "/transactions"), false);
  assert.equal(isNavigationItemActive("/imports", "/imports"), true);
});
