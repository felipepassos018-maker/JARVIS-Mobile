# J.A.R.V.I.S. — Arquitetura e plano Income First

## Objetivo
Transformar o J.A.R.V.I.S. Mobile em uma plataforma modular de assistência e operação de renda digital. A primeira prioridade é validar uma oferta comercial simples e conquistar os primeiros clientes, antes de ampliar automações.

## Arquitetura proposta

- **Interface PWA:** experiência principal no iPhone/Safari, com módulos web independentes.
- **Core API (Cloudflare Worker):** autenticação por chave, orquestração de modelos e APIs, limites de requisição e endpoints internos.
- **Intelligence adapter:** camada que abstrai provedores/modelos; prioriza opções gratuitas ou open-weight executáveis em serviços com cotas disponíveis. Não pressupõe uso gratuito ou ilimitado da API do GPT.
- **Memory:** separar memória local de preferências, dados de negócio e histórico. A versão atual ainda armazena conversas/notas no navegador e não sincroniza entre dispositivos.
- **Income Engine:** ofertas, prospecção, pipeline, follow-ups e métricas.
- **Content Studio:** briefs, roteiros, legendas e calendário editorial.
- **Product Factory:** estruturação de produtos digitais, arquivos e páginas de venda.
- **Business Studio:** cadastro de clientes, propostas, entregas e suporte.
- **Automation Hub:** tarefas agendadas e integrações externas somente após consentimento e validação de credenciais.
- **Security & governance:** segredos somente em Cloudflare Secrets/GitHub Actions Secrets; nenhuma chave no frontend; validação de entradas, rate limiting e autorização antes de ações externas.

## Fases de implementação

### Fase 0 — Fundação (estado atual)
- PWA, Worker, memória local, autenticação bearer, diagnóstico de saúde e testes automatizados.
- Workflow de deploy do Worker criado, mas depende dos secrets CLOUDFLARE_API_TOKEN e CLOUDFLARE_ACCOUNT_ID no GitHub.
- Publicação do Worker e secrets de produção ainda precisam de confirmação.

### Fase 1 — Income MVP (iniciado)
- Income Studio independente, executável no navegador e offline após carregamento.
- Construtor de oferta inicial para serviço de conteúdo.
- Registro local de oportunidades e etapas comerciais.
- Indicador de vendas registradas e exportação JSON.
- Nenhuma mensagem é enviada automaticamente; nenhum pagamento é processado.

### Fase 2 — Conteúdo e entrega
- Briefing de cliente, gerador de calendário/roteiros/legendas com IA do Core.
- Modelos reutilizáveis e exportação de entregáveis.
- Aprovação humana antes de publicar ou enviar.

### Fase 3 — Produtos digitais e vendas
- Criador de estrutura de ebooks/templates, checklist de qualidade e página de oferta.
- Integração opcional com plataformas de pagamento/checkout após análise de taxas, termos e disponibilidade no Brasil.

### Fase 4 — Automação segura
- Follow-up assistido, lembretes, relatórios e integrações autorizadas.
- Logs de ações, limites, opção de cancelar e confirmação humana para mensagens, pagamentos ou publicação.

## Modelo de renda inicial recomendado
Começar com um serviço enxuto de conteúdo para pequenos negócios locais. Exemplo de pacote experimental: ideias de posts, roteiros curtos e legendas personalizadas. Validar demanda conversando com potenciais clientes; ajustar escopo e preço após feedback. Não prometer alcance, seguidores ou vendas.

## Restrições de custo e transparência
- O Income Studio atual funciona no dispositivo e não chama APIs pagas.
- Cloudflare Workers/Workers AI, provedores externos, domínios, checkout e mensageria podem ter cotas, limites ou custos variáveis.
- ChatGPT e OpenAI API são produtos com acesso e cobrança separados.
- Nenhum cartão, plano pago, recarga automática ou compra deve ser ativado sem autorização explícita do usuário.
- Não há garantia de renda.

## Critérios de aceite
1. O app principal continua funcionando.
2. O Income Studio abre no iPhone e permite criar/copiar oferta, registrar contatos, atualizar etapas, somar vendas concluídas e exportar JSON.
3. Os dados locais são identificados como locais e não sincronizados.
4. Testes automatizados verificam estrutura e lógica básica sem depender de rede.
5. A publicação Pages e Worker são verificadas separadamente.


## Diretriz de confiabilidade e independência
A implementação deve obedecer à [Constituição técnica do J.A.R.V.I.S.](CONSTITUTION-JARVIS.md), incluindo a cláusula de autoridade permanente do CEO fundador. O roadmap abaixo foi ampliado para priorizar execução confiável e independência progressiva, sem habilitar serviços pagos por padrão.

### Próximas fases técnicas
- **Fase 5 — Contrato de tarefas:** definir estados explícitos (queued, running, needs_approval, succeeded, failed, verified), rastreio de cada etapa e confirmação por evidência.
- **Fase 6 — Camada de confiabilidade:** timeout, retry limitado, circuit breaker, idempotência, fallback e testes de falhas.
- **Fase 7 — Roteador multiagente:** agentes especialistas com seleção por tarefa; limite de chamadas e orçamento gratuito; saída consolidada com verificação.
- **Fase 8 — Ferramentas e execução:** catálogo de ferramentas com permissões, escopos, logs redigidos e aprovação humana para ações sensíveis.
- **Fase 9 — Memória confiável:** proveniência, data de atualização, distinção entre fato confirmado e inferência, exportação e restauração.
- **Fase 10 — Independência progressiva:** priorizar execução local e componentes próprios quando forem viáveis no iPhone e na infraestrutura gratuita disponível.

