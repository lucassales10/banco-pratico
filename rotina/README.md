# Minha Rotina

App para organizar a rotina: hábitos, tarefas e contas num lugar só, com rotinas separadas a bordo e de folga. Funciona offline e guarda tudo no próprio aparelho.

**Abrir:** https://lucassales10.github.io/banco-pratico/rotina/

## Instalar no iPhone

1. Abra o link acima no **Safari**.
2. Toque em **Compartilhar → Adicionar à Tela de Início**.
3. Abra pelo ícone. Depois da primeira abertura, funciona sem internet.

## Usar

- **Hoje**: tudo do dia por período. Um toque conclui; a anotação é opcional. Toque num dia da semana, no topo, para marcar o que esqueceu.
- **Hábitos**: dias, horário opcional, versão mínima para o dia ruim (mantém a sequência) e, se quiser, acumular o que falhou, com ou sem limite.
- **Tarefas**: prazo, prioridade e detalhes. As atrasadas continuam em Hoje.
- **Contas**: atrasadas, a vencer, sem vencimento fixo e pagas. O valor pode mudar a cada mês.
- **Ajustes**: datas da prova, escala, turnos, lembretes, troca com outra IA, backup e aparência.

## Regras

- A fase segue as datas de embarque. A troca manual vale até a próxima data da escala. O dia do desembarque já é folga.
- Mudar os dias ou a fase de um hábito não altera o histórico.
- Um dia perdido que você recupera depois volta a contar para a sequência; um dispensado, não.
- Lembretes saem por um arquivo de calendário (`.ics`), para os próximos 180 dias. Mudou a rotina, exporte de novo.
- O arquivo para a IA leva as instruções de resposta. As sugestões só entram depois de aprovadas, uma por uma.

## Desenvolver

- `logica.js` tem as regras, sem tela. Testes: `node --test rotina/testes/logica.test.js`.
- `app.js` tem as telas e `app.css`, os estilos.
- Para publicar uma versão, aumente o número em `sw.js` (`V`) e em `app.js` (`VERSAO`).
- Os dois apps dividem o mesmo endereço: os caches daqui começam com `mr-` e os do Banco Prático com `bp-`. Cada um apaga só os seus.
