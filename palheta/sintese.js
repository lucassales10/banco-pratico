// Palheta — a banda. Gera o som das músicas do repertório por cálculo, sem arquivos de áudio.
// renderizar() é um gerador: a cada etapa devolve o andamento (0 a 1), para a tela não travar.
(function (raiz) {
'use strict';
const SR = 32000, TAM = 2048;
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
let semente = 7;
const ruido = () => { semente = (semente * 16807) % 2147483647; return semente / 1073741823.5 - 1; };

// Uma volta da onda da corda, com harmônicos só até 7 kHz (evita chiado digital).
const tabelas = new Map();
function tabela(n, brilho) {
  const k = n + (brilho ? 'b' : 'e');
  if (tabelas.has(k)) return tabelas.get(k);
  const a = new Float32Array(TAM + 1);
  for (let h = 1; h <= n; h++) {
    const amp = brilho ? Math.sin(Math.PI * h * .17) / Math.pow(h, .75) : 1 / (h * h);
    for (let i = 0; i <= TAM; i++) a[i] += amp * Math.sin(2 * Math.PI * h * i / TAM);
  }
  let pico = 0; for (const v of a) pico = Math.max(pico, Math.abs(v));
  for (let i = 0; i <= TAM; i++) a[i] /= pico;
  tabelas.set(k, a);
  return a;
}

/** Soma uma corda tocada em `out`. */
function corda(out, t0, dur, f, o) {
  const nh = Math.max(1, Math.min(28, Math.floor(7000 / f)));
  const A = tabela(nh, true), B = tabela(Math.min(nh, 6), false);
  const i0 = Math.round(t0 * SR), n = Math.min(Math.round(dur * SR), out.length - i0), solta = Math.round(.012 * SR);
  const cai = Math.exp(-1 / (SR * (o.abafada ? .075 : o.queda || 1.6))), caiB = Math.exp(-1 / (SR * (o.abafada ? .03 : .3)));
  let fase = (o.fase || 0) * TAM, env = o.ganho, br = .85;
  const passo = f * TAM / SR;
  for (let i = 0; i < n; i++) {
    let p = passo;
    if (o.vibrato && i > .22 * SR) p *= 1 + .0065 * Math.min(1, (i / SR - .22) * 4) * Math.sin(i * 2 * Math.PI * 5.6 / SR);
    fase += p; if (fase >= TAM) fase -= TAM;
    const j = fase | 0, r = fase - j;
    let v = (A[j] + (A[j + 1] - A[j]) * r) * br + (B[j] + (B[j + 1] - B[j]) * r) * (1 - br * .6);
    if (i < 90) v = v * i / 90 + ruido() * .35 * (1 - i / 90);
    if (n - i < solta) v *= (n - i) / solta;
    out[i0 + i] += v * env;
    env *= cai; br *= caiB;
  }
}

function filtro(x, tipo, f, q, db) {
  const w = 2 * Math.PI * f / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q);
  let b0, b1, b2, a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
  if (tipo === 'pb') { b1 = 1 - c; b0 = b2 = b1 / 2; }
  else if (tipo === 'pa') { b1 = -(1 + c); b0 = b2 = -b1 / 2; }
  else { const A = Math.pow(10, db / 40); b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y;
  }
}
/** Amplificador: corta o grave, satura e passa pela caixa. */
function amplificador(x, ganho) {
  filtro(x, 'pa', 130, .7);
  const k = Math.tanh(.18);
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * ganho + .18) - k;
  filtro(x, 'pa', 85, .7); filtro(x, 'pico', 2300, .9, 5); filtro(x, 'pb', 4600, .8); filtro(x, 'pb', 5200, .7);
}

