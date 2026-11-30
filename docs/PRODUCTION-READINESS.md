# Renovamed — prontidão de produção (30/11/2026)

## Estado inicial e escopo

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
