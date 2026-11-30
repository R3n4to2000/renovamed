import { readFileSync } from "node:fs";
import { checkServerIdentity } from "node:tls";
import { parse } from "dotenv";
import pg from "pg";

// Compara somente metadados. Nunca consulta linhas de tabelas da aplicação.
const env = parse(readFileSync(new URL("../.env.local", import.meta.url)));
const caPath = env.SUPABASE_DB_CA_CERT_PATH || process.env.SUPABASE_DB_CA_CERT_PATH;
const localUrl = process.env.BASELINE_DATABASE_URL;
if (!caPath || !localUrl || !env.DATABASE_URL) {
  throw new Error("CA, BASELINE_DATABASE_URL e DATABASE_URL são obrigatórios");
}
const remoteUrl = new URL(env.DATABASE_URL);
for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert"]) remoteUrl.searchParams.delete(key);
if (["localhost", "127.0.0.1", "[::1]"].includes(remoteUrl.hostname)) {
  throw new Error("DATABASE_URL remoto obrigatório");
}
const referenceUrl = new URL(localUrl);
if (!["localhost", "127.0.0.1", "[::1]"].includes(referenceUrl.hostname) ||
    !["renovamed_test", "renovamed_ci"].includes(referenceUrl.pathname.slice(1))) {
  throw new Error("Baseline deve ser banco local descartável renovamed_test/renovamed_ci");
}
const remote = new pg.Client({ connectionString: remoteUrl.toString(), ssl: { ca: readFileSync(caPath, "utf8"), rejectUnauthorized: true }, connectionTimeoutMillis: 10000 });
const local = new pg.Client({ connectionString: localUrl, connectionTimeoutMillis: 10000 });

const queries = {
  tables: `SELECT c.relname AS object, jsonb_build_object('kind', c.relkind, 'rls', c.relrowsecurity, 'force_rls', c.relforcerowsecurity) AS definition
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m') AND c.relname <> 'renovamed_migrations'`,
  columns: `SELECT c.relname || '.' || a.attname AS object,
    jsonb_build_object('type', format_type(a.atttypid,a.atttypmod), 'not_null', a.attnotnull,
      'default', pg_get_expr(d.adbin,d.adrelid), 'identity', a.attidentity, 'generated', a.attgenerated) AS definition
    FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace
    LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
    WHERE n.nspname='public' AND c.relkind IN ('r','p') AND a.attnum>0 AND NOT a.attisdropped AND c.relname <> 'renovamed_migrations'`,
  constraints: `SELECT c.relname || '.' || con.conname AS object, pg_get_constraintdef(con.oid, true) AS definition
    FROM pg_constraint con JOIN pg_class c ON c.oid=con.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname <> 'renovamed_migrations'`,
  indexes: `SELECT t.relname || '.' || i.relname AS object, pg_get_indexdef(i.oid) AS definition
    FROM pg_index x JOIN pg_class i ON i.oid=x.indexrelid JOIN pg_class t ON t.oid=x.indrelid
    JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='public' AND t.relname <> 'renovamed_migrations'`,
  functions: `SELECT p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' AS object,
    pg_get_functiondef(p.oid) AS definition FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid=p.oid AND d.deptype='e')`,
  triggers: `SELECT c.relname || '.' || t.tgname AS object, pg_get_triggerdef(t.oid, true) AS definition
    FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND NOT t.tgisinternal AND c.relname <> 'renovamed_migrations'`,
  policies: `SELECT tablename || '.' || policyname AS object,
    jsonb_build_object('cmd', cmd, 'permissive', permissive, 'roles', roles, 'qual', qual, 'with_check', with_check) AS definition
    FROM pg_policies WHERE schemaname='public'`,
};
const normalize = (value) => typeof value === "string" ? value.replace(/\s+/g, " ").trim() : JSON.stringify(value);
async function snapshot(client) {
  await client.query("BEGIN READ ONLY");
  const data = {};
  for (const [category, sql] of Object.entries(queries)) {
    data[category] = new Map((await client.query(sql)).rows.map(({ object, definition }) => [object, normalize(definition)]));
  }
  const roles = (await client.query(`SELECT rolname, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole, rolcanlogin, rolinherit
    FROM pg_roles WHERE rolname IN ('app_runtime','app_migrator') ORDER BY rolname`)).rows;
  const roleCapabilities = (await client.query(`SELECT
    has_database_privilege('app_runtime', current_database(), 'CREATE') AS database_create,
    has_schema_privilege('app_runtime', 'public', 'CREATE') AS public_schema_create,
    pg_has_role('app_runtime', 'app_migrator', 'MEMBER') AS migrator_member,
    (SELECT count(*)::int FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relowner=(SELECT oid FROM pg_roles WHERE rolname='app_runtime')) AS owned_public_relations,
    (SELECT count(*)::int FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
      WHERE n.nspname='public' AND p.proowner=(SELECT oid FROM pg_roles WHERE rolname='app_runtime')) AS owned_public_functions`)).rows[0];
  const grants = (await client.query(`SELECT c.relname AS object,
    has_table_privilege('app_runtime', c.oid, 'SELECT') AS select_allowed,
    has_table_privilege('app_runtime', c.oid, 'INSERT') AS insert_allowed,
    has_table_privilege('app_runtime', c.oid, 'UPDATE') AS update_allowed,
    has_table_privilege('app_runtime', c.oid, 'DELETE') AS delete_allowed,
    has_table_privilege('app_runtime', c.oid, 'TRUNCATE') AS truncate_allowed,
    has_table_privilege('app_runtime', c.oid, 'REFERENCES') AS references_allowed,
    has_table_privilege('app_runtime', c.oid, 'TRIGGER') AS trigger_allowed
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relkind IN ('r','p') AND c.relname <> 'renovamed_migrations' ORDER BY c.relname`)).rows;
  const extensions = (await client.query("SELECT extname, extversion FROM pg_extension ORDER BY extname")).rows;
  await client.query("ROLLBACK");
  return { data, roles, roleCapabilities, grants, extensions };
}

