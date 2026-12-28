# J.A.R.V.I.S. Mobile

Primeira versão pública da interface móvel do projeto J.A.R.V.I.S.

## Recursos desta versão
- Interface responsiva para iPhone e outros dispositivos.
- Terminal local de conversa com comandos demonstrativos.
- Síntese de voz do navegador, quando disponível.
- Reconhecimento de fala iniciado pelo usuário, quando suportado.
- Notas salvas no armazenamento local do navegador.
- Estrutura PWA e cache básico para uso offline após o primeiro carregamento.

## Limitações
Esta versão ainda **não** possui modelo de IA conectado, backend, sincronização de memória entre dispositivos, ativação contínua por palavra-chave ou execução de ações externas. Os comandos são locais e demonstrativos. Não insira segredos ou credenciais neste repositório público.

## Publicação no GitHub Pages
Acesse **Settings → Pages → Deploy from a branch → main → /(root)** e salve.

## Publicação do Worker na Cloudflare
O arquivo `wrangler.jsonc` configura o ponto de entrada em `cloudflare/worker.js`. Um novo commit na branch `main` pode iniciar a compilação/publicação automática, conforme a integração de Builds configurada no painel da Cloudflare.
