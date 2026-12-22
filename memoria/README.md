# Adriça

Jogo da memória com as bandeiras do Código Internacional de Sinais. Funciona offline e guarda os recordes no próprio aparelho.

**Abrir:** https://lucassales10.github.io/banco-pratico/memoria/

## Instalar no iPhone

1. Abra o link acima no **Safari**.
2. Toque em **Compartilhar → Adicionar à Tela de Início**.
3. Abra pelo ícone. Depois da primeira abertura, funciona sem internet.

## Jogos

- **Pares**: vire duas cartas por vez e ache os pares. O par pode ser de bandeiras iguais, bandeira e letra ou bandeira e significado, com 6, 9 ou 12 pares. O recorde é o menor número de tentativas; no empate, o menor tempo.
- **Içada**: as bandeiras sobem uma de cada vez e você repete a sequência, na ordem ou de trás para a frente. Começa com 3 e ganha uma a cada acerto. São três chances.
- **Carta**: as boias aparecem e somem; marque onde estavam. A carta cresce de 4 × 4 até 6 × 6. Do nível 5 em diante há duas cores, e a cor pedida só aparece depois.
- **Bandeiras**: as 26, com nome e significado.

Os significados são um resumo para estudo, não a redação oficial. A letra R não tem significado isolado e fica fora do par "bandeira e significado".

## Desenvolver

- `logica.js` tem as regras, sem tela. Testes: `node --test memoria/testes/logica.test.js`.
- `app.js` tem as telas e `app.css`, os estilos.
- Para publicar uma versão, aumente o número em `sw.js` (`V`) e em `app.js` (`VERSAO`).
- Os apps dividem o mesmo endereço: os caches daqui começam com `ad-`. Cada app apaga só os seus.
