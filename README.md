# Fascinados — versão online

Jogo para os jovens da Igreja Batista Shalon. A TV (telão) comanda a partida. Cada jovem joga pelo próprio celular, lendo o QR Code.

## O que tem aqui

| Arquivo | Para que serve |
|---|---|
| `index.html` | Tela da TV/projetor (o líder abre esta) |
| `jogar.html` | Tela do celular (o QR Code leva para cá) |
| `cartas.json` | Banco de 100 cartas (36 são sorteadas por partida). Edite aqui para trocar perguntas e missões |
| `cartas-natal.json` | Expansão de Natal: 48 cartas (12 sorteadas por partida) |
| `js/natal.js` | Tema de Natal (neve caindo) |
| `js/firebase-config.js` | Onde você cola a configuração do seu Firebase |
| `database.rules.json` | Regras de segurança para colar no Firebase |
| `js/jogo.js` | Regras do jogo (roleta, votação, pontos) |
| `js/view.js` | O que cada tela mostra |
| `js/som.js` | Efeitos sonoros da TV (gerados no navegador, sem arquivos de áudio) |
| `js/tv.js`, `js/celular.js`, `js/net.js` | Ligação entre TV, celulares e Firebase |

## 1. Testar no seu computador (sem Firebase)

Enquanto o `firebase-config.js` estiver com `COLE_AQUI`, o jogo roda no **modo local**. Nesse modo, abas do mesmo navegador conversam entre si.

1. Na pasta do projeto, rode: `python3 -m http.server 8000`.
   - É preciso rodar um servidor, porque abrir o arquivo com duplo clique não funciona.
2. Abra `http://localhost:8000` numa aba. Essa aba é a TV.
3. Abra `http://localhost:8000/jogar.html?sala=XXXX` em 2 ou mais abas, trocando XXXX pelo número da sala que aparece embaixo na TV. Cada aba é um jogador.

## 2. Criar o Firebase (gratuito, uns 10 minutos)

1. Entre em https://console.firebase.google.com e clique em **Adicionar projeto**. Pode desligar o Google Analytics.
2. Vá em **Criação › Authentication › Vamos começar**. Na aba **Método de login**, ative **Anônimo**.
   - Assim cada celular ganha um id anônimo, sem pedir e-mail nem senha.
3. Vá em **Criação › Realtime Database › Criar banco de dados**.
   - Escolha um local qualquer.
   - Comece no **modo bloqueado**.
4. Ainda no Realtime Database, abra a aba **Regras**. Apague o conteúdo, cole o conteúdo de `database.rules.json` e clique em **Publicar**.
5. Vá em **Configurações do projeto** (engrenagem) › **Seus apps** e clique no ícone **Web `</>`**.
   - Registre o app com o nome "Fascinados".
   - O Firebase mostra um bloco `firebaseConfig`. Copie os valores para `js/firebase-config.js`.
   - Confira se veio a linha `databaseURL`. Se não veio, copie a URL que aparece no topo da página do Realtime Database.

Pronto: a barra inferior da TV passa a mostrar **Online (Firebase)**.

## 3. Publicar

**GitHub Pages:**
1. Suba a pasta para um repositório.
2. Vá em **Settings › Pages**, escolha a branch `main` e a pasta `/ (root)`.

**Vercel:** importe o repositório. Não precisa configurar nada, porque é um site estático.

Se o login anônimo der erro depois de publicar, vá em **Authentication › Configurações › Domínios autorizados** e adicione o seu domínio, por exemplo `seuusuario.github.io` ou `fascinados.vercel.app`.

## No dia do culto

1. No computador ligado ao projetor, abra o site e clique em **Tela cheia**.
2. Os jovens leem o QR Code. Pode ser no 4G, não precisa estar no mesmo Wi-Fi.
3. Se a TV recarregar a página, ela volta para a mesma sala e o mesmo placar.
4. **Modo rápido** encurta a roleta para 3 s, a votação para 15 s e os tempos dos desafios para 1/6. Serve para ensaiar.
5. **Nova sala** começa do zero, com outro número.

## Versão 2: novas regras