let kit;
function bateria() {
  if (kit) return kit;
  const novo = (s, f) => { const a = new Float32Array(Math.round(s * SR)); for (let i = 0; i < a.length; i++) a[i] = f(i / SR, i); return a; };
  let fb = 0;
  const bumbo = novo(.32, t => { fb += (48 + 130 * Math.exp(-t * 42)) / SR; return Math.sin(2 * Math.PI * fb) * Math.exp(-t * 11) + ruido() * .35 * Math.exp(-t * 320); });
  const pele = novo(.24, t => (Math.sin(2 * Math.PI * 188 * t) * .7 + Math.sin(2 * Math.PI * 331 * t) * .3) * Math.exp(-t * 24));
  const esteira = novo(.24, t => ruido() * Math.exp(-t * 17)); filtro(esteira, 'pa', 1400, .7);
  const caixa = pele.map((v, i) => v * .7 + esteira[i] * .75);
  const chimbal = novo(.07, t => ruido() * Math.exp(-t * 75)); filtro(chimbal, 'pa', 7500, .8);
  const aberto = novo(.3, t => ruido() * Math.exp(-t * 13)); filtro(aberto, 'pa', 7000, .8);
  const prato = novo(1.6, t => ruido() * Math.exp(-t * 2.6)); filtro(prato, 'pa', 4200, .7);
  let ft = 0;
  const tom = novo(.3, t => { ft += (95 + 70 * Math.exp(-t * 25)) / SR; return Math.sin(2 * Math.PI * ft) * Math.exp(-t * 11) + ruido() * .12 * Math.exp(-t * 90); });
  return kit = { bumbo, caixa, chimbal, aberto, prato, tom };
}
// x = toca · X = mais forte. Um caractere por semicolcheia.
const LEVADAS = {
  nada: {}, fim: {},
  leve: { bumbo: 'x.......x.......', chimbal: 'x...x...x...x...' },
  rock: { bumbo: 'X.......X.x.....', caixa: '....X.......X...', chimbal: 'x.x.x.x.x.x.x.x.' },
  punk: { bumbo: 'X..x..x.X..x..x.', caixa: '....X.......X...', aberto: 'x...x...x...x...', chimbal: '..x...x...x...x.' },
  metal: { bumbo: 'X.xxx.xxX.xxx.xx', caixa: '....X.......X...', aberto: 'x...x...x...x...' },
  seisleve: { bumbo: 'x...........', chimbal: 'x.x.x.x.x.x.' },
  seis: { bumbo: 'X.......x...', caixa: '......X.....', chimbal: 'x.x.x.x.x.x.' },
  seismetal: { bumbo: 'X.xx.xx.xx.x', caixa: '......X.....', aberto: 'x.....x.....', chimbal: '..x.x...x.x.' },
};
const VOL = { bumbo: .95, caixa: .7, chimbal: .2, aberto: .17, prato: .3, tom: .7 };

const SEMI = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const grave = (nome, piso) => { let m = SEMI[nome]; while (m < piso) m += 12; return m; };

