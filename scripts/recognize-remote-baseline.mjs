import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { checkServerIdentity } from "node:tls";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parse } from "dotenv";
import pg from "pg";

// Reconhecimento é separado do runner: nunca reaplica migrations históricas.
const env = parse(readFileSync(new URL("../.env.local", import.meta.url)));
const apply = process.argv.includes("--apply");
if (process.argv.some((arg) => arg.startsWith("--") && !["--apply", "--check"].includes(arg))) {
  throw new Error("Use --check ou --apply");
}
if (env.APP_ENV !== "staging" || process.env.APP_ENV !== "staging") {
  throw new Error("Reconhecimento permitido somente em staging explícito");
}
const audit = spawnSync(process.execPath, [fileURLToPath(new URL("./audit-remote-baseline.mjs", import.meta.url))], {
  env: process.env, encoding: "utf8", timeout: 30000,
});
if (audit.status !== 0) throw new Error("Auditoria estrutural falhou; reconhecimento recusado");
const report = JSON.parse(audit.stdout);
const mismatches = Object.entries(report.comparison).filter(([, c]) => c.missing.length || c.extra.length || c.different.length);
const runtime = report.remote_roles.find((role) => role.rolname === "app_runtime");
if (mismatches.length || report.grant_differences.length || !runtime || runtime.rolsuper ||
    runtime.rolbypassrls || runtime.rolcreatedb || runtime.rolcreaterole ||
    report.remote_role_capabilities.database_create || report.remote_role_capabilities.public_schema_create ||
    report.remote_role_capabilities.migrator_member || report.remote_role_capabilities.owned_public_relations ||
    report.remote_role_capabilities.owned_public_functions) {
  throw new Error("Baseline estrutural ou privilégios divergentes; reconhecimento recusado");
}
const directory = new URL("../prisma/migrations/", import.meta.url);
const files = readdirSync(directory).filter((name) => /^\d{4}_.+\.sql$/.test(name)).sort();
if (files.length !== 14) throw new Error("Quantidade de migrations inesperada");
const migrations = files.map((name) => ({ name, checksum: createHash("sha256").update(readFileSync(new URL(name, directory))).digest("hex") }));
if (!apply) {
  console.log(JSON.stringify({ mode: "check", structural_match: true, grants_match: true,
    migrations_to_recognize: migrations.length, writes: false }, null, 2));
  process.exit(0);
}
if (process.env.BASELINE_APPROVED !== "true" || process.env.BACKUP_RESTORE_VERIFIED !== "true" ||
    !process.env.BASELINE_BACKUP_ID || !process.env.BASELINE_RESTORE_EVIDENCE ||
    process.env.MIGRATION_TARGET !== "staging") {
  throw new Error("Aplicação exige aprovação, backup completo com restore evidenciado e MIGRATION_TARGET=staging");
}
const raw = process.env.MIGRATE_DATABASE_URL;
if (!raw) throw new Error("MIGRATE_DATABASE_URL separada é obrigatória");
const url = new URL(raw);
const projectRef = new URL(env.SUPABASE_URL).hostname.split(".")[0];
const runtimeUrl = new URL(env.DATABASE_URL);
const migrationUser = decodeURIComponent(url.username);
const runtimeUser = decodeURIComponent(runtimeUrl.username);
if (decodeURIComponent(url.username).split(".")[0] !== "app_migrator" ||
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    raw === env.DATABASE_URL || url.pathname !== runtimeUrl.pathname ||
    runtimeUser !== `app_runtime.${projectRef}` ||
    !((url.hostname === runtimeUrl.hostname && migrationUser === `app_migrator.${projectRef}`) ||
      (url.hostname === `db.${projectRef}.supabase.co` && migrationUser === "app_migrator"))) {
  throw new Error("URL de migration remota deve usar app_migrator e ser distinta do runtime");
}
for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert"]) url.searchParams.delete(key);
const caPath = env.SUPABASE_DB_CA_CERT_PATH;
if (!caPath) throw new Error("CA do Supabase ausente");
const client = new pg.Client({ connectionString: url.toString(), ssl: { ca: readFileSync(caPath, "utf8"), rejectUnauthorized: true }, connectionTimeoutMillis: 10000 });
try {
  await client.connect();
  const stream = client.connection.stream;
  const peer = stream.getPeerCertificate?.();
  if (stream.encrypted !== true || stream.authorized !== true || !peer || checkServerIdentity(url.hostname, peer)) {
    throw new Error("TLS/hostname de migration não verificados");
  }
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(73001, 1)");
  const state = (await client.query(`SELECT current_user AS role,
    (SELECT count(*)::int FROM pg_tables WHERE schemaname='public' AND tablename <> 'renovamed_migrations') AS tables,
    (SELECT count(*)::int FROM pg_tables WHERE schemaname='public' AND tablename='renovamed_migrations') AS history_tables`)).rows[0];
  if (state.role !== "app_migrator" || state.tables !== 31 || state.history_tables !== 0) {
    throw new Error("Estado remoto mudou; reconhecimento recusado");
  }
  await client.query(`CREATE TABLE public.renovamed_migrations (
    name text PRIMARY KEY, checksum_sha256 text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now()
  )`);
  for (const { name, checksum } of migrations) {
    await client.query("INSERT INTO public.renovamed_migrations(name, checksum_sha256) VALUES ($1, $2)", [name, checksum]);
  }
  await client.query("COMMIT");
  console.log(JSON.stringify({ mode: "apply", recognized: migrations.length,
    backup_id: process.env.BASELINE_BACKUP_ID, restore_evidence: process.env.BASELINE_RESTORE_EVIDENCE }));
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  console.error(`Reconhecimento recusado: ${error.code || error.name}`);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
