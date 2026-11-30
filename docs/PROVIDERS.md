# Renovamed — Matriz de Fornecedores (Provider Matrix)

Nenhum fornecedor é escolhido neste documento — só o status atual de cada Port.

| Capability | Port | Adapter atual | Produção |
|---|---|---|---|
| Auth | HTTP Security Context | Verificação de JWT Supabase por JWKS ou HS256 legado; sem fluxo de login/cadastro Supabase na interface | Projeto Supabase e jornadas reais validadas |
| WhatsApp | WhatsAppGatewayPort | fakeWhatsAppGateway (staging) — identidade resolvida de verdade (hash), envio simulado | Provider real (ex.: Meta Cloud API, Twilio) |
| Payment | PaymentGatewayPort | fakePaymentGateway (staging) — sempre aprova | Provider real (ex.: Stripe, Pagar.me) |
| Telemedicine | TelemedicineProviderPort | fakeTelemedicineProvider (staging); OWN_DOCTOR é caminho real não-bloqueante | Provider externo, se não usar médico próprio |
| Prescription | PrescriptionProviderPort | fakePrescriptionProvider (staging) | Provider juridicamente válido (ICP-Brasil ou equivalente) |
| AI (Camilla) | IntentClassifierPort / AnswerStructurerPort | Heurística por palavra-chave (staging) — nunca um LLM real | Provider de LLM real + credencial |
| Secrets | encryption abstraction | Chaves versionadas via variável de ambiente | Managed KMS (AWS KMS/GCP KMS/Vault) |

Os adapters simulados são bloqueados por `APP_ENV=production`. Hoje os serviços importam `fakes.ts` diretamente, então a seleção de um adapter real exigirá alterar a composição desses serviços, implementar autenticação de webhooks, idempotência e testes de contrato. O webhook WhatsApp atual é desabilitado em staging/produção até validar a assinatura do provedor escolhido. Nenhum fornecedor pago foi selecionado.
