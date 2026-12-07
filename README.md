# Banco Prático

App de questões de múltipla escolha para a prova de **Praticante de Prático**: revisão espaçada (5 caixas), modo estudo, simulado cronometrado, estatísticas e tema noturno vermelho. Funciona offline e guarda tudo no próprio aparelho.

**Abrir:** https://lucassales10.github.io/banco-pratico/

## Instalar no iPhone

1. Abra o link acima no **Safari**.
2. Toque em **Compartilhar → Adicionar à Tela de Início**.
3. Abra pelo ícone. Depois da primeira abertura, funciona sem internet.

## Usar

- **Banco → Importar questões**: escolha os arquivos `.json` (Drive, iCloud ou "No meu iPhone").
- **Hoje**: revisões vencidas + questões novas (meta diária ajustável).
- **Estudar**: filtros por matéria, fonte, tópico, nível, formato e situação.
- **Simulado**: número de questões, tempo e nota de corte configuráveis.
- **Desempenho**: acerto por matéria/fonte/tópico, evolução semanal, as que você mais erra.

O formato dos arquivos está em [FORMATO.md](FORMATO.md). Questões de exemplo em `questoes/`.

## Atualizar o app

Altere os arquivos e aumente a versão em `sw.js` (`const V = 'bp-x.y.z'`). O app instalado baixa a nova versão na próxima abertura com internet.
