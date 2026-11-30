# Pendências atuais

Consulte prioridades, responsáveis e passos em `docs/PRODUCTION-READINESS.md`.

- P0: Supabase staging, roles, 14 migrations, RLS e MFA remotos; acesso local PostgreSQL bloqueado (`EACCES`).
- P0: fluxo de cadastro/login/logout/MFA Supabase e testes E2E das três jornadas.
- P0: secrets/KMS e restore testado antes de dados reais.
- P0: migrar Next.js 14 para versão corrigida; npm audit online ainda aponta `next` crítico e `postcss` alto no runtime. Gate de auditoria no CI falha intencionalmente.
- P1: dispatcher da Outbox em infraestrutura serverless.
- P1: rate limiting distribuído e CSP com nonce, validados no domínio HTTPS real.
- P1: adapters reais, assinatura de webhooks, testes de contrato e aprovações clínicas/jurídicas/comerciais.
- P2: revisar 10 advisories restantes de desenvolvimento, secret scanning, Graphify SQL opcional e confirmação do remoto Git de deploy.
