# Buraco

Ensina a jogar buraco: 11 lições curtas, com exemplos resolvidos e exercícios, e uma mesa para jogar contra o computador com dicas e avisos.

**Abrir:** https://lucassales10.github.io/banco-pratico/buraco/ (depois que estiver no `main`)

## Instalar no iPhone

1. Abra o link acima no **Safari**.
2. Toque em **Compartilhar → Adicionar à Tela de Início**.

Funciona sem internet. O progresso e a partida em andamento ficam só no aparelho.

## Usar

- **Aprender**: uma lição por assunto, da sequência à contagem de pontos.
- **Jogar**: um contra um ou em duplas, lixo aberto ou fechado, uma rodada ou até 1.000/2.000 pontos. A Dona Zuzu mostra onde a carta encaixa e avisa antes de um descarte ruim; **Dica** sugere a jogada e diz o motivo.
- **Regras**: tabela de pontos e o que costuma mudar de mesa para mesa.

## Regras adotadas

104 cartas, sem curingão. Só sequência (trinca não vale), um curinga por jogo, batida com morto pego e canastra limpa. Limpa 200, suja 100, 13 cartas 500, de ás a ás 1.000, batida 100, morto não pego −100. Quando o monte acaba, um morto parado vira monte e ninguém é multado.

## Desenvolver

- `logica.js` tem as regras, a contagem e as jogadas do computador; `licoes.js`, o texto e os exercícios; `app.js`, as telas.
- Testes: `node --test buraco/testes/*.test.js`. Conferem as regras, as cartas das lições e simulam 800 rodadas.
- Para publicar uma versão, aumente o número em `sw.js` (`V`) e em `app.js` (`VERSAO`). Os caches daqui começam com `br-`.
