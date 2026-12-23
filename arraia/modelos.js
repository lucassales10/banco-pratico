// Maré de Luz — modelos 3D feitos por código (nenhum arquivo externo).
// Espaço da cena: x direita, y para cima, −z para a frente.
// Vértice: posição (3), normal (3), cor (3) e brilho próprio (1).
(raiz => {
'use strict';
const { sorteio, mistura, suave, prende } = raiz.Logica, { sin, cos, abs, PI, pow, sqrt, max, min } = Math;
const cor = h => [1, 3, 5].map(i => pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
const norma = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const menos = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vetor = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

class Malha {
  constructor() { this.v = []; this.i = []; }
  get n() { return this.v.length / 10; }
  ponto(p, n, c, e = 0) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], e); return this.n - 1; }
  // face plana
  tri(a, b, c, k, e = 0) { const n = norma(vetor(menos(b, a), menos(c, a))), i = this.n; for (const p of [a, b, c]) this.ponto(p, n, k, e); this.i.push(i, i + 1, i + 2); }
  quad(a, b, c, d, k, e = 0) { this.tri(a, b, c, k, e); this.tri(a, c, d, k, e); }
  // superfície lisa f(u, v) com u e v em 0..1
  folha(f, nu, nv, k, vira = 1) {
    const b = this.n, d = 1e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = f(u, v);
      const du = menos(f(min(1, u + d), v), f(max(0, u - d), v)), dv = menos(f(u, min(1, v + d)), f(u, max(0, v - d)));
      let n = vetor(du, dv); if (Math.hypot(...n) < 1e-12) n = [0, vira, 0];
      const c = k(u, v, p); this.ponto(p, norma(n).map(x => x * vira), c, c[3] || 0);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, c = a + nu + 1; this.i.push(a, a + 1, c, a + 1, c + 1, c); }
  }
  torno(perfil, lados, k) { // perfil: [raio, y]
    const P = v => { const t = v * (perfil.length - 1), i = min(perfil.length - 2, Math.floor(t)), f = t - i; return [mistura(perfil[i][0], perfil[i + 1][0], f), mistura(perfil[i][1], perfil[i + 1][1], f)]; };
    this.folha((u, v) => { const [r, y] = P(v), a = u * PI * 2; return [cos(a) * r, y, sin(a) * r]; }, lados, (perfil.length - 1) * 2, k, -1);
  }
  caixa(x0, y0, z0, x1, y1, z1, k, e = 0) {
    const p = (a, b, c) => [a ? x1 : x0, b ? y1 : y0, c ? z1 : z0];
    this.quad(p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1), k, e); this.quad(p(1, 0, 0), p(0, 0, 0), p(0, 1, 0), p(1, 1, 0), k, e);
    this.quad(p(1, 0, 1), p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), k, e); this.quad(p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0), k, e);
    this.quad(p(0, 1, 1), p(1, 1, 1), p(1, 1, 0), p(0, 1, 0), k, e);
  }
}

// ---------- arraia ----------
// cor = [envergadura 0..1, corda 0..1, ventre 0/1], brilho = parte (0 corpo, .5 cauda, 1 chifre)
function arraia() {
  const m = new Malha();
  const frente = a => -(1.32 - .5 * pow(a, 1.25) - .62 * pow(a, 3.2)), tras = a => mistura(.92, -.02, pow(a, .62)) + .2 * sin(a * PI) * (1 - a);
  const face = lado => (u, v) => {
    const s = u * 2 - 1, a = abs(s), f = frente(a), t = tras(a), c = max(.001, t - f);
    const perfil = pow(sin(PI * pow(v, .62)), .9), miolo = .36 * Math.exp(-a * a * 22) + .15 * pow(1 - a, 1.4) + .012;
    return [s * 2.15, lado * perfil * miolo * (lado > 0 ? 1 : .72) * min(1, c * 1.4), f + c * v];
  };
  m.folha(face(1), 56, 18, (u, v) => [abs(u * 2 - 1), v, 0, 0], -1);
  m.folha(face(-1), 56, 18, (u, v) => [abs(u * 2 - 1), v, 1, 0], 1);
  // lobos da cabeça
  for (const l of [-1, 1]) m.folha((u, v) => {
    const a = u * PI * 2, r = .1 * pow(1 - v * .92, .7);
    return [l * (.34 + .05 * sin(v * 3) - v * v * .1) + cos(a) * r * .55, .02 - v * v * .12 + sin(a) * r * 1.1, -1.16 - v * .56];
  }, 10, 8, () => [.12, .1, 0, 1], -1);
  // cauda
  m.folha((u, v) => { const a = u * PI * 2, r = .055 * (1 - v * .85); return [cos(a) * r, .05 + sin(a) * r, .7 + v * 2.9]; }, 6, 22, (u, v) => [0, v, 0, .5], -1);
  return m;
}

