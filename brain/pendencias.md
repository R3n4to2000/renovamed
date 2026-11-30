# Pendências atuais

Consulte prioridades, responsáveis e passos em `docs/PRODUCTION-READINESS.md`.

- P0: classificar Supabase existente, corrigir `DATABASE_URL` para `app_runtime`, configurar CA/TLS, inventariar evidências das 14 migrations e RLS/grants; não migrar banco existente sem histórico auditado.
- P0: validar cadastro/login/logout/MFA Supabase SSR com staging fictício; ampliar os 4 smoke tests Playwright para as jornadas completas das três personas.
- P0: secrets/KMS e restore testado antes de dados reais.
- P0: Next.js 16.4.6 e dependências corrigidas; confirmar GitHub Actions remoto e staging protegido.
- P1: agendar/operar a rota autenticada de Outbox somente após adapter real ou staging fictício aprovado; alertas de backlog.
- P1: rate limiting distribuído e CSP com nonce, validados no domínio HTTPS real.
- P1: adapters reais, assinatura de webhooks, testes de contrato e aprovações clínicas/jurídicas/comerciais.
- P2: auditoria npm zerada, secret scanning no CI e Graphify SQL local concluídos; confirmar execução remota e revisar histórico de secrets no GitHub.
