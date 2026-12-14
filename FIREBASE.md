# Configurar o multiplayer (Firebase) – passo a passo

Tudo é gratuito e dá para fazer pelo celular. Se o painel do Firebase ficar apertado, use a opção
"Versão para computador" do navegador.

Você vai fazer 3 coisas: **(A)** criar o projeto no Firebase, **(B)** ligar o jogo a ele, **(C)** publicar no GitHub Pages.

## A. Criar o projeto no Firebase

1. Abra https://console.firebase.google.com e entre com sua conta Google.
2. **Criar um projeto** → nome `powergun` → pode desligar o Google Analytics → **Criar projeto**.
3. No menu: **Criação** (Build) → **Realtime Database** → **Criar banco de dados**.
   - Local: o mais próximo do Brasil disponível (normalmente `us-central1`).
   - Modo: **Bloqueado** (locked mode).
4. Na aba **Regras** do Realtime Database: apague tudo, cole o conteúdo do arquivo `database.rules.json`
   deste repositório e toque em **Publicar**.
5. **Criação → Authentication → Vamos começar → Método de login → Anônimo → Ativar → Salvar.**
   (O jogador entra sem cadastro; isso permite que as regras diferenciem cada pessoa.)
6. **Engrenagem ⚙ → Configurações do projeto → Geral → Seus apps → ícone `</>` (Web)**:
   apelido `PowerGun`, **não** marque Hosting → **Registrar app**.
   Vai aparecer um bloco `firebaseConfig = { apiKey: ..., authDomain: ..., databaseURL: ..., projectId: ..., appId: ... }`.
   Copie esse bloco.
   - Se não aparecer `databaseURL`, volte ao Realtime Database e copie o endereço que aparece no topo
     (algo como `https://powergun-xxxxx-default-rtdb.firebaseio.com`).

## B. Ligar o jogo ao Firebase

Mande o bloco copiado para o Claude Code com este pedido:

> Cole esta configuração em public/firebase-config.js (substituindo os COLE_AQUI), faça commit na main e envie.
> (cole aqui o firebaseConfig)

Essas chaves **não são segredo** (ficam visíveis em qualquer site que usa Firebase). Quem protege o banco são as regras do passo A4.

## C. Publicar no GitHub Pages (uma vez só)

1. No GitHub, abra o repositório → **Settings → Pages**.
2. Em **Build and deployment → Source**, escolha **GitHub Actions**.
3. Aba **Actions**: confira que "Publicar no GitHub Pages" rodou (bolinha verde). Se não rodou, toque em **Run workflow**.
4. O endereço do jogo é `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/` (aparece em Settings → Pages).
5. Volte ao Firebase: **Authentication → Configurações → Domínios autorizados → Adicionar domínio** e coloque `SEU-USUARIO.github.io`.

Pronto: abra o endereço em dois aparelhos, toque em **Multiplayer**, crie uma sala em um e entre pelo código no outro.

## Recomendado: limitar a chave por site (segurança extra)

Em https://console.cloud.google.com → **APIs e serviços → Credenciais** → chave de API do navegador do projeto →
**Restrições de aplicativos → Sites (referenciadores HTTP)** → adicione `https://SEU-USUARIO.github.io/*`.
Assim a chave só funciona a partir do seu jogo.

## Testar sem Firebase (modo simulado)

Para ver a interface sem configurar nada: abra o jogo com `?mock=1` no endereço, por exemplo
`.../index.html?mock=1`, em **duas abas do mesmo navegador**. As salas funcionam só entre essas abas.

## Limites e cuidados

- O plano gratuito do Firebase (Spark) tem limites de conexões simultâneas, dados armazenados e tráfego por mês.
  Confira os valores atuais em https://firebase.google.com/pricing. Para partidas por turnos entre amigos, costuma sobrar.
- **Segurança básica:** só quem está na sala pode gravar jogadas, e espectadores não gravam nada. Mas cada jogador
  roda o jogo no próprio aparelho, então um jogador mal-intencionado poderia enviar jogadas falsas. Para um jogo casual
  entre amigos isso é aceitável; para competição de verdade seria preciso um servidor que valide as jogadas.
- Salas antigas ficam no banco. De vez em quando apague o nó `rooms` pelo console (Realtime Database → Dados).
- Se o criador da sala sair antes de a partida começar, a sala é fechada. Durante a partida, ela continua sem ele.
