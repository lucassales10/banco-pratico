# Banco Prático

App de questões de múltipla escolha para a prova de **Praticante de Prático**: revisão espaçada (5 caixas), modo estudo, simulado cronometrado, estatísticas e tema noturno vermelho. Funciona offline e guarda tudo no próprio aparelho.

**Abrir:** https://lucassales10.github.io/banco-pratico/

## Instalar no iPhone

1. Abra o link acima no **Safari**.
2. Toque em **Compartilhar → Adicionar à Tela de Início**.
3. Abra pelo ícone. Depois da primeira abertura, funciona sem internet.

## Usar

- **Banco → Importar questões**: escolha os arquivos `.json` (Drive, iCloud ou "No meu iPhone"). Baralhos do Anki (`.apkg` ou `.colpkg`) entram pelo mesmo botão, como cartões. Se existir `questoes/indice.json`, aparece também o botão **Buscar questões novas**.
- **Hoje**: revisões vencidas + questões novas, contagem para a prova e fase da escala (a bordo/folga) com meta própria.
- **Estudar**: filtros por matéria, fonte, tópico, nível, formato e situação.
- **Cartões**: três subabas — Treinar, Conteúdos (matérias → conteúdos, com treino, mover e renomear) e Meus cartões (importar, estatísticas, excluir). Na importação o app sugere onde guardar (lido do arquivo).
- **Revisão**: caderno de erros, marcadas, acertos no chute, fichas de resumo, glossário português–inglês com cartões e revisão em áudio.
- **Simulado**: número de questões, tempo e nota de corte configuráveis.
- **Estatísticas**: acertos e erros por matéria, onde estão os pontos da prova, certeza × chute, raio-X das pegadinhas, calendário, turnos, formato, nível, tópico.
- Na questão: **Ouvir** (voz do iPhone), **Marcar** e **Estou chutando** (acerto no chute não sobe de caixa). Toque na figura para ampliar.

O formato dos arquivos está em [FORMATO.md](FORMATO.md). Questões de exemplo em `questoes/`.

## Atualizar o app

Altere os arquivos e aumente a versão em `sw.js` (`const V = 'bp-x.y.z'`). O app instalado baixa a nova versão na próxima abertura com internet.

## Outros apps neste repositório

**Minha Rotina**, em [`rotina/`](rotina/README.md): hábitos, tarefas e contas, com ícone e dados próprios.

**Notícias**, em [`noticias/`](noticias/README.md): manchetes por assunto, atualizadas de hora em hora.

**Maré de Luz**, em [`arraia/`](arraia/README.md): jogo 3D para iPhone, em que uma arraia de luz atravessa a noite surfando ondas.
