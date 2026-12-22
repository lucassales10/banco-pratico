/* Buraco — lições. Cartas escritas como '6C': P paus, O ouros, E espadas, C copas; ' no fim = segundo baralho.
   Passos: ler (explicação), pergunta (uma certa), montar (escolher na mão), descarte (uma carta).
   figs: {c, leg} mostra cartas soltas; com jogo:true mostra como jogo na mesa. */
const LICOES = [
  { id: 'mesa', nome: 'O objetivo e a mesa', sub: 'Canastra, monte, lixo e morto', passos: [
    { t: 'ler', h: 'Ganha quem faz mais pontos', p: ['Os pontos vêm de baixar sequências na mesa. A sequência que chega a 7 cartas vira canastra, e é a canastra que vale muito.'],
      figs: [{ c: '4C 5C 6C 7C 8C 9C 10C', jogo: true, leg: '7 cartas seguidas de copas: uma canastra' }] },
    { t: 'ler', h: 'O que fica na mesa', p: ['São dois baralhos juntos, 104 cartas. Cada pessoa recebe 11.'],
      lista: [['Monte', 'cartas viradas para baixo, de onde se compra.'], ['Lixo', 'onde cada um descarta. Também dá para comprar dele.'], ['Morto', 'dois montinhos de 11 cartas guardados, um para cada dupla. Você pega o seu quando acaba com as cartas da mão.']] , mesa: true },
    { t: 'pergunta', h: 'O que vira uma canastra?', ops: ['Três cartas do mesmo número', 'Uma sequência de 7 cartas ou mais do mesmo naipe', 'Qualquer grupo de 11 cartas'], certa: 1, porque: 'A canastra é uma sequência do mesmo naipe com pelo menos 7 cartas.' },
  ] },
  { id: 'valor', nome: 'Quanto vale cada carta', sub: 'Pontos na mesa e na mão', passos: [
    { t: 'ler', h: 'Quatro valores para decorar', p: ['Na mesa a carta soma. Se sobrar na sua mão no fim da rodada, ela desconta o mesmo valor.'],
      figs: [{ c: '3P 4O 5E 6C 7P', leg: '3 ao 7: 5 pontos cada' }, { c: '8O 9E 10C JP QO KE', leg: '8 ao K: 10 pontos cada' }, { c: '2C', leg: '2, o curinga: 10 pontos' }, { c: 'AE', leg: 'Ás: 15 pontos' }] },
    { t: 'ler', h: 'Exemplo resolvido', p: ['Quanto valem estas três cartas?', '7♣ vale 5. K♦ vale 10. A♠ vale 15.', '5 + 10 + 15 = 30 pontos.'], figs: [{ c: '7P KO AE' }] },
    { t: 'pergunta', h: 'Quanto valem estas três?', figs: [{ c: '2C 5O 10E' }], ops: ['17 pontos', '25 pontos', '30 pontos'], certa: 1, porque: '2♥ vale 10, 5♦ vale 5 e 10♠ vale 10. 10 + 5 + 10 = 25.' },
  ] },
  { id: 'sequencia', nome: 'A sequência', sub: 'O único jogo que vale', passos: [
    { t: 'ler', h: 'Três ou mais, seguidas, do mesmo naipe', p: ['Para baixar um jogo novo você precisa de no mínimo 3 cartas.'], figs: [{ c: '5C 6C 7C', jogo: true, leg: 'Vale' }, { c: '5C 6C 7E', leg: 'Não vale: o 7 é de espadas' }, { c: '9C 9E 9O', leg: 'Não vale: trinca, três cartas do mesmo número' }] },
    { t: 'montar', h: 'Sua vez: baixe uma sequência', p: ['Toque em 3 cartas da mão e confira.'], mao: '7O 5C KE 7P 6C 7C', resposta: '5C 6C 7C', porque: '5, 6 e 7 de copas: seguidas e do mesmo naipe.' },
    { t: 'ler', h: 'O ás fica nas pontas', p: ['Ele pode vir antes do 2 ou depois do K. Mas a sequência não dá a volta.'], figs: [{ c: 'AE 2E 3E', jogo: true, leg: 'Vale: ás baixo' }, { c: 'QE KE AE', jogo: true, leg: 'Vale: ás alto' }, { c: 'KE AE 3E', leg: 'Não vale: o ás não liga o K ao 2 nem ao 3' }] },
    { t: 'montar', h: 'Ache a sequência com o ás', p: ['Só há uma nesta mão.'], mao: '3E QE 9O AE 10P KE', resposta: 'QE KE AE', porque: 'Q, K e A de espadas, com o ás no alto.' },
  ] },
  { id: 'curinga', nome: 'O 2 é curinga', sub: 'Ele entra no lugar que falta', passos: [
    { t: 'ler', h: 'O 2 substitui qualquer carta', p: ['Pode ser um 2 de qualquer naipe. Só cabe um curinga em cada jogo.'], figs: [{ c: '5O 2P 7O', jogo: true, leg: 'O 2♣ faz o papel do 6♦' }, { c: '9E 10E 2O', jogo: true, leg: 'Aqui ele faz o papel do J♠' }] },
    { t: 'ler', h: 'No lugar dele, o 2 é carta comum', p: ['O 2 do mesmo naipe, entre o ás e o 3, não conta como curinga. O jogo continua limpo.'], figs: [{ c: 'AE 2E 3E', jogo: true, leg: 'Jogo limpo: o 2♠ está no lugar certo' }] },
    { t: 'montar', h: 'Use o curinga', p: ['Nenhuma sequência sai pronta. Qual delas o curinga completa?'], mao: '4E 8P JC 2O 10P 5C', resposta: '8P 2O 10P', porque: 'Falta o 9♣ entre o 8 e o 10. O 2♦ entra no lugar dele.' },
    { t: 'pergunta', h: 'Este jogo vale?', figs: [{ c: '5C 2P 7C 2E 9C' }], ops: ['Vale', 'Não vale, porque tem dois curingas', 'Não vale, porque curinga de paus não entra em copas'], certa: 1, porque: 'Faltam o 6♥ e o 8♥, e cada jogo aceita só um curinga. O naipe do curinga não importa.' },
  ] },
  { id: 'vez', nome: 'A sua vez', sub: 'Comprar, baixar, descartar', passos: [
    { t: 'ler', h: 'Toda vez tem três momentos', ordem: [['Compre', 'uma carta do monte, ou o lixo.'], ['Baixe', 'jogos novos ou cartas nos jogos da sua dupla. Só se quiser.'], ['Descarte', 'uma carta no lixo. A vez passa.']] },
    { t: 'pergunta', h: 'Você comprou e não tem nada para baixar. E agora?', ops: ['Compra mais uma carta', 'Descarta uma carta e passa a vez', 'Devolve a carta ao monte'], certa: 1, porque: 'Baixar é opcional. Comprar e descartar, não.' },
    { t: 'ler', h: 'Dá para aumentar um jogo da mesa', p: ['Depois de baixado, o jogo é da dupla. Você e seu parceiro juntam cartas nas pontas. Nos jogos dos adversários ninguém mexe.'], figs: [{ c: '6O 7O 8O', jogo: true, leg: 'Aceita o 5♦ ou o 9♦' }] },
    { t: 'montar', h: 'Junte tudo o que encaixa', p: ['Este jogo já está na mesa. Escolha na mão as cartas que entram nele.'], base: '6O 7O 8O', mao: 'KC 9O 3P 5O 9C', resposta: '9O 5O', todas: true, porque: 'O 5♦ entra antes do 6 e o 9♦ depois do 8. O 9♥ é de outro naipe.' },
  ] },
  { id: 'canastra', nome: 'Canastra limpa e suja', sub: '200 ou 100 pontos', passos: [
    { t: 'ler', h: 'Limpa vale o dobro', p: ['Limpa é a canastra sem curinga. Com curinga, ela é suja.'], figs: [{ c: '4C 5C 6C 7C 8C 9C 10C', jogo: true, leg: 'Limpa: 200 pontos' }, { c: '3E 4E 5E 2P 7E 8E 9E', jogo: true, leg: 'Suja: 100 pontos' }], fim: 'Raras, mas existem: 13 cartas limpas valem 500, e de ás a ás, limpa, vale 1.000.' },
    { t: 'pergunta', h: 'Que canastra é esta?', figs: [{ c: 'AO 2O 3O 4O 5O 6O 7O' }], ops: ['Limpa, 200 pontos', 'Suja, 100 pontos', 'Ainda não é canastra'], certa: 0, porque: 'São 7 cartas, e o 2♦ está no lugar dele, entre o ás e o 3. Não conta como curinga.' },
    { t: 'montar', h: 'Feche uma canastra limpa', p: ['Falta só uma carta. Escolha qual entra sem sujar.'], base: '4P 5P 6P 7P 8P 9P', mao: '2C 10C JO 10P KE', resposta: '10P', limpa: true, porque: 'O 10♣ fecha 7 cartas sem curinga: 200 pontos. O 2♥ também fecharia, mas a canastra sairia suja.' },
  ] },
  { id: 'lixo', nome: 'Quando levar o lixo', sub: 'Lixo aberto e fechado', passos: [
    { t: 'ler', h: 'Quem compra do lixo leva a pilha toda', p: ['No lixo aberto você vê todas as cartas e pode levar quando quiser.', 'Vale a pena quando alguma carta serve para você. Carta solta demais atrapalha: o que sobrar na mão desconta no fim.'] },
    { t: 'ler', h: 'Exemplo resolvido', p: ['No lixo estão 3♣, 10♥ e J♥. Na mão você tem 8♥ e 9♥.', 'Levando a pilha, você baixa 8-9-10-J de copas e fica com só uma carta solta, o 3♣. Compensa.'], figs: [{ c: '3P 10C JC', leg: 'Lixo' }, { c: '8C 9C KP 4O', leg: 'Sua mão' }] },
    { t: 'pergunta', h: 'Leva o lixo ou compra do monte?', figs: [{ c: '3P 9O KC 4E QP', leg: 'Lixo' }, { c: '6C 7C 10E JE 5O', leg: 'Sua mão' }], ops: ['Leva o lixo', 'Compra do monte'], certa: 1, porque: 'Nada do lixo combina com a sua mão. Seriam 5 cartas soltas para se livrar depois.' },
    { t: 'ler', h: 'No lixo fechado tem uma condição', p: ['Só a carta de cima aparece. Para levar a pilha, você precisa usar essa carta na hora: num jogo da sua dupla ou com 2 cartas da sua mão.'], figs: [{ c: 'QO', leg: 'Carta de cima' }, { c: '10O JO 5P', leg: 'Com 10♦ e J♦ na mão, você leva' }] },
    { t: 'pergunta', h: 'Lixo fechado: dá para levar?', figs: [{ c: 'KO', leg: 'Carta de cima' }, { c: '10O JO 5P 8E', leg: 'Sua mão, sem jogos na mesa' }], ops: ['Dá: são três de ouros', 'Não dá: falta a Q♦'], certa: 1, porque: '10, J e K não são seguidas. Sem a Q♦ ou um curinga, o K♦ não entra em jogo nenhum.' },
  ] },
  { id: 'morto', nome: 'O morto', sub: 'Mais 11 cartas para a dupla', passos: [
    { t: 'ler', h: 'Acabou a mão, pegou o morto', p: ['Cada dupla tem direito a um morto. Quando um dos dois esvazia a mão, recebe essas 11 cartas novas.'],
      lista: [['Direto', 'você baixou todas as cartas, sem precisar descartar. Pega o morto e continua jogando na mesma vez.'], ['No descarte', 'a última carta foi para o lixo. Você pega o morto e só joga na próxima vez.']] },
    { t: 'pergunta', h: 'Você já comprou e só tem estas três cartas. O que acontece se baixar as três?', figs: [{ c: '7E 8E 9E', leg: 'Sua mão. A dupla ainda não pegou o morto.' }], ops: ['Pega o morto e continua jogando', 'Pega o morto e passa a vez', 'A rodada acaba'], certa: 0, porque: 'A mão acabou sem descarte: é o morto direto. Você ainda baixa o que der e descarta.' },
    { t: 'pergunta', h: 'E se a rodada acabar sem a sua dupla pegar o morto?', ops: ['Nada muda', 'A dupla perde 100 pontos', 'A dupla ganha as cartas do morto'], certa: 1, porque: 'São 100 pontos a menos. Por isso, no começo, vale esvaziar logo a mão de um dos dois.' },
  ] },
  { id: 'bater', nome: 'Bater', sub: 'Como a rodada acaba', passos: [
    { t: 'ler', h: 'Para bater, você precisa de três coisas', ordem: [['Morto', 'a dupla já pegou o dela.'], ['Canastra limpa', 'pelo menos uma na mesa.'], ['Mão vazia', 'você usou a última carta, baixando ou descartando.']], fim: 'Quem bate ganha 100 pontos e a rodada acaba para todos.' },
    { t: 'pergunta', h: 'Falta só o K♣ na sua mão. Dá para descartar e bater?', figs: [{ c: '4O 5O 6O 2P 8O 9O 10O', jogo: true, leg: 'Única canastra da dupla, que já pegou o morto' }, { c: 'KP', leg: 'Sua mão' }], ops: ['Dá: tem canastra e o morto já foi', 'Não dá: a canastra é suja'], certa: 1, porque: 'Tem curinga no lugar do 7♦. Sem uma canastra limpa ninguém bate.' },
    { t: 'pergunta', h: 'Você pode bater agora, mas sua parceira está com 9 cartas na mão. O que pesa contra?', ops: ['As cartas dela descontam pontos da dupla', 'Ela perde a vez', 'O lixo vai para os adversários'], certa: 0, porque: 'As cartas que sobram descontam de cada lado. Às vezes compensa esperar uma volta para ela baixar mais.' },
  ] },
  { id: 'descarte', nome: 'O que jogar fora', sub: 'Não dê cartas de presente', passos: [
    { t: 'ler', h: 'Antes de descartar, olhe a mesa', ordem: [['Serve para eles?', 'não jogue carta que encaixa num jogo dos adversários.'], ['Serve para mim?', 'guarde as que têm vizinha do mesmo naipe.'], ['É curinga?', 'fique com ele.']], fim: 'Sobrou carta solta? É ela que vai.' },
    { t: 'descarte', h: 'Qual carta você descarta?', deles: '5C 6C 7C 8C', mao: '9C JP QP 2O 4E', certa: '4E', porque: 'O 4♠ está solto e não serve a eles.', erros: { '9C': 'O 9♥ encaixa no jogo deles, depois do 8.', JP: 'O J♣ é vizinho da Q♣. Falta uma carta para virar jogo.', QP: 'A Q♣ é vizinha do J♣. Falta uma carta para virar jogo.', '2O': 'O 2♦ é curinga. Guarde para completar um jogo.' } },
    { t: 'descarte', h: 'Mais uma: e agora?', deles: '8E 9E 10E', nosso: '3O 4O 5O', mao: '7O JE 8C 9C KP', certa: 'KP', porque: 'O K♣ não tem vizinha na mão nem nos jogos da mesa.', erros: { '7O': 'Com o 6♦, esse 7♦ entra no jogo da sua dupla.', JE: 'O J♠ encaixa no jogo deles, depois do 10.', '8C': 'O 8♥ é vizinho do 9♥.', '9C': 'O 9♥ é vizinho do 8♥.' } },
  ] },
  { id: 'contar', nome: 'Contar os pontos', sub: 'Uma rodada resolvida', passos: [
    { t: 'ler', h: 'Exemplo resolvido: nossa dupla', p: ['Nós batemos e já tínhamos pegado o morto.'], figs: [{ c: '4C 5C 6C 7C 8C 9C 10C', jogo: true, leg: 'Canastra limpa' }, { c: 'QE KE AE', jogo: true, leg: 'Sequência comum' }],
      conta: [['Cartas da canastra: 4 × 5 + 3 × 10', 50], ['Canastra limpa', 200], ['Q, K e A: 10 + 10 + 15', 35], ['Batida', 100]] },
    { t: 'pergunta', h: 'Agora a dupla deles', p: ['Eles pegaram o morto e não bateram. Quantos pontos fizeram?'], figs: [{ c: '3P 4P 5P 2O 7P 8P 9P', jogo: true, leg: 'Na mesa' }, { c: 'KC 6E', leg: 'Sobrou na mão' }], ops: ['115 pontos', '135 pontos', '165 pontos'], certa: 1, porque: 'Cartas na mesa: 50. Canastra suja: 100. Na mão: 10 + 5 = 15 a menos. 50 + 100 − 15 = 135.' },
    { t: 'pergunta', h: 'E se eles não tivessem pegado o morto?', ops: ['35 pontos', '135 pontos', '0 ponto'], certa: 0, porque: '135 − 100 = 35.' },
  ] },
];
if (typeof module !== 'undefined') module.exports = LICOES;
