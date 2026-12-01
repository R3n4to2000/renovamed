# Renovamed — Production Activation, Gate A: Passo a Passo para o André

## Estado da Fase 6 (01/12/2026)

Backup PostgreSQL/roles cifrado no OneDrive foi criado, verificado e sincronizado; chave sob custódia separada, segundo o responsável. Restore de banco em contêiner Supabase PostgreSQL isolado reproduziu tabelas, RLS, policies e contagens vazias de Auth/Storage. **Ainda faltam ensaio dos serviços Auth/Storage com fixtures fictícias e validação de roles/grants**, portanto não execute `recognize-remote-baseline.mjs --apply` nem testes com escrita no staging. A conexão administrativa `BACKUP_DATABASE_URL` e a URL `app_migrator` agora autenticam com TLS. Preview da Fase 5 permanece aprovado. A seção da Fase 4 abaixo é histórica quando conflitar com este estado.

## Estado da Fase 4 (01/12/2026)

O projeto Vercel existente se chama `renovamed` e o CI de `0fbc8e5` passou nos seis jobs. Supabase staging está vazio em `auth.users`, `storage.buckets` e `storage.objects`; não há histórico `renovamed_migrations`. A URL estável de Preview e os redirects Supabase foram configurados, mas **não houve redeploy** e faltam a URL de `app_runtime` e a CA Base64 no Preview. O terminal não conseguiu conectar ao Session Pooler para novo dump. A estratégia de backup está em `scripts/staging-backup.mjs`, ainda sem execução e sem restore de serviço. Nenhuma flag de baseline deve ser definida como verdadeira. A seção Fase 3 abaixo é histórica e não deve ser usada para inferir que `dr-renova` ainda é o nome do projeto.

## Fase 3 — sequência atualizada (30/11/2026)

