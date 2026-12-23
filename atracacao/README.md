# Atracação no slip

Simulador de atracação do **Posidonia Panther** nos slips do B-Port, no Terminal 2 do Porto do Açu. Roda no celular, em 3D, e funciona offline.

**Abrir:** https://lucassales10.github.io/banco-pratico/atracacao/

É um treino de raciocínio. Não substitui simulador certificado nem os parâmetros operacionais em vigor do porto.

## Usar

- **Manobras**: seis, da entrada alinhada sem vento ao limite do porto, falha de propulsor e manobra livre.
- **Ver demonstração**: o simulador atraca sozinho com orientação passo a passo. Dá para assumir o comando no meio.
- **Comando**: manetes separadas, como no navio: azimutal BB, azimutal BE e bow thruster. O bow azimutal retrátil fica de fora porque no Açu não há profundidade para arriá-lo. Cada azimutal tem coroa (direção) e alavanca (0 a 100%). O joystick com rumo automático é opcional.
- **Vista**: passadiço, asas, drone e planta com folgas e posição prevista em 30 e 60 s. Arraste a vista para olhar em volta.
- **Medidas do slip**: rumo, largura, comprimento, píer e bacia são ajustáveis.

## De onde vêm os números

| Dado | Origem |
|---|---|
| Dimensões, calado, porte bruto, potências, velocidade | Ficha do navio |
| LOA 100 m, boca 20 m, calado 6,3 m (slips 1 a 4), 7,2 m (5) e 7,6 m (6 a 9); vento 20 nós, rajada 25 nós, corrente 0,8 nó, onda 1,6 m | Parâmetros Operacionais do Porto do Açu, agosto de 2026, item 6.8 (B-Port) |
| Nove slips a cada 37,7 m, píeres de 12,5 m, proa atracada no rumo 061°, canal de cerca de 265 m, cobertura recuada 8 m, navios nos cais retos | Medido em imagem de satélite (Esri World Imagery), cerca de ±1 m |
| Largura livre de 25,2 m | Anúncio do B-Port (2014), confere com a imagem |
| Comprimento do slip (65 m) | Estimado pela proa dos barcos atracados, supondo cerca de 88 m de LOA |
| Ordem da numeração, altura da cobertura, profundidade (10 m) | Suposição |
| Empuxos, tempos de resposta, deslocamento, arrasto | Estimativa, em `navio.js` e `fisica.js` |
| Critérios de nota | Didáticos, em `instrutor.js` |

## Desenvolver

- `navio.js`: dados do navio. `cenario.js`: porto, vento, corrente e manobras.
- `fisica.js`: movimento em 3 graus de liberdade, propulsores e defensas. Não depende da tela.
- `instrutor.js`: medidas, orientação, avaliação e demonstração.
- `cena3d.js` (three.js), `planta.js` e `app.js`: telas.
- Testes: `node --test atracacao/testes/*.test.mjs`. Eles incluem a demonstração atracando em todas as manobras.
- Para publicar uma versão, aumente o número em `sw.js` (`V`) e em `app.js` (`VERSAO`). Os caches daqui começam com `at-`.

### Caminho para o óculos de VR

A física não conhece a tela e a cena já é three.js, que tem suporte a WebXR no navegador do Quest. Faltam: sessão imersiva em `cena3d.js`, interior do passadiço e comandos pelas mãos ou controles.
