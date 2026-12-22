/* Fundo Minado — desenhos. Tudo é traçado no canvas, sem imagens.
   Cada figura é desenhada em volta de (0, 0), numa casa de 64 unidades; a luz vem de cima, à esquerda. */
window.Desenho = (() => {
'use strict';
const TAU = Math.PI * 2;
// a cor da água muda com a profundidade
const ZONAS = [
  { nome: 'Recife', agua: '#0b6c80', chao: '#ecd49a', chao2: '#e3c787', sulco: '#cfae6b', rocha: '#6f8f98', rochaL: '#93b0b5', rochaS: '#44616d', coral: ['#ff6f61', '#ff9a4d', '#e8528d'], escuro: 0 },
  { nome: 'Naufrágio', agua: '#17555a', chao: '#c3bf8d', chao2: '#b6b27f', sulco: '#979563', rocha: '#5a7568', rochaL: '#7d988a', rochaS: '#364f46', coral: ['#e8743b', '#cf4d6f', '#dba32f'], escuro: 0 },
  { nome: 'Fenda', agua: '#2c3070', chao: '#8d8cc0', chao2: '#807fb4', sulco: '#67669b', rocha: '#4a4d8a', rochaL: '#6a6dae', rochaS: '#2c2e5e', coral: ['#ff74b8', '#5fd0c0', '#ffae63'], escuro: 0.45 },
  { nome: 'Abismo', agua: '#111540', chao: '#565b99', chao2: '#4c518c', sulco: '#3a3f74', rocha: '#2e3370', rochaL: '#4a5096', rochaS: '#191c47', coral: ['#4fdcc4', '#c47dff', '#ff6a90'], escuro: 0.6 }
];
const CORES = [
  { nome: 'Cobre', m: '#f0a93a', l: '#ffd685', s: '#b06a17' },
  { nome: 'Prata', m: '#d9e4ea', l: '#ffffff', s: '#8a9fac' },
  { nome: 'Verde', m: '#4fcb74', l: '#a4f0b6', s: '#23844a' },
  { nome: 'Roxo', m: '#b07cf2', l: '#dcc2ff', s: '#6b3fae' }
];

/* ---------- traços ---------- */
const elipse = (c, x, y, rx, ry, cor, giro = 0) => { c.fillStyle = cor; c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), giro, 0, TAU); c.fill(); };
const caixa = (c, x, y, w, h, r, cor) => { c.fillStyle = cor; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const risco = (c, pts, cor, w) => { c.strokeStyle = cor; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
const curva = (c, d, cor, w) => { c.strokeStyle = cor; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(new Path2D(d)); };
const forma = (c, d, cor) => { c.fillStyle = cor; c.fill(new Path2D(d)); };
const acaso = (x, y, n = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); };
const sombra = (c, y, rx, ry = rx * 0.36) => elipse(c, 3, y, rx, ry, 'rgba(20,24,50,.28)');

/* ---------- cenário ---------- */
function areia(c, z, x, y) {
  c.fillStyle = (x + y) % 2 ? z.chao : z.chao2; c.fillRect(-32.5, -32.5, 65, 65);
  const a = acaso(x, y), b = acaso(y, x, 3);
  curva(c, `M${-22 + a * 14} ${-10 + b * 26}q6-5 12 0t12 0`, z.sulco, 2.2);
  if (a > 0.93) { // estrela-do-mar
    c.save(); c.translate(14 - b * 26, 14 - a * 10); c.rotate(a * 9);
    for (let i = 0; i < 5; i++) { c.rotate(TAU / 5); elipse(c, 0, -5, 2.6, 5.5, z.coral[1]); }
    c.restore();
  } else if (b > 0.8) { elipse(c, 12 - a * 30, 16, 4.5, 3.4, z.sulco); elipse(c, 11 - a * 30, 15, 3.4, 2.4, z.chao); }
}
function rocha(c, z, x, y) {
  caixa(c, -31, -30, 62, 61, 13, z.rochaS);
  caixa(c, -31, -31, 62, 49, 13, z.rocha);
  const a = acaso(x, y);
  forma(c, 'M-24-22q8-7 26-6q18-1 21 6q-8 3-24 3t-23-3z', z.rochaL);
  curva(c, a > 0.5 ? 'M-16 2l9 5l3 9M12-8l6 8' : 'M14 0l-8 6l-1 9M-18-8l7 6', z.rochaS, 2.6);
  for (let i = 0; i < 3; i++) { const p = -20 + acaso(x, y, i + 5) * 38, q = 20 + acaso(y, x, i) * 5; elipse(c, p, q, 3.6, 3, z.rochaL); elipse(c, p, q, 1.5, 1.2, z.rochaS); }
  if (a > 0.72) { curva(c, 'M18-18q-6 8 0 14t0 14', '#3f9b62', 4); curva(c, 'M24-14q-5 7 0 12', '#59b877', 3.4); }
}
// três corais que quebram: cérebro, tubos e leque
function coral(c, z, x, y) {
  const tipo = Math.floor(acaso(x, y, 1) * 3), cor = z.coral[Math.floor(acaso(x, y, 2) * 3)];
  const claro = 'rgba(255,255,255,.38)', esc = 'rgba(40,8,50,.3)';
  elipse(c, 3, 21, 29, 10, 'rgba(20,24,50,.26)');
  if (tipo === 0) {
    forma(c, 'M-29 14C-33-14-16-29 0-29S33-14 29 14Q26 25 0 25T-29 14z', cor);
    c.save(); c.clip(new Path2D('M-29 14C-33-14-16-29 0-29S33-14 29 14Q26 25 0 25T-29 14z'));
    elipse(c, 4, 32, 38, 19, esc);
    curva(c, 'M-24-2q6-10 11-3t10-4t10 1t11-5M-28 10q7-9 13-2t12-3t11 1t14-4M-20 21q8-8 14-2t12-3t13-1M-13-17q6-6 11-1t12-3', esc, 3.6);
    curva(c, 'M-20-12Q-13-24 0-25', claro, 4); c.restore();
  } else if (tipo === 1) {
    for (const [a, b, r, h] of [[-13, -14, 10, 34], [12, -17, 11, 36], [0, -6, 11, 30], [-19, 5, 9, 18], [19, 4, 10, 18]]) {
      caixa(c, a - r, b, r * 2, h, r * 0.8, cor); caixa(c, a + r * 0.25, b + 4, r * 0.75, h - 4, r * 0.4, esc);
      elipse(c, a, b + 1, r, r * 0.62, cor); elipse(c, a, b + 1, r, r * 0.62, claro); elipse(c, a, b + 2, r * 0.6, r * 0.36, 'rgba(60,8,50,.75)');
    }
  } else {
    curva(c, 'M0 22V-4M0 12L-17-2M0 12L17-2M0 0L-9-19M0 0L10-20M-17-2L-26-7M-17-2L-18-17M17-2L26-8M17-2L19-17M-12 21L-24 11M12 21L25 11', esc, 15);
    curva(c, 'M0 20V-6M0 10L-17-4M0 10L17-4M0-2L-9-21M0-2L10-22M-17-4L-26-9M-17-4L-18-19M17-4L26-10M17-4L19-19M-12 19L-24 9M12 19L25 9', cor, 11.5);
    curva(c, 'M-2 14V-6M-4-8L-10-21M-19-8L-20-18M9-14L8-21M17-9L17-18', claro, 3);
  }
}
function escotilha(c, aberta, t) {
  elipse(c, 0, 3, 28, 25, 'rgba(20,24,50,.35)');
  elipse(c, 0, 0, 27, 25, '#7a4a1c'); elipse(c, 0, -2, 27, 24, '#c98a3a'); elipse(c, 0, -2, 20, 17.5, '#6b3f16');
  for (let i = 0; i < 8; i++) elipse(c, Math.cos(i * TAU / 8) * 23.5, -2 + Math.sin(i * TAU / 8) * 20.7, 2, 1.8, '#ffe0a3');
  if (aberta) {
    const p = 0.5 + 0.5 * Math.sin(t * 5);
    elipse(c, 0, -2, 19, 16.5, '#fff1b8'); elipse(c, 0, -2, 15 - p * 2, 13 - p * 2, '#ffd23f'); elipse(c, 0, -2, 9 - p * 2, 7.5 - p * 2, '#fffbe6');
    risco(c, [[-7, -3], [0, 4], [7, -3]], '#b0561a', 4);
  } else {
    elipse(c, 0, -2, 18, 15.5, '#a96d29'); c.strokeStyle = '#ffd98f'; c.lineWidth = 3.4; c.beginPath(); c.ellipse(0, -2, 10, 8.6, 0, 0, TAU); c.stroke();
    risco(c, [[-10, -2], [10, -2]], '#ffd98f', 3); risco(c, [[0, -10], [0, 6]], '#ffd98f', 3);
  }
}

/* ---------- mergulhador ---------- */
function mergulhador(c, cor, dir, passo, anda, { escudo, t = 0, morto = 0 } = {}) {
  const b = anda ? Math.sin(passo * 15) : 0, pulo = anda ? -Math.abs(b) * 2.5 : Math.sin(t * 2.6) * 0.8, lado = dir === 1 ? 1 : dir === 3 ? -1 : 0;
  c.save();
  if (morto) { c.globalAlpha = Math.max(0, 1 - morto * 0.9); c.translate(0, -morto * 26); c.rotate(morto * 2.4); } else sombra(c, 25, 17);
  // botas de chumbo
  for (const p of [-1, 1]) caixa(c, (lado ? p * 5 * b + lado : p * 8) - 6, 16 + (lado ? 0 : p * b * 3) - (lado && p * b > 0 ? 2 : 0), lado ? 14 : 12, 11, 4.5, p < 0 ? '#3b3046' : '#4a3d57');
  c.translate(0, pulo);
  // roupa de lona e cinto de lastro
  caixa(c, -14, -2, 28, 23, 9, '#e9dcc0'); caixa(c, 3, -1, 11, 21, 8, 'rgba(120,80,60,.28)');
  caixa(c, -14, 11, 28, 5.5, 2, '#6b4326'); caixa(c, -9, 10, 6, 7.5, 1.5, '#8d95a3'); caixa(c, 3, 10, 6, 7.5, 1.5, '#8d95a3');
  const bra = (x, y) => { elipse(c, x, y, 5.5, 8, '#dccba8'); elipse(c, x, y + 7, 4.8, 4.6, cor.s); };
  if (!lado) { bra(-16, 6 + b * 3); bra(16, 6 - b * 3); }
  // gola e capacete
  caixa(c, -16, -5, 32, 8, 4, cor.s); caixa(c, -16, -6.5, 32, 6, 3, cor.m);
  for (const x of [-11, 0, 11]) elipse(c, x, -3.5, 1.5, 1.5, cor.l);
  caixa(c, -4, -34, 8, 7, 2.5, cor.s);
  elipse(c, 0, -15, 18.5, 17, cor.s); elipse(c, -1, -16.5, 17, 15.4, cor.m); elipse(c, -6, -23, 7.5, 5, cor.l, -0.5);
  if (dir === 0) {
    elipse(c, 0, -14, 6, 6, cor.s); elipse(c, 0, -14.6, 4.2, 4.2, cor.l); curva(c, 'M0-14Q9-6 7 8', '#5b4a68', 3.6);
  } else {
    const x = lado * 8, w = lado ? 8.8 : 11.5;
    elipse(c, x, -14, w + 2.8, 12.4, cor.s); elipse(c, x, -14.4, w + 1.2, 10.8, cor.l); elipse(c, x, -14, w - 0.8, 9.2, '#12394c');
    const pisca = (t * 0.31) % 1 > 0.965;
    for (const p of lado ? [lado * 3] : [-4.4, 4.4]) {
      if (morto) { risco(c, [[x + p - 2, -16], [x + p + 2, -12]], '#fff', 1.8); risco(c, [[x + p + 2, -16], [x + p - 2, -12]], '#fff', 1.8); }
      else { elipse(c, x + p, -13.5, 2.7, pisca ? 0.6 : 4, '#fff'); if (!pisca) elipse(c, x + p + lado * 0.9, -12.8, 1.4, 2.1, '#0a1a24'); }
    }
    curva(c, `M${x - w + 3.5}-17Q${x - w + 5}-21 ${x - 1}-21.5`, 'rgba(255,255,255,.65)', 2);
  }
  if (lado) bra(-lado * 2 + b * 6, 6);
  c.restore();
  if (escudo && !morto) {
    c.strokeStyle = 'rgba(190,245,255,.95)'; c.lineWidth = 2.6; c.fillStyle = 'rgba(150,230,255,.2)';
    c.beginPath(); c.ellipse(0, -5, 30 + Math.sin(t * 4), 33, 0, 0, TAU); c.fill(); c.stroke();
    curva(c, 'M-21-20Q-15-31-5-33', '#fff', 3.4);
  }
}

/* ---------- bichos ---------- */
const olho = (c, x, y, r, dx = 0, dy = 0) => { elipse(c, x, y, r, r, '#fff'); elipse(c, x + dx * r * 0.35, y + dy * r * 0.35, r * 0.5, r * 0.55, '#14101f'); };
const V = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const BICHO = {
  caranguejo(c, e, t) {
    const b = Math.sin(t * 11), [dx, dy] = V[e.dir];
    sombra(c, 21, 22);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const k = (i % 2 ? b : -b) * 2.4; risco(c, [[s * 13, 8 + i * 3], [s * (24 - i), 5 + i * 5 + k], [s * (27 - i * 2), 13 + i * 4 + k]], '#a92b1f', 3.8); }
    for (const s of [-1, 1]) { risco(c, [[s * 15, 2], [s * 23, -7]], '#c63a29', 6); const p = 2 + Math.abs(b) * 2; elipse(c, s * 23, -14 - p * 0.4, 8, 5.4, '#ff6a4d', s * -0.9); elipse(c, s * 26, -9 + p * 0.4, 7, 4, '#d8432f', s * -0.4); }
    forma(c, 'M-21 5Q-20-11 0-12T21 5Q17 20 0 20T-21 5z', '#c63a29'); forma(c, 'M-20 3Q-18-11 0-12T20 3Q14 11 0 11T-20 3z', '#ff6a4d');
    elipse(c, -8, -4, 6, 3, '#ffa48d', -0.4);
    for (const s of [-1, 1]) { risco(c, [[s * 6, -9], [s * 7, -17]], '#c63a29', 3.6); olho(c, s * 7, -20, 5.4, dx, dy); }
    curva(c, 'M-6 8Q0 12 6 8', '#7c1a12', 2.6);
  },
  aguaviva(c, e, t) {
    const p = Math.sin(t * 5), [dx, dy] = V[e.dir];
    sombra(c, 26, 14); c.save(); c.translate(0, p * 2.5 - 3);
    for (let i = -2; i <= 2; i++) curva(c, `M${i * 7} 2q${4 * p + 3} 7 0 13t${-p * 3} ${11 - Math.abs(i) * 2}`, i % 2 ? '#f9a8e6' : '#d86fd0', 4);
    const w = 23 + p * 1.6, h = 25 - p * 2;
    c.fillStyle = '#b84fc0'; c.beginPath(); c.ellipse(0, 3, w, h, 0, Math.PI, TAU); c.quadraticCurveTo(w * 0.8, 11, w * 0.45, 5); c.quadraticCurveTo(0, 12, -w * 0.45, 5); c.quadraticCurveTo(-w * 0.8, 11, -w, 3); c.fill();
    c.fillStyle = '#ee8fe0'; c.beginPath(); c.ellipse(-1.5, 0, w * 0.88, h * 0.86, 0, Math.PI, TAU); c.fill();
    elipse(c, -9, -13, 6, 4, '#ffd9f8', -0.6); olho(c, -7, -4, 4.8, dx, dy); olho(c, 7, -4, 4.8, dx, dy); c.restore();
  },
  baiacu(c, e, t) {
    const [dx, dy] = V[e.dir], r = e.bravo ? 23 : 18 + Math.sin(t * 3), k = e.bravo ? '#ff8a2a' : '#f7c63c', s = dx || 1;
    sombra(c, 25, 17);
    c.save(); c.translate(0, Math.sin(t * 4) * 1.6 - 2);
    forma(c, `M${-s * (r - 4)} 0l${-s * 13}${-9 + Math.sin(t * 12) * 3}q${s * 4} 9 0 18z`, '#c97a14');
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + 0.2, q = r + (e.bravo ? 8 : 4); risco(c, [[Math.cos(a) * (r - 4), Math.sin(a) * (r - 4)], [Math.cos(a) * q, Math.sin(a) * q]], '#a65c0c', 4); }
    elipse(c, 0, 0, r, r * 0.94, '#c97a14'); elipse(c, -1, -1.5, r - 1.5, r * 0.86, k); elipse(c, 0, r * 0.42, r * 0.72, r * 0.45, '#fff3d0'); elipse(c, -r * 0.4, -r * 0.55, r * 0.26, r * 0.15, '#fff0b8', -0.5);
    for (const p of [-1, 1]) { olho(c, p * 8 + dx * 3, -4, 6, dx, dy); if (e.bravo) risco(c, [[p * 13 + dx * 3, -13], [p * 4 + dx * 3, -9]], '#5d2c05', 3.4); }
    elipse(c, dx * 4, 8, 4, e.bravo ? 4.4 : 2.6, '#7c2f10'); c.restore();
  },
  moreia(c, e, t) {
    const [dx, dy] = V[e.dir], b = Math.sin(t * 13) * 7;
    sombra(c, 22, 19); c.save();
    if (dy) c.rotate(dy > 0 ? Math.PI / 2 : -Math.PI / 2); else if (dx < 0) c.scale(-1, 1);
    const corpo = `M-28 ${b * 0.7}C-20 ${-b} -10 ${b * 1.2} 0 ${b * 0.3}S10 0 14 0`;
    curva(c, corpo, '#1c6d58', 22); curva(c, corpo, '#37b98d', 17); c.setLineDash([1, 10]); curva(c, corpo, '#c9f56b', 6); c.setLineDash([]);
    elipse(c, 14, 0, 15, 13, '#1c6d58'); elipse(c, 14, -1, 14, 11.6, '#37b98d'); elipse(c, 10, -6, 5, 2.6, '#8fe8c0');
    forma(c, 'M29-1L14 4Q17 11 26 8z', '#7a1230'); risco(c, [[25, 1], [24, 4.4]], '#fff', 2.4); risco(c, [[20, 3], [19.4, 6]], '#fff', 2.4);
    elipse(c, 16, -6, 5, 5, e.bravo ? '#ffe14a' : '#fff'); elipse(c, 17.6, -6, 2, 3.4, '#14101f'); c.restore();
  },
  polvo(c, e, t) {
    const [dx, dy] = V[e.dir], fur = (5 - e.vida) / 4, m = fur > 0.6 ? '#e23c5b' : fur > 0.2 ? '#c044a0' : '#8f4fd6', s = fur > 0.6 ? '#8c1838' : fur > 0.2 ? '#71206a' : '#4d2494';
    c.save(); c.scale(1.5, 1.5); sombra(c, 21, 24);
    for (let i = 0; i < 6; i++) { const q = i - 2.5, o = Math.sin(t * 6 + i * 1.3) * 4, l = Math.sign(q); const d = `M${q * 6} 8Q${q * 11} ${20 + o} ${q * 11 + l * 4} ${14 - o * 0.6}t${l * 5}${-5 - o * 0.4}`; curva(c, d, s, 9); curva(c, d, m, 6); }
    const p = Math.sin(t * 4); elipse(c, 0, -5, 20, 21 + p, s); elipse(c, -1, -7, 18.4, 18.6 + p, m); elipse(c, -8, -17, 6, 4, 'rgba(255,255,255,.45)', -0.6);
    for (const k of [-1, 1]) { olho(c, k * 7.5, -3, 6.2, dx, dy); risco(c, [[k * 14, -12], [k * 3, -8]], s, 3.6); }
    curva(c, 'M-5 8Q0 4 5 8', '#2a0a30', 2.8); c.restore();
  }
};
function bicho(c, e, t) { c.save(); if (e.inv > 0 && Math.floor(t * 14) % 2) c.globalAlpha = 0.35; BICHO[e.tipo](c, e, t); c.restore(); }

