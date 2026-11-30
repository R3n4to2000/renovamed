# Arquitetura

Fonte detalhada: `docs/ARCHITECTURE.md`. Em 30/11/2026, o runtime é Next.js 14 + TypeScript + `pg` + PostgreSQL/RLS. `schema.prisma` documenta o modelo; o histórico de deploy usa 14 SQL em `prisma/migrations/`. Ports de fornecedores existem, mas serviços ainda importam adapters simulados diretamente. Graphify local fica em `graphify-out/` e nunca é versionado.

Atualização Fase 3: o runtime atual é Next.js 16.4.6/React 19.3.1. Supabase Auth usa SSR e JWKS; o banco staging usa Session Pooler com `app_runtime`, CA e TLS verificado. O baseline remoto é comparado por `scripts/audit-remote-baseline.mjs` com o PostgreSQL descartável. `scripts/recognize-remote-baseline.mjs` separa checagem de registro do histórico, bloqueando gravação sem backup completo e restore evidenciado.
