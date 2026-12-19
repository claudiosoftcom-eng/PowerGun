# Histórico de versões

## 1.2.0 – Contas e administração
- Login com Google ou e-mail e senha, e cadastro de novos usuários (Multiplayer).
- Novos cadastros ficam pendentes até o administrador aceitar.
- Menu 🛠 Administração (claudio.softcom@gmail.com): abas Pendentes, Aprovados e Bloqueados, com Aceitar, Bloquear e Desbloquear em tempo real.
- Bloqueio vale na hora, até no meio de uma sala. Aprovação libera a tela do usuário automaticamente.
- Regras do banco atualizadas: só contas aprovadas acessam salas; só o administrador (e-mail confirmado) altera status.
- Recuperação de senha por e-mail. O Single Player continua livre.
- Atenção: é preciso ativar Google e E-mail/senha no Firebase e republicar `database.rules.json` (veja FIREBASE.md).

## 1.1.1 – Correções
- Veículo que cai na água agora explode e a partida termina com o cartaz de vitória (antes o jogo ficava parado).
- O veículo derrotado explode mais rápido depois do tiro final (cerca de 1,5 s em vez de 5 s).

## 1.1.0 – Multiplayer online
- Salas por código, lista de salas abertas e convite por link (`?sala=CODIGO`).
- O criador aceita ou recusa quem quer entrar; também pode remover jogadores.
- Formatos 1x1, 2x2 e 3x3. Times escolhidos pelo criador ou sorteados.
- Espectadores: assistem à partida sem nenhum controle (inclusive entrando no meio dela).
- Tempo de cada turno ajustável (10, 15, 20 ou 30 s). Passou o tempo, a vez é perdida.
- Quem fica sem conexão por cerca de 15 s é eliminado da partida.
- Mapa e vento iguais para todos (semente compartilhada) e estado reajustado a cada turno.
- Painel de jogadores por time, nome sobre cada veículo e cronômetro na tela.
- Publicação gratuita: GitHub Pages (jogo) + Firebase Realtime Database (salas).

## 1.0.0
- Primeira versão: modo Single Player contra a IA.
- 6 veículos com cores personalizáveis, 5 mapas (Floresta, Cidade, Neve, Cavernas, Oceano).
- Terreno destrutível, vento, sons, tela de vitória.