O responsável classificou o projeto existente como **staging autorizado, somente dados fictícios**. CA, TLS `verify-full`, SSL enforcement, URL de `app_runtime` pelo Session Pooler, grants e equivalência estrutural foram comprovados. O CI remoto do commit `3526591` [passou](https://github.com/R3n4to2000/renovamed/actions/runs/46520309802). Existe [Preview protegido pela autenticação Vercel](https://dr-renova-y2z18pijb-r3n4to2000s-projects.vercel.app); as duas variáveis privilegiadas foram limitadas a Production no painel, mas a aplicação e a configuração restante do Preview ainda não foram validadas. As instruções históricas abaixo refletem o estado anterior da Fase 2 quando contradizem esta seção.

1. **Backup antes de escrever histórico.** Em [Supabase > Database > Backups](https://supabase.com/dashboard/project/ciwiezrfgujcetissbuk/database/backups/scheduled), o plano Free informa que não há backup agendado. O dump local de `public` e seu restore isolado foram testados, mas não cobrem Auth/Storage. Definir backup completo e ensaiar restore isolado, incluindo os dados de autenticação e objetos Storage aplicáveis. Não contratar plano pago automaticamente. Registrar identificador do backup e evidência do restore fora do repositório.
2. **Reconhecer baseline somente após backup completo.** Com `APP_ENV=staging` e `BASELINE_DATABASE_URL` apontando exclusivamente ao PostgreSQL local descartável `renovamed_ci`/`renovamed_test`, execute `node scripts/recognize-remote-baseline.mjs --check`. O modo leitura já retornou equivalência para 14 migrations. Para `--apply`, fornecer apenas no processo administrativo `MIGRATE_DATABASE_URL` do `app_migrator` para **o mesmo projeto** (a URL direta atual falha DNS; usar Session Pooler se necessário), `MIGRATION_TARGET=staging`, `BASELINE_APPROVED=true`, `BACKUP_RESTORE_VERIFIED=true`, `BASELINE_BACKUP_ID` e `BASELINE_RESTORE_EVIDENCE`. Esse modo cria `renovamed_migrations` e registra os checksums em uma transação; não reaplica SQL histórico. Conferir 14 registros após execução. Não executar sem as evidências.
3. **Vercel Preview.** No projeto `dr-renova`, `MIGRATE_DATABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` já estão marcadas **Production** somente, com valores preservados; a mudança exige novo deploy para vigorar. Configurar o Preview com `APP_ENV=staging`, `AUTH_MODE=supabase`, `SUPABASE_JWT_MODE=jwks`, URL de `app_runtime`, CA Base64, segredos de campo, URL/chave pública Supabase e `APP_BASE_URL` igual à URL protegida escolhida, conferindo o escopo e os valores existentes sem alterar Production. Registrar callbacks dessa URL em Supabase Authentication > URL Configuration. Reimplantar em Preview protegido e confirmar que o novo deploy não recebe as duas credenciais privilegiadas. Não pagar add-ons. A conta Vercel exibiu convite para habilitar 2FA; o titular deve concluí-lo pessoalmente.
4. **Jornadas e segurança.** Com Preview funcional e acesso autenticado, executar `/api/health`, dev-login 403, login/recuperação/cadastro, TOTP `aal2` de médico/admin, RLS entre contas fictícias, Playwright remoto controlado, headers, cookies, CSP e rate limiting. Não emitir comunicações, prescrições ou cobranças reais.
5. **Operação.** Validar Outbox em simulação, cron autenticado, logs/alertas, armazenamento privado e recuperação completa antes de declarar Gate A. O dump local deve permanecer ignorado pelo Git e fora de qualquer publicação.

Estado em 30/11/2026: o Gate A ainda não foi validado contra infraestrutura remota. **Use o projeto Supabase existente; não crie outro automaticamente.** A finalidade e o conteúdo do banco reativado não foram comprovados. A URL de runtime atual autenticou como `app_migrator`, e o certificado CA ainda não está configurado. Ver `docs/PRODUCTION-READINESS.md`. Nenhuma operação de escrita remota deve começar antes do inventário, classificação, backup e correção de TLS/roles.

## 1. Classificar e inventariar o Supabase existente

1. No [Supabase Dashboard](https://supabase.com/dashboard), confirme se o projeto reativado é staging e se contém somente dados fictícios. Registre a evidência; se for produção ou houver dados reais, não o use no piloto técnico.
2. Em Database > Settings > SSL Configuration, baixe a CA do projeto e confira o estado de [SSL enforcement](https://supabase.com/docs/guides/platform/ssl-enforcement). Configure TLS com verificação da CA.
3. Em Connect, obtenha uma URL de **runtime** do role `app_runtime` pelo pooler e uma URL separada de migration do `app_migrator`. A URL direta configurada anteriormente falhou DNS neste host; [session pooler](https://supabase.com/docs/guides/database/connecting-to-postgres) pode servir para diagnóstico quando IPv6 não estiver disponível.
4. Rode `node scripts/inspect-remote-db.mjs --runtime` somente depois de configurar a CA e a URL correta. Consulte tabelas, RLS, grants, índices, triggers e evidências das 14 migrations em sessão somente leitura. A inspeção atual detectou 31 tabelas, mas nenhum histórico de migrations; isso **não** autoriza registrar baseline às cegas.
5. Configure `SUPABASE_JWT_MODE=jwks` para chaves assimétricas e valide os claims. Em Authentication, habilite Email e TOTP somente no ambiente confirmado.

## 2. Validar o role restrito de runtime

Conecte via cliente SQL autorizado com o administrador do projeto. Supabase **não concede SUPERUSER** ao `postgres`; não execute `CREATE ROLE ... SUPERUSER`. Valide `app_runtime` sem DDL, SUPERUSER ou BYPASSRLS, e grants/RLS antes da aplicação. Documentação: [roles e limites de superusuário](https://supabase.com/docs/guides/database/postgres/roles-superuser).

```sql
-- Exemplo somente se o role ainda não existir; use um gerenciador de secrets.
CREATE ROLE app_runtime LOGIN PASSWORD 'SENHA_GERADA_FORA_DO_REPOSITORIO';
GRANT CONNECT ON DATABASE postgres TO app_runtime;
```

## 3. Migrations SQL com histórico e controle de concorrência

O runner `npm run migrations:apply` calcula checksum, usa lock e transação por arquivo, e recusa um banco existente sem `renovamed_migrations`. Como o banco reativado tem 31 tabelas e zero histórico, **não execute o runner nele ainda**. Primeiro confronte cada migration com objetos, constraints, políticas, funções, triggers e grants reais; valide backup e plano de restore. Um baseline só pode ser registrado por procedimento auditado com evidência estrutural para cada arquivo. Para um banco novo e vazio classificado como staging, configure fora do runtime `APP_ENV=staging`, `MIGRATION_TARGET=staging`, `MIGRATION_APPROVED=true`, `SUPABASE_DB_CA_CERT_PATH` e `MIGRATE_DATABASE_URL` do `app_migrator`; então execute `npm run migrations:apply`. Não use `prisma db push`.

## 4. Validar a consistência do schema contra o banco remoto

```bash
node scripts/check-schema-consistency.mjs
```

Resultado esperado: 31 tabelas, 0 divergências, 0 órfãs.

## 5. Configurar as variáveis de ambiente

Use `.env.staging.example` como template. Configure `APP_ENV=staging`, `AUTH_MODE=supabase`, chave de campo válida e segredo HMAC forte. Credenciais reais ficam no secrets manager. `MIGRATE_DATABASE_URL` fica exclusivamente no runner de migrations; o deploy web usa só `DATABASE_URL` do `app_runtime`. Teste que esse role não possui DDL nem BYPASSRLS e que as policies restringem pacientes/médicos.

## 6. Deploy no Vercel

1. Corrija as URLs de runtime e migration e configure a CA. No deploy web, nunca configure `MIGRATE_DATABASE_URL`.
2. Valide no staging fictício os fluxos locais já implementados de login/MFA e amplie Playwright para as jornadas completas; conclua backup/restore, rate limiting e revisão de segurança. Proteja o ambiente com controle de acesso.
3. Somente depois de zerar esses bloqueios, prepare o projeto Vercel e o deploy de staging autorizado; não publique staging aberto agora.

## 7. Seed fictício

```bash
APP_ENV=staging STAGING_SYNTHETIC_CONFIRMED=true SUPABASE_DB_CA_CERT_PATH=/caminho/ca.crt node scripts/seed-staging.mjs
```

Depois, crie contas fictícias no Supabase Auth. O cadastro público cria apenas pacientes e vincula `auth.users` a `users` de forma auditada após confirmar e-mail; contas de médico/admin exigem provisionamento administrativo auditado. Médico e admin precisam de TOTP verificado e sessão com `aal2`. Valide o fluxo SSR implementado no staging antes de declarar a jornada aprovada.

## 8. Validar

- `curl https://SEU_APP.vercel.app/api/health` deve retornar healthy: true.
- POST /api/dev-login deve retornar 403 (confirma que AUTH_MODE=supabase bloqueou o dev-login).
- Login humano pelo navegador como paciente, médico (MFA `aal2`) e admin (MFA `aal2`) quando o fluxo real estiver implementado.
- Conferir a política de `conversations` da migration 0014 e a consistência completa de schema com o banco remoto.
- Verificar que o webhook WhatsApp retorna 503 até existir autenticação de provedor; não habilite inbound sem assinatura validada.

## 9. Depois de tudo isso

Registre a URL de staging, execução das migrations, resultado de consistência, testes adversariais remotos, MFA e RLS em `docs/PRODUCTION-READINESS.md`. Gate A permanece BLOQUEADO até todas as evidências existirem.
