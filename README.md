# PowerGun

Jogo de artilharia por turnos, estilo Gunbound e Worms. Roda no navegador, inclusive no celular.

- `public/index.html`: o jogo inteiro (versão 1.0.0, Single Player).
- `public/teste-sala.html`: página só para testar o servidor de salas.
- `src/worker.js`: servidor do multiplayer (Cloudflare Durable Objects). Ainda é um esqueleto, o jogo não usa ele.
- `wrangler.jsonc`: configuração da publicação (produção e staging).

Um único projeto Cloudflare publica o jogo e o servidor juntos.

## 1. Preparar o computador (uma vez)

1. Instale o Node.js (versão LTS): https://nodejs.org
2. Crie contas gratuitas no GitHub e na Cloudflare.
3. Na pasta do projeto:

```
npm install
npx wrangler login
```

## 2. Testar no seu computador

```
npm run dev
```

Abra o endereço mostrado (normalmente http://localhost:8787).

## 3. Publicar no ambiente de teste (staging)

```
npm run deploy:staging
```

O Wrangler mostra um endereço terminado em `workers.dev`, com o nome `powergun-staging`. Esse ambiente tem salas e dados **separados** da produção, então dá para testar à vontade.

Para conferir o servidor: abra `/teste-sala.html` nesse endereço em duas abas, conecte as duas no mesmo código de sala e troque mensagens.

## 4. Publicar para os jogadores (produção)

Depois de testar no staging:

```
npm run deploy
```

O endereço (`powergun.<seu-usuario>.workers.dev`) é o link público do jogo.

Se preferir publicar automaticamente a cada alteração no GitHub, conecte o repositório no painel da Cloudflare (Workers & Pages, criar a partir de um repositório). A ramificação `main` vira produção e as outras ramificações ganham endereços de prévia. Os nomes dos menus podem variar, siga a tela da Cloudflare.

## 5. Como atualizar o jogo

1. Crie uma ramificação (`git checkout -b minha-mudanca`) e edite `public/index.html`.
2. Aumente a versão nos 4 lugares abaixo (todos iguais):
   - texto `V x.y.z` no rodapé da tela inicial em `public/index.html`
   - `VERSION` em `public/teste-sala.html`
   - `GAME_VERSION` em `wrangler.jsonc` (dois lugares: produção e staging)
   - `version` em `package.json`
3. Anote a mudança em `CHANGELOG.md`.
4. `npm run deploy:staging` e teste.
5. Estando tudo certo, una na `main` e rode `npm run deploy`.

Se algo der errado em produção, volte à versão anterior com `npx wrangler rollback` (ou pelo painel da Cloudflare).

## Por que a versão tem que bater

O servidor recusa conexões de jogadores com versão diferente da dele (erro 409). Assim ninguém joga com física ou regras diferentes. Quando o multiplayer estiver pronto, o jogo vai avisar "nova versão disponível, recarregue a página".

## Limites do plano gratuito (conferir no site da Cloudflare, podem mudar)

- Durable Objects no plano gratuito só usam armazenamento SQLite (já configurado).
- 100 mil requisições por dia. Cada 100 mensagens WebSocket recebidas contam como 5 requisições, e as enviadas não contam.
- Ao passar do limite, as operações falham até o reinício diário (00h UTC).

## Próximos passos do multiplayer

1. Mapa e vento a partir de uma semente (seed) compartilhada.
2. Ligar o jogo ao servidor: criar sala por código e entrar.
3. Enviar só ângulo, força e movimento; validar no servidor.
4. Reconexão e pareamento aleatório.
