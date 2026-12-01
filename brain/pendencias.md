# Pendências atuais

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
