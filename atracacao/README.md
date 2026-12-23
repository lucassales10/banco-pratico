# Atracação no slip

Simulador de atracação do **Posidonia Panther** nos slips do B-Port, no Terminal 2 do Porto do Açu. Roda no celular, em 3D, e funciona offline.

**Abrir:** https://lucassales10.github.io/banco-pratico/atracacao/

É um treino de raciocínio. Não substitui simulador certificado nem os parâmetros operacionais em vigor do porto.

## Usar

- **Manobras**: seis, da entrada alinhada sem vento ao limite do porto, falha de propulsor e manobra livre.
- **Ver demonstração**: o simulador atraca sozinho com orientação passo a passo. Dá para assumir o comando no meio.
- **Comando**: joystick com rumo automático, ou manual (dois azimutais, thruster de proa e retrátil).
- **Vista**: passadiço, asas, drone e planta com folgas e posição prevista em 30 e 60 s. Arraste a vista para olhar em volta.
- **Medidas do slip**: rumo, largura, comprimento, píer e bacia são ajustáveis.

## De onde vêm os números

| Dado | Origem |
|---|---|
| Dimensões, calado, porte bruto, potências, velocidade | Ficha do navio |
| Slips com 25,2 m de largura e um com 38,4 m | Anúncio do B-Port (2014), pode diferir do construído |
| LOA 100 m, boca 20 m, calado 6,3 m (slips 1 a 4), 7,2 m (5) e 7,6 m (6 a 9) | Parâmetros Operacionais do Porto do Açu, versão de 2023 |
| Vento de 20 nós, rajada de 25 nós, corrente de 0,8 nó | Mesmo documento, limites de PSV/PLSV; confirmar se valem para os slips |
| Empuxos, tempos de resposta, deslocamento, arrasto | Estimativa, em `navio.js` e `fisica.js` |
| Rumo e comprimento do slip, píer, bacia, cobertura, profundidade | Suposição, em `cenario.js` |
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
