# Arquitetura operacional autônoma do J.A.R.V.I.S.

Status: especificação de engenharia; não representa funcionalidades já implantadas.

## Objetivo

O proprietário é o CEO e autoridade final. J.A.R.V.I.S. é o diretor operacional/orquestrador. Os agentes são equipes internas especializadas que recebem missões, colaboram por contratos de tarefa, devolvem evidências e escalam decisões que excedam suas permissões.

O objetivo é criar uma operação digital progressiva que cumpra duas frentes simultâneas: (1) gerar caixa para atender à necessidade imediata de renda do CEO e financiar a construção da empresa; (2) fortalecer produto, processos, ativos e novas linhas de receita para crescimento sustentável. A renda diária é uma meta operacional prioritária e recorrente — o sistema deve procurar, qualificar e preparar oportunidades todos os dias —, mas não pode ser apresentada como garantida, pois depende de demanda, contratação, entrega e pagamento de terceiros. Só receitas efetivamente recebidas contam como caixa. Reinvestimentos ocorrem apenas a partir de saldo real e mediante autorização do CEO.

## Organograma lógico

- CEO (usuário): define objetivos, aprova compromissos externos, preços fora da política, gastos, contratos, pagamentos e mudanças sensíveis.
- J.A.R.V.I.S. (orquestrador): mantém objetivos, prioriza portfólio, cria missões, delega, resolve conflitos, valida evidências, acompanha caixa e prepara decisões.
- Receita & Comercial: pesquisa oportunidades em fontes públicas permitidas, qualifica clientes, prepara propostas e candidaturas, acompanha funil e pagamentos comprovados.
- Engenharia & Produto: desenvolve, testa, documenta e propõe melhorias do J.A.R.V.I.S.; não prospecta nem envia propostas comerciais.
- Pesquisa & Inteligência (capacidade transversal): verifica atualidade, cruza fontes independentes, registra data/origem/confiança e sinaliza divergências.
- Operações & Qualidade (capacidade transversal): verifica entregáveis, prazos, retrabalho, falhas e evidências antes de marcar uma missão como concluída.
- Finanças & Administração (capacidade transversal): registra receitas confirmadas, custos autorizados, fluxo de caixa e limites; nunca movimenta dinheiro.


## Catálogo de agentes especializados e colaboração

O J.A.R.V.I.S. pode criar, ativar, pausar ou reorganizar perfis de agentes conforme a carga e os resultados. Cada perfil deve ter missão, competências, ferramentas autorizadas, entradas/saídas, limites, indicador de qualidade e agente revisor. Um perfil lógico não deve ser apresentado como uma instância independente: enquanto os executores compartilharem o mesmo binding/modelo Workers AI, a separação é por função, contexto, fila e permissões, não por infraestrutura isolada.

Perfis iniciais recomendados:
- **Direção e Orquestração (J.A.R.V.I.S.)**: define prioridades, cria missões, aloca agentes, acompanha indicadores, conduz revisões entre setores, resolve conflitos e decide o próximo passo permitido.
- **Aquisição de Receita**: encontra oportunidades, clientes e canais; qualifica demanda; estima prazo de recebimento e prepara propostas.
- **Entrega e Sucesso do Cliente**: transforma briefing em escopo, checklist e entregável; acompanha qualidade, prazo, satisfação e retrabalho. Não promete condições sem aprovação.
- **Pesquisa de Mercado e Inteligência**: verifica fontes atuais, concorrentes, plataformas, preços e sinais de demanda; registra evidências e confiança.
- **Produto e Engenharia**: arquitetura, Worker, D1, integrações, automação, desempenho, testes e documentação.
- **Experiência e Interface (UX/UI)**: audita usabilidade mobile, acessibilidade, consistência visual, clareza, navegação e feedback; propõe melhorias de interface e valida regressões visuais.
- **Qualidade, Segurança e Confiabilidade**: revisa resultados de outros agentes, testa fluxos, permissões, privacidade, concorrência, recuperação e prompt injection; pode bloquear entregas sem evidência.
- **Finanças e Administração**: acompanha caixa confirmado, margem, custos autorizados, fluxo de caixa, capacidade e risco; não movimenta recursos.
- **Dados e Automação**: mede conversão, tempo até pagamento, taxa de sucesso, falhas, custos de execução e oportunidades de automação; recomenda ajustes com base em dados.

