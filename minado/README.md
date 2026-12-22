# Fundo Minado

Jogo de minas e labirinto, no estilo dos clássicos de bombas em arena. Um escafandrista abre caminho pelo coral, foge das próprias explosões e desce até o abismo. Funciona offline e guarda o progresso no próprio aparelho.

**Abrir:** https://lucassales10.github.io/banco-pratico/minado/

## Instalar no iPhone

1. Abra o link acima no **Safari**.
2. Toque em **Compartilhar → Adicionar à Tela de Início**.
3. Abra pelo ícone. Depois da primeira abertura, funciona sem internet.

## Jogar

| | Mover | Soltar mina | Pausar |
|---|---|---|---|
| Celular | disco à esquerda | botão à direita | botão no alto |
| Teclado | setas ou W A S D | Espaço ou Enter | P ou Esc |
| Dois jogadores | W A S D / setas | Espaço / Enter | P ou Esc |

- **Aventura**: 10 fases. Elimine os bichos e entre na escotilha, escondida sob um coral, antes que o ar acabe. Na última há um polvo que aguenta cinco explosões. Dá para recomeçar de qualquer fase já alcançada.
- **Batalha**: de 2 a 4 mergulhadores, com robôs em três dificuldades ou um amigo no mesmo teclado. Vence quem ganhar 3 rodadas.

## Regras

- A mina explode em 2,4 s, em cruz. O coral quebra e segura a explosão; a rocha só segura. Uma mina atingida explode junto.
- Prêmios à vista queimam se forem atingidos.
- Ao perder uma vida, você volta ao canto com uma mina, um alcance e uma rapidez a menos, e sem o chute.
- Na batalha, depois de 80 s as rochas fecham a arena até sobrar o miolo, onde passam a cair minas.
- A moreia persegue e quase sempre desvia das minas; o baiacu corre quando vê você na mesma linha; a água-viva atravessa o coral.

## Desenvolver

- `logica.js` tem as regras, sem tela e com semente (a mesma semente dá a mesma partida). Testes: `node --test minado/testes/logica.test.js`.
- `desenho.js` traça as figuras no canvas, `som.js` gera o som, `app.js` tem as telas e os controles.
- Para mudar as fases, edite `FASES` e `PREMIOS` em `logica.js`.
- Para publicar uma versão, aumente o número em `sw.js` (`V`) e em `app.js` (`VERSAO`).
- Os apps dividem o mesmo endereço: os caches daqui começam com `fm-`. Cada app apaga só os seus.
