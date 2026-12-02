# Pendências atuais

## Diretriz de continuidade — 02/12/2026

- P0 Gate A: completar recuperação de senha e jornadas completas de paciente/médico/admin no Preview protegido; confirmar entrega real de e-mail ou registrar limitação concreta do plano.
- P0 Gate A: executar teste controlado já preparado da Outbox no staging, incluindo handler autenticado, concorrência, retry, dead-letter, backlog e alerta mínimo. Revisão automática recusou a execução nesta sessão por limite de uso, sem avaliar segurança da ação.
- P0 qualidade: revalidar build e CI das alterações atuais quando a revisão de execução permitir; build local encontrou `EPERM` em `.next`, conhecido neste Windows. Typecheck, lint e teste unitário dirigido passaram.
- P1 staging: ensaiar processos Auth/Storage isolados com fixtures; o restore do banco comprovou cinco usuários Auth, três fatores MFA e Storage vazio, mas não a recuperação integral dos serviços. Exigir este ensaio antes de blobs/dados reais e produção.
- P1 Gate B: escolher fornecedor WhatsApp e prescrição, obter sandbox/contratos/credenciais e aprovações da Direção Médica/Jurídico; só então implementar adapters reais. Telemedicina externa depende da decisão sobre médico próprio.
- P1 Gate C: decisão comercial de gateway, meios de pagamento, recorrência/cancelamento/estorno e credenciais sandbox; depois implementar webhook assinado, reconciliação e contrato. Piloto gratuito não exige cobrança real.
- P2 produção: KMS gerenciado, políticas de CSP/rate limiting distribuído e observabilidade ampliada; não transferir exceções de staging para dados reais.

## Fase 6 — 01/12/2026

- Backup de banco/roles criptografado, manifesto e checksums verificados; cópia OneDrive sincronizada e chave guardada separadamente, conforme confirmação do responsável. Restore de banco em Supabase PostgreSQL isolado reproduziu tabelas/RLS/policies e contagens Auth/Storage vazias. P0 restante: ensaiar os serviços Auth/Storage com fixtures fictícias e comparar roles/grants efetivos; o dump de roles não foi aplicado.
- P0 baseline: somente após recuperação completa, executar `recognize-remote-baseline.mjs --check`, conferir equivalência e checksums e solicitar autorização específica antes de `--apply`. Zero histórico remoto permanece.
- P0 Auth/MFA, RLS e Playwright publicado: sem contas fictícias e sem escrita no staging até recuperação completa. Smoke existente contém apenas login/dev-login; jornadas das cinco personas não foram executadas.
- P1 Outbox/operação: POST sem credencial recebeu 302 na proteção Vercel, sem atingir a rota; autenticação interna e dispatcher simulado continuam sem validação remota. Agendamento externo autenticado, retry/dead-letter/backlog/alertas e monitoramento seguem pendentes; Cron nativo não roda em Preview.
- Corrigido em código local: diagnóstico de URL inválida sem imprimir segredo, senha explícita na contagem de origem, URL local de restore via variável de processo e falha propagada do `pg_restore`. Revalidar CI ao publicar estas alterações; nenhum push/deploy feito nesta fase.

## Fase 5 — 01/12/2026

- P0 Infraestrutura: corrigir somente `BACKUP_DATABASE_URL` administrativa no `.env.local`; teste atual retorna `28P01`. DNS/TCP/TLS do Session Pooler, `app_runtime` e `app_migrator` foram comprovados. Então repetir inventário Auth/Storage, criar backup criptografado, verificar manifesto, copiar externamente, garantir custódia independente da chave e restaurar em ambiente Supabase isolado com fixtures fictícias.
- P0 Banco/permissão: somente após a recuperação completa, repetir `recognize-remote-baseline.mjs --check` e solicitar autorização explícita para `--apply`. O Preview indicar `migrationsApplied:true` não comprova 14 registros históricos.
- Resolvido nesta fase: chaves de campo placeholder substituídas localmente e no Preview após confirmar zero pacientes cifrados; redeploy Preview autorizado `dpl_6peyutMq7sgaqdRLvSDvJR1LShJB` Ready, alias estável da branch, `/api/health` HTTP 200 e POST `/api/dev-login` HTTP 403. Segredos continuam exigindo custódia/KMS antes de dados reais; escopo e identidade efetiva de cada variável crítica ainda devem ser auditados sem extrair secrets em massa.
- P0 Validação: após backup/restore e Preview saudável, criar apenas contas fictícias e comprovar Auth, confirmação/recuperação de e-mail, TOTP `aal1`/`aal2`, RLS adversarial e jornadas Playwright publicadas; não usar suíte destrutiva no staging.
- P1 Outbox/operação: `CRON_SECRET` e `OUTBOX_SIMULATION_ENABLED` ausentes do Preview; rota ainda não invocada remotamente. Cron Jobs da Vercel só disparam em Production, portanto definir acionador externo autenticado para staging se necessário, além de monitoramento, alerta de backlog e logs sanitizados.
- P1 Segredos privilegiados: `MIGRATE_DATABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` permanecem Production sem uso pelo Preview; planejar custódia administrativa fora do runtime sem apagar valores antes da recuperação.
- Resolvido nesta fase: GitHub Actions do commit `148d025` aprovou os seis jobs, inclusive auditoria de dependências; `npm audit` local reportou zero vulnerabilidades.

