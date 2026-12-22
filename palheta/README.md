# Palheta

Jogo de guitarra para celular: as palhetas descem pelo braço e você toca cada uma no tempo da música. Funciona offline e guarda tudo no próprio aparelho.

**Abrir:** https://lucassales10.github.io/banco-pratico/palheta/

## Instalar

- **iPhone:** abra o link no Safari, toque em **Compartilhar → Adicionar à Tela de Início**.
- **Android:** abra no Chrome, menu **⋮ → Adicionar à tela inicial**.

## Jogar

- Toque na pista quando a palheta chegar ao botão; vale a metade de baixo da tela, com vários dedos.
- Palheta com rastro: segure. Duas juntas: toque as duas.
- Dez acertos seguidos sobem o multiplicador, até ×4. Trechos de palhetas brancas carregam a válvula; da metade para cima, ela dobra os pontos.
- Errar cala a guitarra e esfria a plateia. No Difícil e no Expert, tocar sem nota quebra a sequência.
- **Fone Bluetooth atrasado?** Ajustes → Sincronia → Medir pelo toque.
- No computador: A S D F G, espaço (energia) e Esc (pausa).

## Músicas

- **Repertório:** cinco melodias em domínio público, em arranjo próprio, e duas originais. O som é calculado na hora, sem arquivos de áudio.
- **Do aparelho:** MP3, M4A ou WAV. O jogo acha os ataques da gravação e monta as notas. Nada sai do aparelho.

## Desenvolver

- `musicas.js`: partituras (a escrita está explicada no topo). `sintese.js`: a banda. `logica.js`: mapa de notas, julgamento e leitura de gravações. `app.js` e `app.css`: telas.
- Testes: `node --test palheta/testes/palheta.test.js`.
- Para publicar uma versão, aumente o número em `sw.js` (`V`) e em `app.js` (`VERSAO`). Os caches daqui começam com `pa-`.
