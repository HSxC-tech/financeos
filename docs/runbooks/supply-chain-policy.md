# Supply Chain Policy

## Lockfile integrity

- Use `npm ci` in CI and release verification.
- Do not edit `package-lock.json` manually.
- Dependency changes must include the resulting lockfile diff.

## Vulnerability scan

- CI runs `npm run audit:security`.
- The current gate fails on high or critical vulnerabilities.
- Low and moderate findings are reviewed during dependency maintenance unless they affect authentication, database, build tooling or runtime request handling.

## Upgrade policy

- Patch and minor upgrades can be grouped when tests and build pass.
- Major upgrades require a dedicated spec or ADR when they affect Next.js, React, Prisma, auth, database, worker or AI gateway behavior.
- Prisma major upgrades require migration/generation verification and rollback notes.

## Install scripts

- New dependencies with install/postinstall scripts require review before acceptance.
- Native binaries, browser downloads and database packages must be justified in the active spec.
