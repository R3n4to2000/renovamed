# Renovamed — Matriz de Fornecedores (Provider Matrix)

Nenhum fornecedor é escolhido neste documento — só o status atual de cada Port.

## Preparação de Gates B e C — 02/12/2026

Gate B: `WhatsAppGatewayPort`, `PrescriptionProviderPort`, `TelemedicineProviderPort` e os ports de Camilla continuam com adapters simulados. A composição hoje importa esses adapters diretamente. A heurística de Camilla agora é bloqueada quando `APP_ENV=production`, como os demais fakes. Um adapter real exige configuração por ambiente, credenciais em secret manager, timeout, retry, teste de contrato, assinatura de webhook e minimização dos dados enviados. Nenhum critério clínico ou dose pode ser decidido por Camilla. A direção médica e o jurídico precisam aprovar regras, consentimento e prescrição antes de operação clínica.

Alternativas para decisão: [Meta WhatsApp Business Platform](https://developers.facebook.com/docs/whatsapp/cloud-api/) ou [Twilio WhatsApp Sandbox](https://www.twilio.com/docs/whatsapp/sandbox) para teste contratado; [Memed](https://doc.memed.com.br/) publica documentação de integração para prescrição; telemedicina externa só é necessária se o caminho de médico próprio for rejeitado. Twilio informa [taxa por mensagem e repasse das tarifas Meta](https://www.twilio.com/en-us/whatsapp/pricing); validar preço no contrato aplicável. Credenciais e sandbox oficiais dependem da escolha institucional. Não enviar mensagens reais no staging.

Gate C: `PaymentGatewayPort` continua com fake; adesão e assinaturas possuem estados, transições e testes locais de idempotência, mas falta gateway real, assinatura de webhook, reconciliação com extrato e política de cancelamento/estorno. [Stripe Billing](https://stripe.com/br/billing/pricing) é alternativa documentada para recorrência; a escolha do gateway, custos, meios de pagamento e aprovação comercial ficam com Produto/Comercial. O piloto gratuito autorizado pode seguir sem cobrança real. Nenhuma cobrança foi habilitada.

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