- **Banco de 100 cartas, 36 por partida.** A cada partida a mesa é montada com 12 perguntas bíblicas e 6 cartas de cada desafio, sorteadas do banco. Cada time joga 18 vezes.
- **Pergunta bíblica:** 45 segundos para responder.
- **Jesus Crazy e Low Profile:** depois que a carta é revelada, o celular do **time rival** mostra as opções **1min30, 2 min ou 3 min**. Vale a primeira escolha do time. A TV mostra a contagem regressiva, e o líder valida no fim.
  - **No Low Profile**, o time rival também pode **criar outro desafio** (até 160 letras) no lugar da carta. Se o desafio criado não for adequado, o líder toca em **Usar o desafio da carta**.
  - Se o time rival demorar, o líder pode escolher o tempo pela TV.
  - **O que se planta se colhe:** o tempo que um time escolhe para o rival volta para ele. No próximo Jesus Crazy ou Low Profile desse time, o tempo é automaticamente o que ele escolheu, e o rival não escolhe. Depois disso volta ao normal, e no desafio seguinte o rival escolhe de novo.
- **Faustão e Influencer** continuam como antes: o líder valida quando a missão acabar.

## Expansão de Natal (temporária)

Na tela inicial da TV, toque em **🎄 Modo Natal** antes de iniciar o jogo. Toque de novo para voltar ao normal.

- Partida curta: 12 cartas sorteadas entre 48 (4 perguntas e 2 de cada desafio). Assim dá para jogar várias vezes com cartas novas.
- Perguntas sobre as profecias do nascimento de Jesus no Antigo Testamento e sobre o nascimento no Novo Testamento.
- Desafios sobre o verdadeiro sentido do Natal.
- A roleta dura 6 segundos.
- **Momento surpresa 🎁:** a cada 2 a 4 cartas (número sorteado), a TV chama um jogador que está online para contar os planos para o próximo ano. Ninguém é chamado duas vezes antes de todos os online terem falado.
- Neve caindo, luzinhas e cores de Natal na TV e nos celulares.

**Para apagar a expansão depois:** apague `cartas-natal.json` e `js/natal.js`, o bloco `NATAL` no fim de `css/style.css` e as linhas marcadas com `NATAL` nos arquivos `js/`.

## Firebase

A versão 2 não precisa de nenhuma mudança no Firebase. As regras de segurança continuam as mesmas. A TV sabe quem está online porque cada celular avisa quando entra, e o próprio Firebase avisa quando a conexão de um celular cai.

## Sons e efeitos

O som sai do computador da TV. Ligue o computador na caixa de som da igreja.

O navegador só libera áudio depois do primeiro clique na página. Clicar em **Iniciar jogo** já resolve. O botão **Som ligado** liga e desliga os efeitos.

| Momento | Efeito |
|---|---|
| Termo de compromisso | Acorde sombrio |
| Cada "Eis-me aqui" | Sininho |
| Cada "Afasta de mim esse cálice" | Buzina |
| Sorteio dos times | Rufar de tambor e prato |
| Roleta | Um clique a cada troca de celular, freando até o sino final |
| Carta revelada | Sopro e acorde |
| Pergunta bíblica | Batidas de coração que aceleram nos 10 s finais e bipes de 5 a 0 |
| +10 pontos | Fanfarra curta e confete na cor do time |
| Errou ou arregou | "Uóóó" |
| Fim de jogo | Fanfarra completa e chuva de confete |

No Android, o celular também vibra quando é sorteado. O iPhone não permite vibrar pelo navegador.

## Regras que o jogo aplica

- As cartas são embaralhadas na mesa a cada partida. Ninguém decora a posição das perguntas.
- A vez alterna entre os times a cada rodada: Vermelho, Azul, Vermelho… O time que começa é sorteado.
  - Como são 37 cartas, um time joga 19 vezes e o outro 18.
- A roleta só passa pelos celulares do time da vez.
- Dentro de cada time, ninguém é sorteado de novo até todos do time terem sido sorteados.
  - Quando a volta recomeça, quem foi o último nunca abre a nova volta.
- Na pergunta bíblica, só o time de quem foi sorteado vota.
  - A votação fecha quando todos do time votam ou quando o tempo acaba.
  - Em caso de empate, vale o voto de quem foi sorteado.
- Os celulares só enviam pedidos. Quem decide pontos, sorteio e tempo é a TV. Ninguém consegue se dar pontos pelo celular.
- Quem chega depois que a partida começou espera a próxima.

## Privacidade

Ficam guardados só o nome e a frase que cada jovem digita, dentro da sala. Não há e-mail, telefone nem foto.

Para limpar, apague o nó `salas` no Realtime Database de tempos em tempos.
