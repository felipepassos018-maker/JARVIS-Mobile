# WhatsApp Cloud API — integração segura e sem custos ativados

Esta branch prepara o endpoint oficial de webhook da Meta no Worker. Não publica nada nem configura credenciais. O endpoint é **somente de recebimento**: valida o desafio de assinatura e o HMAC SHA-256 dos eventos, depois responde com contagens. Não chama IA, não envia mensagens, não armazena conteúdo nem números de clientes e não contrata provedores.

## Endpoint
`https://<worker>/webhooks/whatsapp`

No Meta for Developers, configure a URL acima, um verify token forte e a assinatura do campo `messages` do objeto `whatsapp_business_account`.

## Secrets no Cloudflare
- `WHATSAPP_VERIFY_TOKEN`: segredo escolhido para o handshake.
- `WHATSAPP_APP_SECRET`: App Secret da aplicação Meta para validar `X-Hub-Signature-256`.

Nunca coloque tokens ou App Secret no código, GitHub, mensagens ou screenshots. Use o painel seguro de secrets do Cloudflare. Não é necessário configurar token de envio nesta etapa.

## Segurança e custos
- Nenhuma chamada externa é feita pelo webhook.
- Nenhum envio automático ou chamada de IA.
- Nenhum dado pessoal de cliente é persistido ou registrado.
- Payloads acima de 1 MB e assinaturas inválidas são rejeitados.
- Não execute migração, deploy, registro de telefone, migração do número ou envio de mensagens nesta etapa.

## Próximas etapas após revisão
1. Executar testes automatizados.
2. Configurar os dois secrets no Cloudflare sem expor valores.
3. Configurar e verificar o callback no painel Meta.
4. Testar com número de teste da Meta, sem migrar o número comercial.
5. Definir privacidade, retenção, consentimento e atendimento humano.
6. Só depois discutir processamento e respostas; qualquer resposta automática exige revisão separada de custos e autorização explícita.

A preparação do código não ativa serviços pagos. Meta e Cloudflare podem aplicar cobranças ou limites conforme plano, volume e regras vigentes. Esta implementação não inicia tráfego de mensagens nem consumo de IA.
