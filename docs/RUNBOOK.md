# Renovamed — Runbook de Desenvolvimento Local

Este documento permite que outro desenvolvedor rode o projeto do zero sem depender de conhecimento oral da implementação.

## Pré-requisitos

- Node.js 22+
- PostgreSQL 16 (local ou container)

## 1. Clonar e instalar

```bash
git clone <repo>
cd renovamed
npm ci
```

## 2. Subir o PostgreSQL

```bash
# Se usando o Postgres do sistema (Ubuntu/Debian):
service postgresql start

# Ou via Docker:
docker run -d --name renovamed-pg -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgres:16
```

## 3. Criar roles e banco

```bash
psql -U postgres -c "CREATE ROLE app_migrator LOGIN PASSWORD 'SUA_SENHA_DEV' SUPERUSER;"
psql -U postgres -c "CREATE ROLE app_runtime LOGIN PASSWORD 'SUA_SENHA_DEV';"
psql -U postgres -c "CREATE DATABASE renovamed_test OWNER app_migrator;"
psql -U postgres -c "GRANT CONNECT ON DATABASE renovamed_test TO app_runtime;"
```

## 4. Configurar variáveis de ambiente

```bash
cp .env.example .env
```

Edite `.env` preenchendo:
- `DATABASE_URL` — usando o role `app_runtime` e a senha escolhida acima.
- `MIGRATE_DATABASE_URL` — usando o role `app_migrator`.
- `FIELD_ENCRYPTION_KEY` — gerar com: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`
- `FIELD_HASH_SECRET` — qualquer string longa e aleatória.
- `SESSION_TOKEN_SECRET` — qualquer string longa e aleatória.
- Para Auth real: `AUTH_MODE=supabase`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `APP_BASE_URL` e callbacks `/auth/confirm` permitidos no painel Supabase. Em staging/produção, configure a CA em `SUPABASE_DB_CA_CERT_BASE64` e use `DATABASE_URL` de `app_runtime`.

Nunca use os mesmos valores de produção em desenvolvimento, e nunca commite `.env` (já está no `.gitignore`).

## 5. Aplicar as migrations SQL em banco descartável

O histórico é SQL puro em `prisma/migrations/*.sql`. `npm run migrations:apply` (e os aliases `prisma:migrate`/`prisma:deploy`) executa esse histórico com ordem, checksum, lock e transação. Para desenvolvimento, crie um banco local vazio chamado `renovamed_test` ou `renovamed_ci`, defina `APP_ENV=test`, `MIGRATION_TARGET=test`, URLs diferentes para `app_runtime` e `app_migrator`, e execute o comando abaixo. O runner recusa bancos existentes sem histórico. Nunca rode testes contra staging/produção.

```bash
npm run migrations:apply
```

Para um banco remoto existente, siga `GATE-A-ACTIVATION-STEPS.md`: inventário, evidências estruturais, backup e TLS verificado antes de qualquer escrita. Não marque migrations históricas como aplicadas sem provas.

## 6. Verificar consistência do schema

```bash
node scripts/check-schema-consistency.mjs
```

Deve terminar com `0 com divergência`. Se não terminar, **pare** — algo está inconsistente entre `prisma/schema.prisma` e o banco real, e precisa ser investigado antes de continuar (ver `docs/DECISOES-TECNICAS.md`).

## 7. Rodar as verificações

```bash
npm run typecheck   # deve terminar com exit code 0
npm run lint        # deve terminar sem warnings/erros
npm test            # deve terminar com todos os testes passando
npm run build       # deve compilar sem erros
npm run test:e2e    # 4 smoke tests de navegador; não substituem as jornadas Auth reais
```

`STAGING_BASE_URL=https://... npm run test:staging-smoke` só deve ser usado após classificar e proteger staging. Os dois checks remotos são não destrutivos; não usam o banco descartável da suíte local.

No Windows com Docker Desktop, o I/O síncrono do contêiner descartável pode causar timeout do hook de limpeza. Nesta validação local, `fsync=off` foi aplicado **somente** ao contêiner de testes; não use isso em staging ou produção. O build Next 16 usa `--webpack` porque o Turbopack exige junctions bloqueadas no sandbox Windows.

## 8. Rodar em desenvolvimento

```bash
npm run dev
```

---

## Solução de Problemas Comuns

**"connection refused" no Postgres:** o serviço não está rodando — repita o passo 2.

**Testes falhando com "permission denied for schema public":** você está usando `app_runtime` como `MIGRATE_DATABASE_URL` por engano — migrations exigem `app_migrator`.

**Testes falhando de forma incoerente entre execuções:** rode a suíte isolada (`npx vitest run tests/integration/<arquivo>.test.ts`) para isolar qual arquivo introduz o problema; verifique se o Postgres não foi reiniciado no meio da execução.

**Checagem de consistência falhando:** normalmente indica que uma coluna foi adicionada em uma migration SQL sem o `@map()` correspondente em `schema.prisma`, ou vice-versa — corrija os dois juntos e rode a checagem de novo antes de prosseguir.

---

## O Que Este Runbook Não Cobre (fora do escopo desta fatia)

- Deploy em produção (Vercel/Supabase) — ver `docs/GATE-A-ACTIVATION-STEPS.md` e `docs/PRODUCTION-READINESS.md`.
- Login real de usuários (Supabase Auth) — a verificação de JWT existe; a interface de login/cadastro/MFA ainda não.
- KMS e rotação operacional de chaves em produção.

## Graphify

Consulte `docs/GRAPHIFY.md`. O grafo é local, opcional e nunca deve incluir `.env`, dados clínicos ou dumps.
