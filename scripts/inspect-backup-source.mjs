import { readFileSync } from "node:fs";
import { checkServerIdentity } from "node:tls";
import { parse } from "dotenv";
import pg from "pg";

const env = parse(readFileSync(new URL("../.env.local", import.meta.url)));
if (env.APP_ENV !== "staging") throw new Error("Backup source must be explicit staging");
for (const key of ["BACKUP_DATABASE_URL", "DATABASE_URL", "SUPABASE_URL", "SUPABASE_DB_CA_CERT_PATH"]) {
  if (!env[key]) throw new Error(`${key} is required`);
}
let backupUrl;
try {
  backupUrl = new URL(env.BACKUP_DATABASE_URL);
} catch {
  throw new Error("BACKUP_DATABASE_URL inválida; codifique caracteres especiais da senha para URL");
}
const runtimeUrl = new URL(env.DATABASE_URL);
const projectRef = new URL(env.SUPABASE_URL).hostname.split(".")[0];
const backupUser = decodeURIComponent(backupUrl.username);
const samePooler = backupUrl.hostname === runtimeUrl.hostname && backupUser === `postgres.${projectRef}`;
const sameDirect = backupUrl.hostname === `db.${projectRef}.supabase.co` && backupUser === "postgres";
if ((!samePooler && !sameDirect) || backupUrl.pathname !== runtimeUrl.pathname ||
    env.BACKUP_DATABASE_URL === env.DATABASE_URL) {
  throw new Error("BACKUP_DATABASE_URL must be distinct postgres access to the same project and database");
}
for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert"]) backupUrl.searchParams.delete(key);
const client = new pg.Client({
  connectionString: backupUrl.toString(),
  ssl: { ca: readFileSync(env.SUPABASE_DB_CA_CERT_PATH, "utf8"), rejectUnauthorized: true },
  connectionTimeoutMillis: 10000,
});
try {
  await client.connect();
  const stream = client.connection.stream;
  const peer = stream.getPeerCertificate?.();
  if (stream.encrypted !== true || stream.authorized !== true || !peer ||
      checkServerIdentity(backupUrl.hostname, peer)) {
    throw new Error("Backup connection TLS certificate or hostname failed verification");
  }
  await client.query("BEGIN READ ONLY");
  const identity = (await client.query("SELECT current_user AS role, current_database() AS database")).rows[0];
  if (identity.role !== "postgres") throw new Error("Backup URL did not authenticate as postgres");
  const access = (await client.query(`SELECT n.nspname AS schema,
    count(c.oid)::int AS tables,
    count(c.oid) FILTER (WHERE has_table_privilege(current_user,c.oid,'SELECT'))::int AS readable_tables
    FROM pg_namespace n LEFT JOIN pg_class c ON c.relnamespace=n.oid AND c.relkind IN ('r','p')
    WHERE n.nspname IN ('public','auth','storage') GROUP BY n.nspname ORDER BY n.nspname`)).rows;
  const counts = {};
  for (const [name, table] of [["auth_users", "auth.users"], ["storage_buckets", "storage.buckets"],
    ["storage_objects", "storage.objects"], ["migration_history", "public.renovamed_migrations"]]) {
    const exists = (await client.query("SELECT to_regclass($1) AS name", [table])).rows[0].name;
    counts[name] = exists ? Number((await client.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n) : null;
  }
  await client.query("ROLLBACK");
  console.log(JSON.stringify({ project_ref: projectRef, role: identity.role, database: identity.database,
    tls_verified: true, schemas: access, counts }, null, 2));
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  console.error(`Backup source inspection failed: ${error.code || error.message}`);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
