// Renovamed — Seed de STAGING — 100% FICTÍCIO
//
// NUNCA rodar contra um banco com qualquer dado de paciente real.
//
// Uso: MIGRATE_DATABASE_URL=... node scripts/seed-staging.mjs

import "dotenv/config";
import { readFileSync } from "node:fs";
import pg from "pg";

if (process.env.APP_ENV !== "staging" || process.env.STAGING_SYNTHETIC_CONFIRMED !== "true") {
  throw new Error("Seed exige APP_ENV=staging e confirmação explícita de dados fictícios");
}
const raw = process.env.MIGRATE_DATABASE_URL;
const certPath = process.env.SUPABASE_DB_CA_CERT_PATH;
if (!raw || !certPath || raw === process.env.DATABASE_URL) throw new Error("URL de migration separada e CA são obrigatórias");
if (!process.env.DATABASE_URL || decodeURIComponent(new URL(process.env.DATABASE_URL).username).split(".")[0] !== "app_runtime") {
  throw new Error("Seed exige DATABASE_URL de app_runtime separada");
}
const url = new URL(raw);
if (decodeURIComponent(url.username).split(".")[0] !== "app_migrator" || ["localhost", "127.0.0.1"].includes(url.hostname)) {
  throw new Error("Seed exige app_migrator no staging remoto classificado");
}
for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert"]) url.searchParams.delete(key);
const pool = new pg.Pool({ connectionString: url.toString(), ssl: { ca: readFileSync(certPath, "utf8"), rejectUnauthorized: true } });

async function main() {
  const { rows: populated } = await pool.query(`SELECT
    (SELECT count(*) FROM users)::int AS users,
    (SELECT count(*) FROM patients)::int AS patients,
    (SELECT count(*) FROM doctors)::int AS doctors`);
  if (Object.values(populated[0]).some((value) => value > 0)) throw new Error("Seed recusado: contas existentes exigem revisão humana");
  console.log("Seed de staging — dados 100% fictícios");

  await pool.query(
    `INSERT INTO plan_configs (plan_key, version, name, adesao_amount, monthly_amount, annual_amount, max_treatments, status)
     VALUES
       ('ESSENCIAL', 1, 'Essencial', 39.90, 39.90, 399.00, 1, 'ACTIVE'),
       ('PLUS', 1, 'Plus', 39.90, 59.90, 599.00, 1, 'ACTIVE'),
       ('EMAGRECIMENTO', 1, 'Emagrecimento', 39.90, 99.90, 999.00, 1, 'ACTIVE')
     ON CONFLICT (plan_key, version) DO NOTHING`
  );

  const { rows: existingCategory } = await pool.query(
    `SELECT id FROM category_configs WHERE category_key = 'PRESSAO_ALTA' AND version = 1`
  );
  let categoryId = existingCategory[0]?.id;
  if (!categoryId) {
    const { rows } = await pool.query(
      `INSERT INTO category_configs (category_key, version, name, default_review_period_days, status)
       VALUES ('PRESSAO_ALTA', 1, 'Pressão Alta', 90, 'ACTIVE') RETURNING id`
    );
    categoryId = rows[0].id;
  }

  const { rows: existingQv } = await pool.query(
    `SELECT id FROM category_questionnaire_versions WHERE category_config_id = $1 AND questionnaire_type = 'CHECKIN'`,
    [categoryId]
  );
  if (existingQv.length === 0) {
    const { rows: qv } = await pool.query(
      `INSERT INTO category_questionnaire_versions (category_config_id, questionnaire_type, version, status)
       VALUES ($1, 'CHECKIN', 1, 'ACTIVE') RETURNING id`,
      [categoryId]
    );
    await pool.query(
      `INSERT INTO category_questionnaire_fields (questionnaire_version_id, field_key, label, value_type, required, order_index)
       VALUES ($1, 'valor_generico', 'Valor informado', 'NUMBER', true, 0)`,
      [qv[0].id]
    );
  }

  console.log("Planos, categoria e questionário de staging seedados.");
  console.log("deterministic_safety_rules permanece VAZIA — nenhuma regra ACTIVE é seedada aqui.");
  console.log("Nenhum paciente/médico fictício é criado por este script — use o painel ou API para criar contas de teste vinculadas a contas reais do Supabase Auth de staging.");

  await pool.end();
}

main().catch((err) => {
  console.error("Falha no seed de staging:", err.code || err.name);
  process.exit(1);
});
