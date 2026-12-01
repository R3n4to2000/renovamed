import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { spawn } from "node:child_process";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { parse } from "dotenv";
import pg from "pg";

// A database archive includes Auth and Storage metadata, but not Storage object bytes.
// This tool refuses a source with object metadata until a separate blob export exists.
const env = { ...parse(readFileSync(new URL("../.env.local", import.meta.url))), ...process.env };
const command = process.argv[2];
const output = process.argv[3] && resolve(process.argv[3]);
const repo = resolve(fileURLToPath(new URL("..", import.meta.url)));
const key = env.BACKUP_ENCRYPTION_KEY && Buffer.from(env.BACKUP_ENCRYPTION_KEY, "hex");
const keyId = env.BACKUP_KEY_ID;
const bin = env.PG_BIN_DIR || "C:/Program Files/PostgreSQL/17/bin";

function requireArchivePath() {
  if (!output || output === repo || output.startsWith(repo + sep)) {
    throw new Error("Specify an archive directory outside the repository");
  }
  if (!key || key.length !== 32 || !/^[a-fA-F0-9]{64}$/.test(env.BACKUP_ENCRYPTION_KEY)) {
    throw new Error("BACKUP_ENCRYPTION_KEY must be 32 bytes as 64 hex characters");
  }
  if (!keyId || !/^[a-zA-Z0-9._-]{1,64}$/.test(keyId)) throw new Error("BACKUP_KEY_ID is required");
}

function connection() {
  if (env.APP_ENV !== "staging") throw new Error("Only explicit staging is supported");
  for (const name of ["BACKUP_DATABASE_URL", "DATABASE_URL", "SUPABASE_URL", "SUPABASE_DB_CA_CERT_PATH"]) {
    if (!env[name]) throw new Error(`${name} is required`);
  }
  const url = new URL(env.BACKUP_DATABASE_URL);
  const runtime = new URL(env.DATABASE_URL);
  const ref = new URL(env.SUPABASE_URL).hostname.split(".")[0];
  if (url.hostname !== runtime.hostname || decodeURIComponent(url.username) !== `postgres.${ref}` ||
      url.pathname !== runtime.pathname || url.toString() === runtime.toString()) {
    throw new Error("Backup must use the separate postgres Session Pooler URL for this staging project");
  }
  if (!existsSync(env.SUPABASE_DB_CA_CERT_PATH)) throw new Error("Supabase CA file is missing");
  const childEnv = { ...process.env, PGPASSWORD: decodeURIComponent(url.password),
    PGSSLMODE: "verify-full", PGSSLROOTCERT: env.SUPABASE_DB_CA_CERT_PATH,
    PGCONNECT_TIMEOUT: "10" };
  url.password = "";
  for (const name of ["sslmode", "sslcert", "sslkey", "sslrootcert"]) url.searchParams.delete(name);
  return { url, childEnv, ref };
}

function program(name) { return resolve(bin, process.platform === "win32" ? `${name}.exe` : name); }
async function runToEncryptedFile(name, args, destination, childEnv) {
  const child = spawn(program(name), args, { env: childEnv, stdio: ["ignore", "pipe", "pipe"] });
  let stderr = "";
  child.stderr.on("data", (part) => { stderr = (stderr + part.toString()).slice(-2000); });
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const hash = createHash("sha256");
  const out = createWriteStream(destination, { flags: "wx", mode: 0o600 });
  out.write(iv);
  const done = new Promise((accept, reject) => {
    child.once("error", (error) => reject(new Error(`${name} could not start: ${error.code || error.name}`)));
    child.once("exit", (code) => code === 0 ? accept() : reject(new Error(`${name} exited ${code}: ${stderr.replace(/password=[^\s]+/gi, "password=[redacted]")}`)));
  });
  try {
    await Promise.all([pipeline(child.stdout, cipher, out, { end: false }), done]);
  } catch (error) {
    out.destroy();
    child.kill();
    throw error;
  }
  const tag = cipher.getAuthTag();
  await new Promise((accept, reject) => out.end(tag, (error) => error ? reject(error) : accept()));
  for await (const chunk of createReadStream(destination)) hash.update(chunk);
  return { file: destination.split(sep).at(-1), sha256: hash.digest("hex"), bytes: statSync(destination).size };
}

