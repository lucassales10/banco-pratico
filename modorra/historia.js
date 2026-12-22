// Quarto da Modorra — os textos. Mudar a história é mexer só aqui.
(function (raiz) {
'use strict';
raiz.Historia = {
  abertura: ['Meia-noite. Você acorda no camarote 12.', 'O beliche está encharcado. As máquinas pararam.'],
  metas: {
    fusiveis: n => `Ache os fusíveis para religar a energia (${n}\u00a0de\u00a03)`,
    painel: () => 'Leve os fusíveis ao painel da praça de máquinas',
    radio: () => 'Peça socorro na estação rádio, a bombordo',
    baleeira: () => 'Fuja para a baleeira, a boreste'
  },
  paginas: [
    { onde: 'Refeitório, 9 de março de 1987', txt: 'Onze a bordo.\nÀ meia-noite contei as cabeças na troca de quarto, por hábito. Deu doze.\nContei outra vez, devagar. Doze.\nNão disse nada a ninguém.', quem: 'Rocha, imediato' },
    { onde: 'Sala de cartas, 10 de março', txt: 'Fiz a chamada em voz alta, um nome por vez. Onze “presente”. Depois do último ficou um silêncio, como se alguém esperasse a vez.\nO Nestor pegou o lampião e disse que não volta da ronda enquanto a conta não fechar. Isso faz dois dias.', quem: 'Rocha, imediato' },
    { onde: 'Cozinha, sem data', txt: 'Pus doze pratos sem pensar.\nOs doze voltaram raspados.\nUm deles voltou cheio de água do mar.', quem: 'Damião, cozinheiro' },
    { onde: 'Praça de máquinas, aviso', txt: 'Para quem descer: o Nestor anda pelo som. Bateu ferro, ele vem. Lanterna acesa, ele enxerga da outra ponta do corredor.\nParado, no escuro, dentro de um armário e sem respirar, ele passa.\nEle não quer fazer mal. Ele quer levar você de volta para o beliche.', quem: 'Quirino, chefe de máquinas' },
    { onde: 'Câmara do comandante, 11 de março', txt: 'Achei na lista de embarque de Santos: Abílio Sena, moço de convés, camarote 12. Caiu no mar no quarto da modorra, na primeira noite. Ninguém deu falta até amanhecer. Não pus no diário. Tive vergonha.\nÉ por isso que a conta não fecha. Ele voltou, e não sabe.\nSe você acordou no camarote 12, Abílio, me perdoe.', quem: 'Duarte, comandante' }
  ],
  mortes: [
    ['Você acorda no beliche do camarote 12.', 'O colchão está encharcado.'],
    ['Você acorda no beliche. De novo.', 'Tem areia nos seus bolsos.'],
    ['Alguém puxou o cobertor até o seu queixo.', 'A mão dele ainda está marcada na lã, molhada.'],
    ['Você acorda com o nome de alguém na boca.', 'Não é o seu. Ou é.'],
    ['Os outros beliches estão feitos.', 'O seu nunca esteve.'],
    ['Você acorda no beliche.', 'Já não lembra de ter dormido em outro lugar.']
  ],
  chamada: ['Duarte, comandante.', 'Rocha, imediato.', 'Quirino, chefe de máquinas.', 'Damião, cozinheiro.', 'Teles, radiotelegrafista.', 'Morais, contramestre.', 'Bento, eletricista.', 'Lira, taifeiro.', 'Osório, marinheiro.', 'Caetano, marinheiro.', 'Nestor, vigia.', '…', 'Abílio.', 'Abílio, responde.', 'Falta um.'],
  radio: [[.02, 'Mayday, mayday. Aqui é o cargueiro Santa Iria.', 'voz'], [.3, 'Estática.', 'som'], [.42, 'Santa Iria, aqui Santos Rádio. Repita o nome do navio.', 'voz'], [.66, 'O Santa Iria afundou em março de 1987.', 'voz'], [.86, 'Quem está falando?', 'voz']],
  chegada: 'Você pode soltar os cabos e ir. Ou pode parar de fugir do Nestor.',
  finalBaleeira: ['A baleeira foi achada ao amanhecer, com a lanterna ainda acesa. Dentro havia um colete seco e um banco molhado.', 'Santos Rádio conferiu os registros: dez homens do Santa Iria foram resgatados em 1987. O vigia Nestor ficou a bordo, procurando alguém.', 'Na noite seguinte, à meia-noite, uma pessoa acorda no camarote 12.'],
  finalPresente: ['O Nestor baixa o lampião e risca o último nome da lista. Doze.', 'Ele puxa o banco e se senta ao seu lado, cansado, como quem finalmente pode largar o serviço.', 'O quarto da modorra termina. Pela primeira vez em muito tempo, amanhece no Santa Iria.'],
  finalAgua: ['A água chega ao teto do camarote 12 sem fazer barulho.', 'Um lampião desce o corredor inundado, sem pressa, conferindo beliche por beliche.', 'Falta um.']
};
})(self);
