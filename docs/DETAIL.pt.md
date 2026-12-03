# X (Twitter)

Leia linha do tempo, menções, perfis, tópicos e busca recente do X (Twitter) no DeepSeek Harness e publique respostas ou posts com até quatro imagens usando seu próprio app OAuth 2.0 do X; a API do X cobra por solicitação.

Não é um plugin oficial do X ou DeepSeek.

## Como usar

1. Crie um app em [console.x.com](https://console.x.com) (**Read and write**, **Native App**).
2. Ative **X (Twitter)** no DSH e copie o endereço de callback (`http://127.0.0.1:8787/callback`) exatamente no app do X.
3. Salve o **OAuth 2.0 Client ID**, clique em **Conectar X** e defina o orçamento mensal.
4. Publicações e exclusões sempre exibem pré-visualização e custo estimado antes de enviar.

## Limitações

- **Quantidade e tamanho**: Até 280 caracteres ponderados (CJK/emoji = 2, links = 23), até 4 imagens de 5 MB, sem citações; até 100 itens por chamada.
- **Limites de chamadas**: Limites por 15 minutos do X sem nova tentativa automática; cache local curto (1–10 min).
- **Login e permissões**: Exige conta de desenvolvedor X e Client ID próprio; Callback URI exata com `127.0.0.1` (não `localhost`, sem `/` no final).
- **Atualização dos dados**: Tempo real com cache local; busca e respostas cobrem apenas os últimos 7 dias.
- **Recursos sem suporte**: Posts com citação, vídeo, arquivo completo, notificações de curtidas/reposts/seguidores, feed For You e DMs.
- **Status do serviço**: Preços e limites da API do X podem mudar sem aviso.
- **Custo**: Cobrança por uso no console do X (aprox. 0.005 USD leitura, 0.015 USD post ou 0.200 USD com link, 0.010 USD exclusão).
- **Privacidade e armazenamento**: Tokens no cofre DSH (`X_OAUTH_TOKENS`) ou `tokens.json` (0600); registros em `~/.dsh/dsh-x` sem textos nem tokens.
- **Região e idioma**: Disponível onde o X funciona; interface disponível em 9 idiomas.
- **Rede**: Exige internet e porta local livre (padrão 8787) na mesma máquina.