async function decryptToStream(file, writable) {
  const size = statSync(file).size;
  if (size < 28) throw new Error("Encrypted archive is truncated");
  const header = Buffer.alloc(12);
  const tag = Buffer.alloc(16);
  const handle = await import("node:fs/promises").then((fs) => fs.open(file, "r"));
  try {
    await handle.read(header, 0, 12, 0);
    await handle.read(tag, 0, 16, size - 16);
  } finally { await handle.close(); }
  const decipher = createDecipheriv("aes-256-gcm", key, header);
  decipher.setAuthTag(tag);
  if (writable) {
    await pipeline(createReadStream(file, { start: 12, end: size - 17 }), decipher, writable);
  } else {
    for await (const _ of createReadStream(file, { start: 12, end: size - 17 }).pipe(decipher)) { /* authenticate all bytes */ }
  }
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return { sha256: hash.digest("hex"), plaintext_bytes: size - 28 };
}

async function sourceCounts(url, childEnv) {
  const client = new pg.Client({ host: url.hostname, port: Number(url.port || 5432),
    database: decodeURIComponent(url.pathname.slice(1)), user: decodeURIComponent(url.username),
    password: childEnv.PGPASSWORD,
    ssl: { ca: readFileSync(env.SUPABASE_DB_CA_CERT_PATH, "utf8"), rejectUnauthorized: true,
      servername: url.hostname },
    connectionTimeoutMillis: 10000 });
  try {
    await client.connect();
    await client.query("BEGIN READ ONLY");
    const row = (await client.query(`SELECT current_user AS role,
      (SELECT count(*)::int FROM auth.users) AS auth_users,
      (SELECT count(*)::int FROM storage.buckets) AS storage_buckets,
      (SELECT count(*)::int FROM storage.objects) AS storage_objects,
      to_regclass('public.renovamed_migrations') IS NOT NULL AS has_migration_history`)).rows[0];
    if (row.role !== "postgres") throw new Error("Backup connection did not authenticate as postgres");
    if (row.storage_objects !== 0) throw new Error("Storage object bytes require a separate export before backup");
    return row;
  } finally { await client.query("ROLLBACK").catch(() => {}); await client.end().catch(() => {}); }
}

