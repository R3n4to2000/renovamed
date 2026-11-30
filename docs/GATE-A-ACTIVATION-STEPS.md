# Renovamed — Production Activation, Gate A: Passo a Passo para o André

Estado em 30/11/2026: o Gate A ainda não foi validado contra infraestrutura remota. Este procedimento exige um projeto dedicado de staging, credenciais apropriadas e execução controlada. Ver `docs/PRODUCTION-READINESS.md` para os bloqueios de software e evidências atuais. Não tratar o healthcheck como prova de migração completa ou de fluxos humanos.

## 1. Criar o projeto Supabase

1. Acesse supabase.com/dashboard e crie um projeto novo chamado renovamed-staging.
2. Anote a URL do projeto e a chave publicável. Configure `SUPABASE_JWT_MODE=jwks` para chaves assimétricas; confira as chaves em `https://<projeto>.supabase.co/auth/v1/.well-known/jwks.json`.
3. Use o segredo JWT legado (`SUPABASE_JWT_MODE=legacy-hs256`) só se o projeto realmente usar HS256. Não configure chave `service_role` no runtime web.
4. Obtenha a URL direta de banco para a etapa de migration, separada da URL de runtime com pooler e role restrito. Não copie a URL de migration para as variáveis do deploy web.
5. Em Authentication > Providers, habilite Email.
6. Em Authentication > MFA, habilite TOTP.

## 2. Criar o role restrito de runtime

Conecte via cliente SQL autorizado com o `postgres` administrativo do projeto. Supabase **não concede SUPERUSER** ao `postgres` nem permite criar outro superusuário; não execute as instruções antigas de `CREATE ROLE ... SUPERUSER`. Valide as permissões disponíveis antes de aplicar as migrations. Documentação: [roles e limites de superusuário](https://supabase.com/docs/guides/database/postgres/roles-superuser).

```sql
CREATE ROLE app_runtime LOGIN PASSWORD 'OUTRA_SENHA_FORTE_AQUI';
GRANT CONNECT ON DATABASE postgres TO app_runtime;
```

## 3. Aplicar as 14 migrations (sem modificá-las)

```bash
export MIGRATE_DATABASE_URL="postgresql://postgres:SENHA@db.SEU_PROJETO.supabase.co:5432/postgres"
for f in prisma/migrations/*.sql; do
  psql "$MIGRATE_DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f"
done
```

## 4. Validar a consistência do schema contra o banco remoto

```bash
node scripts/check-schema-consistency.mjs
```

Resultado esperado: 31 tabelas, 0 divergências, 0 órfãs.

## 5. Configurar as variáveis de ambiente

Use `.env.staging.example` como template. Configure `APP_ENV=staging`, `AUTH_MODE=supabase`, chave de campo válida e segredo HMAC forte. Credenciais reais ficam no secrets manager. `MIGRATE_DATABASE_URL` fica exclusivamente no runner de migrations; o deploy web usa só `DATABASE_URL` do `app_runtime`. Teste que esse role não possui DDL nem BYPASSRLS e que as policies restringem pacientes/médicos.

## 6. Deploy no Vercel

1. Conecte o repositório Git em vercel.com/new (Next.js é detectado automaticamente).
2. Em Environment Variables, adicione todas as variáveis com os valores reais.
3. Faça o deploy. Anote a URL temporária.

## 7. Seed fictício

```bash
node scripts/seed-staging.mjs
```

Depois, crie contas fictícias no Supabase Auth e os vínculos correspondentes em `users` de forma auditada. Médico e admin precisam de TOTP verificado e sessão com `aal2`. O repositório ainda não fornece um fluxo de cadastro/login Supabase completo pela interface; implemente e valide esse fluxo antes de declarar a jornada aprovada.

## 8. Validar

- `curl https://SEU_APP.vercel.app/api/health` deve retornar healthy: true.
- POST /api/dev-login deve retornar 403 (confirma que AUTH_MODE=supabase bloqueou o dev-login).
- Login humano pelo navegador como paciente, médico (MFA `aal2`) e admin (MFA `aal2`) quando o fluxo real estiver implementado.
- Conferir a política de `conversations` da migration 0014 e a consistência completa de schema com o banco remoto.
- Verificar que o webhook WhatsApp retorna 503 até existir autenticação de provedor; não habilite inbound sem assinatura validada.

## 9. Depois de tudo isso

Registre a URL de staging, execução das migrations, resultado de consistência, testes adversariais remotos, MFA e RLS em `docs/PRODUCTION-READINESS.md`. Gate A permanece BLOQUEADO até todas as evidências existirem.
