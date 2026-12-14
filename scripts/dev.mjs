import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { ensureLocalPostgres } from "./ensure-local-postgres.mjs";

await ensureLocalPostgres();
await import("./ensure-dev-user.mjs");
const nextCli = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url));
const projectRoot = fileURLToPath(new URL("../", import.meta.url));
spawn(process.execPath, [nextCli, "dev", ...process.argv.slice(2)], { cwd: projectRoot, stdio: "inherit" }).on("exit", (code) => process.exit(code ?? 0));
