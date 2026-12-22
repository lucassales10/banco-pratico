# Notícias

Manchetes por assunto num lugar só: Brasil, mundo, economia, ações, fundos imobiliários, tecnologia, esportes, marítimo, eventos, séries, filmes e fofocas. A matéria abre no site do veículo.

**Abrir:** https://lucassales10.github.io/banco-pratico/noticias/

## Instalar no iPhone

1. Abra o link acima no **Safari**.
2. Toque em **Compartilhar → Adicionar à Tela de Início**.

Sem internet, o app mostra as últimas manchetes recebidas.

## Usar

- **Notícias**: as mais recentes de cada assunto, ou um assunto inteiro. A busca vale para título, resumo e veículo.
- **Salvas**: o que você marcou para ler depois. Fica só neste aparelho.
- **Ajustes**: ligar e desligar assuntos, aparência e fontes que não responderam.

## De onde vêm as manchetes

Um robô do GitHub (`.github/workflows/noticias.yml`) lê os RSS de `fontes.json` cerca de uma vez por hora e grava `noticias.json` no ramo `noticias-dados`, que o app lê. O ramo tem sempre um commit só. O robô roda a partir do `main`; para rodar na hora: **Actions → Notícias → Run workflow**.

O GitHub desliga robôs agendados depois de 60 dias sem atividade no repositório. Se as manchetes pararem, ligue de novo na mesma tela.

Para mudar assuntos ou fontes, edite `fontes.json`. `geral` marca o assunto que cede as notícias repetidas aos outros (quanto maior o número, mais cede); `dias` muda o prazo de validade (padrão: 3); `destaque` põe na frente o que combina com a busca (em Eventos, a cidade); `filtro`, numa fonte, só deixa passar os títulos que combinam com a expressão. Do Google Notícias só entram os veículos da lista `confiaveis`.

## Desenvolver

- `coletar.mjs` faz a coleta, `logica.js` tem as regras do app e `app.js`, as telas. Testes: `node --test noticias/testes/noticias.test.mjs`.
- Para publicar uma versão, aumente o número em `sw.js` (`V`) e em `app.js` (`VERSAO`). Os caches daqui começam com `nt-`.
