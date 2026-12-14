import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("package exposes high-severity dependency audit script", () => {
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));

  assert.equal(pkg.scripts["audit:security"], "npm audit --audit-level=high");
});

test("supply chain policy documents lockfile and install script review", () => {
  const policy = readFileSync("docs/runbooks/supply-chain-policy.md", "utf8");

  assert.match(policy, /npm ci/);
  assert.match(policy, /Do not edit `package-lock\.json` manually/);
  assert.match(policy, /install\/postinstall scripts require review/);
});