/* ---------- minas e explosão ---------- */
function mina(c, pavio, t) {
  const p = 1 + Math.sin(t * 8) * 0.045, ritmo = pavio < 0.8 ? 16 : pavio < 1.6 ? 9 : 5, acesa = Math.sin(pavio * ritmo) > 0;
  sombra(c, 21, 19); c.save(); c.scale(p, 2 - p);
  for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + TAU / 16, x = Math.cos(a), y = Math.sin(a); risco(c, [[x * 17, y * 17], [x * 24, y * 24]], '#3a3f52', 6); elipse(c, x * 25, y * 25, 3.6, 3.6, '#aab3c4'); }
  elipse(c, 0, 0, 20.5, 20.5, '#171a26'); elipse(c, -1.5, -2, 18, 17.6, '#343a4e'); elipse(c, -7, -9, 6, 4, '#8791a8', -0.6);
  if (acesa) elipse(c, 0, 1, 12, 12, 'rgba(255,60,40,.35)');
  elipse(c, 0, 1, 7.4, 7.4, '#11131c'); elipse(c, 0, 1, 5.8, 5.8, acesa ? '#ff4a30' : '#7d1a14'); if (acesa) elipse(c, -1.6, -1, 2, 1.6, '#ffd9cf');
  c.restore();
}
// chamas: [x, y, ligações, tempo que falta]; as camadas são desenhadas por todas as casas, para não aparecer emenda
function chamas(c, lista, total, t) {
  for (const [w, cor] of [[27, '#ff5a1f'], [20, '#ffb52e'], [11, '#fff7d6']]) {
    c.fillStyle = cor;
    for (const [x, y, bits, f] of lista) {
      const k = 1 - f / total, q = w * (k < 0.15 ? k / 0.15 : Math.pow(1 - (k - 0.15) / 0.85, 0.55)) + Math.sin(t * 38 + x * 2.1 + y * 1.7) * 1.8;
      if (q <= 0) continue;
      c.save(); c.translate(x * 64, y * 64); c.beginPath(); c.arc(0, 0, q, 0, TAU); c.fill();
      for (let d = 0; d < 4; d++) if (bits & (1 << d)) c.fillRect(d === 3 ? -32.5 : d === 1 ? 0 : -q, d === 0 ? -32.5 : d === 2 ? 0 : -q, d % 2 ? 32.5 : q * 2, d % 2 ? q * 2 : 32.5);
      c.restore();
    }
  }
}

