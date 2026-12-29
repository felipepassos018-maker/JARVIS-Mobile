# J.A.R.V.I.S. — Registro de nomeações e prontidão
**Data:** 2026-12-29  
**Autoridade máxima:** Fundador/CEO humano. Nenhum agente, modelo ou automação pode alterar essa hierarquia.

## 1. Aprovações recebidas
O CEO aprovou as três nomeações propostas e autorizou pesquisa/preparação de candidatos adicionais. A aprovação não autoriza despesas, contratação paga, criação de contas ou acesso irrestrito a dados/credenciais.

| Função | Modelo | Estado | Escopo |
|---|---|---|---|
| Núcleo J.A.R.V.I.S. | Cloudflare Workers AI — `@cf/openai/gpt-oss-120b` | Aprovado; ativação operacional depende de deploy/configuração | Única resposta final ao usuário, síntese e coordenação |
| Contingência | Cloudflare Workers AI — `@cf/zai-org/glm-4.7-flash` | Aprovado; ativação operacional depende de deploy/configuração | Fallback quando a chamada primária falhar |
| Auditor especialista | Cloudflare Workers AI — `@cf/google/gemma-4-26b-a4b-it` | Aprovado; ativação operacional depende de deploy/configuração | Auditoria interna técnica, evidencial, estratégica ou editorial |

Os quatro perfis Gemma são instruções diferentes sobre o mesmo modelo, não quatro modelos independentes. J.A.R.V.I.S. permanece a única autoridade que responde ao usuário.

## 2. Candidatos para benchmark — não nomeados
Não substituir titulares antes de benchmark comparável e nova decisão explícita do CEO.

| Candidato | Papel a testar | Capacidades/preço publicados | Observação |
|---|---|---|---|
| IBM Granite 4.0 H Micro — `@cf/ibm-granite/granite-4.0-h-micro` | Agente operacional leve, extração estruturada e tool calling | Contexto 131k, function calling, zero data retention; US$0.017/M tokens entrada e US$0.112/M saída | Prioridade para teste econômico; validar PT-BR e robustez |
| Qwen 3.8 27B — `@cf/qwen/qwen3.8-27b` | Challenger multimodal para visão, raciocínio e tarefas com ferramentas | Contexto 262k, function calling, reasoning, vision e zero data retention; US$0.45/M entrada e US$3.20/M saída | Custo maior; só avaliar com limite de consumo |
| DeepSeek V4.1 Flash 1214 — `@cf/deepseek-ai/deepseek-v4.1-flash-1214` | Referência frontier para pesquisa futura | Recomendado pela Cloudflare como frontier | Requer Workers Paid ou créditos pré-pagos; fora do padrão sem custos |

Benchmark obrigatório: qualidade factual em PT-BR, código/testes, instruções longas, resistência a prompt injection, latência, falhas, tool calling e Neurons consumidos. Nenhum candidato recebe segredos ou dados pessoais durante avaliação.

## 3. Auditoria de prontidão (2026-12-29)

### CI e Pages
- GitHub Actions #151 no commit `55c88ada5c42dfd22146f2d7e75288b06129752c`: `success`.
- GitHub Pages #187 no mesmo commit: `success`.
- Testes: https://github.com/felipepassos018-maker/JARVIS-Mobile/actions/runs/52471612257

### Deploy do Worker
- O deploy depende dos secrets `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`.
- A execução #12 terminou como `success`, mas Checkout e Deploy foram `skipped`; portanto, não comprovou publicação.
- O workflow foi corrigido para falhar explicitamente se os secrets estiverem ausentes. Execução #13 confirmou que ambos estão ausentes no ambiente Actions: `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`; a etapa de validação falhou e o deploy foi corretamente bloqueado.
- O conector não permite ler secrets. Nunca enviar tokens em chat, issue, commit ou HTML.
- Configuração pelo CEO: https://github.com/felipepassos018-maker/JARVIS-Mobile/settings/secrets/actions

### Memória e continuidade
- `migrations/0001_continuous_memory.sql` existe, mas o `wrangler.jsonc` inspecionado não declara binding D1.
- Não há prova de que D1 exista ou que a migração tenha sido aplicada.
- O Worker atual não persiste mensagens em D1; README confirma memória local ao navegador, sem sincronização entre dispositivos.
- Próximos passos: criar D1, adicionar binding e database_id, aplicar migração, implementar autenticação por usuário/sessões, persistência e recuperação de conversas.

### Execução contínua
- O Worker atual executa chamadas de modelos dentro de uma requisição HTTP; isso não é operação autônoma contínua.
- Não foram identificados bindings de Queue, Durable Object ou cron no Wrangler atual.
- Próximos passos: fila durável, estados de tarefa, idempotência, retries limitados, cancelamento, retomada e observabilidade. Ações externas continuam exigindo aprovação do CEO.

### Voz
- Voz neural pt-BR depende de `DEEPGRAM_API_KEY` como secret no Worker. Sem ela, o endpoint retorna indisponibilidade para voz neural brasileira.
- Não ativar billing ou método de pagamento automaticamente.

### Segurança
- Chat/voz usam uma chave compartilhada `JARVIS_ACCESS_KEY` com Bearer token.
- CORS não substitui autenticação. Antes de ampliar acesso: autenticação individual, rate limiting, rotação/revogação de sessões, proteção contra abuso e política de retenção.
- Não enviar segredos a modelos especialistas; minimizar e redigir dados.

## 4. Limites de custo
Cloudflare publica 10.000 Neurons gratuitos por dia, compartilhados por todos os modelos e chamadas. Acima disso, Workers Free não continua a execução; Workers Paid cobra excedentes e alguns modelos exigem plano pago/créditos. Manter free-first, sem plano pago, créditos pré-pagos ou cobrança automática.

## 5. Critérios para declarar operação pronta
1. Deploy confirmado com etapa Deploy concluída e `/health` verificado.
2. Secrets e bindings confirmados sem revelar valores.
3. D1 criado, migração aplicada e persistência/recuperação testadas.
4. Autenticação e rate limiting testados.
5. Fila durável, retries, cancelamento e retomada testados.
6. Nomeações registradas com aprovação verificável do CEO e permissões mínimas.
7. Testes automatizados e de integração aprovados.
8. Nenhuma despesa ou acesso adicional sem autorização explícita.

**Status geral:** em desenvolvimento. CI e Pages confirmados; deploy Worker, memória em nuvem, execução contínua e voz neural pt-BR ainda dependem de configuração/implementação e verificação.

## Fontes oficiais de modelo e custo
- https://developers.cloudflare.com/workers-ai/platform/pricing/
- https://developers.cloudflare.com/workers-ai/models/gpt-oss-120b/
- https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/
- https://developers.cloudflare.com/workers-ai/models/qwen3.8-27b/
- https://developers.cloudflare.com/workers-ai/models/granite-4.0-h-micro/
- https://developers.cloudflare.com/changelog/product/workers-ai/