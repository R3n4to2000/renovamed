# Decisões

- 01/12/2026 (Fase 6): considerar o backup lógico criptografado aprovado quanto a integridade e restore de banco em imagem Supabase isolada, com cópia OneDrive e chave sob custódia separada confirmadas pelo responsável. Não declarar recuperação completa de serviços Auth/Storage ou equivalência de roles/grants sem ensaio específico; não registrar baseline antes disso.
- 01/12/2026 (Fase 6): sanar exposição acidental da URL administrativa por rotação da senha pelo responsável; rejeitar URL inválida com erro sem conteúdo sensível. Manter senhas de restore local fora de argumentos de processo e nunca usar o banco staging como destino.

- 01/12/2026 (Fase 5): tratar `28P01` da conexão administrativa como bloqueio de credencial, depois de comprovar DNS, TCP, TLS e runtime pelo Session Pooler. Não executar backup incompleto, baseline ou testes remotos com escrita até backup/restore e configuração segura.
- 01/12/2026 (Fase 5): não baixar em massa secrets Preview após rejeição da revisão automática. Preservar Standard Protection e revogar qualquer bypass temporário criado por teste. Nenhum novo push/deploy Preview sem confirmação específica, pois Git gera deployment automático.
- 01/12/2026 (Fase 5): não configurar Cron Jobs para o Preview: Vercel os invoca apenas em Production. Manter Outbox em simulação e rota autenticada até haver ambiente protegido apto e estratégia de agendamento autorizada.
- 01/12/2026 (Fase 5): após confirmar zero pacientes cifrados, substituir as duas chaves placeholder locais e Preview por segredos aleatórios. Redeploy autorizado apenas para Preview; healthcheck aprovado não libera baseline, Auth/RLS remoto ou produção. Preservar bypasses preexistentes e revogar apenas os criados pelos próprios testes.

- 01/12/2026 (Fase 4): manter Supabase Free no staging e preparar backup lógico próprio, com credencial `BACKUP_DATABASE_URL` exclusiva do processo administrativo, criptografia AES-256-GCM e manifesto. Não declarar recuperação completa sem dump efetivo, cópia externa, restore isolado dos serviços Auth/Storage e custódia independente da chave.
- 01/12/2026 (Fase 4): usar a URL estável da branch `codex/production-readiness` como Site URL Supabase e permitir redirects somente nessa URL e em localhost para desenvolvimento. Manter Standard Protection da Vercel; configurar variáveis Preview separadas das entradas Production antigas. Não redeploy até completar configuração de runtime.

- 30/11/2026: aproveitar localmente a preparação do PR Graphify #1 sem merge; instalar skill de projeto e extrair somente código offline. SQL fica fora do grafo até instalar o extra opcional, então migrations são lidas diretamente.
- 30/11/2026: Supabase JWT usa JWKS por padrão; HS256 legado exige modo explícito. Médico/admin requerem `aal2` da sessão, além do cadastro de MFA.
- 30/11/2026: webhook WhatsApp sem assinatura fica indisponível em staging/produção. Adapters simulados são bloqueados em `APP_ENV=production`.
- 30/11/2026: healthcheck verifica configuração e marcador da migration 0014, mas não substitui consistência completa nem testes remotos.
- 30/11/2026: sem deploy, merge ou migração remota até Gate A ser comprovado; parecer NO-GO PARA PRODUÇÃO.
- 30/11/2026: aplicar `npm audit fix` compatível e override transitivo de `brace-expansion@1.1.22`; não aplicar upgrade major automático de Next/Vitest. Adicionar auditoria de runtime ao CI, que deve falhar enquanto houver advisories crítico/alto.
- 30/11/2026 (Fase 2): migrar para Next 16.4.6/React 19.3.1/Vitest 5.1.2; build Webpack devido a restrições de junction do sandbox Windows. Auditoria completa zerou.
- 30/11/2026 (Fase 2): testes destrutivos exigem `APP_ENV=test`, roles sintéticas e banco local `renovamed_test`/`renovamed_ci`. Limpeza única sem CASCADE; Docker descartável usa fsync desligado somente em testes locais.
- 30/11/2026 (Fase 2): migrations SQL passam por runner com checksum, lock, transação e histórico. Banco existente sem histórico é recusado; Supabase reativado não foi migrado.
- 30/11/2026 (Fase 2): runtime em staging/produção exige `app_runtime` e CA para TLS verificado. URL atual do Supabase autentica como `app_migrator`; classificação do ambiente e CA pendentes.
- 30/11/2026 (Fase 2): Outbox pode ser invocada por rota interna autenticada apenas em staging com simulação explicitamente habilitada; produção não despacha até adapter real. Não agendar cron antes da decisão de infraestrutura.
- 30/11/2026 (Fase 2): Graphify 0.9.64 com extra SQL e skill agents atualizada; extração local inclui as 14 migrations sem fontes sensíveis.
- 30/11/2026 (Fase 2): integrar Auth com `@supabase/ssr` no servidor e Proxy do Next 16; cookies HttpOnly/SameSite, refresh pelo Proxy, identidade de aplicação resolvida no banco e JWT verificado. Cadastro público fixa PATIENT; médico/admin requerem TOTP e `aal2` de sessão. Validação real pendente por segurança do ambiente remoto.
- 30/11/2026 (Fase 3): responsável classificou `renovamed-staging` como staging autorizado e fictício. Ativar SSL enforcement no projeto; usar CA local, verificar cadeia e hostname; runtime pelo Session Pooler com `app_runtime`. URL direta permanece indisponível neste host.
- 30/11/2026 (Fase 3): equivalência estrutural do catálogo e grants foi comprovada contra PostgreSQL descartável, mas não registrar as 14 migrations enquanto não houver backup completo e restore testado. Plano Free não oferece backups gerenciados; dump/restore local de `public` é evidência parcial.
- 30/11/2026 (Fase 3): Preview Vercel preexistente está sob Standard Protection. Não considerá-lo staging funcional até conferir variáveis, callbacks, healthcheck e jornadas reais. Não enviar URL de migrations ao runtime.
- 30/11/2026 (Fase 3): limitar `MIGRATE_DATABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` a Production no painel Vercel, preservando valores. Ambos os escopos foram confirmados; novo deploy ainda é necessário para aplicar a alteração.
