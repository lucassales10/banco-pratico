// Posidonia Panther. O bloco FICHA vem do quadro de dados do navio; o bloco ESTIMADO é aproximação nossa.
export const G = 9.81, RHO = 1025, RHO_AR = 1.225, NO = 0.5144;
export const FICHA = {
  nome: 'POSIDONIA PANTHER', loa: 87.83, lpp: 79.32, boca: 19, pontal: 8, caladoMax: 6.3, tpb: 4573,
  geradores: 6660, azimutal: 2200, tunel: 880, retratil: 800, velServico: 15, // kW, nós
};
export const ESTIMADO = {
  cb: 0.76,             // coef. de bloco no calado máximo: dá ~7.400 t e ~2.800 t de navio leve
  tAz: 343e3,           // N por azimutal em bollard (~16 kgf/kW)
  tTunel: 120e3,        // N (~14 kgf/kW)
  tRet: 130e3,          // N (~16,5 kgf/kW)
  giroAz: 12 * Math.PI / 180, // rad/s
  rampaAz: 1 / 10, rampaTunel: 1 / 6, tempoRet: 20, // 1/s, 1/s, s
  hotel: 350,           // kW de consumo de bordo
};
// Posições em metros: x para vante a partir da meia-nau, y para boreste
export const POS = { bb: { x: -37, y: -5.5 }, be: { x: -37, y: 5.5 }, tunel: { x: 33, y: 0 }, ret: { x: 27, y: 0 } };
export const SUPER = { re: 19, vante: 37 }; // superestrutura
const ML = FICHA.loa / 2;
export const MEIA_LOA = ML;
// meia-boca do costado na linha das defensas
const FORMA = [[-ML, 8.7], [-ML + 2, 9.5], [20, 9.5], [26, 8.9], [31, 7.5], [35, 5.9], [39, 3.8], [42, 1.9], [ML, 0.5]];
export const meiaBoca = x => {
  for (let i = 1; i < FORMA.length; i++) if (x <= FORMA[i][0]) { const [a, b] = FORMA[i - 1], [c, d] = FORMA[i]; return b + (d - b) * (x - a) / (c - a); }
  return 0;
};
// contorno fechado (x, y), sentido horário a partir da popa BB; pontos a cada ~3 m
export const CONTORNO = (() => {
  const xs = []; for (let x = -ML; x < ML; x += 3) xs.push(x); xs.push(ML);
  const bb = xs.map(x => [x, -meiaBoca(x)]), be = xs.map(x => [x, meiaBoca(x)]).reverse();
  return [...bb, ...be, [-ML, 4.5], [-ML, 0], [-ML, -4.5]];
})();
