# J.A.R.V.I.S. Mobile

Princípios de confiabilidade, lealdade, execução verificada e custo zero por padrão: [`docs/CONSTITUTION-JARVIS.md`](docs/CONSTITUTION-JARVIS.md).

Modelo organizacional, departamentos de IA e arquitetura de memória contínua: [`docs/OPERATING-MODEL-AND-MEMORY.md`](docs/OPERATING-MODEL-AND-MEMORY.md).

Assistente pessoal em desenvolvimento, com interface PWA, núcleo de IA no Cloudflare Workers e memória local no dispositivo. O Worker usa GPT-OSS 120B como modelo principal, GLM 4.7 Flash como fallback e Gemma 4 26B como revisor especializado; o fluxo multi-modelo pode fazer até três inferências em tarefas especializadas.

## Recursos implementados
- Painel HUD futurista com identidade visual original e estados visuais do núcleo.
- Verificação automática de disponibilidade do Worker na abertura do app.
- Interface responsiva para iPhone e outros dispositivos.
- Conversa com Cloudflare Workers AI mediante chave de acesso.
- Histórico local limitado a 40 mensagens, fatos pessoais e até 50 memórias explícitas registradas por comando (“lembre que...”), recuperáveis em novas conversas no mesmo dispositivo.
- Consulta local de memórias (“o que você lembra?”) e visualização/limpeza de notas e fatos salvos.
- Notas locais, leitura em voz alta, seleção de voz em português persistida no dispositivo e reconhecimento manual de fala quando suportados.
- Voz automática opcional para respostas finais, sem narrar mensagens provisórias de processamento.
- Núcleo visual com estados distintos de escuta, processamento e fala.
- PWA com cache offline básico.
- Timeout de 90 segundos para requisições de conversa e bloqueio de envios simultâneos na interface.
- Testes automatizados para autenticação, CORS, validação, memória e falhas do Worker; a suíte passou no commit `149bc79386b9f0ac66da2a304afe18c797449b21`.

## Segurança e limitações
- A memória fica no armazenamento local deste navegador; inclui fatos e notas que você escolhe registrar, não sincroniza entre dispositivos e pode ser apagada ao limpar os dados do site. Evite guardar senhas, dados financeiros ou informações altamente sensíveis.
- A chave privada é mantida apenas na memória da página durante a sessão e não é persistida no armazenamento do navegador. Será necessário digitá-la novamente após recarregar/fechar a página. Isso reduz a exposição em repouso, mas não substitui autenticação por usuário, proteção contra XSS ou rate limiting.
- CORS restringe navegadores, mas não bloqueia chamadas diretas por scripts externos. Uma versão pública precisa de autenticação por usuário, rate limiting e armazenamento seguro no servidor.
- O microfone é ativado somente após toque; uma PWA no iOS não mantém palavra de ativação permanente nem execução contínua em segundo plano.
- Ações externas importantes exigem autorização; esta versão ainda não possui integrações de execução.
- Workers AI está sujeito às cotas e condições do plano Cloudflare.

## Testes
Com Node.js 22: `node --test tests/*.test.mjs`. O GitHub Actions executa a suíte em cada push para `main` e em pull requests.

## Publicação
- GitHub Pages root redirects to `/public/`; the canonical PWA, manifest, service worker, scripts and styles live only in `public/`.
- Cloudflare Worker serves the same canonical `public/` directory through the assets binding.
- Cloudflare Worker: `wrangler.jsonc` aponta para `cloudflare/worker.js`.
- Configure `JARVIS_ACCESS_KEY` como Secret em Production. Nunca coloque a chave em arquivos versionados.


## Voz experimental
- Prévia de voz masculina britânica Helios por Deepgram Aura-1, acessível pelo endpoint protegido `/speak`.
- A prévia é em inglês; não é uma imitação de Paul Bettany e não substitui a síntese em português do iOS.
- O endpoint limita cada texto a 400 caracteres e só é chamado quando o usuário toca no botão.
- Workers AI compartilha uma cota gratuita diária entre modelos; o uso de voz consome essa mesma cota. Não habilite um plano pago para este recurso.


