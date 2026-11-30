# Renovamed — Staging Formal

> Estado atual: preparação local. Nenhum projeto Supabase, deploy ou jornada remota foi validado nesta execução. Ver `PRODUCTION-READINESS.md`.

## Healthcheck
`GET /api/health` verifica conectividade, configuração básica e marcador estrutural da migration 0014. Retorna 503 se falhar. O marcador não substitui a checagem completa de schema nem testes de RLS/MFA.

## Variáveis de Ambiente
Ver `.env.staging.example`: `APP_ENV=staging`, `AUTH_MODE=supabase`, `NODE_ENV=production`. Nenhum secret real neste repositório. O runtime web não recebe `MIGRATE_DATABASE_URL` nem `service_role`.

## Seed
`scripts/seed-staging.mjs` — 100% fictício (planos, categoria, questionário). Nunca cria paciente/médico diretamente no banco — isso exigiria um `authUserId` real do Supabase Auth de staging; contas de teste devem vir do fluxo real de cadastro.

## Migrations
14 migrations, aplicadas sequencialmente. Testado do zero, 5× consecutivas, 0 erros.

## Logs Sanitizados
Nenhum `console.log`/`console.error` no código de aplicação imprime dado sensível. `AuditLog.metadata` passa pelo sanitizador central incondicionalmente.

## dev-login Desabilitado em Staging
`AUTH_MODE=supabase` faz `POST /api/dev-login` retornar 403 sempre — testado.

## Deterministic Clinical Rules Vazias
Não populada por nenhum seed de staging/produção — só testes criam regras, sempre com prefixo `TEST_ONLY_`.

## Adapters — Identificação Explícita

| Port | Implementação em staging | Arquivo |
|---|---|---|
| PaymentGatewayPort | fakePaymentGateway — sempre aprova | src/ports/fakes.ts |
| WhatsAppGatewayPort | fakeWhatsAppGateway — loga, não entrega | src/ports/fakes.ts |
| TelemedicineProviderPort | fakeTelemedicineProvider | src/ports/fakes.ts |
| PrescriptionProviderPort | fakePrescriptionProvider | src/ports/fakes.ts |
| IntentClassifierPort | stagingIntentClassifier — heurística, não LLM | src/ports/fakes.ts |
| AnswerStructurerPort | stagingAnswerStructurer — regex simples | src/ports/fakes.ts |
| Auth | Verificação de JWT via JWKS ou HS256 legado, sem fluxo de login Supabase na interface; só tokens sintéticos testados | src/lib/supabase-auth.ts |

Webhook WhatsApp sem assinatura de provedor retorna 503 em staging. Simulações permanecem exclusivas de staging com dados fictícios. Produção com `APP_ENV=production` bloqueia adapters simulados e o healthcheck permanece 503 até haver integração real.

Todos os adapters staging têm o prefixo `fake`/`staging` no próprio nome.
