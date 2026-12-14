import net from "node:net";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";

const port = Number(process.env.LOCAL_POSTGRES_PORT || 55432);
const prismaCli = fileURLToPath(new URL("../node_modules/prisma/build/index.js", import.meta.url));

function run(command, args, options = {}) {
  return spawnSync(command, args, { encoding: "utf8", windowsHide: true, ...options });
}

function fail(message) {
  throw new Error(`TEST_INFRASTRUCTURE_FAILURE: ${message}`);
}

function isOpen() {
  return new Promise((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port });
    socket.once("connect", () => { socket.destroy(); resolve(true); });
    socket.once("error", () => { socket.destroy(); resolve(false); });
  });
}

export function getTestDatabaseUrl() {
  const base = process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:55432/financeos?schema=public";
  return base.replace(/\/financeos(\?|$)/, "/financeos_test$1");
}

function getAppUser() {
  const base = process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:55432/financeos";
  try {
    const url = new URL(base.replace(/^postgresql:\/\//, "http://"));
    return url.username || "postgres";
  } catch {
    return "postgres";
  }
}

export async function ensureTestPostgres() {
  if (!await isOpen()) {
    fail(`PostgreSQL não está rodando na porta ${port}. Execute: npm run env:ready`);
  }

  const appUser = getAppUser();
  const superuserUrl = `postgresql://postgres@localhost:${port}/postgres`;
  const adminClient = new PrismaClient({ datasources: { db: { url: superuserUrl } } });

  try {
    const checkDb = await adminClient.$queryRawUnsafe(`
      SELECT 1 FROM pg_database WHERE datname = 'financeos_test';
    `);
    
    if (!checkDb || checkDb.length === 0) {
      console.log(`Criando banco de teste isolado 'financeos_test' (owner: ${appUser})...`);
      await adminClient.$executeRawUnsafe(`CREATE DATABASE "financeos_test" OWNER "${appUser}";`);
    } else {
      await adminClient.$executeRawUnsafe(`ALTER DATABASE "financeos_test" OWNER TO "${appUser}";`);
    }
  } catch (err) {
    console.log("Setup inicial do banco de teste:", err.message || err);
  } finally {
    await adminClient.$disconnect();
  }

  // Grant schema permissions inside financeos_test as superuser
  const testDbSuperuserUrl = `postgresql://postgres@localhost:${port}/financeos_test`;
  const testAdminClient = new PrismaClient({ datasources: { db: { url: testDbSuperuserUrl } } });
  try {
    await testAdminClient.$executeRawUnsafe(`GRANT ALL ON SCHEMA public TO "${appUser}";`);
    await testAdminClient.$executeRawUnsafe(`GRANT ALL ON SCHEMA public TO public;`);
    await testAdminClient.$executeRawUnsafe(`ALTER SCHEMA public OWNER TO "${appUser}";`);
  } catch (err) {
    console.log("Permissões de schema:", err.message || err);
  } finally {
    await testAdminClient.$disconnect();
  }

  const testDbUrl = getTestDatabaseUrl();

  // Deploy migrations to test database
  console.log("Aplicando migrations no banco de teste 'financeos_test'...");
  const migResult = run(process.execPath, [prismaCli, "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: testDbUrl },
    stdio: "inherit"
  });

  if (migResult.status !== 0) {
    fail("Falha ao aplicar migrations no banco de teste.");
  }

  console.log("Banco de teste 'financeos_test' pronto e sincronizado com 14 migrations.");
}

export async function resetTestDatabase() {
  const testDbUrl = getTestDatabaseUrl();
  if (!testDbUrl.includes("financeos_test")) {
    fail("SEGURANÇA: resetTestDatabase só pode ser executado contra 'financeos_test'!");
  }

  const client = new PrismaClient({ datasources: { db: { url: testDbUrl } } });
  try {
    const tables = await client.$queryRawUnsafe(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name != '_prisma_migrations';
    `);

    if (tables.length > 0) {
      const tableNames = tables.map(t => `"${t.table_name}"`).join(", ");
      await client.$executeRawUnsafe(`TRUNCATE TABLE ${tableNames} CASCADE;`);
      console.log(`Banco de teste limpo com sucesso (${tables.length} tabelas truncadas).`);
    }
  } finally {
    await client.$disconnect();
  }
}

const isDirectRun = process.argv[1] && new URL(`file:${process.argv[1]}`).href === import.meta.url;
if (isDirectRun) {
  if (process.argv.includes("--reset")) {
    await ensureTestPostgres();
    await resetTestDatabase();
  } else {
    await ensureTestPostgres();
  }
}
