import net from "node:net";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const port = Number(process.env.LOCAL_POSTGRES_PORT || 55432);
const serviceName = "FinanceOSPostgreSQL16";
const prismaCli = fileURLToPath(new URL("../node_modules/prisma/build/index.js", import.meta.url));

function run(command, args, options = {}) {
  return spawnSync(command, args, { encoding: "utf8", windowsHide: true, ...options });
}

function fail(message) {
  throw new Error(`INFRASTRUCTURE_FAILURE: ${message}`);
}

function isOpen() {
  return new Promise((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port });
    socket.once("connect", () => { socket.destroy(); resolve(true); });
    socket.once("error", () => { socket.destroy(); resolve(false); });
  });
}

function serviceInstalled() {
  return run("sc.exe", ["query", serviceName]).status === 0;
}

async function ensureServiceRunning() {
  if (!serviceInstalled()) {
    fail(`O serviço nativo ${serviceName} não está instalado. Execute uma vez: powershell -ExecutionPolicy Bypass -File scripts/setup-native-postgres.ps1`);
  }

  if (!await isOpen()) {
    const started = run("sc.exe", ["start", serviceName]);
    if (started.status !== 0 && !/already been started|já foi iniciado/i.test(`${started.stdout}${started.stderr}`)) {
      fail(`Não foi possível iniciar ${serviceName}. ${(started.stderr || started.stdout || "").trim()}`);
    }
  }

  for (let attempt = 0; attempt < 30; attempt += 1) {
    if (await isOpen()) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  fail(`O serviço ${serviceName} não abriu a porta 127.0.0.1:${port} em 30 segundos.`);
}

export async function ensureLocalPostgres() {
  if (process.platform !== "win32") fail("Este bootstrap requer o serviço PostgreSQL nativo do Windows.");
  await ensureServiceRunning();

  for (const args of [["validate"], ["migrate", "deploy"], ["migrate", "status"]]) {
    const result = run(process.execPath, [prismaCli, ...args], { stdio: "inherit" });
    if (result.status !== 0) fail(`prisma ${args.join(" ")} falhou.`);
  }
  if (!await isOpen()) fail(`PostgreSQL deixou de responder em 127.0.0.1:${port}.`);
  console.log(`PostgreSQL nativo disponível em 127.0.0.1:${port}.`);
}

if (process.argv[1] && new URL(`file:${process.argv[1]}`).href === import.meta.url) await ensureLocalPostgres();
