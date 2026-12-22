# Mensageiro

Um pequeno jogo 3D de entregas em um planetinha. Você é um carteiro e leva três cartas para os moradores.

**Jogue aqui:** https://jasperbuttner.github.io/mensageiro/

Feito com HTML5 e Three.js. Inspirado no jogo *Messenger*, do estúdio Abeto (2025).

## Como jogar

1. Clique em **Começar a ronda**.
2. Fale com **Kaito**, na agência de correios, para receber as cartas.
3. Siga os **marcadores dourados** até as casas de Yuki, Haru e Sora.
4. Aperte **E** perto da porta para entregar.
5. Volte a falar com Kaito no fim.

O planeta é redondo e sem mapa. Use as pistas do mundo para se localizar. Não existe dano nem cronômetro de pressa; o relógio só conta o tempo.

## Controles

| Ação | Computador | Celular |
| --- | --- | --- |
| Andar | W, A, S, D ou setas | Joystick na tela |
| Pular | Espaço | Botão **Pular** |
| Falar e entregar | E ou Enter | Botão **E** |
| Mostrar emoji | Teclas 1, 2, 3 e 4 | Botões de emoji |

Também é possível avançar o diálogo com um clique ou um toque.

## O que tem no jogo

- Um planetinha 3D com cidade, árvores, pedras, nuvens e um pôr do sol.
- Três entregas com pequenas histórias contadas em diálogos.
- Marcadores dourados que mostram o próximo destino.
- Lista de tarefas e relógio na tela.
- Emojis que sobem acima do personagem.
- Sons curtos, gerados no próprio navegador.

## Como foi feito com HTML5 e Three.js

O jogo é um site estático, sem etapa de build e sem instalação. São três arquivos:

```
index.html   estrutura da página, telas e botões
style.css    visual das telas, do HUD e do diálogo
main.js      o mundo 3D e a lógica do jogo
```

Os recursos usados:

- **HTML5 e canvas:** a cena é desenhada em um único `<canvas>` que ocupa a tela toda. A interface (HUD, diálogos, botões) usa elementos comuns de HTML.
- **WebGL e Three.js:** o Three.js monta a cena 3D e desenha com WebGL. Ele carrega por um *import map* direto do CDN, então não há `npm install`.
- **Planeta esférico:** o chão é um icosaedro com vértices deslocados e cores por altura. O jogador fica preso à superfície: a gravidade aponta para o centro do planeta, e um teste de colisão mantém o personagem no raio do planeta.
- **Câmera em terceira pessoa:** a câmera segue o jogador e gira no eixo do planeta. As direções de movimento vêm dos eixos da câmera, então andar sempre parece natural.
- **`requestAnimationFrame`:** o laço principal atualiza física, câmera e animações a cada quadro, com o tempo entre quadros (delta time) para o movimento não depender da taxa de quadros.
- **Web Audio API:** os sons de conversa e de entrega são gerados com osciladores. Não há arquivos de áudio.
- **Canvas 2D:** os emojis viram texturas desenhadas em um canvas pequeno e aparecem como sprites na cena.
- **CSS e `meta viewport`:** o layout funciona em tela cheia e tem controles de toque em celulares.

## Rodar na sua máquina

Abra a pasta e suba um servidor local simples:

```bash
python -m http.server 8000
```

Depois abra `http://localhost:8000`. É preciso internet na primeira carga, porque o Three.js vem de um CDN.

## Estrutura

```
index.html
style.css
main.js
README.md
```

## Créditos

- Jogo original de referência: *Messenger* (abeto, 2025), de Vicente Lucendo e Michael Sungaila.
- Biblioteca 3D: [Three.js](https://threejs.org/).