// ---------- rochas ----------
// Colunas facetadas de altura 1 e raio 1. O brilho guarda o "topo" (vegetação ou neve).
function rocha(sem) {
  const m = new Malha(), r = sorteio(sem), L = 13, H = 11, g = [];
  const incl = [(r() - .5) * .35, (r() - .5) * .35];
  for (let j = 0; j <= H; j++) {
    const t = j / H, y = mistura(-.75, 1, t), base = mistura(1.12, .5, pow(max(0, t - .12), .8)) * (1 + .12 * sin(t * 19 + sem)), linha = [];
    for (let i = 0; i < L; i++) { const a = (i + (j % 2) * .5) / L * PI * 2, k = base * (.8 + r() * .36) * (1 + .16 * sin(a * 3 + sem * 2)); linha.push([cos(a) * k + incl[0] * max(0, y), y + (j === H ? (r() - .5) * .12 : (r() - .5) * .05), sin(a) * k + incl[1] * max(0, y)]); }
    g.push(linha);
  }
  const tom = y => { const s = .72 + .28 * sin(y * 31 + sem) * .5 + r() * .22; return [s, s, s]; };
  for (let j = 0; j < H; j++) for (let i = 0; i < L; i++) {
    const n = (i + 1) % L, a = g[j][i], b = g[j][n], c = g[j + 1][i], d = g[j + 1][n], topo = suave(.62, .9, (a[1] + d[1]) / 2) * .55;
    if (j % 2) { m.tri(a, c, d, tom(a[1]), topo); m.tri(a, d, b, tom(a[1]), topo); } else { m.tri(a, c, b, tom(a[1]), topo); m.tri(b, c, d, tom(a[1]), topo); }
  }
  const alto = [incl[0], 1.1, incl[1]];
  for (let i = 0; i < L; i++) m.tri(g[H][i], alto, g[H][(i + 1) % L], [1, 1, 1], 1);
  return m;
}

// ---------- boias (IALA B: encarnada cônica, verde cilíndrica) ----------
function boia(verde) {
  const m = new Malha(), c = cor(verde ? '#0f9a55' : '#e0251f'), esc = c.map(x => x * .45);
  m.torno([[.02, -1.3], [1, -1.1], [1.25, -.2], [1.25, .35], [1.05, .62], [.3, .75]], 18, () => c);
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, x = cos(a), z = sin(a), w = .07; m.quad([x * .85 - z * w, .6, z * .85 + x * w], [x * .85 + z * w, .6, z * .85 - x * w], [x * .3 + z * w, 3, z * .3 - x * w], [x * .3 - z * w, 3, z * .3 + x * w], c); m.quad([x * .85 + z * w, .6, z * .85 - x * w], [x * .85 - z * w, .6, z * .85 + x * w], [x * .3 - z * w, 3, z * .3 + x * w], [x * .3 + z * w, 3, z * .3 - x * w], esc); }
  m.torno([[.02, 1.62], [.72, 1.6], [.7, 1.74], [.02, 1.76]], 12, () => esc);
  if (verde) m.torno([[.02, 2.95], [.56, 2.96], [.56, 3.9], [.02, 3.92]], 14, () => c); else m.torno([[.02, 2.9], [.68, 2.92], [.02, 4.15]], 14, () => c);
  const luz = verde ? [.15, 1, .45] : [1, .16, .1], y = verde ? 3.9 : 4.1;
  m.torno([[.02, y], [.17, y], [.19, y + .34], [.02, y + .42]], 10, () => [...luz, 1]);
  return m;
}

