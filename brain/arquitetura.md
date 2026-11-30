# Arquitetura

Fonte detalhada: `docs/ARCHITECTURE.md`. Em 30/11/2026, o runtime é Next.js 14 + TypeScript + `pg` + PostgreSQL/RLS. `schema.prisma` documenta o modelo; o histórico de deploy usa 14 SQL em `prisma/migrations/`. Ports de fornecedores existem, mas serviços ainda importam adapters simulados diretamente. Graphify local fica em `graphify-out/` e nunca é versionado.