Nenhuma fase deve ativar cobrança, plano pago, cartão ou recarga automática. Quando uma capacidade não puder ser oferecida gratuitamente no ambiente atual, o sistema deve apresentar alternativas legítimas, avaliar implementação própria e informar limitações reais.


### Fase 7A — Núcleo-chefe e especialista (implementação inicial)
- **Autoridade única:** o J.A.R.V.I.S. Core permanece como único responsável pela resposta final ao usuário, pela identidade, pelas políticas e pela decisão de aceitar ou rejeitar recomendações internas.
- Modelo principal e sintetizador atualmente configurado no Worker: `@cf/openai/gpt-oss-120b`.
- Fallback do núcleo: `@cf/zai-org/glm-4.7-flash`, acionado quando o modelo principal falha.
- Especialista de auditoria: `@cf/google/gemma-4-26b-a4b-it`, via o mesmo binding `env.AI`, sem nova chave de provedor.
- Para tarefas classificadas como engenharia, pesquisa, planejamento ou escrita, o fluxo é: J.A.R.V.I.S. gera um rascunho → perfil especialista selecionado audita → J.A.R.V.I.S. avalia a auditoria e produz a resposta final. Conversas comuns continuam usando uma inferência.
- O especialista recebe somente o pedido técnico mais recente e o rascunho, sem o pacote de memórias pessoais. Padrões comuns de credenciais são redigidos antes do envio.
- Se a auditoria ou a síntese falhar, o J.A.R.V.I.S. preserva a resposta principal e registra o estado de degradação; não transfere autoridade ao especialista.
- As inferências compartilham a cota do Workers AI; auditoria e síntese adicionam consumo. A cota não é ilimitada e deve ser monitorada.
- Testes automatizados verificam a cadeia de autoridade e a síntese. A implantação em produção e a validação de uma chamada real precisam ser verificadas separadamente.

### Núcleo de inteligência — seleção orientada por capacidade e custo (29/12/2026)
- Núcleo principal proposto no código: `@cf/openai/gpt-oss-120b`, modelo de pesos abertos hospedado pela Cloudflare, com foco em raciocínio de alta capacidade e suporte a function calling.
- Fallback rápido: `@cf/zai-org/glm-4.7-flash`. O núcleo tenta o modelo principal primeiro e usa o fallback se a primeira inferência falhar; o resultado identifica qual modelo respondeu.
- Especialista de auditoria: `@cf/google/gemma-4-26b-a4b-it`, com perfis selecionados por tarefa: auditor técnico (engenharia), auditor de evidências (pesquisa), auditor estratégico (planejamento) e editor crítico (escrita). Esses perfis são papéis do mesmo modelo especialista, não quatro modelos independentes.
- A escolha prioriza o maior modelo de raciocínio listado sem exigência explícita de método de pagamento na documentação consultada. Isso não significa capacidade ilimitada nem prova que seja o melhor modelo absoluto em todos os benchmarks.
- A Cloudflare documenta uma alocação gratuita total de 10.000 Neurons por dia para Workers AI. Os modelos GLM-5.3 e DeepSeek V4.1 Flash constam como exigindo plano pago ou créditos pré-pagos; portanto, ficam fora da configuração padrão gratuita. O uso deve respeitar cotas e monitoramento.
- Antes de promover outro modelo, executar avaliações comparativas com tarefas reais em português, código, planejamento, factualidade, latência e custo. Não trocar apenas por tamanho ou marketing do fornecedor.

### Regra de hierarquia dos agentes
1. **J.A.R.V.I.S. Core (chefe):** recebe o pedido, define objetivo, contexto, limites, orçamento e permissões; escolhe especialistas; consolida resultados; decide o que será apresentado e registra o estado real da tarefa.
2. **Especialistas:** recebem apenas o contexto mínimo necessário, trabalham sob instruções limitadas e devolvem achados estruturados. Não podem falar diretamente com o usuário, alterar políticas, solicitar segredos ou executar ações externas.
3. **Ferramentas:** só são acionadas pelo núcleo após checagem de escopo e autorização. Ações sensíveis exigem confirmação explícita.
4. **Verificador:** confere evidências, testes, saídas e efeitos observáveis. Uma recomendação de especialista não equivale a uma execução bem-sucedida.
5. **Fallback:** falha de um especialista não derruba o núcleo; o sistema retorna resultado parcial identificado ou usa uma alternativa autorizada.

### Limite de integração com o ChatGPT
O código, os prompts de sistema, os contratos, os testes e os conectores implementáveis podem ser transferidos para o repositório do J.A.R.V.I.S. Não é possível transferir pesos internos, identidade operacional, memória privada ou ferramentas internas do ChatGPT para outro aplicativo. Integrações externas precisam usar APIs e credenciais próprias, com disponibilidade e custo verificados.
