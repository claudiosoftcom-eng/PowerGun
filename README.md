# PowerGun

Jogo de artilharia por turnos, estilo Gunbound e Worms. Roda no navegador, inclusive no celular.

- **Single Player** contra a IA: 6 veículos, 5 mapas, terreno destrutível.
- **Multiplayer online** (v1.2.0, com login Google ou e-mail e senha e aprovação do administrador): salas por código, 1x1, 2x2 e 3x3, times escolhidos ou sorteados,
  espectadores e tempo de turno de até 30 s.

## Estrutura

| Arquivo | Para que serve |
|---|---|
| `public/index.html` | O jogo (Single Player e a tela de partida). |
| `public/mp.js` | Multiplayer: login, administração, salas, aprovação, times, espectador, sincronização. |
| `public/firebase-config.js` | Configuração do Firebase (preencher uma vez). |
| `database.rules.json` | Regras de segurança do Realtime Database (colar no console do Firebase). |
| `.github/workflows/pages.yml` | Publica `public/` no GitHub Pages: a `main` na raiz e a `teste` em `/teste/`. |
| `FIREBASE.md` | Passo a passo para configurar tudo pelo celular. |

## Como funciona o multiplayer

- Todos rodam o jogo completo no próprio aparelho, com o mesmo mapa (semente compartilhada).
- O jogador da vez envia posição e mira (10 vezes por segundo), o tiro e o resultado.
- No fim de cada turno ele envia um "retrato" do estado (posições, vida, vento) e todos se alinham.
- Espectadores recebem tudo, mas não têm controle algum. Quem entra no meio da partida reconstrói o estado pelo histórico.
- Se alguém fica sem conexão por cerca de 15 s, o veículo é eliminado. Se o jogador da vez trava, o turno é pulado.

## Publicar e atualizar

| Ramificação | Endereço | Para quê |
|---|---|---|
| `main` | https://claudiosoftcom-eng.github.io/PowerGun/ | Site público (jogadores). |
| `teste` | https://claudiosoftcom-eng.github.io/PowerGun/teste/ | Versão de teste (rodapé mostra `TESTE · V x.y.z`). |

O GitHub Pages publica sozinho (cerca de 1 minuto) a cada envio para a `main` ou para a `teste`.

1. **Mudar:** faça a alteração na ramificação `teste` (nunca direto na `main`).
2. **Testar:** abra o endereço `/teste/` no celular. Para testar salas sem o Firebase, use `/teste/?mock=1` em duas abas.
   A versão de teste usa o mesmo banco do Firebase que a pública: suba a versão (abaixo) na `teste` para as salas
   de teste não se misturarem com as dos jogadores.
3. **Publicar:** com tudo aprovado, una a `teste` na `main`.
4. **Voltar atrás:** reverta o commit na `main`; o site anterior volta em cerca de 1 minuto.

Se a mudança alterar `database.rules.json`, cole o arquivo novo no console do Firebase
(Realtime Database → Regras → Publicar). Isso não é automático e vale para as duas versões, já que o banco é o mesmo.

## Versão

Jogadores só entram em salas da **mesma versão** (evita regras ou física diferentes). Ao subir de versão, altere os 3 lugares:

- `V x.y.z` no rodapé da tela inicial em `public/index.html`
- `VER` no começo de `public/mp.js`
- `version` em `package.json`

E anote a mudança em `CHANGELOG.md`.

## Próximos passos

- Pareamento aleatório ("jogar agora").
- Validação das jogadas por um servidor (contra trapaça).
- Reconexão ao mesmo lugar após queda de internet.