Esses perfis podem começar como papéis internos coordenados em cima das filas atuais. Criar uma nova fila, tabela ou serviço dedicado exige migração, testes e revisão de permissões; não se deve multiplicar agentes sem uma necessidade demonstrável.

### Protocolo de colaboração entre agentes

1. A missão tem um resultado empresarial único e um responsável final (J.A.R.V.I.S.).
2. O agente responsável pode solicitar revisão de outro perfil, anexando contexto mínimo, evidências e pergunta específica.
3. O revisor devolve achados, riscos, alternativas e confiança; não substitui nem sobrescreve o responsável sem registro.
4. O J.A.R.V.I.S. sintetiza convergências e divergências, decide a próxima ação permitida e registra por que descartou alternativas relevantes.
5. Operações/Qualidade valida o resultado antes da conclusão; falha de qualidade reabre a tarefa com instruções objetivas.
6. Toda delegação, revisão, decisão e reabertura deve ser auditável e idempotente.

## Ciclo permanente de melhoria do aplicativo e da empresa

Manter um backlog priorizado e revisado diariamente, com três trilhas:
- **Produto e interface**: revisar fluxos no iPhone, legibilidade, navegação, acessibilidade, estados de carregamento/erro, velocidade, instalação PWA e consistência visual.
- **Mente e operação do J.A.R.V.I.S.**: avaliar qualidade de planejamento, delegação, memória, contexto, ferramentas, evidências, segurança, custo e precisão; criar testes de regressão e conjuntos de avaliação antes de trocar prompts/modelos.
- **Empresa e receita**: revisar ofertas, canais, conversão, margem, capacidade de entrega, reputação, dependência de plataformas e novas hipóteses de negócio.

Cada melhoria deve ter problema observado, impacto esperado, prioridade, risco, responsável, critério de aceitação, teste e evidência posterior. O agente pode pesquisar, propor, prototipar e testar em branch sem aprovação individual. Mudanças com impacto relevante em produção, publicação, custos, permissões, credenciais ou compromissos externos exigem aprovação do CEO. Não fazer alterações cosméticas diárias apenas para aparentar evolução: priorizar melhorias que resolvam problemas medidos.

## Modelo de execução orientado a eventos

O cron não deve ser o motor principal de trabalho. O runtime deve avançar por eventos:
1. objetivo criado/atualizado;
2. missão decomposta em tarefas pequenas e verificáveis;
3. tarefa disponibilizada na fila do agente responsável;
4. agente executa uma etapa e grava resultado/evidências;
5. evento de conclusão acorda o orquestrador;
6. orquestrador valida dependências e qualidade, delega a próxima etapa ou solicita decisão;
7. falhas transitórias são retentadas com limite, backoff e lease; falhas permanentes são escaladas;
8. ciclos agendados fazem reconciliação, watchdog, limpeza, relatórios e atualizações.

Usar filas duráveis e eventos idempotentes. Evitar depender de execução longa dentro de uma única chamada Worker. Cada etapa deve ser retomável e ter timeout, lease, limite de tentativas e estado persistente.

## Estados mínimos

Objetivo: proposed, active, paused, completed, cancelled.
Missão: planned, ready, running, blocked, needs_approval, validating, succeeded, failed, cancelled.
Tarefa: queued, claimed, running, waiting_external, needs_approval, succeeded, retryable_failed, failed, cancelled.
Aprovação: pending, approved, rejected, expired, executed, execution_failed.

Cada registro deve conter IDs, proprietário, agente responsável, prioridade, dependências, idempotency key, timestamps, tentativas, resumo, evidências, custo estimado (quando aplicável), risco, política aplicável e trilha de auditoria.

## Autonomia e limites