/* ---------- prêmios: cada um dentro de uma bolha ---------- */
const PREMIO = {
  mina: ['#2f4a86', c => { c.save(); c.scale(0.62, 0.62); mina(c, 1.75, 0); c.restore(); }],
  alcance: ['#8e2a1a', c => { forma(c, 'M0-18Q15-4 11 8Q8 17 0 17T-11 8Q-13 0-6-5Q-5 1-2 1Q-5-9 0-18z', '#ff7a24'); forma(c, 'M1-4Q8 4 6 10Q4 15 0 15T-6 10Q-6 5-1 1z', '#ffe05c'); }],
  rapidez: ['#1c6b45', c => { forma(c, 'M-15 13Q-17-2-4-15Q3-19 4-10L2 13Q-6 18-15 13z', '#ffd23f'); forma(c, 'M3 13L5-8Q7-15 13-7Q18 3 15 13Q9 17 3 13z', '#ffb01f'); curva(c, 'M-10 10L-4-9M-4 11L0-9M10 11L9-5', '#b06a10', 2.2); }],
  chute: ['#5b3a8c', c => { forma(c, 'M-10-17H3V1Q16 1 17 9V13H-10z', '#c9b49a'); caixa(c, -12, 11, 31, 6, 2, '#5a3b22'); curva(c, 'M-4-9H3M-4-3H3', '#7c5c3e', 2.6); }],
  escudo: ['#0f6d84', c => { forma(c, 'M0-18L15-12V0Q13 13 0 18Q-13 13-15 0V-12z', '#d6f7ff'); forma(c, 'M0-18L15-12V0Q13 13 0 18z', '#7fd2e6'); }],
  vida: ['#9c1f4a', c => { c.save(); c.translate(0, 7); c.scale(0.8, 0.8); mergulhadorCabeca(c, CORES[0]); c.restore(); }],
  ar: ['#1f5fa8', c => { caixa(c, -8, -10, 16, 28, 7, '#ffd23f'); caixa(c, 1, -9, 7, 26, 5, '#d99a12'); caixa(c, -4, -17, 8, 8, 2, '#8d95a3'); risco(c, [[-9, -16], [9, -16]], '#c7cedb', 3.4); }]
};
function mergulhadorCabeca(c, cor) {
  caixa(c, -16, 2, 32, 8, 4, cor.s); caixa(c, -4, -24, 8, 7, 2.5, cor.s); elipse(c, 0, -6, 18.5, 17, cor.s); elipse(c, -1, -7.5, 17, 15.4, cor.m); elipse(c, -6, -14, 7, 5, cor.l, -0.5);
  elipse(c, 0, -5, 13.5, 12, cor.s); elipse(c, 0, -5.4, 12, 10.6, cor.l); elipse(c, 0, -5, 10.4, 9, '#12394c');
  for (const p of [-4.4, 4.4]) { elipse(c, p, -4.5, 2.7, 4, '#fff'); elipse(c, p, -3.8, 1.4, 2.1, '#0a1a24'); }
}
function premio(c, tipo, t) {
  const [cor, f] = PREMIO[tipo]; sombra(c, 26, 17);
  c.save(); c.translate(0, Math.sin(t * 3.4) * 2 - 1);
  elipse(c, 0, 0, 27, 27, '#fff'); elipse(c, 0, 0, 24, 24, cor); f(c);
  curva(c, 'M-18-9Q-13-19-4-20', 'rgba(255,255,255,.75)', 3.4); c.restore();
}
// figura solta, para os menus
function icone(f, px = 128, zoom = 1) {
  const e = document.createElement('canvas'); e.width = e.height = px;
  const c = e.getContext('2d'); c.scale(px / 72, px / 72); c.translate(36, 38); c.scale(zoom, zoom); f(c); return e.toDataURL();
}
return { ZONAS, CORES, areia, rocha, coral, escotilha, mergulhador, mergulhadorCabeca, bicho, mina, chamas, premio, icone, elipse, acaso };
})();
