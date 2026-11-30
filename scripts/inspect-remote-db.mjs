import { readFileSync } from "node:fs";
import { checkServerIdentity } from "node:tls";
import { parse } from "dotenv";
import pg from "pg";

// Metadados apenas. Nunca imprime URLs, credenciais, nomes de pacientes ou linhas clínicas.
const config = parse(readFileSync(new URL("../.env.local", import.meta.url)));
const selectedKey = process.argv.includes("--runtime") ? "DATABASE_URL" : "MIGRATE_DATABASE_URL";
const target = config[selectedKey];
if (!target) throw new Error(`${selectedKey} ausente`);
const url = new URL(target);
if (!["postgres:", "postgresql:"].includes(url.protocol)) throw new Error("URL inválida");
const caPath = process.env.SUPABASE_DB_CA_CERT_PATH;
if (!caPath) throw new Error("SUPABASE_DB_CA_CERT_PATH ausente; inspeção remota exige CA para TLS verificado");
for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert"]) url.searchParams.delete(key);

const client = new pg.Client({
  connectionString: url.toString(),
  connectionTimeoutMillis: 7000,
  ssl: { ca: readFileSync(caPath, "utf8"), rejectUnauthorized: true },
});
try {
  await client.connect();
  const stream = client.connection.stream;
  const peer = stream.getPeerCertificate?.();
  if (stream.encrypted !== true || stream.authorized !== true || !peer ||
      checkServerIdentity(url.hostname, peer)) {
    throw new Error("TLS do cliente não foi verificado");
  }
  await client.query("BEGIN READ ONLY");
  const one = async (sql) => (await client.query(sql)).rows[0];
  const meta = await one(`SELECT current_database() AS database, current_user AS role,
    current_setting('server_version') AS version,
    (SELECT ssl FROM pg_stat_ssl WHERE pid = pg_backend_pid()) AS backend_tls`);
  const objects = await one(`SELECT count(*)::int AS tables,
    count(*) FILTER (WHERE rowsecurity)::int AS rls_tables
    FROM pg_tables WHERE schemaname = 'public'`);
  const history = await one(`SELECT count(*)::int AS migration_history_tables
    FROM pg_tables WHERE schemaname = 'public'
    AND tablename IN ('_prisma_migrations', 'schema_migrations', 'renovamed_migrations')`);
  const roles = await one(`SELECT rolsuper, rolbypassrls, rolcreatedb, rolcreaterole
    FROM pg_roles WHERE rolname = current_user`);
  console.log(JSON.stringify({
    environment: config.APP_ENV || "unclassified",
    database: meta.database,
    role: meta.role,
    version: meta.version,
    client_tls_verified: true,
    backend_tls: meta.backend_tls,
    ...objects,
    ...history,
    ...roles,
  }, null, 2));
  await client.query("ROLLBACK");
} catch (error) {
  console.error(`Inspeção falhou: ${error.code || error.name}`);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
