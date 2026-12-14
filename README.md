# PowerGun

Jogo de artilharia por turnos, estilo Gunbound e Worms. Roda no navegador, inclusive no celular.

- **Single Player** contra a IA: 6 veículos, 5 mapas, terreno destrutível.
- **Multiplayer online** (v1.1.0): salas por código, 1x1, 2x2 e 3x3, times escolhidos ou sorteados,
  espectadores e tempo de turno de até 30 s.

## Estrutura

| Arquivo | Para que serve |
|---|---|
| `public/index.html` | O jogo (Single Player e a tela de partida). |
| `public/mp.js` | Multiplayer: salas, aprovação, times, espectador, sincronização. |
| `public/firebase-config.js` | Configuração do Firebase (preencher uma vez). |
| `database.rules.json` | Regras de segurança do Realtime Database (colar no console do Firebase). |
| `.github/workflows/pages.yml` | Publica a pasta `public/` no GitHub Pages a cada envio para a `main`. |
| `FIREBASE.md` | Passo a passo para configurar tudo pelo celular. |

## Como funciona o multiplayer

- Todos rodam o jogo completo no próprio aparelho, com o mesmo mapa (semente compartilhada).
- O jogador da vez envia posição e mira (10 vezes por segundo), o tiro e o resultado.
- No fim de cada turno ele envia um "retrato" do estado (posições, vida, vento) e todos se alinham.
- Espectadores recebem tudo, mas não têm controle algum. Quem entra no meio da partida reconstrói o estado pelo histórico.
- Se alguém fica sem conexão por cerca de 15 s, o veículo é eliminado. Se o jogador da vez trava, o turno é pulado.

## Publicar e atualizar

1. Configure o Firebase e o GitHub Pages seguindo o `FIREBASE.md` (uma vez).
2. Para atualizar: altere os arquivos e envie para a `main`. O GitHub Pages publica sozinho em cerca de 1 minuto.
3. Para testar antes: crie uma ramificação, altere, teste abrindo `public/index.html?mock=1` em duas abas
   (`npm run dev` abre um servidor local) e só depois una na `main`.
4. Para voltar atrás: reverta o commit na `main` (ou use **Actions → rodar de novo** numa versão anterior).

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
