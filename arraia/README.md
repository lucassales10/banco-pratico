# Maré de Luz

Jogo 3D para jogar em pé no iPhone, com um dedo só. Você guia uma arraia de luz pelas ondas: sai no poente, atravessa a noite, a tempestade e a aurora boreal, e tenta chegar ao amanhecer (6.000 m) antes de a luz dela se apagar.

**Abrir:** https://lucassales10.github.io/banco-pratico/arraia/

## Instalar no iPhone

1. Abra o link acima no **Safari**.
2. Toque em **Compartilhar → Adicionar à Tela de Início**.

Instalado, ocupa a tela toda, funciona sem internet, e o anel de luz contorna a Dynamic Island.

## Jogar

- **Arraste para os lados**: desvia e segue a luz.
- **Puxe para baixo**: mergulha. Na descida da onda, isso acelera.
- **Jogue o dedo para cima, ou dê um toque curto**: salta. No ar, vale mais uma batida de asas.
- **Dedo para cima no ar**: plana.
- No computador: setas e barra de espaço; `P` pausa.

O anel no alto é a luz da arraia: cai sempre, sobe com as luzes douradas. Se zerar, há dois segundos para pegar mais uma. As luzes também acendem as asas; com elas cheias começa a **maré de luz**, em que nada machuca e as rochas quebram.

O multiplicador sobe com pouso perfeito (entrar na água acompanhando a descida da onda), anel, canal balizado, água-viva, baleia e passar por cima do navio. Cai com o tempo e zera numa batida. No canal, encarnada por boreste e verde por bombordo, como quem entra do mar (IALA B).

## Desenvolver

- `logica.js`: mar, física, percurso, pontos e missões. `modelos.js`: os objetos 3D, feitos por código. `cena.js`: WebGL2. `som.js`: trilha e efeitos gerados na hora. `jogo.js`: controles e telas.
- Um guia invisível nada à frente com a mesma física do jogador. A luz fica onde ele passou, e os obstáculos, fora da rota dele.
- A tabela `ONDAS` de `logica.js` alimenta a física e o shader do mar. Mude só ali.
- A nitidez se ajusta sozinha para manter perto de 60 quadros por segundo.
- Testes: `node --test arraia/testes/arraia.test.mjs`.
- Para publicar uma versão, aumente o número em `sw.js` (`V`) e em `jogo.js` (`VERSAO`). Os caches daqui começam com `ml-`.