// ---------- água-viva ----------
function medusa() {
  const m = new Malha();
  const copa = (r, h, y, k) => m.folha((u, v) => { const a = u * PI * 2, b = v * PI * .56, q = r * (1 + .035 * cos(a * 12) * v); return [cos(a) * sin(b) * q, y + cos(b) * h, sin(a) * sin(b) * q]; }, 48, 12, k, 1);
  copa(1, .86, .1, (u, v) => { const g = pow(abs(cos(u * PI * 12)), 14) * .8 + (v > .9 ? 1 : 0); return [1, .42 + g * .4, .78, .22 + g * .6]; });
  copa(.52, .42, .16, () => [1, .85, .6, .95]);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * PI * 2, x = cos(a) * .72, z = sin(a) * .72;
    m.folha((u, v) => [x * (1 - v * .3) - sin(a) * (u - .5) * .13 * (1 - v), -.1 - v * 2.4, z * (1 - v * .3) + cos(a) * (u - .5) * .13 * (1 - v)], 1, 9, (u, v) => [1, .5, .9, .7 * (1 - v)]);
  }
  return m;
}

function anel() {
  const m = new Malha();
  m.folha((u, v) => { const a = u * PI * 2, b = v * PI * 2, r = .045 * (1 + .55 * pow(abs(cos(a * 4)), 6)); return [cos(a) * (1 + cos(b) * r), sin(a) * (1 + cos(b) * r), sin(b) * r]; }, 96, 8, u => { const g = pow(abs(cos(u * PI * 8)), 6); return [1, .75 + g * .25, .35 + g * .6, 1]; });
  return m;
}

// ---------- baleia-jubarte ----------
function baleia() {
  const m = new Malha(), dorso = cor('#1d2c3d'), claro = cor('#d9e2e2');
  const raio = t => 2.35 * pow(sin(PI * pow(prende(t, 0, 1), .62)), .8) * mistura(1, .55, suave(.45, 1, t)) + .1;
  m.folha((u, v) => { const a = u * PI * 2, r = raio(v), barriga = sin(a) < 0 ? 1 + .12 * sin(v * PI) : 1; return [cos(a) * r * .95, sin(a) * r * barriga + .5 * v * v - (v < .25 ? (1 - v * 4) * .25 : 0), -10 + v * 19]; }, 40, 44, (u, v) => {
    const s = sin(u * PI * 2), sulco = v < .55 && s < -.15 ? .72 + .28 * suave(-.3, .5, sin(u * PI * 2 * 26)) : 1, k = suave(-.05, -.35, s - (v > .55 ? (v - .55) * 1.6 : 0) * -1 * .2), mancha = .92 + .08 * sin(v * 60 + u * 40);
    return dorso.map((x, i) => mistura(x, claro[i] * sulco, k) * mancha);
  }, -1);
  const pa = (f, k) => { m.folha(f, 12, 8, k, 1); m.folha((u, v) => { const p = f(u, v); return [p[0], p[1] - .06 * sin(PI * v) * (1 - u), p[2]]; }, 12, 8, k, -1); };
  for (const l of [-1, 1]) {
    pa((u, v) => [l * (1.7 + u * 5.4), -.7 - u * 1.9 + .3 * sin(u * 3), -4.2 + u * 3.1 + (v - .5) * 1.7 * pow(1 - u * .8, .8) * (1 + .1 * sin(u * 30) * (1 - v))], (u, v) => mistura(0, 1, v) > .3 ? claro : dorso);
    pa((u, v) => [l * u * 3.6, .55 + u * .35, 8.6 + u * 1.5 + (v - .35) * 2.3 * pow(1 - u, .55) + .15 * sin(u * 20) * v * .4], (u, v) => dorso.map((x, i) => mistura(x, claro[i], v * u * .4)));
  }
  m.folha((u, v) => [(u - .5) * .3 * (1 - v), 1.35 + v * .95, 2.4 + v * 1.1 + (abs(u - .5) * 0 + (1 - v) * (u - .5) * 1.8)], 4, 4, () => dorso);
  return m;
}

