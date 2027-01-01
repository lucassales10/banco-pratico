// Modelo do navio: casco, convés de carga, casaria e passadiço oco (com janelas de verdade, para se olhar de dentro).
// Sistema: X = boreste, Y = altura sobre a quilha, Z = ré (proa em -Z). Formas e arranjo são aproximação de um PSV desta classe.
import * as T from './vendor/three.min.js';
import { MEIA_LOA as ML, meiaBoca } from './navio.js';
import { obra, placa, Malha } from './materiais.js';
const { PI, min, max, hypot, round } = Math;
export const PISO = 22, PE_DIREITO = 2.55;
// contorno do passadiço visto de cima: x, z e altura do peitoril do trecho que começa no ponto. Asas fechadas, com vidro baixo.
export const PLANTA = [[-10.4, -20.2, .45], [-7.6, -20.2, .32], [7.6, -20.2, .45], [10.4, -20.2, .45], [10.4, -26.5, .85], [7.6, -26.5, .85], [7.6, -32.3, .85], [-7.6, -32.3, .85], [-7.6, -26.5, .85], [-10.4, -26.5, .45]];
const VIDRO = new T.MeshStandardMaterial({ color: '#b5d3da', transparent: true, opacity: 0.13, roughness: 0.02, side: T.DoubleSide, depthWrite: false, envMapIntensity: 1.5 });
const ACESO = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const FUNDO = '#4a1c1e', CONVES = '#3f5f52', BRANCO = '#eeece4', PRETO = '#15171a', AMARELO = '#e8c21d', CINZA = '#3b4446';

