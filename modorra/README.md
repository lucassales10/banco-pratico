# Quarto da Modorra

Jogo de terror em primeira pessoa, em português. O quarto da modorra é o turno de serviço da meia-noite às quatro. Você acorda no camarote 12 do cargueiro Santa Iria, com as máquinas paradas, e alguém de capa amarela ainda faz a ronda.

**Abrir:** https://lucassales10.github.io/banco-pratico/modorra/

## Como se joga

1. Ache três fusíveis. O lugar muda a cada partida.
2. Religue a energia no painel da praça de máquinas.
3. Peça socorro na estação rádio.
4. Chegue à baleeira antes das 04:00, quando o navio afunda.

O Vigia anda pelo som e enxerga a lanterna de longe. Correr, girar o dínamo e falar no rádio fazem barulho. Para despistar, quebre a linha de visão e entre num armário; quando ele chegar perto, prenda a respiração. Ser pego não encerra a partida: você acorda de novo no beliche, com o relógio adiantado.

São cinco páginas de diário e três finais. Um deles só aparece para quem lê todas as páginas.

| Ação | Teclado | Celular |
|---|---|---|
| Andar, correr | WASD, Shift | alavanca, empurrando além da borda |
| Agachar | C | Agachar |
| Agir | E | Agir |
| Lanterna, dínamo | F, segurar R | Luz, segurar Dínamo |
| Prender o ar no armário | segurar Espaço | segurar Agir |
| Planta do navio | M | Planta |
| Pausa e ajustes | Esc | II |

A partida é salva no aparelho a cada item. Em "Controles e ajustes" dá para desligar o balanço e os clarões.

## Arquivos

- `logica.js`: planta do navio, colisão, caminhos, visão e o comportamento do Vigia. Não depende de tela.
- `historia.js`: todos os textos.
- `cena.js`: modelos, texturas e filtro de imagem, tudo desenhado por código.
- `som.js`: sons sintetizados, sem arquivos de áudio.
- `app.js`: controles, jogador, sustos e menus.
- `vendor/three.min.js`: Three.js r160 (licença MIT).

Testes: `node --test modorra/testes/*.test.js`

Para publicar uma atualização, aumente a versão em `sw.js` (`V`) e em `app.js` (`VERSAO`).