async function main() {
  if (!["create", "verify", "restore", "retention-plan"].includes(command)) {
    throw new Error("Usage: node scripts/staging-backup.mjs create|verify|restore|retention-plan <external-directory> [local-restore-url]");
  }
  requireArchivePath();
  if (command === "create") {
    const { url, childEnv, ref } = connection();
    if (existsSync(output)) throw new Error("Choose a new empty archive directory");
    const counts = await sourceCounts(url, childEnv);
    mkdirSync(output, { recursive: true, mode: 0o700 });
    const db = await runToEncryptedFile("pg_dump", ["--format=custom", "--no-password", "--dbname", url.toString()], resolve(output, "database.dump.enc"), childEnv);
    const roles = await runToEncryptedFile("pg_dumpall", ["--roles-only", "--no-password", "--host", url.hostname, "--port", url.port || "5432", "--username", decodeURIComponent(new URL(env.BACKUP_DATABASE_URL).username)], resolve(output, "roles.sql.enc"), childEnv);
    const manifest = { format: 1, created_at: new Date().toISOString(), project_ref: ref,
      environment: "staging", key_id: keyId, files: [db, roles], source_counts: counts,
      coverage: { database_schemas: "pg_dump archive, including public/auth/storage", storage_object_bytes: "not exported; verify source has zero objects before claiming complete", auth_settings: "manual export required", service_restore: "not verified" } };
    manifest.hmac_sha256 = createHmac("sha256", key).update(JSON.stringify(manifest)).digest("hex");
    writeFileSync(resolve(output, "manifest.json"), JSON.stringify(manifest, null, 2), { flag: "wx", mode: 0o600 });
    console.log(JSON.stringify({ archive: output, manifest: "manifest.json", verified: false }));
    return;
  }
  const manifest = JSON.parse(readFileSync(resolve(output, "manifest.json"), "utf8"));
  if (manifest.format !== 1 || manifest.key_id !== keyId || !Array.isArray(manifest.files)) throw new Error("Manifest format or key id mismatch");
  const { hmac_sha256: signature, ...signed } = manifest;
  const expected = createHmac("sha256", key).update(JSON.stringify(signed)).digest();
  if (typeof signature !== "string" || !/^[0-9a-f]{64}$/.test(signature) ||
      !timingSafeEqual(Buffer.from(signature, "hex"), expected)) throw new Error("Manifest authentication failed");
  if (manifest.files.length !== 2 || new Set(manifest.files.map((file) => file.file)).size !== 2) {
    throw new Error("Incomplete archive manifest");
  }
  for (const file of manifest.files) {
    if (!["database.dump.enc", "roles.sql.enc"].includes(file.file)) throw new Error("Unexpected archive file");
    const result = await decryptToStream(resolve(output, file.file));
    if (result.sha256 !== file.sha256) throw new Error(`Checksum mismatch: ${file.file}`);
  }
  if (command === "retention-plan") {
    const entries = readdirSync(dirname(output), { withFileTypes: true }).filter((e) => e.isDirectory() && e.name.startsWith("renovamed-staging-")).map((e) => e.name).sort();
    console.log(JSON.stringify({ archives: entries, deletion_performed: false, policy: "retain 7 daily and 4 weekly copies after an external offsite copy and a successful restore test" }));
    return;
  }
  if (command === "verify") { console.log(JSON.stringify({ integrity: "verified", service_restore: "not verified", files: manifest.files.length })); return; }
  const restoreUrl = process.env.RESTORE_DATABASE_URL || process.argv[4];
  const target = restoreUrl && new URL(restoreUrl);
  if (!target || !["localhost", "127.0.0.1", "[::1]"].includes(target.hostname) ||
      !/^\/renovamed_restore_[a-z0-9_]+$/.test(target.pathname)) {
    throw new Error("Restore requires an existing empty local database named renovamed_restore_*");
  }
  const localPassword = decodeURIComponent(target.password);
  target.password = "";
  const localEnv = { ...process.env, PGPASSWORD: localPassword };
  const client = new pg.Client({ host: target.hostname, port: Number(target.port || 5432),
    database: decodeURIComponent(target.pathname.slice(1)), user: decodeURIComponent(target.username),
    password: localPassword, connectionTimeoutMillis: 5000 });
  try {
    await client.connect();
    const state = (await client.query(`SELECT count(*)::int AS objects FROM pg_class c
      JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname NOT IN ('pg_catalog','information_schema')
      AND n.nspname NOT LIKE 'pg_toast%'
      AND c.relkind IN ('r','p','v','m','S','f')`)).rows[0];
    if (state.objects !== 0) throw new Error("Local restore database is not empty");
  } finally { await client.end().catch(() => {}); }
  const child = spawn(program("pg_restore"), ["--no-owner", "--no-privileges", "--exit-on-error", "--dbname", target.toString()],
    { env: localEnv, stdio: ["pipe", "inherit", "inherit"] });
  const exit = new Promise((accept, reject) => {
    child.once("error", reject);
    child.once("close", accept);
  });
  await decryptToStream(resolve(output, "database.dump.enc"), child.stdin);
  const code = await exit;
  if (code !== 0) throw new Error(`pg_restore exited ${code}`);
  console.log(JSON.stringify({ database_restore: "completed", auth_storage_services: "not verified", destination: target.pathname }));
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