// ---------- porta-contêineres (meio comprimento 48, meia boca 6,5, topo 13) ----------
function navio(sem) {
  const m = new Malha(), r = sorteio(sem), casco = cor('#16324f'), fundo = cor('#9d2f26'), branco = cor('#eef1ee'), linha = cor('#e8e4d8');
  const boca = t => 6.5 * (1 - pow(max(0, t - .74) / .26, 2.3)) * (t < .06 ? .9 + t * 1.6 : 1), Z = t => 48 - t * 96;
  const lado = l => m.folha((u, v) => { const y = mistura(-12, 6.6 + 2.2 * suave(.82, 1, u), v), fl = u > .74 ? mistura(.62, 1, v) : 1; return [l * max(.02, boca(u) * fl), y, Z(u) - (u > .9 ? (v - .5) * 5 * (u - .9) * 10 : 0)]; }, 60, 24, (u, v, p) => p[1] < 1.2 ? fundo : p[1] < 1.6 ? linha : casco, -l);
  lado(-1); lado(1);
  m.quad([-5.9, -12, 48], [5.9, -12, 48], [5.9, 6.6, 48], [-5.9, 6.6, 48], casco);
  for (const [y0, y1] of [[4.6, 5.1], [3.6, 4.1]]) m.caixa(-3.4, y0, 47.9, 3.4, y1, 48.12, linha);
  for (let i = 0; i < 24; i++) { const a = i / 24, b = (i + 1) / 24; m.quad([-boca(a), 6.55, Z(a)], [boca(a), 6.55, Z(a)], [boca(b), 6.55, Z(b)], [-boca(b), 6.55, Z(b)], cor('#6b4238')); }
  const cores = ['#d8432b', '#1f6fb2', '#e9a13b', '#2c8a6a', '#e6e2d6', '#7a3b5e', '#2aa7a1', '#c85a86'].map(cor);
  for (let b = 0; b < 11; b++) {
    const z = 42 - b * 7.4; if (b === 6) continue;
    const alt = 2 + Math.floor(r() * 2.6);
    for (let f = 0; f < 5; f++) for (let k = 0; k < alt; k++) { if (k > 1 && r() < .22) break; const c = cores[Math.floor(r() * 8)].map(x => x * (.75 + r() * .4)), x = -6.1 + f * 2.46; m.caixa(x, 6.7 + k * 2.1, z - 6.4, x + 2.36, 8.7 + k * 2.1, z, c); }
  }
  m.caixa(-6.4, 6.6, -9.4, 6.4, 15.6, -4.6, branco); m.caixa(-7.4, 15.6, -9.2, 7.4, 18, -5, branco);
  for (let k = 0; k < 4; k++) for (let i = 0; i < 8; i++) if (r() < .8) m.caixa(-5.6 + i * 1.45, 7.6 + k * 2, -4.62, -4.8 + i * 1.45, 8.5 + k * 2, -4.5, [1, .78, .42], .95);
  m.caixa(-7, 16.4, -5.02, 7, 17.3, -4.9, [.5, .8, .9], .5);
  m.caixa(-.2, 18, -7.4, .2, 23, -7, branco); m.caixa(-.35, 23, -7.55, .35, 23.6, -6.85, [1, 1, .9], 1);
  m.caixa(-7.6, 16, -7.4, -7.3, 16.7, -6.8, [1, .1, .08], 1); m.caixa(7.3, 16, -7.4, 7.6, 16.7, -6.8, [.1, 1, .4], 1);
  m.caixa(-.3, 7.2, 47.7, .3, 7.8, 48.2, [1, 1, .9], 1);
  return m;
}

function farol() {
  const m = new Malha(), r = sorteio(8), b = cor('#f3efe6'), v = cor('#cf2f2a'), p = cor('#5a5148');
  const g = []; for (let j = 0; j < 5; j++) { const l = []; for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2, k = [15, 12, 9.5, 7.6, 4.5][j] * (.8 + r() * .4); l.push([cos(a) * k, [-9, 1, 5, 8.4, 9.6][j] + r() * .8, sin(a) * k]); } g.push(l); }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 14; i++) { const n = (i + 1) % 14, c = p.map(x => x * (.8 + r() * .5)); m.quad(g[j][i], g[j + 1][i], g[j + 1][n], g[j][n], c); }
  for (let i = 0; i < 14; i++) m.tri(g[4][i], [0, 10, 0], g[4][(i + 1) % 14], p);
  for (let k = 0; k < 6; k++) { const y0 = 9.4 + k * 3.4, y1 = y0 + 3.4, q = y => 2.7 - (y - 9.4) * .058; m.torno([[q(y0), y0], [q(y1), y1]], 20, () => k % 2 ? v : b); }
  m.torno([[1.4, 29.6], [2.5, 29.9], [2.5, 30.6], [1.2, 30.7]], 20, () => v.map(x => x * .6));
  m.torno([[1.15, 30.6], [1.15, 33.2]], 14, () => [1, .92, .6, 1]);
  m.torno([[1.7, 33.1], [1.5, 33.6], [.05, 35.4]], 16, () => v);
  return m;
}

raiz.Modelos = { cor, arraia, rocha, boia, medusa, anel, baleia, navio, farol };
})(self);