## Fase 4 — 01/12/2026

- P0: recuperar conectividade do terminal ao Session Pooler; executar `staging-backup.mjs` com chave sob custódia separada e destino externo, verificar integridade e ensaiar restore de banco mais Auth/Storage em instância Supabase isolada. Inventário remoto atual: 0 usuários Auth, 0 buckets, 0 objetos; testar fixtures fictícias.
- P0: baseline das 14 migrations permanece zero; reexecutar `--check` e obter autorização específica para `--apply` somente após backup/restore completos. Corrigir `MIGRATE_DATABASE_URL` para Session Pooler de `app_migrator` se a URL direta continuar sem DNS.
- P0: completar variáveis Preview (`DATABASE_URL` de `app_runtime`, CA Base64, confirmar URL/chave pública e segredos de campo), redeploy protegido e validar healthcheck, callbacks e ausência de segredos administrativos no novo deployment.
- P0: validar Auth, e-mail, recuperação, TOTP `aal2`, RLS comportamental e Playwright com contas fictícias; Outbox simulada, monitoramento, alertas e recuperação operacional ainda não comprovados.

Consulte prioridades, responsáveis e passos em `docs/PRODUCTION-READINESS.md`.

- P0: classificar Supabase existente, corrigir `DATABASE_URL` para `app_runtime`, configurar CA/TLS, inventariar evidências das 14 migrations e RLS/grants; não migrar banco existente sem histórico auditado.
- P0: validar cadastro/login/logout/MFA Supabase SSR com staging fictício; ampliar os 4 smoke tests Playwright para as jornadas completas das três personas.
- P0: secrets/KMS e restore testado antes de dados reais.
- P0: Next.js 16.4.6 e dependências corrigidas; confirmar GitHub Actions remoto e staging protegido.
- P1: agendar/operar a rota autenticada de Outbox somente após adapter real ou staging fictício aprovado; alertas de backlog.
- P1: rate limiting distribuído e CSP com nonce, validados no domínio HTTPS real.
- P1: adapters reais, assinatura de webhooks, testes de contrato e aprovações clínicas/jurídicas/comerciais.
- P2: auditoria npm zerada, secret scanning no CI e Graphify SQL local concluídos; confirmar execução remota e revisar histórico de secrets no GitHub.

## Fase 3 — atualização em 30/11/2026

- Resolvido: classificação do Supabase como staging fictício; CA local em caminho e Base64, SSL enforcement, TLS/hostname, `DATABASE_URL` com `app_runtime`, grants e roles sem DDL/BYPASSRLS.
- Resolvido para o commit da Fase 2: [CI remoto 46520309802](https://github.com/R3n4to2000/renovamed/actions/runs/46520309802), seis jobs aprovados. Reexecutar após commit das alterações da Fase 3.
- P0: plano Free sem backup gerenciado; dump local de `public` restaurado com sucesso, mas falta backup/restore completo de Auth/Storage e cópia protegida fora do repositório. Após evidência, executar reconhecimento auditável das 14 migrations; zero histórico remoto hoje.
- Resolvido no painel Vercel: `MIGRATE_DATABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` ficaram restritas a Production, com valores preservados. Confirmar a ausência das duas no próximo deploy Preview.
- P0: configurar `APP_ENV`, CA, JWT, URL de `app_runtime` e `APP_BASE_URL` de staging na Vercel, reimplantar Preview protegido e validar healthcheck/callbacks. A URL de migration direta falha DNS; obter Session Pooler administrativo separado para operações controladas.
- P0: comprovar Auth real (paciente, médico, admin), e-mail, recuperação, TOTP/`aal2`, RLS comportamental e Playwright remoto com contas fictícias. Não usar suíte destrutiva no Supabase.
- P0: KMS/secrets, rate limiting distribuído, monitoramento, alertas e Outbox simulada/agendada ainda sem evidência operacional.
