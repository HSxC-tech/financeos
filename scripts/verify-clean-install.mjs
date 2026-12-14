import { execSync } from "node:child_process";

console.log("=== HARD-007: Iniciando Ensaio Automatizado de Instalacao Limpa e Recuperacao ===");

console.log("\n1. Executando ensure-test-postgres para banco financeos_test...");
execSync("node scripts/ensure-test-postgres.mjs --reset", { stdio: "inherit", env: process.env });

console.log("\n2. Executando testes unitarios e integrados contra a base limpa...");
execSync("npm run test", { stdio: "inherit", env: process.env });

console.log("\n3. Executando ensaio dedicado de clean install e recuperacao...");
execSync("npx tsx --test tests/integration/clean-install-and-recovery.test.ts", { stdio: "inherit", env: process.env });

console.log("\n=== HARD-007: Ensaio concluido com 100% de sucesso e invariantes verificados! ===");
