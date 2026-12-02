# Renovamed — prontidão de produção (01/12/2026)

## Diretriz de continuidade — 02/12/2026

O Gate A usa a Definition of Done original do handoff de Production Activation. Critérios finitos para staging fictício:

| Prioridade | Critério original | Estado e evidência |
|---|---|---|
| P0 | Staging protegido, HTTPS, configuração, healthcheck e dev-login bloqueado | CONCLUÍDO no Preview protegido; health 200 e dev-login 403 na Fase 5. |
| P0 | Banco remoto, papéis separados, schema, 14 migrations e RLS | CONCLUÍDO: `--check` estrutural/grants aprovou; `--apply` registrou 14 sem repetir SQL; `app_runtime` sem SUPERUSER/BYPASSRLS. |
| P0 | Backup e restore documentados | CONCLUÍDO COM LIMITAÇÃO DE STAGING: cópia cifrada e íntegra restaurada em Supabase PostgreSQL isolado; 5 usuários Auth e 3 fatores MFA recuperados. O ensaio dos serviços Auth/Storage em execução ainda falta. Esta aceitação só vale para dados fictícios e Storage vazio; antes de qualquer arquivo real ou produção, testar restauração dos serviços e blobs. |
| P0 | Auth real, MFA, isolamento adversarial, seed fictício e jornadas das personas | EM EXECUÇÃO: 5 Auth fictícios confirmados por token; login, refresh, logout, TOTP `aal2`, tokens adulterados e headers forjados validados. 2 pacientes, 2 médicos, 1 admin e vínculo auditado criados. RLS de pacientes/médicos e contexto de conexão passou. Faltam e-mail entregue, recuperação de senha e jornadas de navegador completas. |
| P0 | Secrets protegidos, chaves seguras, Storage privado quando utilizado | CONCLUÍDO COM LIMITAÇÃO DE STAGING: chaves aleatórias fora do Git, backup sob chave separada, zero buckets/objetos. KMS gerenciado é pendência para dados reais/produção, não condição automática do staging fictício. |
| P0 | Testes automatizados, operação observável e processamento necessário da Outbox | EM EXECUÇÃO: CI anterior verde; teste novo de bloqueio dos heurísticos em produção passou. Execução do worker simulado remoto e alerta mínimo ainda não comprovada; revisão automática de execução externa indisponível nesta sessão. |

As jornadas completas, recuperação de senha e operação mínima da Outbox ainda impedem PASSOU. Ensaio integral de serviços Auth/Storage, KMS gerenciado, CSP com nonce e rate limiting distribuído permanecem P1/P2 para staging fictício, com resolução obrigatória antes de dados reais quando aplicável. Não transferir automaticamente a aceitação temporária para produção. Os estados históricos abaixo registram etapas anteriores e não substituem esta tabela.

## Fase 6 — execução em 01/12/2026

Conexão `BACKUP_DATABASE_URL` corrigida e validada: role `postgres`, TLS verificado, 23 tabelas Auth, 31 públicas e 10 Storage legíveis; zero usuários Auth, buckets e objetos. A credencial foi redefinida pelo responsável após uma URL não codificada ter aparecido no erro do Node; o script agora omite a URL em erro de parsing. `MIGRATE_DATABASE_URL` autentica como `app_migrator` com TLS; nenhuma migration remota foi aplicada.

Backup lógico completo do PostgreSQL e roles criado diretamente cifrado fora do repositório em `C:\Users\Renato\OneDrive\Renovamed\backups\renovamed-staging-2026-12-01-gate-a-01`. HMAC do manifesto, autenticação dos arquivos cifrados e SHA-256 passaram. O responsável confirmou sincronização externa e chave sob custódia separada. Restore em um contêiner novo Supabase PostgreSQL 17.12 recuperou 31 tabelas `public`, 23 `auth`, 10 `storage`, 18 tabelas públicas com RLS e 67 policies públicas, iguais ao inventário de origem; contagens Auth/Storage continuam zero. PostgreSQL puro falhou por falta de `supabase_vault`, demonstrando a necessidade da imagem compatível.

**Recuperação completa ainda não comprovada:** o script restaura o banco com `--no-privileges`, sem reaplicar o arquivo de roles; faltam comparar grants/roles e testar Auth/Storage como serviços com fixtures fictícias. O baseline `--check`/`--apply`, contas fictícias, RLS remoto, Playwright autenticado e Outbox aguardam essas evidências. **Gate A continua bloqueado em seis itens.** CI da Fase 5 permanece verde; alterações locais desta fase ainda não foram publicadas.