export function navio({ casco, casa, nome, detalhe }) {
  const g = new T.Group(), M = obra(0), I = obra(0.3), V = new Malha(), Lz = new Malha(), B = M.pintura;
  // ---- casco: superfície lisa por balizas
  const xs = [-ML, -ML + .6, -ML + 2, -38, -34, -30, -24, -15, 0, 12, 17, 19.5, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 41.5, 42.8, ML];
  const topo = x => x < 17 ? 9.3 : x < 22 ? 9.3 + (x - 17) / 5 * 4.7 : 14 + max(0, x - 30) * .09;
  const sec = x => {
    const b = meiaBoca(x), f = min(1, max(0, (x - 18) / 26)), re = max(0, (-28 - x) / 16), k = re * 4.2 + f ** 6 * 3, h = 1.6 + re * 3.2 + f ** 6 * 2;
    return [[0, k], [b * (.5 - .4 * f), k], [b * (.8 - .62 * f), k + .12], [b * (.93 - .56 * f), k + (h - k) * .45], [b * (1 - .5 * f), h], [b * (1 - .24 * f), 6.4], [b, 8], [b, topo(x)]];
  };
  for (const l of [1, -1]) B.lisa(xs.map(x => sec(x).map(([y, z]) => [y * l, z, -x])), (i, j) => j < 5 ? FUNDO : casco);
  for (const x of [-ML, ML]) { const S = sec(x); for (let k = 1; k < S.length; k++) B.quad(k < 6 ? FUNDO : casco, [S[k - 1][0], S[k - 1][1], -x], [S[k][0], S[k][1], -x], [-S[k][0], S[k][1], -x], [-S[k - 1][0], S[k - 1][1], -x]); }
  for (let i = 1; i < xs.length; i++) {
    const a = xs[i - 1], b = xs[i], p = meiaBoca(a), q = meiaBoca(b); B.quad(CONVES, [-p, 8, -a], [p, 8, -a], [q, 8, -b], [-q, 8, -b]);
    if (b > 19) { const c = max(a, 19), r = meiaBoca(c); B.quad(CONVES, [-r, 13.3, -c], [r, 13.3, -c], [q, 13.3, -b], [-q, 13.3, -b]); }
  }
  // ---- convés de carga: madeira, borda-falsa, cargo rail e cintado de borracha
  M.madeira.cx('#8c6b4e', -7.85, 7.85, 8, 8.07, -16.6, ML - .7);
  for (const l of [-1, 1]) {
    B.cx(casco, l * 9.5 - .17, l * 9.5 + .17, 9.26, 9.38, -17, ML - .3); M.borracha.cx(PRETO, l * 9.58 - .13, l * 9.58 + .13, 7.05, 7.75, -17, ML - 2);
    B.cx('#8d2026', l * 7.95 - .03, l * 7.95 + .03, 8.06, 9.55, -15.2, ML - 3.2);
    for (let z = -15.2; z < ML - 3; z += 4.4) B.cx(BRANCO, l * 7.95 - .1, l * 7.95 + .1, 8.06, 11, z - .1, z + .1);
    for (const y of [9.62, 10.95]) B.cx(BRANCO, l * 7.95 - .08, l * 7.95 + .08, y - .08, y + .08, -15.2, ML - 3.2);
    for (const z of [-8, 10, 28, ML - 2.2]) for (const d of [0, .7]) { M.metal.cil(CINZA, l * 8.85, 8.38, z + d, .13, .75, 10); M.metal.cil(CINZA, l * 8.85, 8.77, z + d, .2, .06, 10); }
    M.metal.cil(CINZA, l * 6.4, 8.5, ML - 3.4, .34, .86, 14, 0, 0, .26); M.metal.cil(CINZA, l * 6.4, 8.96, ML - 3.4, .4, .08, 14);
    B.cx(CINZA, l * 5 - .75, l * 5 + .75, 8.07, 8.95, -16.3, -14.9); M.metal.cil('#6a7174', l * 5, 8.75, -15.6, .42, 1.1, 14, 0, PI / 2);
  }
  B.cx(casco, -8.7, 8.7, 9.26, 9.38, ML - .3, ML + .04); M.borracha.cx(PRETO, -8.5, 8.5, 6.9, 7.95, ML - .05, ML + .3);
  // ---- casaria em degraus
  B.cx(casa, -9.5, 9.5, 8, 13.3, -19.25, -19);
  const NIV = [[13.3, 16.2, 8.6, -35, -19.3], [16.2, 19.1, 8.2, -34.4, -19.6], [19.1, 21.8, 7.8, -33.8, -19.9]];
  for (const [y0, y1, w, z0, z1] of NIV) {
    B.cx(casa, -w, w, y0, y1, z0, z1); B.cx(CONVES, -w - .35, w + .35, y1 - .06, y1 + .05, z0 - .35, z1 + .35);
    for (let x = -6; x <= 6; x += 2) for (const z of [z0, z1]) M.vidro.cx('#0d1a22', x - .45, x + .45, y0 + 1, y0 + 1.9, z - .04, z + .04);
    for (let z = z0 + 2; z < z1 - 1.5; z += 2.4) for (const l of [-1, 1]) M.vidro.cx('#0d1a22', l * w - .04, l * w + .04, y0 + 1, y0 + 1.9, z, z + .9);
  }
  for (const x of [-5.5, 5.5]) B.cx('#c9c6bc', x - .45, x + .45, 8.07, 10.1, -19.02, -18.95); for (const x of [-2.4, 0, 2.4]) M.vidro.cx('#0d1a22', x - .4, x + .4, 10.6, 11.4, -19.02, -18.96);
  // ---- passadiço: laje, paredes com vãos, vidros e teto
  const Y0 = PISO, Y1 = PISO + 2.3, YT = PISO + PE_DIREITO, R = YT + .45;
  B.cx(casa, -10.55, 10.55, 21.74, Y0 - .02, -26.65, -20.05).cx(casa, -7.75, 7.75, 21.74, Y0 - .02, -32.45, -26.6);
  B.cx(casa, -10.75, 10.75, YT + .03, R, -26.85, -19.8).cx(casa, -7.95, 7.95, YT + .03, R, -32.7, -26.8);
  PLANTA.forEach(([ax, az, peit], i) => {
    const [bx, bz] = PLANTA[(i + 1) % PLANTA.length], L = hypot(bx - ax, bz - az), n = max(1, round(L / 1.45)), P = u => [ax + (bx - ax) * u, az + (bz - az) * u];
    const faixa = (u0, u1, y0, y1, e) => { const [x0, z0] = P(u0), [x1, z1] = P(u1); B.cx(casa, min(x0, x1) - e, max(x0, x1) + e, y0, y1, min(z0, z1) - e, max(z0, z1) + e); };
    faixa(0, 1, Y0 - .25, Y0 + peit, .07); faixa(0, 1, Y1, YT + .05, .07);
    for (let k = 0; k <= n; k++) faixa(k / n, k / n, Y0 + peit, Y1, .055);
    for (let k = 0; k < n; k++) { const [x0, z0] = P(k / n), [x1, z1] = P((k + 1) / n); V.quad('#fff', [x0, Y0 + peit, z0], [x1, Y0 + peit, z1], [x1, Y1, z1], [x0, Y1, z0]); }
  });
  // ---- mastro, radares, domos, descargas, baleeiras e guindaste
  B.cil(casa, 0, R + 3.5, -28.5, .32, 7, 12).cx(casa, -2.4, 2.4, R + 3.2, R + 3.42, -28.8, -28.2).cx(casa, -1.6, 1.6, R + 5.4, R + 5.58, -28.75, -28.25);
  B.cx(BRANCO, -1.7, 1.7, R + 3.72, R + 3.92, -29.62, -29.4).cil(casa, 0, R + 3.57, -29.5, .16, .3).cx(BRANCO, -1.1, 1.1, R + 5.88, R + 6.03, -29.42, -29.26).cil(casa, 0, R + 5.72, -29.34, .12, .3);
  for (const [x, z, r] of [[-5.2, -24.6, 1], [5.2, -24.6, .8], [-4.2, -31, .55]]) B.esf(BRANCO, x, R + .5 + r, z, r, 18).cil(casa, x, R + .3, z, .28, .6);
  for (const x of [-2.2, 2.2, -6.5, 6.5]) B.barra(BRANCO, [x, R, -22.4], [x, R + 4.2, -22.4], .025, 5);
  for (const l of [-1, 1]) {
    B.cx('#d7d3c8', l * 4.4 - .8, l * 4.4 + .8, R, R + 3.1, -31.7, -29.9); M.metal.cil('#1b1d1e', l * 4.4, R + 3.55, -30.8, .34, .9, 14);
    B.cr('#e8661b', .5, l * 8.5 - .95, l * 8.5 + .95, 16.45, 18.2, -31.6, -26.2); B.cx(BRANCO, l * 8.2 - .1, l * 8.2 + .1, 16.2, 19, -31.9, -31.7).cx(BRANCO, l * 8.2 - .1, l * 8.2 + .1, 16.2, 19, -26.1, -25.9);
    B.esf('#d5d6d2', l * 3.6, R + .3, -20.5, .24, 12);
  }
  B.cil(AMARELO, -6.9, 10.85, -17.4, .42, 5.6, 14).cx(AMARELO, -7.6, -6.2, 13.3, 14.5, -18.1, -16.7).barra(AMARELO, [-6.9, 14.1, -17.4], [4.4, 14.9, -17], .24, 8);
  // ---- interior do passadiço
  I.piso.cx('#7b8790', -10.33, 10.33, Y0 - .02, Y0, -26.43, -20.27).cx('#7b8790', -7.53, 7.53, Y0 - .02, Y0, -32.23, -26.43);
  I.liso.cx('#cdd0ca', -10.33, 10.33, YT, YT + .02, -26.43, -20.27).cx('#cdd0ca', -7.53, 7.53, YT, YT + .02, -32.23, -26.43);
  if (detalhe) {
    for (const l of [-1, 1]) I.liso.cr('#2a2f33', .04, l * 2.5 - 1.75, l * 2.5 + 1.75, Y0, Y0 + .95, -31.95, -31.15);
    I.liso.cr('#6b5a48', .03, -7.2, -5.3, Y0, Y0 + .95, -30, -28.6); I.metal.barra('#b9bec0', [-3, Y0 + 2.38, -21.05], [3, Y0 + 2.38, -21.05], .018, 8).barra('#b9bec0', [-3, Y0 + 2.38, -31.4], [3, Y0 + 2.38, -31.4], .018, 8);
    I.madeira.cx('#a8794f', -3.2, 3.2, Y0, Y0 + .006, -24.3, -20.27).cx('#a8794f', -3.2, 3.2, Y0, Y0 + .006, -32.23, -29.4); // piso de madeira nas estações de manobra
    const tela = (x, f) => { const p = placa(.62, .4, 400, f, { luz: true }); p.position.set(x, Y0 + 1.2, -31.72); p.rotation.x = -.3; g.add(p); I.liso.cr('#111416', .015, x - .34, x + .34, Y0 + .96, Y0 + 1.44, -31.82, -31.74); };
    const radar = (q, w, h) => { q.fillStyle = '#04090d'; q.fillRect(0, 0, w, h); q.strokeStyle = '#1f6a3f'; q.lineWidth = 2; for (let r = 30; r < h / 2; r += 30) { q.beginPath(); q.arc(w / 2, h / 2, r, 0, 7); q.stroke(); } q.fillStyle = '#b8c43a'; for (let i = 0; i < 40; i++) q.fillRect(w / 2 + Math.sin(i * 2.4) * (30 + i * 2), h / 2 + Math.cos(i * 1.7) * (16 + i), 5, 3); };
    const carta = (q, w, h) => { q.fillStyle = '#0a2230'; q.fillRect(0, 0, w, h); q.fillStyle = '#3a3527'; q.fillRect(0, 0, w, h * .3); q.fillRect(0, h * .85, w, h); q.strokeStyle = '#7fb3c7'; q.strokeRect(6, 6, w - 12, h - 12); };
    tela(-2.9, radar); tela(-1.9, carta); tela(1.9, carta); tela(2.9, radar);
    // carga no convés: contêineres e cestas, longe da popa para não tapar a visão
    const cores = ['#2b6a8f', '#c9772c', '#d8d5cc', '#4c7a55', '#8f3a32'];
    [[-4.6, 3], [-1.6, 3], [4.6, 1], [1.5, 9.6], [-4.6, 10.4], [4.8, -8], [-4.4, -8.5]].forEach(([x, z], i) => { M.ondulado.cx(cores[i % 5], x - 1.22, x + 1.22, 8.1, 10.66, z - 3.03, z + 3.03); for (const a of [-1, 1]) for (const b of [-1, 1]) B.cx('#24282b', x + a * 1.22 - .08, x + a * 1.22 + .08, 8.07, 10.7, z + b * 3.03 - .08, z + b * 3.03 + .08); });
    [[1.2, 0], [1.9, 0], [2.6, 0], [1.55, .6], [2.25, .6]].forEach(([x, y]) => M.metal.cil('#6b6359', x, 8.42 + y, 19, .33, 11, 12, PI / 2));
  }
  // ---- luzes: navegação, holofotes do convés
  Lz.cx('#fff2c4', -.15, .15, R + 6.3, R + 6.55, -28.65, -28.35).cx('#ff3b30', -10.62, -10.48, YT - .5, YT - .2, -24.4, -23.9).cx('#2fd36b', 10.48, 10.62, YT - .5, YT - .2, -24.4, -23.9).cx('#fff2c4', -.15, .15, 9.5, 9.7, ML, ML + .1);
  for (const x of [-6, -2, 2, 6]) { B.cx('#2a2e31', x - .3, x + .3, 21.1, 21.5, -19.8, -19.45); Lz.cx('#fff1cf', x - .24, x + .24, 21.14, 21.46, -19.44, -19.42); }
  M.fechar(g); I.fechar(g); const vd = V.fim(VIDRO); vd.castShadow = vd.receiveShadow = false; vd.renderOrder = 3; g.add(vd);
  const lu = Lz.fim(ACESO); lu.castShadow = lu.receiveShadow = false; g.add(lu); g.userData.luzes = lu;
  if (nome) {
    const txt = (w, h) => placa(w, h, 64, (q, a, b) => { q.clearRect(0, 0, a, b); q.fillStyle = '#fff'; q.font = `700 ${b * .8}px Barlow, "Arial Narrow", sans-serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(nome, a / 2, b * .54); }, { alfa: true });
    for (const l of [-1, 1]) { const p = txt(15, 1); p.position.set(l * 9.52, 8.62, 28); p.rotation.y = l * PI / 2; g.add(p); }
    const p = txt(12, .8); p.position.set(0, 8.55, ML + .01); g.add(p);
  }
  return g;
}
