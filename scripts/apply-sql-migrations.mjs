import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const target = process.env.APP_ENV;
const connectionString = process.env.MIGRATE_DATABASE_URL;
if (!connectionString) throw new Error("MIGRATE_DATABASE_URL ausente");
if (!["test", "staging", "production"].includes(target) || process.env.MIGRATION_TARGET !== target) {
  throw new Error("APP_ENV e MIGRATION_TARGET devem coincidir explicitamente");
}
const url = new URL(connectionString);
if (decodeURIComponent(url.username).split(".")[0] !== "app_migrator") {
  throw new Error("Migrations exigem usuário app_migrator");
}
if (connectionString === process.env.DATABASE_URL) {
  throw new Error("Credencial de migration não pode ser a credencial de runtime");
}
if (process.env.DATABASE_URL && decodeURIComponent(new URL(process.env.DATABASE_URL).username).split(".")[0] !== "app_runtime") {
  throw new Error("DATABASE_URL deve usar app_runtime antes de qualquer migration remota");
}
const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
if (target === "test") {
  if (!local || !["renovamed_test", "renovamed_ci"].includes(url.pathname.slice(1))) {
    throw new Error("Migrations de teste exigem banco local descartável");
  }
} else if (local || process.env.MIGRATION_APPROVED !== "true") {
  throw new Error("Staging/produção exigem destino remoto e MIGRATION_APPROVED=true após inventário e backup");
}

const certPath = process.env.SUPABASE_DB_CA_CERT_PATH;
if (target !== "test" && !certPath) throw new Error("SUPABASE_DB_CA_CERT_PATH ausente para TLS verificado");
const ssl = certPath ? { ca: readFileSync(certPath, "utf8"), rejectUnauthorized: true } : undefined;
for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert"]) url.searchParams.delete(key);
const directory = new URL("../prisma/migrations/", import.meta.url);
const files = readdirSync(directory).filter((name) => /^\d{4}_.+\.sql$/.test(name)).sort();
if (!files.length) throw new Error("Nenhuma migration SQL encontrada");
const client = new pg.Client({ connectionString: url.toString(), ssl, connectionTimeoutMillis: 10000 });
let locked = false;
try {
  await client.connect();
  const role = (await client.query("SELECT current_user AS name")).rows[0].name;
  if (role !== "app_migrator") throw new Error("Role efetiva não é app_migrator");
  locked = (await client.query("SELECT pg_try_advisory_lock(73001, 1) AS acquired")).rows[0].acquired;
  if (!locked) throw new Error("Outra execução de migrations está em andamento");
  const tables = (await client.query(`SELECT tablename FROM pg_tables WHERE schemaname='public'`)).rows.map((r) => r.tablename);
  if (tables.length && !tables.includes("renovamed_migrations")) {
    throw new Error("Banco existente sem histórico: inventariar e validar evidências antes de registrar baseline");
  }
  if (!tables.length) {
    await client.query(`CREATE TABLE renovamed_migrations (
      name text PRIMARY KEY, checksum_sha256 text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now()
    )`);
  }
  const applied = new Map((await client.query("SELECT name, checksum_sha256 FROM renovamed_migrations ORDER BY name")).rows
    .map((row) => [row.name, row.checksum_sha256]));
  for (const name of applied.keys()) if (!files.includes(name)) throw new Error(`Migration registrada sem arquivo: ${name}`);
  let newCount = 0;
  for (const name of files) {
    const sql = readFileSync(join(fileURLToPath(directory), name), "utf8");
    const checksum = createHash("sha256").update(sql).digest("hex");
    if (applied.has(name)) {
      if (applied.get(name) !== checksum) throw new Error(`Checksum divergente: ${name}`);
      continue;
    }
    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query("INSERT INTO renovamed_migrations(name, checksum_sha256) VALUES ($1, $2)", [name, checksum]);
      await client.query("COMMIT");
      newCount++;
      console.log(`Aplicada: ${name}`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw new Error(`Falha em ${name}: ${error.code || error.message}`);
    }
  }
  const count = (await client.query("SELECT count(*)::int AS count FROM renovamed_migrations")).rows[0].count;
  if (count !== files.length) throw new Error("Histórico incompleto após aplicação");
  console.log(`Histórico verificado: ${count}; novas: ${newCount}`);
} finally {
  if (locked) await client.query("SELECT pg_advisory_unlock(73001, 1)").catch(() => {});
  await client.end().catch(() => {});
}