Um POST sem credencial à Outbox no Preview recebeu 302 da Vercel Authentication, sem chegar ao handler; o 401 interno não foi comprovado. Standard Protection permaneceu ativo e nenhum bypass preexistente foi revogado.

## Fase 5 — estado operacional em 01/12/2026

CI da branch `codex/production-readiness` aprovado no commit `148d025`: [seis jobs verdes](https://github.com/R3n4to2000/renovamed/actions/runs/46721503764), incluindo auditoria de dependências. O push acionou automaticamente um Preview Vercel protegido, sem deploy de produção. Esse primeiro Preview estava Ready, mas `/api/health` retornou HTTP 503 com `database:true`, `configSafe:false` e marcador estrutural `migrationsApplied:true`. Variáveis administrativas continuam restritas a Production; a revisão automática impediu a cópia em massa de secrets Preview.

Conectividade DNS/TCP/TLS do Session Pooler e papéis `app_runtime`/`app_migrator` foram comprovados fora do sandbox. A credencial `BACKUP_DATABASE_URL` ainda retorna `28P01`; não houve dump completo, cópia externa, restore de serviços nem baseline remoto. Nenhum usuário fictício foi criado e não houve escrita remota no staging.

O responsável confirmou que as duas chaves de campo eram placeholders. Consulta agregada somente leitura confirmou zero pacientes e campos cifrados; chaves aleatórias foram gravadas em `.env.local` ignorado e como Secret no escopo Preview. Após autorização específica, o [novo Preview protegido](https://renovamed-q9pvxl0we-r3n4to2000s-projects.vercel.app) (`dpl_6peyutMq7sgaqdRLvSDvJR1LShJB`) ficou Ready, com alias da branch. `/api/health` respondeu HTTP 200: `database:true`, `authModeSafe:true`, `configSafe:true`, `providersReady:true` e marcador estrutural `migrationsApplied:true`; POST `/api/dev-login` respondeu 403. HTTPS, headers de proteção e Standard Protection foram observados. Bypasses criados pelos testes foram revogados, preservando um bypass preexistente.

Outbox não foi invocada remotamente. [Vercel Cron Jobs executam apenas em Production](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs); para o Preview será necessário acionamento autenticado separado após resolver os bloqueios de recuperação. **Gate A permanece bloqueado.** Novo push/deployment Preview requer confirmação específica, pois Git aciona deploy automático.

## Fase 4 — estado observado em 01/12/2026

- **Git/CI:** branch `codex/production-readiness` em `0fbc8e5`, sincronizada com `origin` no início da fase. [GitHub Actions 46534547445](https://github.com/R3n4to2000/renovamed/actions/runs/46534547445) aprovou os seis jobs desse commit. Os scripts e documentos desta fase ainda não constam nele.
- **Backup:** usuário configurou `BACKUP_DATABASE_URL` administrativa separada em `.env.local`; URL foi validada sintaticamente como `postgres.<ref>` do mesmo Session Pooler, sem exibir segredo. `scripts/inspect-backup-source.mjs` faz inspeção somente leitura com TLS/CA/hostname. `scripts/staging-backup.mjs` prepara dump de banco e roles criptografados com AES-256-GCM, manifesto autenticado por HMAC, checksums, verificação, restore restrito a banco local `renovamed_restore_*` e plano de retenção sem exclusão. O shell desta sessão falhou ao resolver ou conectar ao host do pooler; **nenhum novo dump nem restore foi executado**. Não existe cópia externa nem chave de backup em custódia independente comprovadas. O dump `public` da Fase 3 continua apenas evidência parcial.
- **Inventário remoto:** consulta somente leitura no SQL Editor Supabase, como `postgres`, retornou `auth.users=0`, `storage.buckets=0`, `storage.objects=0` e `to_regclass('public.renovamed_migrations')=NULL`. Portanto não há blobs atuais a exportar, mas falta ensaio com fixtures fictícias em instância Supabase isolada compatível; PostgreSQL puro não comprova os serviços Auth/Storage.
- **Baseline:** `--apply` não foi executado: backup/restore completos e autorização específica ainda faltam. Continuam zero registros das 14 migrations no histórico remoto. A URL `MIGRATE_DATABASE_URL` direta permanece inacessível neste host.
- **Vercel/Supabase Auth:** projeto existente agora se chama `renovamed` (renomeado externamente pelo usuário). Standard Protection / Require Log In está ligado no painel. A URL estável de Preview é `https://renovamed-git-codex-production-readiness-r3n4to2000s-projects.vercel.app/`; o navegador autenticado abriu a página inicial. O Supabase Site URL passou para essa URL e foram adicionados redirects dessa URL e de `localhost:3000` com `/**`. No painel Vercel, `MIGRATE_DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, a antiga `DATABASE_URL` e a antiga `AUTH_MODE` ficaram em Production; novas entradas Preview receberam `APP_ENV=staging`, `AUTH_MODE=supabase`, `SUPABASE_JWT_MODE=jwks`, `APP_BASE_URL` estável. **Ainda faltam** `DATABASE_URL` de `app_runtime`, CA Base64 e validação dos valores existentes da URL/chave pública e das chaves de campo no escopo Preview. Não houve novo deploy, então o deployment publicado ainda não comprova essa configuração nem a ausência de credenciais antigas.
- **Auth/MFA/RLS/Playwright/Outbox:** nenhuma jornada real, teste comportamental remoto ou dispatcher agendado foi aprovado nesta fase; não há contas Auth no staging. O `/api/health` do deployment antigo respondeu `healthy:false`, `database:false`, `authMode:supabase`, `authModeSafe:true`, `configSafe:false`, `migrationsApplied:false` em 01/12/2026; o status HTTP não foi medido. GET em `/api/dev-login` retornou 405, o que não comprova o bloqueio do POST. Healthcheck de novo deployment, logs/alertas, KMS e recuperação de serviço completo seguem sem evidência operacional.
- **Qualidade desta fase:** `node --check` dos scripts, `git diff --check`, typecheck, lint, Prisma generate e build Webpack passaram; build precisou de execução fora do sandbox por `EPERM` em `.next`. 17 testes unitários passaram com chaves sintéticas e os 4 smoke Playwright locais passaram fora do sandbox. Docker local indisponível impediu integração descartável; `npm audit` não alcançou `registry.npmjs.org` (`ENOTFOUND`). O CI verde de `0fbc8e5` não cobre estes novos arquivos. Graphify foi regenerado localmente em modo `--code-only`: 733 nós, 1717 relações, 53 comunidades, 141 fontes de código e nenhuma fonte sensível.

**PRODUCTION ACTIVATION — GATE A: BLOQUEADO — 7 ITENS.** Nenhum dos sete bloqueadores originais está integralmente fechado. Staging técnico ainda não está apto a receber dados reais; Gates B/C permanecem separados.

As seções datadas de 30/11 abaixo são histórico. Quando indicam `dr-renova`, CI anterior, falta de classificação ou falta de URL `app_runtime`, prevalece esta atualização.

## Fase 3 — evidências de ativação em 30/11/2026

- **Git/CI — APROVADO para o commit `3526591`:** branch `codex/production-readiness` publicada, sem merge na `main`. [Execução GitHub Actions 46520309802](https://github.com/R3n4to2000/renovamed/actions/runs/46520309802): os seis jobs passaram (auditoria, Gitleaks, typecheck/lint, build, Prisma/migrations/schema/testes e Playwright). As alterações desta Fase 3 ainda estão locais e não constam nessa execução.
- **Classificação — APROVADO:** responsável confirmou `renovamed-staging` como staging autorizado com somente dados fictícios. A CLI mostrou o projeto ativo e PostgreSQL 17.6. Não usar pacientes reais.
- **TLS/conectividade — APROVADO:** CA Supabase Root 2021 local válida até 26/04/2031, configurada em `.env.local` como caminho e Base64. Session Pooler na porta 5432 validou cadeia e hostname. SSL enforcement do projeto foi ativado e conferido como `database: true`; cliente e backend passaram a reportar TLS. A URL direta continua com DNS indisponível neste host.
- **Roles/grants — APROVADO na inspeção de metadados:** `DATABASE_URL` passou a autenticar como `app_runtime` pelo pooler. `app_runtime` não possui SUPERUSER, BYPASSRLS, CREATEDB, CREATEROLE, CREATE no banco/schema público, ownership de objetos públicos nem vínculo com `app_migrator`. Grants efetivos sobre as 31 tabelas coincidem com o banco descartável. `MIGRATE_DATABASE_URL` local ainda aponta para conexão direta indisponível e não deve ser enviada ao runtime.
- **Estrutura/RLS — APROVADO como equivalência de catálogo, não como teste comportamental remoto:** `node scripts/audit-remote-baseline.mjs` comparou 31 tabelas, 262 colunas, 88 constraints, 63 índices, 3 funções, 1 trigger e 67 policies; zero objetos ausentes, extras ou divergentes e zero divergências de grants. As 18 tabelas com RLS coincidem. Extensões adicionais do Supabase (`pg_stat_statements`, `supabase_vault`, `uuid-ossp`) foram identificadas como da plataforma. `node scripts/recognize-remote-baseline.mjs --check` passou em modo somente leitura para 14 migrations. Testes adversariais remotos com contas fictícias continuam pendentes.
- **Backup — PARCIAL:** o painel Database > Backups informa que o plano Free **não inclui backups gerenciados**. Foi criado backup lógico local, ignorado pelo Git, de `public` em `.local-backups/renovamed-staging-2026-11-30-public.dump` (134273 bytes) com `pg_dump` 17 e TLS `verify-full`. Restore em contêiner PostgreSQL 17 isolado `renovamed-restore-20261130` terminou com exit 0 e recuperou 31 tabelas, 262 colunas, 18 tabelas RLS e 67 policies. Esse arquivo não cobre integralmente Auth, Storage nem artefatos Storage; não é evidência de recuperação completa. Guardar fora do repositório com controle de acesso e planejar backup completo sem contratar plano automaticamente.
- **Baseline remoto — BLOQUEADO:** zero tabela `renovamed_migrations`; nenhuma migration foi reaplicada ou marcada. O procedimento `scripts/recognize-remote-baseline.mjs` só permite `--apply` em staging com equivalência, credencial separada `app_migrator`, aprovação explícita e evidências de backup completo e restore. Não executar antes de satisfazer essas condições.
- **Auth — PARCIAL:** `/auth/v1/.well-known/jwks.json` respondeu 200 com chave EC; `/auth/v1/settings` respondeu 200 e `mailer_autoconfirm=false`. `.env.local` agora usa `AUTH_MODE=supabase`, `SUPABASE_JWT_MODE=jwks`, `APP_ENV=staging`. Login, confirmação, recuperação, TOTP/`aal2`, vínculo com `users` e três personas ainda não foram comprovados contra o serviço real.
- **Vercel — PARCIAL; staging funcional BLOQUEADO:** [Preview do commit](https://dr-renova-y2z18pijb-r3n4to2000s-projects.vercel.app) publicado pela integração GitHub/Vercel. Testes sem sessão em `/`, `/api/health` e `/api/dev-login` receberam 302 para Vercel Authentication; painel confirma Standard Protection no projeto `dr-renova` (Hobby). Após o usuário liberar o painel, `MIGRATE_DATABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` foram alteradas de **Production and Preview** para **Production** somente; a lista confirmou ambas com atualização concluída. Seus valores secretos não foram revelados nem alterados. A Vercel informou que um novo deploy é necessário para aplicar a mudança; os deploys antigos não foram revalidados. `APP_ENV`, `SUPABASE_DB_CA_CERT_BASE64`, `SUPABASE_JWT_MODE` e `APP_BASE_URL` não aparecem na lista. É preciso configurar apenas variáveis de staging, reimplantar em Preview protegido e então testar `/api/health` e Auth. Não houve redeploy nem deploy de produção nesta fase.
- **Outbox/observabilidade — NÃO VALIDADOS remotamente:** dispatcher, cron, backlog, alertas, KMS, rate limiting distribuído e restore completo seguem pendentes. Nenhum adapter real foi habilitado.
- **Graphify — APROVADO localmente:** grafo regenerado com 715 nós, 1682 relações, 48 comunidades, 14 SQL migrations indexadas e nenhuma fonte `docs/`, `brain/`, `SSL/`, `.env` ou backup. Artefatos permanecem ignorados pelo Git; o grafo anterior foi arquivado localmente.
- **Verificações locais da Fase 3 — APROVADO:** sintaxe dos três scripts, `git diff --check`, lint, typecheck e `next build --webpack`; 44 arquivos do bundle estático foram verificados sem conter os valores de `DATABASE_URL`, `MIGRATE_DATABASE_URL`, chave de campo, segredo de hash ou segredo JWT local. A suíte de 126 testes e os quatro smoke Playwright passaram no CI remoto do commit anterior; as alterações locais desta fase ainda não foram executadas nesse CI.

**Gate A: BLOQUEADO.** O CI verde e a equivalência estrutural não substituem backup completo, reconhecimento do baseline, aplicação funcional protegida, Auth/MFA real, RLS comportamental e jornadas publicadas. Ações exatas estão em `GATE-A-ACTIVATION-STEPS.md`.

## Atualização da Fase 2 — estado verificado

- `origin` confirmado em `https://github.com/R3n4to2000/renovamed.git`; branch `codex/production-readiness` partiu de `caed771`. Sem merge ou deploy.
- Next.js 16.4.6, React 19.3.1, Vitest 5.1.2 e ESLint 9.39.5. `npm audit` e `npm audit --omit=dev --audit-level=high`: **0 vulnerabilidades**. Typecheck, lint e build Webpack aprovados. O build padrão Turbopack esbarrou em permissão de junction do sandbox Windows; Webpack compilou fora do sandbox.
- PostgreSQL 16 **descartável** em Docker, banco `renovamed_test`: 14 migrations aplicadas, 31 tabelas; **24 arquivos e 126 testes aprovados**. O Docker Desktop exigiu `fsync=off` apenas nesse contêiner para evitar timeout de I/O. O guard de testes recusa URL remota e banco fora de `renovamed_test`/`renovamed_ci`.
- Runner SQL com ordem, checksum SHA-256, tabela de histórico, lock consultivo, transação por migration e rejeição de banco preexistente sem histórico. Em segundo banco descartável `renovamed_ci`: 14 aplicadas, reexecução 0; 31 modelos, 0 divergências. **Nenhuma migration aplicada no Supabase reativado.**
- Supabase existente: a URL direta configurada falhou DNS; a URL de runtime conectou pelo pooler em transação somente leitura. Metadados observados: PostgreSQL 17.6, 31 tabelas, 18 com RLS, zero tabelas de histórico de migrations, role efetiva `app_migrator` sem SUPERUSER/BYPASSRLS. `APP_ENV` não classifica o ambiente. A conexão inicial não solicitou TLS; a tentativa com validação de certificado falhou `SELF_SIGNED_CERT_IN_CHAIN`. O certificado CA do projeto e uma URL de runtime de `app_runtime` são bloqueadores. Não foram consultadas linhas clínicas nem feita qualquer escrita remota.
- CI agora separa auditoria, detecção de secrets, typecheck/lint, build e integração. O resultado remoto do GitHub Actions ainda não foi observado nesta fase.
- Gitleaks 8.30.1 inspecionou 7 commits locais: quatro alertas eram fixtures sintéticas históricas (chave determinística de CI e JWT deliberadamente falso em teste). Três fingerprints exatos foram registrados em `.gitleaksignore`; nova varredura retornou zero achados. Novos vazamentos continuam bloqueantes.
- Outbox ganhou rota interna autenticada, com lote, recuperação e backlog; só aceita simulação em staging com flag explícita. Produção segue fechada até adapter real e agendamento autorizado.
- Interface Supabase SSR implementada localmente: cadastro público exclusivamente `PATIENT`, confirmação de e-mail, login, recuperação e troca de senha, logout global, refresh via Proxy, vínculo auditado de paciente e TOTP para médico/admin. A autorização continua exigindo JWT válido e `aal2` por sessão. **Os fluxos Auth reais não foram exercitados no Supabase reativado**, cuja finalidade e TLS permanecem pendentes.
- Playwright com Chromium: 4 smoke tests de navegador local aprovados (formulários, conta pública sem papel privilegiado, rota protegida sem sessão, Outbox sem credencial). `npm run test:staging-smoke` contém apenas GET de login e bloqueio de dev-login; não foi executado, pois não há staging classificado/protegido. Jornadas completas de cadastro/confirmação/MFA/consentimento/decisão ainda estão pendentes.
- Graphify 0.9.64 com extra SQL: 689 nós, 1.647 relações, 49 comunidades, 14 migrations SQL indexadas; fontes sensíveis excluídas.

**Parecer atual: Gate A BLOQUEADO / NO-GO PARA PRODUÇÃO.** O runtime vulnerável foi corrigido e a interface Auth foi implementada, mas autenticação real/MFA ponta a ponta, classificação e segurança do banco remoto, Playwright das jornadas completas, staging protegido, restore e operação real ainda não foram comprovados.

## AÇÕES NECESSÁRIAS DO RESPONSÁVEL TÉCNICO

1. **Classificar o Supabase reativado:** no [Dashboard](https://supabase.com/dashboard), confirmar se é staging exclusivamente fictício ou produção/com dados reais e registrar evidência. Isso libera a decisão de onde executar o piloto; não há autorização para escrita remota enquanto a classificação faltar.
2. **Corrigir acesso ao banco:** em [Connect](https://supabase.com/docs/guides/database/connecting-to-postgres), fornecer/configurar `DATABASE_URL` do role `app_runtime` com privilégio mínimo; a atual autentica como `app_migrator`. Em Database > Settings > SSL Configuration, baixar a CA e configurar `SUPABASE_DB_CA_CERT_BASE64` no runtime e `SUPABASE_DB_CA_CERT_PATH` no runner/diagnóstico, conforme [SSL enforcement](https://supabase.com/docs/guides/platform/ssl-enforcement). Isso libera inspeção TLS e validação segura da aplicação.
3. **Comprovar backup e histórico:** no painel do banco, confirmar backup restaurável e a origem/evidência estrutural das 14 migrations já refletidas nas 31 tabelas. Como não há `renovamed_migrations`, o runner recusa escrever no banco existente. Isso libera um procedimento auditado de baseline ou migrations incrementais, sem presumir banco vazio.
4. **Configurar Auth do staging confirmado:** no [painel Auth](https://supabase.com/docs/guides/auth/server-side/creating-a-client), permitir Email, TOTP e os callbacks HTTPS de `APP_BASE_URL` (`/auth/confirm`). Configurar `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `AUTH_MODE=supabase` só no staging isolado. Isso libera testes reais de cadastro, recuperação, refresh e MFA `aal2` com contas fictícias.
5. **Aprovar infraestrutura de staging protegida e operação:** fornecer acesso/permissão ao projeto Vercel ou equivalente e confirmar proteção de acesso, secrets manager, backups e alertas. Nenhum deploy foi feito. Isso libera smoke tests remotos, cron autenticado e ensaio de rollback sem expor ambiente aberto.
6. **Gates B/C:** Direção Médica e Jurídico precisam aprovar regras clínicas, consentimentos, LGPD e regra de 180 dias; Produto/Comercial precisam escolher e autorizar contratos dos provedores de WhatsApp, prescrição, IA e pagamentos. Isso libera adapters reais e qualquer operação com pacientes/cobranças reais.

## Histórico da auditoria inicial (parcialmente superado pela atualização acima)

Repositório limpo em `main`, commit `d98d7e7`, tag histórica `renovamed-mvp-v1.0` em `a847043`. Quatro commits após o baseline alteraram CI, template de staging, documentação de Gate A e lockfile; não alteraram o runtime. O remoto local aponta para `R3n4to2000/DrRenova.git`, enquanto o PR Graphify #1 está em `R3n4to2000/renovamed`; confirmar qual será o repositório de deploy antes de configurar CI/CD. Trabalho local nesta branch: `codex/production-readiness`. Nenhum merge nem deploy realizado.

Arquitetura real: Next.js 14 App Router, TypeScript, PostgreSQL, acesso via `pg`, RLS e SQL direto; `schema.prisma` documenta o modelo, mas Prisma Client não é o runtime. Commands auditados e serviços modulares; os Ports externos ainda são simulados. Há 14 migrations SQL sequenciais e 31 tabelas no baseline histórico. Os scripts npm `prisma:migrate`/`prisma:deploy` usam Prisma Migrate, **não** aplicam esse histórico SQL; use o procedimento controlado em `GATE-A-ACTIVATION-STEPS.md` e valide consistência após aplicar.

## Achados e correções prioritárias

| Prioridade | Evidência no código | Ação/status |
|---|---|---|
| P0 | `http-context.ts` considerava `users.mfa_enabled` prova de MFA na sessão | Corrigido: médico/admin exigem JWT Supabase com `aal2`; teste com `aal1` adicionado. Falta validação com Supabase real. |
| P0 | `supabase-auth.ts` aceitava somente HS256 legado, sem conferir issuer/role | Corrigido: JWKS assimétrico como padrão, HS256 apenas em modo legado explícito, issuer/audience/role/exp/sub verificados. JWKS remoto não testado. |
| P0 | Webhook WhatsApp aceitava `from` e texto sem verificar provedor | Bloqueado com 503 em staging/produção até implementar assinatura específica do provedor. |
| P0 | Fakes de pagamento, envio, prescrição, telemedicina e storage eram importados diretamente e podiam executar em produção | Adapters simulados agora falham com `APP_ENV=production`; healthcheck de produção permanece 503 sem adapters reais. |
| P1 | `/api/health` marcava migrations como aplicadas mesmo quando a consulta retornava zero linhas | Corrigido marcador estrutural da migration 0014. Ainda é necessário validar todas as migrations e o schema remotamente. |
| P1 | Pool `pg` tinha padrão de 10 conexões por instância e sem timeout de conexão | Limitado a 2 conexões por instância e 5 s de timeout; configurar pooler do provedor e medir sob carga. |
| P1 | `next.config.mjs` não tinha headers de proteção | Adicionados `nosniff`, bloqueio de framing, política de referrer/geolocalização e HSTS em build de produção. CSP com nonce deve ser desenhada e testada no deploy real. |
| P1 | UI contém `/dev-login`, mas não possui fluxo completo de cadastro/login/MFA Supabase | Aberto; bloqueia jornada real de Gate A. |
| P1 | Outbox não possui dispatcher agendado em infraestrutura serverless | Aberto; definir worker ou cron autenticado, retries e alertas. |
| P1 | Documentação antiga afirmava superusuário Supabase e ausência de trabalho de engenharia | Corrigidas instruções de Gate A; validação remota ainda pendente. |
| P0 | Auditoria npm online identificou Next.js 14.2.35 crítico e PostCSS alto no runtime | Correções compatíveis reduziram o total de 19 para 12 advisories, mas os 2 do runtime exigem migração major de Next.js (npm indica 16.4.6). Bloqueia staging público/produção até migração e regressão completa. |

## Validação local

| Checagem | Resultado desta execução |
|---|---|
| Typecheck | Aprovado após alterações |
| Lint | Aprovado, zero warnings |
| Build | Aprovado, Next.js 14.2.35 |
| Bundle do navegador | Busca estática em `.next/static` sem referências a nomes de variáveis privilegiadas (`DATABASE_URL`, chaves de campo/JWT, URL de migration). Não substitui análise dinâmica do deploy. |
| Prisma Client | `npm run prisma:generate` aprovado; o runtime continua em `pg` |
| Instalação | `npm ci` concluído com lockfile atualizado (413 pacotes); a tentativa offline falhou por cache incompleto, a instalação em rede permitida foi bem-sucedida. |
| Testes unitários | 10/10 aprovados com secrets **sintéticos** de teste |
| Suíte completa | Baseline inicial: 2 aprovados e 111 falharam por `EACCES` em `localhost:5432` e ausência de secrets no shell; após as correções, os 109 testes de integração não puderam ser revalidados sem banco. Não contar como aprovados. |
| Schema e migrations | `check-schema-consistency` bloqueado pelo mesmo `EACCES`; nenhuma migration foi aplicada nesta execução. |
| E2E Playwright | Não existe; `e2e-journeys.test.ts` testa serviços sem navegador. Fluxo real de login e banco são pré-requisitos. |
| Advisories | Auditoria online: 19 iniciais (3 críticos); após `npm audit fix` compatível e override de `brace-expansion@1.1.22`, 12 restantes (3 críticos, 5 altos, 4 moderados). Runtime: 2 (`next` crítico, `postcss` alto). O gate `npm audit --omit=dev --audit-level=high` no CI falhará até a migração. |
| Graphify | CLI 0.9.64; `--code-only`, `GRAPHIFY_BACKEND=none`; grafo final limpo com 536 nós, 1.330 relações, 35 comunidades e zero fontes `docs/`, `brain/`, `.codex/` ou `.env`; `graph.json`, `GRAPH_REPORT.md` e `graph.html` presentes e ignorados pelo Git. 14 SQL omitidos sem extra opcional. Consultas `query` e `affected` usadas antes das correções. |

O teste de JWT usa tokens sintéticos; não comprova login, revogação, MFA, RLS ou criptografia em serviço remoto. Testes adversariais dependentes de PostgreSQL permanecem bloqueados. Não houve acesso a dados reais.

## Infraestrutura e Gates

| Item | Estado e evidência |
|---|---|
| Supabase, banco remoto, RLS, MFA | NÃO VALIDADO; nenhum projeto/credencial de staging disponível nesta execução. O role `postgres` do Supabase não é SUPERUSER. |
| Staging e deploy | BLOQUEADO; não há URL publicada validada e o runtime tem advisories crítico/alto. Nenhum deploy realizado. |
| Secrets e chaves | PARCIAL; templates sem credenciais reais, chaves de campo versionadas; KMS, rotação operacional e separação remota de credenciais não validados. |
| Provedores | BLOQUEADO; Payment, WhatsApp, Prescription, Telemedicine e IA continuam fakes/staging. |
| Monitoramento e backups | NÃO VALIDADO; requer configuração e teste de restore no provedor. |
| Workers | BLOQUEADO; Outbox tem lógica de claim/retry, mas nenhum disparador serverless foi implantado. |
| Gate A — infraestrutura e staging | **BLOQUEADO**: banco, migrations, RLS/MFA remoto, login real, deploy e jornadas não comprovados. |
| Gate B — operação clínica | **BLOQUEADO**: WhatsApp/prescrição/IA reais e validação da Direção Médica/Jurídico; telemedicina externa é opcional com médico próprio. |
| Gate C — operação comercial | **BLOQUEADO**: gateway, webhook financeiro, reconciliação e autorização comercial; piloto gratuito autorizado pode seguir sem cobrança real após Gate A/B aplicáveis. |
| Segurança | **PARCIAL**: guardas locais corrigidos; faltam testes remotos e revisão institucional/LGPD. |
| Qualidade de código | **PARCIAL**: typecheck/lint/build e unitários verdes; integração/E2E bloqueados. |
| Graphify | **PARCIAL**: integração e grafo local validados; SQL opcional e skill em nova sessão a confirmar. |
| Prontidão para produção | **BLOQUEADO**. Parecer: **NO-GO PARA PRODUÇÃO**. |

## Pendências externas e próximos passos exatos

1. **P0 — Infraestrutura/Supabase (DevOps + responsável pelo projeto):** provisionar staging isolado, roles com privilégio mínimo e pooler; aplicar as 14 SQL com conta administrativa em ambiente vazio; executar `node scripts/check-schema-consistency.mjs`, inspeção de grants e testes de RLS. Não solicitar SUPERUSER.
2. **P0 — Autenticação (engenharia + DevOps):** implementar cadastro/login/logout/MFA Supabase e vinculação auditada de `auth.users` a `users`; testar paciente, médico e admin no navegador, incluindo `aal1` negado e `aal2` aceito. Configurar JWKS acessível e testar rotação/revogação.
3. **P0 — Operação segura (DevOps + segurança):** configurar secrets no provedor, separar URL de migrations do runtime, KMS/rotação, backups e restore ensaiado, logs/alertas sem dados clínicos. Validar `POST /api/dev-login` 403 e `/api/health` 200 somente após checagens remotas.
4. **P1 — Workers (engenharia + DevOps):** escolher mecanismo de execução para Outbox em serverless, autenticar invocação, validar retry/idempotência e alertar backlog. Não depender de processo em memória.
5. **P1 — Provedores (produto/compras + engenharia):** escolher e contratar WhatsApp, prescrição e, se necessário, telemedicina/IA; implementar adapters, assinatura de webhooks e testes de contrato antes de habilitar inbound ou envio real.
6. **P1 — Direção Médica/Jurídico:** aprovar Safety Rules, escalonamento, consentimentos e regra de 180 dias. Sem aprovação, não inventar limiares clínicos nem declarar conformidade jurídica com LGPD.
7. **P1 — Comercial/financeiro:** escolher gateway e política de cobrança, validar reconciliação e cancelamentos; não cobrar de verdade antes de autorização.
8. **P0 — Dependências (engenharia):** migrar Next.js/React/ESLint para linha corrigida conforme [guia oficial de upgrade](https://nextjs.org/docs/app/getting-started/upgrading), sem `npm audit fix --force` cego; executar typecheck, lint, build, integração, E2E e auditoria até zerar os advisories de runtime.
9. **P2 — Qualidade (engenharia):** executar CI com PostgreSQL, repetir suíte de integração, adicionar Playwright após haver fluxo de login, revisar os 10 advisories de desenvolvimento restantes e configurar detecção de secrets. Conferir o remoto Git correto antes de ligar CI/CD.
10. **P1 — Segurança de borda (engenharia + DevOps):** configurar rate limiting distribuído para login, APIs e webhooks; definir CSP com nonce compatível com Next.js e testar os headers no domínio HTTPS publicado. Os headers locais não substituem essas verificações.

Não publicar staging com dados reais nem considerar este relatório uma aprovação de Gate A. A ordem operacional está em `GATE-A-ACTIVATION-STEPS.md`.
