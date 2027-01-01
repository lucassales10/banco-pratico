# Atracação no slip

Simulador de atracação do **Posidonia Panther** nos slips do B-Port, no Terminal 2 do Porto do Açu. Roda no computador e no celular, em 3D, e funciona offline.

**Abrir:** https://lucassales10.github.io/banco-pratico/atracacao/

É um treino de raciocínio. Não substitui simulador certificado nem os parâmetros operacionais em vigor do porto.

## Usar

- **Manobras**: sete. Atracação da entrada alinhada sem vento ao limite do porto, desatracação (sai atracado do fundo do slip e para na bacia), falha de propulsor e manobra livre.
- **Console 3D (computador)**: você senta na cadeira do console de ré, de frente para a popa. O console segue a foto do navio: pedestal cinza, monitor central, manetes em esfera em duas estações, uma por cadeira. Sentado, olhando para a popa, a mão esquerda fica no azimutal BE e a direita no azimutal BB: o do bordo de fora num pedestal ao lado da cadeira, o outro na coluna do console. Nessa coluna o bow thruster é a esfera mais perto da cadeira, quase ao lado; depois vêm o azimutal e o bow azimutal (sem uso). O visor no pé de cada manete dá o número da ordem e uma barra de 0 a 100 com a carga entregue. O monitor central traz a rate of turn; o radar do teto traz vante/ré e o caimento lateral; o instrutor fala (`voz.js`, voz do próprio navegador). Clique e arraste cada uma, ou use o teclado (W S A D, I K J L, setas, X, 0). O bow azimutal retrátil fica de fora porque no Açu não há profundidade para arriá-lo.
- **Painel (celular)**: as mesmas manetes desenhadas embaixo da vista. O joystick com rumo automático é opcional.
- **Instrutor**: liga e desliga no menu, no botão Instrutor ou na tecla H. Ligado, diz o próximo passo e o que fazer com cada manete, mostra as folgas e a posição prevista em 30 e 60 s. Desligado, fica só o que um passadiço tem.
- **Ver demonstração**: o simulador atraca sozinho. Dá para assumir o comando no meio.
- **Vista**: cadeira de BE ou de BB, em pé atrás do console, asas de BB e BE, drone e planta, na estação de ré ou de vante. Arraste para olhar em volta; a roda do mouse aproxima.
- **Condições**: slip, calado, vento, corrente, luz (dia, fim de tarde, noite), som e qualidade da imagem.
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
| Formas do casco, arranjo do convés e do passadiço, console e telas | Aproximação de um PSV desta classe, em `modelo.js` e `passadico.js`. O console de ré segue uma foto do navio, mas as medidas são estimadas e a posição do pedestal de fora e o desenho do visor das manetes, do radar e das telas são suposição |

## Desenvolver

- `navio.js`: dados do navio. `cenario.js`: porto, vento, corrente e manobras.
- `fisica.js`: movimento em 3 graus de liberdade, propulsores e defensas. Não depende da tela.
- `instrutor.js`: medidas, orientação, avaliação e demonstração.
- `materiais.js`: materiais físicos e texturas calculadas ao abrir (nada é baixado). `modelo.js`: navio e passadiço. `passadico.js`: console, manetes e tela de manobra. `cena3d.js`: céu, água com reflexo, porto, câmera. Tudo em three.js.
- `som.js`: som de bordo sintetizado. `voz.js`: fala do instrutor (voz do navegador). `planta.js` e `app.js`: planta e tela.
- Qualidade: `?q=alta`, `?q=media`, `?q=quest` ou `?q=leve` no endereço força um perfil (`PERFIS`, em `materiais.js`).
- Testes: `node --test atracacao/testes/*.test.mjs`. Eles incluem a demonstração atracando em todas as manobras.
- Para publicar uma versão, aumente o número em `sw.js` (`V`) e em `app.js` (`VERSAO`). Os caches daqui começam com `at-`.

### Óculos de VR (Quest)

`vr.js` abre a sessão WebXR no botão **Manobrar em VR** (menu) ou **VR** (barra de cima), que só aparecem se o navegador tiver VR. O óculos precisa do site em https; dentro de uma página embutida o navegador costuma recusar.

- Ao entrar, a posição da sua cabeça vira o ponto do olho na cadeira. O botão **Centrar** refaz isso.
- **Manetes**: leve a mão ou o controle até a esfera (ela acende) e aperte o gatilho, o botão de pegar ou faça a pinça com os dedos. Mover a mão na horizontal aponta e dá potência; soltar deixa a ordem onde está.
- **Prancheta** à sua frente: instrutor, instrumentos e botões (pausar, instrutor, vista, proa/popa, zerar, centrar, sair). Aperta-se encostando a ponta do dedo ou do controle.
- **Controles**: A ou X pausa, B ou Y liga o instrutor, apertar o direcional troca a vista. Direcional direito vira de 30 em 30 graus; o esquerdo ajusta a cadeira.
- Se o óculos não mantiver o ritmo, a sombra do sol é desligada sozinha.
- Testado só no emulador de Quest 3 da Meta (IWER), com controles e com mãos. Falta a prova no aparelho.