try {
  await Promise.all([remote.connect(), local.connect()]);
  const stream = remote.connection.stream;
  const peer = stream.getPeerCertificate?.();
  if (stream.encrypted !== true || stream.authorized !== true || !peer ||
      checkServerIdentity(remoteUrl.hostname, peer)) {
    throw new Error("TLS remoto não verificado");
  }
  const [expected, actual] = await Promise.all([snapshot(local), snapshot(remote)]);
  const comparison = {};
  for (const category of Object.keys(queries)) {
    const left = expected.data[category], right = actual.data[category];
    const missing = [...left.keys()].filter((key) => !right.has(key)).sort();
    const extra = [...right.keys()].filter((key) => !left.has(key)).sort();
    const different = [...left.keys()].filter((key) => right.has(key) && left.get(key) !== right.get(key)).sort();
    comparison[category] = { expected: left.size, actual: right.size, missing, extra, different };
  }
  const grantDifferences = expected.grants.filter((g) => {
    const other = actual.grants.find((r) => r.object === g.object);
    return !other || JSON.stringify(g) !== JSON.stringify(other);
  }).map((g) => g.object);
  console.log(JSON.stringify({ client_tls_verified: true, comparison,
    local_roles: expected.roles, remote_roles: actual.roles,
    local_role_capabilities: expected.roleCapabilities, remote_role_capabilities: actual.roleCapabilities,
    grant_differences: grantDifferences,
    local_extensions: expected.extensions, remote_extensions: actual.extensions }, null, 2));
} catch (error) {
  console.error(`Auditoria falhou: ${error.code || error.name}`);
  process.exitCode = 1;
} finally {
  await Promise.all([remote.end().catch(() => {}), local.end().catch(() => {})]);
}
