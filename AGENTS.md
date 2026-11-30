# Renovamed — instruções do projeto

Leia `docs/ARCHITECTURE.md`, `docs/SECURITY.md` e `docs/PENDENCIAS.md` antes de alterar fluxos críticos. Consulte `brain/decisoes.md`, `brain/arquitetura.md` e `brain/pendencias.md` quando existirem.

## Graphify

- Leia `docs/GRAPHIFY.md` antes de gerar ou consultar o grafo.
- Consulte o grafo local antes de investigações arquiteturais amplas e use `query`, `path` ou `affected` para avaliar dependências e impacto.
- Verifique no código e nas migrations cada relação relevante; arestas inferidas não são prova.
- Atualize o grafo após mudanças relevantes, sempre em modo local `--code-only` e após revisar `.graphifyignore`.
- Se o grafo estiver ausente ou indisponível, continue a investigação diretamente no código. Graphify não é requisito de runtime nem de CI.
- Nunca indexe secrets, dados de pacientes, anexos clínicos, bancos, dumps ou uploads; nunca publique o grafo nem configure backend externo de IA.

## Ativação

- Preserve o MVP e as migrations existentes. Não enfraqueça RLS, RBAC, MFA, auditoria ou segurança clínica.
- Não use dados reais de pacientes, não execute operações destrutivas no banco e não faça deploy de produção sem autorização.
- Registre decisões e pendências em `brain/` ao concluir uma tarefa.
- Migrations históricas são SQL puro: use `npm run migrations:apply` somente após classificar o destino. Banco existente sem histórico exige inventário e baseline auditado; nunca marque migrations como aplicadas por suposição.
- Testes de integração limpam dados e só podem usar PostgreSQL local descartável com `APP_ENV=test`, roles sintéticas e banco `renovamed_test`/`renovamed_ci`.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, rebuild with `GRAPHIFY_BACKEND=none` and `graphify extract . --code-only` in a fresh output directory; `graphify update .` can retain document nodes from earlier graphs. See `docs/GRAPHIFY.md`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