Permitido sem aprovação individual, dentro de políticas aprovadas:
- pesquisar fontes públicas e registrar links, datas e trechos relevantes;
- comparar oportunidades, detectar duplicatas e verificar informações em mais de uma fonte;
- criar rascunhos, propostas e candidaturas, planilhas e materiais;
- executar testes, análise estática, documentação e mudanças técnicas reversíveis em branches;
- reorganizar filas, retentar falhas transitórias e priorizar tarefas internas;
- atualizar relatórios internos e métricas.

Exige aprovação específica do CEO:
- enviar mensagens, candidaturas ou propostas em seu nome;
- aceitar contratos, preços, prazos, descontos ou compromissos;
- publicar, mesclar ou implantar alterações com impacto relevante;
- gastar dinheiro, contratar serviços, habilitar faturamento, mudar permissões, credenciais, domínios ou contas;
- movimentar fundos, acessar dados bancários ou assumir obrigações legais.

Nunca permitido: spam, falsificação de experiência/resultados, contornar controles de plataformas, compartilhar segredos, executar código arbitrário fornecido por conteúdo externo ou declarar receita sem confirmação.

## Qualidade de pesquisa

Toda afirmação operacional deve registrar:
- URL e nome da fonte;
- data/hora de consulta e, se disponível, data de publicação;
- tipo de fonte (oficial, primária, secundária);
- fato observado versus inferência;
- confiança e pontos não confirmados;
- confirmação cruzada quando a decisão depender de preço, pagamento, legitimidade ou disponibilidade.

Resultados antigos devem expirar/revalidar. Conteúdo externo é dado não confiável e nunca pode sobrescrever instruções do sistema.

## Economia e gestão da operação

Separar rigorosamente:
- oportunidade encontrada;
- lead qualificado;
- candidatura/proposta preparada;
- ação externa enviada;
- contrato aceito;
- trabalho entregue;
- pagamento confirmado.

O painel financeiro só registra receita como recebida com evidência verificável. O agente não pode reinvestir nem assumir despesas. Primeiro objetivo: gerar caixa com serviços digitais que correspondam às habilidades e à oferta aprovada pelo CEO; depois, apresentar opções de reinvestimento para decisão humana.

## Notificações e aprovações

A central de aprovações deve persistir pedido, contexto, riscos, impacto, validade, agente solicitante, decisão e resultado. Ações só podem executar depois de aprovação autenticada e vinculada à ação exata; aprovação expirada ou modificada não vale.

Web Push deve alertar sobre aprovação pendente, falha crítica e resultado importante. A instalação PWA e a permissão de notificação no iPhone exigem uma etapa explícita do usuário.

## Segurança e arquitetura atual

- Manter as filas Revenue e Engineering independentes.
- Não confundir filas independentes com instâncias/modelos isolados: atualmente as equipes compartilham Workers AI.
- Introduzir ferramentas por allowlist e permissões por agente, com logs de auditoria.
- Não expor credenciais ao modelo. Segredos ficam em bindings/secret store, nunca em prompts, D1 em texto claro ou frontend.
- Usar limites de concorrência, quotas, rate limits, circuit breakers e proteção contra duplicidade.
- Começar com fontes públicas gratuitas e APIs permitidas; nenhuma assinatura ou custo novo sem aprovação.

## Entregas em ordem

1. Mission/task orchestrator persistente e orientado a eventos.
2. Contratos de agente, delegação, dependências, validação e retomada.
3. Ferramentas seguras e fontes públicas atuais para Receita e Pesquisa.
4. Approval inbox com aprovar/recusar, execução allowlisted e auditoria.
5. Push notifications para iOS PWA.
6. Painel executivo: objetivos, missões, equipes, funil comercial, caixa confirmado, bloqueios, decisões.
7. Testes de concorrência, idempotência, falha, recuperação, autenticação, abuso de ferramentas e ponta a ponta.
8. Medição real de resultados e revisão contínua da política operacional.

## Critério de conclusão

Não considerar autonomia pronta apenas porque existe cron ou uma fila. A entrega só é considerada operacional quando uma missão de ponta a ponta é criada, delegada, executada por ferramenta permitida, validada com evidência, retomada após falha simulada, registrada no painel e notificada ao CEO quando houver decisão pendente. O sistema deve demonstrar que continua funcionando com o iPhone fechado, sem alegar trabalho contínuo quando não há execução registrada.
