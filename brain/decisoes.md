# Decisões

- 30/11/2026: aproveitar localmente a preparação do PR Graphify #1 sem merge; instalar skill de projeto e extrair somente código offline. SQL fica fora do grafo até instalar o extra opcional, então migrations são lidas diretamente.
- 30/11/2026: Supabase JWT usa JWKS por padrão; HS256 legado exige modo explícito. Médico/admin requerem `aal2` da sessão, além do cadastro de MFA.
- 30/11/2026: webhook WhatsApp sem assinatura fica indisponível em staging/produção. Adapters simulados são bloqueados em `APP_ENV=production`.
- 30/11/2026: healthcheck verifica configuração e marcador da migration 0014, mas não substitui consistência completa nem testes remotos.
- 30/11/2026: sem deploy, merge ou migração remota até Gate A ser comprovado; parecer NO-GO PARA PRODUÇÃO.
- 30/11/2026: aplicar `npm audit fix` compatível e override transitivo de `brace-expansion@1.1.22`; não aplicar upgrade major automático de Next/Vitest. Adicionar auditoria de runtime ao CI, que deve falhar enquanto houver advisories crítico/alto.