/** musica: item do Repertorio; mont: resultado de Repertorio.montar(musica). Devolve { sr, L, R, solo }. */
function* renderizar(musica, mont) {
  semente = 7;
  const N = Math.ceil((mont.duracao + .6) * SR), T = p => mont.tempo[Math.min(p, mont.tempo.length - 1)];
  const L = new Float32Array(N), R = new Float32Array(N), solo = new Float32Array(N);
  let feito = 0; const total = mont.partes.length * 2 + 7;
  const anda = () => ++feito / total;

  // guitarra solo: a trilha que o jogador "toca"
  let c = 0;
  for (const n of mont.notas) {
    const longa = n.dur > .4, notas = n.acorde ? [0, 7, 12] : [0];
    for (const d of notas) corda(solo, n.t, n.dur * (longa ? .98 : .94), hz(n.midi + d), { ganho: n.acorde ? .5 : .8, queda: 2.2, vibrato: longa && !n.acorde, abafada: !n.acorde && n.midi < 47 && n.dp <= 1, fase: .13 * d });
    if (++c % 60 === 0) yield feito / total;
  }
  yield anda();
  amplificador(solo, 7); yield anda();
  { const d = Math.round(.29 * SR); for (let i = d; i < N; i++) solo[i] += solo[i - d] * .2; } // eco curto

  // base: duas guitarras, uma de cada lado
  const lados = [new Float32Array(N), new Float32Array(N)];
  for (const p of mont.partes) {
    for (const a of p.acordes) {
      const m = grave(a.nome, musica.piso || 40), toques = [];
      if (p.base === 'sustenta') toques.push([0, a.dur, false]);
      else if (p.base === 'punk') for (let s = 0; s < a.dur; s += 2) toques.push([s, 2, false]);
      else if (p.base === 'abafa') for (let s = 0; s < a.dur; s += 2) toques.push([s, 2, s > 0]);
      else if (p.base === 'galope') for (let s = 0; s < a.dur; s += 4) toques.push([s, 2, s > 0], [s + 2, 1, true], [s + 3, 1, true]);
      for (const [s, d, ab] of toques) {
        const t0 = T(p.base0 + a.passo + s), dur = T(p.base0 + a.passo + s + d) - t0;
        lados.forEach((x, l) => { for (const q of ab ? [0, 7] : [0, 7, 12]) corda(x, t0 + l * .007, dur * .96, hz(m + q) * (l ? 1.0035 : .9975), { ganho: .5, abafada: ab, fase: l * .3 + q * .07 }); });
      }
    }
    yield anda();
  }
  for (const x of lados) { amplificador(x, 5); yield anda(); }
  for (let i = 0; i < N; i++) { L[i] = lados[0][i] * .2 + lados[1][i] * .05; R[i] = lados[1][i] * .2 + lados[0][i] * .05; }

  // baixo
  const bx = new Float32Array(N);
  for (const p of mont.partes) {
    if (p.baixo === 'riff') {
      for (const n of mont.notas) if (n.passo >= p.base0 && n.passo < p.base0 + p.passos) corda(bx, n.t, n.dur * .92, hz(28 + ((n.midi - 28) % 12 + 12) % 12), { ganho: .8, queda: .9 });
    } else for (const a of p.acordes) {
      const f = hz(grave(a.nome, 28)), d = p.baixo === 'longa' ? a.dur : 2;
      for (let s = 0; s < a.dur; s += d) { const t0 = T(p.base0 + a.passo + s); corda(bx, t0, (T(p.base0 + a.passo + s + d) - t0) * .93, f, { ganho: .8, queda: 1 }); }
    }
  }
  yield anda();
  for (let i = 0; i < N; i++) bx[i] = Math.tanh(bx[i] * 1.6);
  filtro(bx, 'pb', 1100, .7); filtro(bx, 'pa', 38, .7);
  for (let i = 0; i < N; i++) { const v = bx[i] * .4; L[i] += v; R[i] += v; }
  yield anda();

  // bateria
  const k = bateria(), C = musica.compasso;
  const bate = (nome, t, v, pan) => {
    const a = k[nome], i0 = Math.round(t * SR), g = VOL[nome] * v, gl = g * (1 - Math.max(0, pan || 0)), gr = g * (1 + Math.min(0, pan || 0));
    for (let i = 0; i < a.length && i0 + i < N; i++) { L[i0 + i] += a[i] * gl; R[i0 + i] += a[i] * gr; }
  };
  const PAN = { chimbal: -.3, aberto: -.3, prato: .3 }, pulso = C === 12 ? 2 : 4;
  for (let i = 4; i > 0; i--) bate('chimbal', T(0) - i * pulso * 15 / musica.bpm, 2.2, 0); // contagem de entrada
  mont.partes.forEach((p, ip) => {
    const lev = LEVADAS[p.bat];
    if (p.bat !== 'nada' && (ip || p.bat !== 'leve')) { bate('prato', T(p.base0), 1, .3); }
    if (p.bat === 'fim') { for (const n of mont.notas) if (n.passo >= p.base0) { bate('bumbo', n.t, 1); bate('prato', n.t, .8, .3); } }
    const vira = p.bat !== 'nada' && p.bat !== 'fim' && p.passos >= 2 * C;
    for (let s = 0; s < p.passos; s++) {
      const virada = vira && s >= p.passos - 4;
      for (const nome in lev) {
        const ch = lev[nome][s % C];
        if (ch !== '.' && !(virada && nome !== 'bumbo')) bate(nome, T(p.base0 + s), (ch === 'X' ? 1 : .75), PAN[nome]);
      }
      if (virada) { const q = s - (p.passos - 4); bate(q < 2 ? 'caixa' : 'tom', T(p.base0 + s), .7 + q * .1, q < 2 ? 0 : (q - 2.5) * .4); }
    }
  });
  yield anda();

  // mesa: nivela e limita sem estourar
  for (let i = 0; i < N; i++) { L[i] = Math.tanh(L[i] * .95) * .8; R[i] = Math.tanh(R[i] * .95) * .8; }
  let pico = 0; for (const v of solo) pico = Math.max(pico, Math.abs(v));
  for (let i = 0; i < N; i++) solo[i] *= .62 / pico;
  yield 1;
  return { sr: SR, L, R, solo };
}

const api = { SR, renderizar };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Banda = api;
})(typeof self !== 'undefined' ? self : this);
