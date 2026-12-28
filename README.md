# J.A.R.V.I.S. Mobile

Assistente pessoal em desenvolvimento, com interface PWA, núcleo de IA no Cloudflare Workers e memória local no dispositivo.

## Recursos implementados
- Interface responsiva para iPhone e outros dispositivos.
- Conversa com o núcleo de IA Cloudflare Workers AI, mediante chave de acesso configurada.
- Histórico de conversa persistido no navegador (até 40 mensagens).
- Fatos pessoais explícitos (nome e projeto) guardados separadamente no armazenamento local e enviados ao núcleo para perguntas simples de recuperação.
- Notas locais salvas no navegador.
- Síntese de voz do navegador, quando disponível.
- Reconhecimento de fala iniciado manualmente pelo usuário, quando suportado.
- Estrutura PWA e cache offline básico após o primeiro carregamento.

## Limitações e segurança
- A memória pessoal atual fica no armazenamento local deste navegador; não é uma memória sincronizada ou persistente no servidor. Apagar os dados do site ou trocar de dispositivo pode removê-la.
- A chave de acesso é mantida no armazenamento local do navegador para este protótipo. Isso é conveniente para uso pessoal, mas não é adequado como autenticação de um serviço multiusuário ou público. Não reutilize senhas importantes.
- O microfone é iniciado pelo usuário; não há palavra de ativação permanente nem execução contínua em segundo plano no iOS.
- O assistente não executa ações externas automaticamente. Ações importantes precisam de autorização explícita.
- O uso do Workers AI está sujeito às cotas e condições do plano Cloudflare.

## Publicação no GitHub Pages
Acesse **Settings → Pages → Deploy from a branch → main → /(root)**.

## Publicação do Worker na Cloudflare
O arquivo `wrangler.jsonc` configura o ponto de entrada em `cloudflare/worker.js`. A integração de Builds da Cloudflare pode publicar o Worker a cada commit na branch `main`.

Configure `JARVIS_ACCESS_KEY` como Secret no ambiente Production do Worker. Nunca coloque essa chave em arquivos versionados do repositório.