## Voz neural opcional
- O endpoint protegido `/speak` aceita prévias em inglês britânico e português brasileiro.
- Sem `DEEPGRAM_API_KEY`, o teste inglês usa Deepgram Aura-1 Helios via Workers AI; o teste pt-BR informa que a chave opcional ainda não foi configurada.
- Com o secret `DEEPGRAM_API_KEY` no Worker, usa Deepgram Flux TTS: `flux-jack-en` para inglês britânico e `flux-renato-pt` para português brasileiro.
- Nunca coloque a chave no HTML, no GitHub ou no campo de chave J.A.R.V.I.S.; configure-a somente como secret no Cloudflare.
- Créditos promocionais, exigência de cartão e condições de cobrança variam conforme a conta e a oferta vigente; não presuma que exista saldo gratuito. Consulte a página oficial de preços antes de ativar. O código não configura cobrança automática. Não adicione método de pagamento nem habilite recarga se quiser manter o projeto sem custos.


## Checklist de ativação (produção)
1. Em Cloudflare → Workers & Pages → `jarvis-core-api` → Settings → Variables and Secrets, confirme `JARVIS_ACCESS_KEY` como Secret em Production.
2. Adicione `DEEPGRAM_API_KEY` como Secret em Production para ativar voz neural brasileira Flux TTS. O valor nunca deve ir para GitHub, HTML ou mensagens.
3. Em Settings → Bindings, confirme Workers AI com binding exatamente `AI`; o arquivo `wrangler.jsonc` declara esse binding.
4. Clique Deploy após alterar Secrets/Bindings. Alterações no GitHub Pages não publicam o Worker.
5. No app, digite a mesma `JARVIS_ACCESS_KEY` no campo de acesso sempre que abrir uma nova sessão; ela não fica salva no iPhone.
6. Confira o diagnóstico exibido no app: IA ativa e Voz neural PT-BR configurada. Teste primeiro uma frase curta; depois teste uma resposta da conversa.

A rota `/health` informa booleanos de configuração (`aiConfigured`, `ptBrVoiceConfigured` e `persistentMemoryConfigured`) e o provedor de memória (`local-browser-only` ou `cloudflare-d1`); nunca retorna valores de Secrets ou detalhes privados do banco. A memória continua local ao navegador até que um binding D1 seja criado e a API de persistência/autenticação seja implementada e testada. A simples presença do binding não significa que a memória em nuvem esteja operacional.


## Income Studio (MVP local)
- Abra `income-studio.html` pelo link INCOME STUDIO na tela principal.
- Cria uma apresentação comercial de serviço de conteúdo, registra oportunidades por etapa, soma valores marcados como venda concluída e exporta backup JSON.
- Os dados ficam apenas no armazenamento local do navegador; não há sincronização, envio automático de mensagens, checkout ou garantia de renda.
- Documentação da arquitetura e fases: `docs/ARCHITECTURE-INCOME-FIRST.md`.


## Independent background departments (deployed)
- The Cloudflare Cron Trigger wakes every five minutes; it does not depend on the iPhone or browser being open.
- Revenue and Engineering have separate D1 queues, independent heartbeats and a daily idempotent task seed.
- Both logical departments currently share the existing Workers AI binding/model pool; they are not separate model instances.
- The current Worker has no public-web search connector or GitHub write integration. The Revenue department must report live opportunity research as blocked until a permitted research connector is implemented; neither department may invent external verification.
- Mission Control and the home overview are read-only monitoring surfaces. They are not required for scheduled execution.
- Migration `0005_independent_departments.sql` is applied by the existing Worker deployment workflow before publishing the Worker.


## Push notifications and approvals (deployed; device opt-in pending)
- The Worker deployment and D1 schema are live. The owner must still opt in to Web Push from Mission Control after installing the PWA on the iPhone Home Screen and granting notification permission.
- VAPID private keys, push subscriptions and approval payloads are encrypted before storage in D1. Push messages contain only a generic alert; sensitive approval details remain behind owner authentication.
- A department may emit `[[JARVIS_APPROVAL_REQUEST]]` with a one-line JSON payload. The Worker records a pending approval and sends a push alert to subscribed devices.
- Approving or rejecting records the owner's decision only. It does not automatically send a message, submit an application, publish code, spend money or execute any external action.
- Push delivery is best-effort and depends on the iOS PWA installation, notification permission and the push provider.


## Preferred iPhone install origin
For the smoothest Cloudflare Access authentication, open the same-origin Worker app directly in Safari before adding it to the Home Screen:
`https://jarvis-core-api.felipepassos018.workers.dev/`
The GitHub Pages root redirects to the canonical `public/` PWA copy.
