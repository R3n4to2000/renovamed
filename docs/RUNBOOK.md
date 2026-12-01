# Renovamed — Runbook de Desenvolvimento Local

## Backup lógico de staging (preparado, ainda sem ensaio completo)

O procedimento de staging está em `scripts/staging-backup.mjs`. Exige `.env.local` ignorado pelo Git com `APP_ENV=staging`, `BACKUP_DATABASE_URL` administrativa do **mesmo projeto** (somente processo de backup), `DATABASE_URL` de `app_runtime`, `SUPABASE_URL`, `SUPABASE_DB_CA_CERT_PATH`, `BACKUP_ENCRYPTION_KEY` de 32 bytes em hex e `BACKUP_KEY_ID` que identifica a cópia da chave sob custódia separada. Nunca coloque as duas últimas variáveis ou `BACKUP_DATABASE_URL` no runtime Vercel. `PG_BIN_DIR` pode apontar às ferramentas PostgreSQL 17.

Use `node scripts/inspect-backup-source.mjs` antes do backup. Depois execute `node scripts/staging-backup.mjs create <diretório-novo-fora-do-repositório>` e `node scripts/staging-backup.mjs verify <diretório>`. A criação falha se houver objetos Storage, pois o dump não inclui os bytes dos blobs. O manifesto autenticado registra as contagens, arquivos criptografados, checksums e lacunas operacionais; proteja também o manifesto e guarde uma cópia externa criptografada com acesso restrito. `retention-plan <diretório>` mostra candidatos e política (7 diárias, 4 semanais), sem apagar nada. A retenção deve ser implantada por rotina externa após confirmar cópia externa e restore.

Para ensaio de **banco**, crie antes um banco local vazio cujo nome comece com `renovamed_restore_` e execute `node scripts/staging-backup.mjs restore <diretório> <URL-local>`. Esse restore não instala nem prova Auth e Storage; o Gate A exige ensaio adicional com instância Supabase isolada compatível e fixtures fictícias, além de exportar configurações Auth/SMTP/JWT, referências às chaves de campo e dependências operacionais. Não use o staging existente como destino. O dump de roles é criptografado para inventário, mas não é aplicado automaticamente ao banco local; revise grants e roles em ambiente isolado.

Para não colocar a senha local nos argumentos do processo, configure `RESTORE_DATABASE_URL` apenas no ambiente do comando e omita `<URL-local>`. O destino continua limitado a `localhost`/`127.0.0.1` e banco vazio `renovamed_restore_*`. O ensaio da Fase 6 exigiu imagem Supabase PostgreSQL 17.12 por causa da extensão `supabase_vault`; PostgreSQL puro falhou. O script agora retorna status não zero quando `pg_restore` falha.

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
