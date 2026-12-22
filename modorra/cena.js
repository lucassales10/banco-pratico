// Quarto da Modorra — tudo o que se vê: texturas, navio, objetos, o Vigia e o filtro final.
// Nenhuma imagem é carregada: as texturas são desenhadas em canvas na abertura.
(function (raiz) {
'use strict';
const T = raiz.THREE, R = raiz.Regras, { C, W, H, lim } = R;
const ALTO = 2.6, VAO = 2.24;

// ------------------------------------------------------------ texturas
const sorte = R.semente(1987), rnd = (a, b) => a + sorte() * (b - a);
function tela(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }
function tex(c, cor, rep) { const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = rep === false ? T.ClampToEdgeWrapping : T.RepeatWrapping; if (cor) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
function sujeira(g, w, h, n, cor, rmin, rmax) { for (let i = 0; i < n; i++) { const x = rnd(0, w), y = rnd(0, h), r = rnd(rmin, rmax), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, cor); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); } }
function graos(g, w, h, f) { const d = g.getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) { const k = (sorte() - .5) * f; d.data[i] += k; d.data[i + 1] += k; d.data[i + 2] += k; } g.putImageData(d, 0, 0); }
function escorrido(g, x, y, l, larg, cor) { const gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, cor); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(x - larg, y); g.quadraticCurveTo(x - larg * .3, y + l * .5, x, y + l); g.quadraticCurveTo(x + larg * .4, y + l * .5, x + larg, y); g.fill(); }

function texParede() {
  const rel = tela(512, 512, (g, w, h) => { g.fillStyle = '#999'; g.fillRect(0, 0, w, h); g.strokeStyle = '#333'; g.lineWidth = 5; g.strokeRect(0, 0, w, h); g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 512); g.stroke(); g.fillStyle = '#ccc'; g.fillRect(0, 296, w, 12); for (const x of [14, 242, 270, 498]) for (let y = 16; y < 512; y += 40) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fillStyle = '#eee'; g.fill(); } sujeira(g, w, h, 60, 'rgba(40,40,40,.5)', 6, 34); graos(g, w, h, 26); });
  const cor = tela(512, 512, (g, w, h) => {
    g.fillStyle = '#d8d6c6'; g.fillRect(0, 0, w, 300); g.fillStyle = '#6f8078'; g.fillRect(0, 300, w, 212); g.fillStyle = '#3c4642'; g.fillRect(0, 296, w, 8); g.fillStyle = '#2b2a27'; g.fillRect(0, 488, w, 24);
    sujeira(g, w, h, 40, 'rgba(58,44,28,.30)', 30, 120); sujeira(g, w, h, 26, 'rgba(20,24,20,.42)', 20, 90);
    for (let i = 0; i < 26; i++) escorrido(g, rnd(0, w), rnd(0, 380), rnd(60, 220), rnd(2, 9), `rgba(${rnd(80, 125) | 0},${rnd(38, 56) | 0},20,${rnd(.3, .75)})`);
    for (let i = 0; i < 40; i++) { const x = rnd(0, w), y = rnd(0, h), r = rnd(3, 20); g.fillStyle = `rgba(${rnd(66, 100) | 0},${rnd(32, 46) | 0},18,.8)`; g.beginPath(); for (let a = 0; a < 7; a += .6) g.lineTo(x + Math.cos(a) * r * rnd(.5, 1), y + Math.sin(a) * r * rnd(.4, 1)); g.fill(); }
    g.strokeStyle = 'rgba(25,20,14,.8)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 512); g.stroke();
    const gr = g.createLinearGradient(0, 380, 0, 512); gr.addColorStop(0, 'rgba(10,14,10,0)'); gr.addColorStop(1, 'rgba(10,14,10,.8)'); g.fillStyle = gr; g.fillRect(0, 380, w, 132); graos(g, w, h, 20);
  });
  return [tex(cor, 1), tex(rel)];
}
function texPiso() {
  const losango = (g, k) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.save(); g.translate(x * 32 + 16, y * 32 + 16); g.rotate((x + y) % 2 ? .78 : -.78); g.fillStyle = k; g.beginPath(); g.ellipse(0, 0, 13, 3.4, 0, 0, 7); g.fill(); g.restore(); } };
  const rel = tela(512, 512, (g, w, h) => { g.fillStyle = '#555'; g.fillRect(0, 0, w, h); losango(g, '#ddd'); graos(g, w, h, 20); });
  const cor = tela(512, 512, (g, w, h) => { g.fillStyle = '#5a5c56'; g.fillRect(0, 0, w, h); losango(g, '#777a72'); sujeira(g, w, h, 34, 'rgba(60,34,16,.55)', 20, 90); sujeira(g, w, h, 30, 'rgba(8,10,9,.6)', 20, 110); graos(g, w, h, 26); });
  const rug = tela(256, 256, (g, w, h) => { g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, w, h); sujeira(g, w, h, 14, 'rgba(0,0,0,.95)', 16, 60); });
  return [tex(cor, 1), tex(rel), tex(rug)];
}
const texTeto = () => tex(tela(256, 256, (g, w, h) => { g.fillStyle = '#6d6c64'; g.fillRect(0, 0, w, h); sujeira(g, w, h, 30, 'rgba(50,28,14,.36)', 10, 60); g.fillStyle = '#2a2925'; g.fillRect(0, 0, w, 10); g.fillRect(0, 0, 10, h); graos(g, w, h, 24); }), 1);
const texMetal = () => tex(tela(256, 256, (g, w, h) => { g.fillStyle = '#d6d6d2'; g.fillRect(0, 0, w, h); sujeira(g, w, h, 40, 'rgba(90,50,24,.34)', 6, 40); for (let i = 0; i < 16; i++) escorrido(g, rnd(0, w), rnd(0, 160), rnd(30, 110), rnd(1, 5), 'rgba(84,42,18,.7)'); g.strokeStyle = 'rgba(0,0,0,.16)'; for (let i = 0; i < 60; i++) { g.beginPath(); const x = rnd(0, w), y = rnd(0, h); g.moveTo(x, y); g.lineTo(x + rnd(-30, 30), y + rnd(-6, 6)); g.stroke(); } graos(g, w, h, 24); }), 1);
const texMadeira = () => tex(tela(256, 256, (g, w, h) => { g.fillStyle = '#c4b8a2'; g.fillRect(0, 0, w, h); for (let i = 0; i < 150; i++) { g.strokeStyle = `rgba(${rnd(50, 90) | 0},${rnd(30, 50) | 0},20,${rnd(.08, .4)})`; g.lineWidth = rnd(.5, 3); const y = rnd(0, h); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + rnd(-7, 7), 170, y + rnd(-7, 7), 256, y); g.stroke(); } for (let i = 0; i < 4; i++) { g.fillStyle = '#1c120a'; g.fillRect(0, i * 64, w, 3); } sujeira(g, w, h, 16, 'rgba(16,12,8,.6)', 12, 50); graos(g, w, h, 18); }), 1);
const texPano = () => tex(tela(128, 128, (g, w, h) => { g.fillStyle = '#ddd'; g.fillRect(0, 0, w, h); for (let i = 0; i < 128; i += 3) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(i, 0, 1, h); g.fillRect(0, i, w, 1); } sujeira(g, w, h, 14, 'rgba(60,44,22,.6)', 8, 34); graos(g, w, h, 20); }), 1);
function texRosto() {
  return tex(tela(512, 512, (g, w, h) => {
    g.fillStyle = '#a9b0a0'; g.fillRect(0, 0, w, h); sujeira(g, w, h, 60, 'rgba(66,84,78,.5)', 10, 60); sujeira(g, w, h, 40, 'rgba(210,214,196,.4)', 8, 40);
    const m = 256; // a frente do rosto cai no meio da textura
    g.lineCap = 'round'; for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(${rnd(44, 80) | 0},60,${rnd(70, 96) | 0},${rnd(.14, .42)})`; g.lineWidth = rnd(.6, 2.6); g.beginPath(); let x = m + rnd(-120, 120), y = rnd(90, 420); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += rnd(-16, 16); y += rnd(-6, 20); g.lineTo(x, y); } g.stroke(); }
    for (const s of [-1, 1]) { const x = m + s * 42; let gr = g.createRadialGradient(x, 218, 4, x, 222, 46); gr.addColorStop(0, '#000'); gr.addColorStop(.55, 'rgba(8,6,8,.96)'); gr.addColorStop(1, 'rgba(30,26,32,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, 222, 40, 48, s * .16, 0, 7); g.fill(); escorrido(g, x + s * 4, 246, 130, 9, 'rgba(6,8,10,.9)'); escorrido(g, x - s * 9, 250, 80, 5, 'rgba(6,8,10,.8)'); }
    g.fillStyle = 'rgba(30,30,34,.6)'; g.beginPath(); g.ellipse(m - 7, 286, 5, 9, .3, 0, 7); g.ellipse(m + 7, 286, 5, 9, -.3, 0, 7); g.fill();
    const gr = g.createRadialGradient(m, 346, 8, m, 346, 62); gr.addColorStop(0, '#000'); gr.addColorStop(.6, 'rgba(10,4,6,.95)'); gr.addColorStop(1, 'rgba(40,20,24,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(m, 348, 36, 60, 0, 0, 7); g.fill();
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.28; g.strokeStyle = 'rgba(40,36,44,.6)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(m + Math.cos(a) * 34, 348 + Math.sin(a) * 56); g.lineTo(m + Math.cos(a) * rnd(44, 60), 348 + Math.sin(a) * rnd(66, 86)); g.stroke(); }
    graos(g, w, h, 26);
  }), 1, false);
}

// ------------------------------------------------------------ montagem em lotes
class Lote { // junta milhares de peças em poucas malhas, por material e por trecho do navio
  constructor(mats) { this.mats = mats; this.l = new Map(); this.m = new T.Matrix4(); this.cor = new T.Color(); }
  balde(mat, x) { const k = mat + '|' + Math.floor(x / (C * 7)); let b = this.l.get(k); if (!b) this.l.set(k, b = { mat, p: [], n: [], u: [], c: [] }); return b; }
  geo(mat, g, cor, m) {
    const mm = m || this.m, q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, n = q.attributes.normal, u = q.attributes.uv, v = new T.Vector3(), nm = new T.Matrix3().getNormalMatrix(mm), b = this.balde(mat, mm.elements[12]); this.cor.set(cor);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mm); b.p.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); b.n.push(v.x, v.y, v.z); b.u.push(u.getX(i), u.getY(i)); b.c.push(this.cor.r, this.cor.g, this.cor.b); }
    g.dispose(); if (q !== g) q.dispose();
  }
  quad(mat, a, b, c, d, n, cor, uv) { const q = this.balde(mat, (a[0] + c[0]) / 2); this.cor.set(cor); for (const [p, i] of [[a, 0], [b, 1], [c, 2], [a, 0], [c, 2], [d, 3]]) { q.p.push(...p); q.n.push(...n); q.u.push(uv[i][0], uv[i][1]); q.c.push(this.cor.r, this.cor.g, this.cor.b); } }
  fim(cena) {
    for (const b of this.l.values()) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3)); const m = new T.Mesh(g, this.mats[b.mat]); m.castShadow = b.mat !== 'teto' && b.mat !== 'piso'; m.receiveShadow = true; m.matrixAutoUpdate = false; cena.add(m); }
    this.l.clear();
  }
}
function caixaUV(w, h, d) { // caixa com textura em escala de metros
  const g = new T.BoxGeometry(w, h, d), u = g.attributes.uv, dim = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < u.count; i++) { const [a, b] = dim[i / 4 | 0]; u.setXY(i, u.getX(i) * a / 1.4 + .13 * (i / 4 | 0), u.getY(i) * b / 1.4); }
  return g;
}
// pincel: desenha peças no sistema local de um móvel (frente = +z)
function pincel(lote, x, z, rot, y) {
  const base = new T.Matrix4().makeRotationY(rot * Math.PI / 2).setPosition(x, y || 0, z), q = new T.Quaternion(), e = new T.Euler(), m = new T.Matrix4(), um = new T.Vector3(1, 1, 1);
  const mat = (px, py, pz, rx, ry, rz) => m.compose(new T.Vector3(px, py, pz), q.setFromEuler(e.set(rx || 0, ry || 0, rz || 0)), um).premultiply(base);
  return {
    cx: (t, cor, w, h, d, px, py, pz, rx, ry, rz) => lote.geo(t, caixaUV(w, h, d), cor, mat(px, py, pz, rx, ry, rz)),
    ci: (t, cor, r0, r1, h, px, py, pz, rx, ry, rz, s) => lote.geo(t, new T.CylinderGeometry(r0, r1, h, s || 12), cor, mat(px, py, pz, rx, ry, rz)),
    ge: (t, cor, g, px, py, pz, rx, ry, rz) => lote.geo(t, g, cor, mat(px, py, pz, rx, ry, rz)),
    base
  };
}
function capa(p, cor, x, z, incl) { // capa de oleado pendurada no gancho
  const g = new T.LatheGeometry([[.02, 1.72], [.1, 1.68], [.2, 1.5], [.21, 1.2], [.25, .8], [.31, .42]].map(a => new T.Vector2(...a)), 14), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const y = a.getY(i), an = Math.atan2(a.getZ(i), a.getX(i)), k = 1 + .16 * Math.sin(an * 5 + x * 9) * (1.75 - y); a.setX(i, a.getX(i) * k); a.setZ(i, a.getZ(i) * k * .62); } g.computeVertexNormals();
  p.ge('pano2', cor, g, x, 0, z, 0, 0, incl); for (const s of [-1, 1]) p.ci('pano2', cor, .06, .085, .72, x + s * .24, 1.16, z, 0, 0, s * .12, 8);
  p.ge('pano2', cor, new T.SphereGeometry(.15, 12, 8, 0, 6.3, 0, 1.7), x, 1.66, z);
}

const DESENHO = {
  beliche(p) { const f = '#4b5551'; for (const x of [-.96, .96]) for (const z of [-.41, .41]) p.cx('metal', f, .06, 1.75, .06, x, .87, z); for (const y of [.42, 1.28]) { p.cx('metal', f, 1.96, .07, .88, 0, y, 0); p.cx('pano', '#8d8a74', 1.86, .15, .8, 0, y + .11, 0); p.cx('pano', '#c9c4ae', .42, .11, .6, -.68, y + .22, 0, 0, .1); p.cx('pano', y > 1 ? '#39463f' : '#5b3a30', 1.1, .06, .84, .3, y + .2, .02, 0, 0, .02); } for (let i = 0; i < 4; i++) p.cx('metal', f, .3, .03, .03, .72, .5 + i * .28, .46); },
  mesa(p) { p.cx('madeira', '#7d5c3c', 1.5, .06, .75, 0, .75, 0); for (const x of [-.68, .68]) p.cx('metal', '#4a4f4b', .06, .72, .66, x, .36, 0); p.cx('madeira', '#6b4c30', .5, .16, .6, .36, .63, .02); p.ci('metal', '#8e8f86', .045, .04, .1, -.6, .83, -.18); },
  mesao(p) { p.cx('madeira', '#6e5236', 3.4, .07, .95, 0, .745, 0); for (const x of [-1.4, 0, 1.4]) p.ci('metal', '#4a4f4b', .07, .16, .72, x, .36, 0); for (let i = 0; i < 6; i++) { p.ci('metal', '#c6c6ba', .12, .09, .025, -1.4 + (i % 3) * 1.35 + (i > 2 ? .2 : 0), .795, i > 2 ? .3 : -.3, 0, 0, i === 4 ? .2 : 0, 16); } p.ci('metal', '#8f8f84', .045, .04, .1, .7, .83, .1, 1.57); },
  banco(p) { p.cx('madeira', '#6e5236', 3.4, .06, .34, 0, .43, 0); for (const x of [-1.4, 1.4]) p.cx('metal', '#444', .06, .42, .3, x, .21, 0); },
  fogao(p) { p.cx('metal', '#8b8d86', 1.8, .9, .7, 0, .45, 0); p.cx('metal', '#1d1d1c', 1.7, .04, .6, 0, .92, 0); for (const x of [-.6, 0, .6]) { p.cx('metal', '#3a3b38', .5, .5, .03, x, .42, .355); p.ci('metal', '#222', .14, .14, .03, x, .95, 0); } p.ci('metal', '#6f6f68', .2, .17, .3, -.6, 1.11, 0); p.ci('metal', '#a08c5e', .15, .15, .2, .6, 1.06, .05); p.cx('metal', '#6d6f69', 1.7, .4, .5, 0, 2.1, -.08); },
  bancada(p) { p.cx('metal', '#7b7f78', 2.4, .86, .6, 0, .43, -.02); p.cx('metal', '#a9aba2', 2.4, .05, .65, 0, .9, 0); for (const x of [-.8, 0, .8]) { p.cx('metal', '#666a63', .76, .7, .02, x, .42, .29); p.cx('metal', '#222', .2, .03, .03, x, .72, .31); } p.cx('metal', '#232524', .6, .03, .42, -.6, .925, 0); p.ci('metal', '#b0b0a6', .015, .015, .3, -.6, 1.05, -.25); p.ci('metal', '#a33', .05, .05, .16, .9, 1.0, -.1); },
  maca(p) { p.cx('metal', '#8f9690', 1.95, .06, .72, 0, .6, 0); p.cx('pano', '#b9bdae', 1.9, .13, .68, 0, .69, 0); p.cx('pano', '#d6d5c4', .4, .1, .5, -.7, .79, 0); p.cx('pano', '#5a2a22', .5, .012, .44, .1, .762, .05, 0, .4); for (const x of [-.85, .85]) for (const z of [-.3, .3]) p.ci('metal', '#8f9690', .025, .025, .58, x, .29, z); p.ci('metal', '#a9aca4', .015, .015, 1.9, 1.08, .95, -.3); p.cx('pano', '#c3ccc0', .14, .24, .04, 1.08, 1.78, -.3); },
  lavadora(p) { p.cx('metal', '#c3c7c0', .78, 1.0, .74, 0, .5, 0); p.ge('metal', '#555', new T.TorusGeometry(.22, .035, 8, 20), 0, .48, .38); p.ci('metal', '#0c0f0f', .2, .2, .02, 0, .48, .375, 1.57); p.cx('metal', '#333', .6, .1, .02, 0, .9, .375); },
  caixote(p) { p.cx('madeira', '#a5815a', 1.08, 1.08, 1.08, 0, .54, 0); for (const y of [.06, 1.02]) p.cx('madeira', '#7d5f40', 1.15, .12, 1.15, 0, y, 0); for (const s of [-1, 1]) p.cx('madeira', '#7d5f40', .12, 1.24, .04, 0, .54, s * .555, 0, 0, .72); },
  pilha(p) { p.cx('madeira', '#97734d', 1.24, 1.08, 1.24, 0, .54, 0); p.cx('madeira', '#7a5a3a', 1.3, .1, 1.3, 0, 1.05, 0); p.cx('madeira', '#7a5a3a', 1.3, .1, 1.3, 0, .06, 0); p.cx('madeira', '#a5815a', 1.06, 1.06, 1.06, .05, 1.64, -.03, 0, .16); },
  tambor(p) { p.ci('metal', '#7a3126', .3, .3, .9, 0, .45, 0, 0, 0, 0, 18); for (const y of [.05, .32, .6, .88]) p.ci('metal', '#5b231b', .315, .315, .04, 0, y, 0, 0, 0, 0, 18); },
  armario(p) { const c = '#66756e'; p.cx('metal', c, .95, 2.06, .04, 0, 1.03, -.27); for (const s of [-1, 1]) p.cx('metal', c, .04, 2.06, .56, s * .455, 1.03, 0); p.cx('metal', c, .95, .05, .58, 0, 2.05, 0); p.cx('metal', '#3a4440', .95, .1, .56, 0, .05, 0); p.cx('metal', '#718179', .87, 1.92, .03, 0, 1.06, .26); for (let i = 0; i < 6; i++) p.cx('metal', '#0b0e0d', .5, .022, .012, 0, 1.52 + i * .06, .277); p.cx('metal', '#c9c9bd', .03, .17, .04, .34, 1.08, .29); },
  motor(p) {
    p.cx('metal', '#4c5a50', 9.6, .5, 2.7, 0, .25, 0); p.cx('metal', '#5a6b5f', 8.6, 1.0, 1.5, -.2, 1.0, 0);
    for (let i = 0; i < 6; i++) { const x = -3.7 + i * 1.36; p.ci('metal', '#66776a', .42, .46, .72, x, 1.82, 0, 0, 0, 0, 14); p.ci('metal', '#8f7440', .1, .1, .1, x, 2.2, .2); for (const s of [-1, 1]) { p.ci('metal', '#39423c', .1, .1, 1.1, x, 1.3, s * .98, .35 * s); p.cx('metal', '#38423c', .7, .55, .05, x, .92, s * .78); } }
    p.ci('metal', '#7a3126', .2, .2, 9, -.2, 2.05, -.9, 0, 0, 1.57); p.ci('metal', '#8a8a7e', .13, .13, 9, -.2, 1.55, 1.12, 0, 0, 1.57); p.ci('metal', '#3a403b', 1.05, 1.05, .4, 4.4, 1.1, 0, 0, 0, 1.57, 24);
  },
  painel(p) { p.cx('metal', '#6a736c', 1.7, 1.95, .34, 0, .975, -.02); p.cx('metal', '#4a524c', 1.5, 1.2, .03, 0, 1.25, .16); for (let i = 0; i < 3; i++) { p.cx('metal', '#15110c', .3, .5, .04, -.46 + i * .46, 1.35, .175); p.cx('metal', '#b18a43', .1, .05, .04, -.46 + i * .46, 1.55, .19); p.cx('metal', '#b18a43', .1, .05, .04, -.46 + i * .46, 1.15, .19); } p.cx('metal', '#a92a1c', .09, .3, .1, .6, .82, .2, .5); for (let i = 0; i < 4; i++) p.ci('metal', '#222', .05, .05, .03, -.5 + i * .22, .85, .18, 1.57); },
  console(p) { p.cx('metal', '#59625d', 2.6, .78, .75, 0, .39, 0); p.cx('metal', '#454d49', 2.6, .85, .3, 0, 1.2, -.22); for (let i = 0; i < 7; i++) p.ci('metal', i % 3 ? '#151716' : '#a58a4a', .05, .05, .04, -1.1 + i * .35, 1.05, -.06, 1.57); for (let i = 0; i < 3; i++) p.cx('metal', '#0e100f', .5, .2, .02, -.8 + i * .8, 1.36, -.065); p.cx('metal', '#111', .22, .06, .08, .5, .83, .15, 0, .4); p.ci('metal', '#111', .035, .035, .3, .5, .82, .25, 0, 0, 1.2); },
  estante(p) { const c = '#5c4a36'; for (const s of [-1, 1]) p.cx('madeira', c, .05, 2.05, .36, s * .83, 1.02, 0); p.cx('madeira', c, 1.7, 2.05, .03, 0, 1.02, -.16); for (let i = 0; i < 5; i++) { p.cx('madeira', c, 1.66, .04, .34, 0, .06 + i * .48, 0); if (i < 4) for (let k = 0; k < 9; k++) if (rnd(0, 1) < .74) { const h = rnd(.2, .36); p.cx('pano', ['#5b2f26', '#2f4340', '#6d6248', '#3a3a3c', '#79745f'][k % 5], rnd(.05, .13), h, .22, -.7 + k * .17, .09 + i * .48 + h / 2, 0, 0, 0, rnd(-.12, .12)); } } },
  tanque(p) { p.ci('metal', '#5d6f66', .8, .8, 2.0, 0, 1.15, 0, 0, 0, 0, 22); p.ge('metal', '#5d6f66', new T.SphereGeometry(.8, 20, 8, 0, 6.3, 0, 1.2), 0, 2.0, 0); for (const y of [.5, 1.7]) p.ci('metal', '#3f4c46', .82, .82, .07, 0, y, 0, 0, 0, 0, 22); p.ge('metal', '#a32a1c', new T.TorusGeometry(.18, .025, 8, 20), 0, 1.1, .92); p.ci('metal', '#444', .03, .03, .2, 0, 1.1, .85, 1.57); },
  bomba(p) { p.cx('metal', '#3f4a45', 1.2, .16, .9, 0, .08, 0); p.ci('metal', '#51665a', .3, .3, .7, -.15, .5, 0, 0, 0, 1.57, 18); p.ci('metal', '#7a3126', .12, .12, .6, .42, .6, 0); p.ci('metal', '#8a8a7e', .07, .07, 1.7, .42, 1.6, 0); },
  cabideiro(p) { p.cx('madeira', '#5c4a36', 2.6, .1, .05, 0, 1.86, -.2); for (let i = 0; i < 4; i++) { p.ci('metal', '#999', .012, .012, .12, -.98 + i * .65, 1.84, -.13, 1.2); if (i !== 2) capa(p, ['#a8801a', '#8f6d18', '', '#9a7a22'][i], -.98 + i * .65, .06, rnd(-.04, .04)); } },
  ganchos(p) { p.ci('metal', '#8b908c', .03, .03, 2.7, 0, 2.35, 0, 0, 0, 1.57); for (const x of [-.8, .1, .9]) { const c = '#7a4038'; p.ci('metal', '#aaa', .01, .01, .4, x, 2.15, 0); p.ge('pano', c, new T.SphereGeometry(.24, 12, 10).scale(.9, 2.3, .7), x, 1.4, 0, 0, x * 3, .05); p.ci('pano', '#c9b9a4', .05, .07, .3, x, 1.95, 0); p.ge('pano', '#a88f7c', new T.SphereGeometry(.16, 10, 8).scale(1, 1.4, .6), x + .06, 1.25, .1); } },
  barco(p) { const g = new T.SphereGeometry(1, 20, 14).scale(.92, .72, 2.45); p.ge('metal', '#c2491d', g, 0, .72, 0); p.cx('metal', '#e6e0cf', 1.9, .07, 4.2, 0, .72, 0); p.ge('metal', '#a93c17', new T.SphereGeometry(1, 16, 10, 0, 6.3, 0, 1.6).scale(.7, .62, 1.6), 0, .75, -.3); for (const z of [-1.2, -.3, .6]) p.cx('metal', '#0c1413', 1.36, .2, .34, 0, 1.0, z); for (const z of [-1.9, 1.9]) { p.ci('metal', '#8d918b', .05, .05, 1.7, 0, 1.75, z); } }
};

// ------------------------------------------------------------ o navio
function montarNavio(cena, navio, pag) {
  const [pc, pr] = texParede(), [fc, fr, fg] = texPiso(), me = texMetal(), ma = texMadeira(), pa = texPano();
  const M = o => new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: .8, metalness: .08 }, o));
  const mats = { parede: M({ map: pc, bumpMap: pr, bumpScale: 1.6, roughness: .62 }), piso: M({ map: fc, bumpMap: fr, bumpScale: 1.4, roughnessMap: fg, roughness: .85, metalness: .25 }), teto: M({ map: texTeto(), roughness: .95 }), metal: M({ map: me, bumpMap: me, bumpScale: .5, roughness: .5, metalness: .3 }), madeira: M({ map: ma, bumpMap: ma, bumpScale: .6, roughness: .72 }), pano: M({ map: pa, roughness: .95 }), pano2: M({ map: me, roughness: .32, side: T.DoubleSide }) };
  const L = new Lote(mats), tom = new T.Color(), branco = new T.Color('#ffffff');
  const corDe = (x, y) => { const s = navio.sala((x + .5) * C, (y + .5) * C); return tom.set(s && s.tom ? s.tom : 0x8d9488).lerp(branco, .28).getHex(); };
  const u4 = (a, b, h) => [[a, 0], [b, 0], [b, h], [a, h]];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!navio.v(x, y)) continue; const a = x * C, b = z0(y), c = a + C, d = b + C, cor = corDe(x, y), porta = navio.v(x, y) === 2;
    L.quad('piso', [a, 0, d], [c, 0, d], [c, 0, b], [a, 0, b], [0, 1, 0], cor, [[a / 2, -d / 2], [c / 2, -d / 2], [c / 2, -b / 2], [a / 2, -b / 2]]);
    const t = porta ? VAO : ALTO; L.quad('teto', [a, t, b], [c, t, b], [c, t, d], [a, t, d], [0, -1, 0], cor, [[a / 1.3, b / 1.3], [c / 1.3, b / 1.3], [c / 1.3, d / 1.3], [a / 1.3, d / 1.3]]);
    if (porta) continue;
    const r = (nx, ny, p, q, n, i) => { const v = navio.v(nx, ny); if (v === 1) return; const uv = u4(i / 1, i + 1, 1);
      if (!v) L.quad('parede', [p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], ALTO, q[1]], [p[0], ALTO, p[1]], n, cor, uv);
      else { // vão de porta: duas ombreiras e a verga
        const j = (C - 1.5) / 2 / C, m = (k, l, y0, y1) => { const P = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k], Q = [p[0] + (q[0] - p[0]) * l, p[1] + (q[1] - p[1]) * l]; L.quad('parede', [P[0], y0, P[1]], [Q[0], y0, Q[1]], [Q[0], y1, Q[1]], [P[0], y1, P[1]], n, cor, [[i + k, y0 / ALTO], [i + l, y0 / ALTO], [i + l, y1 / ALTO], [i + k, y1 / ALTO]]); };
        m(0, j, 0, ALTO); m(1 - j, 1, 0, ALTO); m(j, 1 - j, VAO, ALTO);
      } };
    r(x, y - 1, [a, b], [c, b], [0, 0, 1], x); r(x, y + 1, [c, d], [a, d], [0, 0, -1], x); r(x - 1, y, [a, d], [a, b], [1, 0, 0], y); r(x + 1, y, [c, b], [c, d], [-1, 0, 0], y);
  }
  // miolo das portas, soleiras e molduras
  for (const p of navio.portas) {
    const cx = R.mundo(p.x), cz = R.mundo(p.y), P = pincel(L, cx, cz, p.eixo === 'z' ? 0 : 1), c = '#4d5752';
    for (const s of [-1, 1]) { P.cx('metal', '#5c6660', .02, VAO, C, s * .75, VAO / 2, 0); for (const z of [-1.3, 1.3]) { P.cx('metal', c, .1, VAO + .1, .12, s * .79, VAO / 2 + .05, z); } }
    for (const z of [-1.3, 1.3]) { P.cx('metal', c, 1.68, .1, .12, 0, VAO + .05, z); }
    P.cx('metal', '#8a6a24', 1.5, .02, .16, 0, .012, 0);
  }
  // corredores: corrimão, canos e eletrocalha
  const armOcupa = (x, z) => navio.moveis.some(m => m.h > .5 && Math.abs(m.x - x) < 1.5 && Math.abs(m.z - z) < 1.5);
  for (const k of R.CORREDORES) { const [x0, y0, x1, y1] = k.r, hor = y0 === y1; for (let i = 0; i <= (hor ? x1 - x0 : y1 - y0); i++) { const x = hor ? x0 + i : x0, y = hor ? y0 : y0 + i, P = pincel(L, R.mundo(x), R.mundo(y), hor ? 0 : 1);
    P.ci('metal', '#7a3126', .06, .06, C, 0, 2.44, -.98, 0, 0, 1.57, 8); P.ci('metal', '#6f7a72', .1, .1, C, 0, 2.38, -.74, 0, 0, 1.57, 10); P.ci('metal', '#8a8a7e', .035, .035, C, 0, 2.5, -.55, 0, 0, 1.57, 6); if (i % 2) P.ci('metal', '#3a403c', .13, .13, .1, .4, 2.38, -.74, 0, 0, 1.57, 10); P.cx('metal', '#3d4540', C, .05, .2, 0, 2.52, .85); P.cx('metal', '#474f4a', .1, .1, C, -1.2, 2.55, 0);
    for (const s of [-1, 1]) { const nx = hor ? x : x + (s > 0 ? 1 : -1), ny = hor ? y + s : y; if (navio.v(nx, ny) || armOcupa(R.mundo(x), R.mundo(y))) continue; const zz = hor ? s : s; P.ci('madeira', '#6b4a2c', .03, .03, C - .2, 0, .95, zz * 1.21, 0, 0, 1.57, 8); for (const q of [-1, 1]) P.cx('metal', '#999', .03, .06, .1, q, .92, zz * 1.26); } } }
  for (const m of navio.moveis) DESENHO[m.tipo](pincel(L, m.x, m.z, m.rot));
  // vigias (janelas redondas) nas salas de costado
  const vidros = [];
  for (const s of R.SALAS) for (const [k, n] of [[1, 1], [3, 1], [5, 1]]) { const norte = s.r[1] === 1, sul = s.r[3] === 17, x = (s.r[0] + k / 2 + .3) * C; if (!(norte || sul) || x > (s.r[2] + 1) * C - .5) continue; const z = norte ? C + .02 : 18 * C - .02, P = pincel(L, x, z, norte ? 0 : 2); P.ge('metal', '#8f7440', new T.TorusGeometry(.24, .045, 8, 24), 0, 1.72, .02); vidros.push([x, z + (norte ? .015 : -.015), norte ? 0 : Math.PI]); }
  L.fim(cena);

  const vidro = new T.InstancedMesh(new T.CircleGeometry(.23, 24), new T.MeshBasicMaterial({ color: 0x1b3a44, map: tex(tela(64, 64, g => { const r = g.createLinearGradient(0, 0, 0, 64); r.addColorStop(0, '#9ab'); r.addColorStop(.52, '#567'); r.addColorStop(.56, '#122'); r.addColorStop(1, '#344'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }), 1, false) }), vidros.length), mm = new T.Matrix4(); vidros.forEach((v, i) => vidro.setMatrixAt(i, mm.makeRotationY(v[2]).setPosition(v[0], 1.72, v[1]))); cena.add(vidro);

  // placas das portas
  const nomes = R.SALAS.map(s => s.nome), at = tela(1024, 1024, g => { g.fillStyle = '#d8d2bd'; g.fillRect(0, 0, 1024, 1024); nomes.forEach((n, i) => { const y = i * 68; g.fillStyle = i % 2 ? '#cfc8b0' : '#d8d2bd'; g.fillRect(0, y, 1024, 68); g.strokeStyle = '#23211c'; g.lineWidth = 4; g.strokeRect(5, y + 5, 1014, 58); g.fillStyle = '#23211c'; g.font = '800 48px "Big Shoulders Stencil Display", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 512, y + 37); }); sujeira(g, 1024, 1024, 90, 'rgba(70,36,14,.5)', 12, 60); }), atT = tex(at, 1, false);
  const mPlaca = new T.MeshStandardMaterial({ map: atT, roughness: .6, emissive: 0xffffff, emissiveMap: atT, emissiveIntensity: .035 });
  for (const p of navio.portas) { if (!p.sala) continue; const i = R.SALAS.findIndex(s => s.id === p.sala); for (const k of [-1, 1]) { const x = p.eixo === 'x' ? p.x + k : p.x, y = p.eixo === 'x' ? p.y : p.y + k, s = navio.sala(R.mundo(x), R.mundo(y)); if (!s || s.id === p.sala) continue; const g = new T.PlaneGeometry(1.36, .2), u = g.attributes.uv; for (let q = 0; q < 4; q++) u.setY(q, 1 - (i * 68 + (u.getY(q) ? 0 : 68)) / 1024); const m = new T.Mesh(g, mPlaca), o = C / 2 + .07; m.position.set(R.mundo(p.x) + (p.eixo === 'x' ? k * o : 0), 2.42, R.mundo(p.y) + (p.eixo === 'x' ? 0 : k * o)); m.rotation.y = p.eixo === 'x' ? k * Math.PI / 2 : k > 0 ? 0 : Math.PI; cena.add(m); } }

  // riscos na tinta: a contagem que não fecha
  const risco = (txt, x, y, z, ry, w) => { const c = tela(512, 256, g => { g.strokeStyle = g.fillStyle = 'rgba(28,10,6,.9)'; g.lineCap = 'round'; if (txt === '#') { for (let i = 0; i < 12; i++) { const gx = 50 + i * 30 + (i > 4 ? 16 : 0) + (i > 9 ? 16 : 0); g.lineWidth = i === 11 ? 11 : 6; g.beginPath(); g.moveTo(gx + rnd(-5, 5), 60 + rnd(-10, 10)); g.lineTo(gx + rnd(-8, 8), 190 + rnd(-14, 14)); g.stroke(); } } else { g.font = '400 92px "Special Elite", monospace'; g.textAlign = 'center'; const l = txt.split('|'); l.forEach((t, i) => { for (let k = 0; k < 3; k++) g.fillText(t, 256 + rnd(-3, 3), 110 + i * 96 + rnd(-3, 3)); }); } for (let i = 0; i < 8; i++) escorrido(g, rnd(80, 430), rnd(120, 180), rnd(30, 90), 2.5, 'rgba(28,10,6,.8)'); }); const m = new T.Mesh(new T.PlaneGeometry(w, w / 2), new T.MeshStandardMaterial({ map: tex(c, 1, false), transparent: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(x, y, z); m.rotation.y = ry; cena.add(m); };
  risco('#', R.mundo(10), 1.6, 5 * C + .02, 0, 1.7); risco('SOMOS|ONZE', R.mundo(16), 1.55, 6 * C - .02, Math.PI, 2); risco('ONZE|DOZE', C + .02, 1.6, R.mundo(9), Math.PI / 2, 1.9); risco('#', R.mundo(22), 1.6, 13 * C + .02, 0, 1.7); risco('FALTA|UM', R.mundo(11), 1.55, 14 * C - .02, Math.PI, 2.1); risco('RESPONDE', 20 * C - .02, 1.5, R.mundo(8), -Math.PI / 2, 2); risco('#', 4 * C - .02, 1.5, 2.1 * C, -Math.PI / 2, 1.6);

  // luminárias
  const lamp = []; const poe = (x, y, sempre) => { const p = navio.porta(x, y); if (!navio.v(x, y) || p) return; const wx = R.mundo(x), wz = R.mundo(y); if (navio.solidos.some(s => s.m && s.h > 2 && wx > s.x0 - .2 && wx < s.x1 + .2 && wz > s.z0 - .2 && wz < s.z1 + .2)) return; lamp.push({ x: wx, z: wz, bateria: !!sempre, morta: false, f: rnd(0, 9), v: 0 }); };
  for (const x of [3, 7, 10, 13, 16, 19, 22, 25]) { poe(x, 5, x === 7 || x === 19); poe(x, 13, x === 10 || x === 22); } for (const x of [1, 7, 19, 25]) poe(x, 9, x === 1 || x === 19); for (const s of R.SALAS) { const m = (s.r[1] + s.r[3]) >> 1; if (s.r[2] - s.r[0] > 4) { poe(s.r[0] + 1, m, s.id === 'refeitorio'); poe(s.r[2] - 1, m); } else poe((s.r[0] + s.r[2]) >> 1, m, s.id === 'camarote' || s.id === 'enfermaria'); }
  const lm = new T.InstancedMesh(new T.SphereGeometry(.13, 14, 8, 0, 6.3, 1.3, 1.9), new T.MeshBasicMaterial({ color: 0xffffff }), lamp.length), ln = new T.InstancedMesh(new T.CylinderGeometry(.17, .19, .09, 14), new T.MeshStandardMaterial({ color: 0x4a524d, roughness: .5 }), lamp.length); lamp.forEach((l, i) => { lm.setMatrixAt(i, mm.makeTranslation(l.x, ALTO - .08, l.z)); ln.setMatrixAt(i, mm.makeTranslation(l.x, ALTO - .04, l.z)); lm.setColorAt(i, tom.set(0x050505)); }); cena.add(lm, ln);

  // folhas de porta das trancas
  const folhas = {}; const folha = (p, cor) => { const g = new T.Group(), a = new T.Mesh(caixaUV(1.5, VAO, .1), new T.MeshStandardMaterial({ map: me, color: cor, roughness: .5, metalness: .3 })), v = new T.Mesh(new T.TorusGeometry(.2, .025, 8, 24), new T.MeshStandardMaterial({ color: 0xa32a1c, roughness: .5 })); a.position.y = VAO / 2; a.castShadow = a.receiveShadow = true; v.position.set(0, 1.15, .1); const v2 = v.clone(); v2.position.z = -.1; g.add(a, v, v2); g.position.set(R.mundo(p.x), 0, R.mundo(p.y)); if (p.eixo === 'x') g.rotation.y = Math.PI / 2; cena.add(g); folhas[p.tranca] = g; return g; };
  for (const p of navio.portas) if (p.tranca) folha(p, p.tranca === 'baleeira' ? 0xb5532a : 0x6c7a74); const es = folha(navio.estanque, 0x59645f); es.scale.x = 1.74; es.position.y = 3.2; es.visible = false;

  // água
  const at2 = tela(256, 256, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const x = rnd(0, w), y = rnd(0, h), r = rnd(8, 30); for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); const k = i % 2 ? 255 : 0; gr.addColorStop(0, `rgba(${k},${k},${k},.22)`); gr.addColorStop(1, `rgba(${k},${k},${k},0)`); g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } } }), wt = tex(at2); wt.repeat.set(46, 34);
  const agua = new T.Mesh(new T.PlaneGeometry(W * C, H * C), new T.MeshStandardMaterial({ color: 0x0c1f1b, roughness: .14, metalness: .35, bumpMap: wt, bumpScale: 3, transparent: true, opacity: .84 })); agua.rotation.x = -Math.PI / 2; agua.position.set(W * C / 2, -.2, H * C / 2); agua.receiveShadow = true; cena.add(agua);
  return { lamp, lm, folhas, agua, wt, vidro, mats };
}
const z0 = y => y * C;

// ------------------------------------------------------------ objetos
function fusivel() { const g = new T.Group(), a = new T.Mesh(new T.CylinderGeometry(.05, .05, .22, 14), new T.MeshStandardMaterial({ color: 0xe8e2d0, roughness: .35, emissive: 0x6a5a30, emissiveIntensity: .35 })), lat = new T.MeshStandardMaterial({ color: 0xc29a4a, roughness: .3, metalness: .5, emissive: 0x5a3d10, emissiveIntensity: .4 }); g.add(a); for (const s of [-1, 1]) { const c = new T.Mesh(new T.CylinderGeometry(.058, .058, .06, 14), lat); c.position.y = s * .12; g.add(c); const l = new T.Mesh(new T.BoxGeometry(.02, .08, .05), lat); l.position.y = s * .18; g.add(l); } g.traverse(o => { o.castShadow = true; }); return g; }
function folhaPapel() { const c = tela(128, 176, (g, w, h) => { g.fillStyle = '#d9cfae'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a3226'; for (let y = 22; y < 160; y += 11) g.fillRect(14, y, rnd(60, 100), 2.4); sujeira(g, w, h, 8, 'rgba(90,60,24,.4)', 10, 40); }); const t = tex(c, 1, false), m = new T.Mesh(new T.PlaneGeometry(.24, .33), new T.MeshStandardMaterial({ map: t, side: T.DoubleSide, roughness: .9, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .07 })); m.rotation.set(-Math.PI / 2, 0, rnd(-.6, .6)); const g = new T.Group(); g.add(m); return g; }

// ------------------------------------------------------------ o Vigia
function montarVigia() {
  const g = new T.Group(), me = texMetal(), pele = new T.MeshStandardMaterial({ color: 0x9aa293, roughness: .45 }), capaM = new T.MeshStandardMaterial({ map: me, bumpMap: me, bumpScale: .8, color: 0xc08f16, roughness: .3, metalness: .05, side: T.DoubleSide }), preto = new T.MeshStandardMaterial({ color: 0x070908, roughness: .35 }), nada = new T.MeshBasicMaterial({ color: 0x000000 });
  const corpo = new T.Group(); g.add(corpo);
  const lg = new T.LatheGeometry([[.4, .16], [.37, .5], [.31, .9], [.27, 1.2], [.29, 1.45], [.26, 1.62], [.16, 1.75], [.1, 1.8]].map(a => new T.Vector2(...a)), 40, 0, 6.2832), a = lg.attributes.position; const base = new Float32Array(a.count * 3);
  for (let i = 0; i < a.count; i++) { const y = a.getY(i), an = Math.atan2(a.getZ(i), a.getX(i)), k = 1 + (.1 * Math.sin(an * 7) + .06 * Math.sin(an * 13 + 2)) * lim(1.5 - y, 0, 1.2); let r = y < .2 ? .06 * Math.sin(an * 11) : 0; base.set([a.getX(i) * k, y + r, a.getZ(i) * k * .74], i * 3); a.setXYZ(i, base[i * 3], base[i * 3 + 1], base[i * 3 + 2]); } lg.computeVertexNormals();
  const saia = new T.Mesh(lg, capaM); corpo.add(saia);
  for (let i = 0; i < 5; i++) { const b = new T.Mesh(new T.CylinderGeometry(.018, .018, .014, 10), preto); b.rotation.x = Math.PI / 2; b.position.set(0, .75 + i * .2, .245 - i * .008); corpo.add(b); }
  // cabeça e capuz
  const cab = new T.Group(); cab.position.set(0, 1.84, .06); corpo.add(cab);
  const cz = new T.SphereGeometry(.235, 26, 18, Math.PI / 2 + .84, Math.PI * 2 - 1.68), ca = cz.attributes.position; for (let i = 0; i < ca.count; i++) { const y = ca.getY(i); ca.setXYZ(i, ca.getX(i) * (y > 0 ? .94 : 1.12), y * 1.24 + (y > .1 ? .02 : 0), ca.getZ(i) * 1.1 + (y > .1 ? .05 : 0)); } cz.computeVertexNormals(); cab.add(new T.Mesh(cz, capaM));
  const aba = new T.Mesh(new T.TorusGeometry(.2, .02, 6, 26, Math.PI * 1.1), capaM); aba.position.set(0, .06, .18); aba.rotation.z = -.16; aba.scale.set(.92, 1.14, 1); cab.add(aba);
  const fundo = new T.Mesh(new T.SphereGeometry(.2, 16, 12), nada); fundo.scale.set(.98, 1.18, .9); fundo.position.z = -.05; cab.add(fundo);
  const rosto = new T.Group(); cab.add(rosto);
  const fg = new T.SphereGeometry(.15, 34, 26, -Math.PI / 2 * 0, Math.PI * 2), fa = fg.attributes.position; fg.rotateY(-Math.PI / 2);
  for (let i = 0; i < fa.count; i++) { let x = fa.getX(i), y = fa.getY(i), z = fa.getZ(i); if (z > 0) { for (const s of [-1, 1]) { const d = Math.hypot(x - s * .052, y - .035); z -= .034 * Math.exp(-d * d / .0011); } z += .026 * Math.exp(-(x * x) / .0003 - (y + .01) * (y + .01) / .0016); const dm = Math.hypot(x, (y + .072) * .7); z -= .035 * Math.exp(-dm * dm / .0011); if (y < -.02) x *= .86; } fa.setXYZ(i, x * .9, y * 1.32, z); } fg.computeVertexNormals();
  const pelo = new T.Mesh(fg, new T.MeshStandardMaterial({ map: texRosto(), roughness: .36 })); pelo.position.set(0, -.01, .075); rosto.add(pelo);
  const boca = new T.Mesh(new T.SphereGeometry(.036, 14, 12), nada); boca.position.set(0, -.115, .19); boca.scale.set(.85, 1.3, .5); rosto.add(boca);
  const dentes = new T.Group(); for (let i = 0; i < 6; i++) { const d = new T.Mesh(new T.BoxGeometry(.008, .014, .006), new T.MeshStandardMaterial({ color: 0x8c8566, roughness: .4 })); d.position.set((i - 2.5) * .0095, -.081 - Math.abs(i - 2.5) * .0022, .204); dentes.add(d); } rosto.add(dentes);
  const olho = new T.MeshBasicMaterial({ color: 0x7f8c7c }), olhos = []; for (const s of [-1, 1]) { const o = new T.Mesh(new T.SphereGeometry(.0048, 8, 8), olho); o.position.set(s * .047, .037, .192); rosto.add(o); olhos.push(o); }
  // cabelo molhado colado no rosto
  const fio = new T.MeshStandardMaterial({ color: 0x0b0d0b, roughness: .22 }); for (let i = 0; i < 17; i++) { const x0 = (i / 16 - .5) * .21 + rnd(-.008, .008), cai = rnd(.07, .24) * (Math.abs(i - 8) < 3 ? .62 : 1), pts = []; for (let k = 0; k <= 6; k++) { const q = k / 6, y = .155 - q * cai, x = x0 * (1 + q * .1) + Math.sin(q * 5 + i * 2) * .007; pts.push(new T.Vector3(x, y, .075 + Math.sqrt(Math.max(.0004, .0262 - x * x * 1.25 - (y + .01) * (y + .01) * .57)) - .002)); } rosto.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 10, rnd(.0016, .0042), 4), fio)); }
  // algas
  const alga = new T.MeshStandardMaterial({ color: 0x14241a, roughness: .3, side: T.DoubleSide }); for (let i = 0; i < 9; i++) { const l = rnd(.25, .8), m = new T.Mesh(new T.PlaneGeometry(.022, l, 1, 5), alga), q = m.geometry.attributes.position; for (let k = 0; k < q.count; k++) q.setX(k, q.getX(k) + Math.sin(q.getY(k) * 14 + i) * .016); const an = rnd(0, 6.28); m.position.set(Math.cos(an) * .27, 1.62 - l / 2, Math.sin(an) * .2); m.rotation.y = -an + 1.57; corpo.add(m); }
  // braços
  const bracos = []; for (const s of [-1, 1]) { const o = new T.Group(); o.position.set(s * .27, 1.58, 0); const sup = new T.Mesh(new T.CylinderGeometry(.085, .075, .5, 12), capaM); sup.position.y = -.23; const ombro = new T.Mesh(new T.SphereGeometry(.1, 14, 10), capaM); ombro.scale.set(1, .8, .95); ombro.position.set(-s * .015, .005, 0); o.add(ombro); const cot = new T.Group(); cot.position.y = -.46; const inf = new T.Mesh(new T.CylinderGeometry(.075, .105, .46, 12, 1, true), capaM); inf.position.y = -.21; const mao = new T.Group(); mao.position.y = -.44; const palma = new T.Mesh(new T.SphereGeometry(.05, 10, 8), pele); palma.scale.set(.8, 1.3, .5); palma.position.y = -.04; mao.add(palma); for (let i = 0; i < 5; i++) { const d = new T.Group(); d.position.set((i - 2) * .02, -.09, 0); const f1 = new T.Mesh(new T.CylinderGeometry(.0085, .0075, .11, 6), pele); f1.position.y = -.05; const f2g = new T.Group(); f2g.position.y = -.1; const f2 = new T.Mesh(new T.CylinderGeometry(.0075, .003, .12, 6), pele); f2.position.y = -.055; f2g.rotation.x = -.5; f2g.add(f2); d.rotation.set(-.2, 0, (i - 2) * .14); d.add(f1, f2g); mao.add(d); } cot.add(inf, mao); o.add(sup, cot); corpo.add(o); bracos.push({ o, cot, mao }); }
  // lampião
  const lam = new T.Group(); const latao = new T.MeshStandardMaterial({ color: 0x5a4a28, roughness: .4, metalness: .4 }); lam.add(new T.Mesh(new T.CylinderGeometry(.075, .085, .05, 14), latao)); const tp = new T.Mesh(new T.CylinderGeometry(.03, .08, .06, 14), latao); tp.position.y = .21; lam.add(tp); const chama = new T.Mesh(new T.CylinderGeometry(.06, .06, .15, 14), new T.MeshBasicMaterial({ color: 0xffd98a })); chama.position.y = .1; lam.add(chama); for (let i = 0; i < 4; i++) { const v = new T.Mesh(new T.CylinderGeometry(.005, .005, .18, 5), latao); v.position.set(Math.cos(i * 1.57) * .07, .1, Math.sin(i * 1.57) * .07); lam.add(v); } const al = new T.Mesh(new T.TorusGeometry(.07, .006, 6, 18, Math.PI), latao); al.position.y = .23; lam.add(al); lam.position.y = -.42; bracos[1].mao.add(lam);
  const luz = new T.PointLight(0xffb95e, 0, 9, 1.8); g.add(luz);
  const botas = [-1, 1].map(s => { const b = new T.Group(), c = new T.Mesh(new T.CylinderGeometry(.075, .085, .42, 12), preto), p = new T.Mesh(new T.BoxGeometry(.13, .09, .3), preto); c.position.y = .21; p.position.set(0, .045, .07); b.add(c, p); b.position.x = s * .13; g.add(b); return b; });
  g.traverse(o => { if (o.isMesh && o.material !== olho && o !== chama) o.castShadow = true; });
  let fase = 0, q = 0, qt = 0, ab = 0;
  const pose = { inclina: 0, cab: 0, cabz: 0 };
  // e: { vel, modo, dt, t, susto }
  function anima(e) {
    fase += e.vel * e.dt * 2.35; const caca = e.modo === 'caca' || e.susto;
    // fora da caçada, o movimento anda aos trancos: 9 quadros por segundo
    qt -= e.dt; if (!caca && qt > 0) return; const dq = caca ? e.dt : 1 / 9; qt = 1 / 9; q += dq;
    const s = Math.sin(fase), c = Math.cos(fase), k = 1 - Math.exp(-dq * 7);
    botas[0].position.z = s * .24; botas[1].position.z = -s * .24; botas[0].position.y = Math.max(0, c) * .1; botas[1].position.y = Math.max(0, -c) * .1; botas[0].rotation.x = Math.max(0, c) * .5; botas[1].rotation.x = Math.max(0, -c) * .5;
    pose.inclina += ((caca ? .2 : .06) - pose.inclina) * k; corpo.rotation.x = pose.inclina; corpo.rotation.z = s * .045; corpo.position.y = Math.abs(c) * .03 - (caca ? .04 : 0);
    const alvoC = e.modo === 'investiga' ? .5 : e.modo === 'procura' ? Math.sin(q * 1.3) * .9 : Math.sin(q * .5) * .22; pose.cab += ((caca ? 0 : alvoC) - pose.cab) * k; pose.cabz += ((caca ? Math.sin(q * 23) * .1 : Math.sin(q * .7) * .24 + (e.modo === 'parado' ? .3 : 0)) - pose.cabz) * k; cab.rotation.set(-pose.inclina * .7 + .05, pose.cab, pose.cabz);
    const [E, D] = bracos; E.o.rotation.set(caca ? -1.45 + Math.sin(q * 11) * .1 : -s * .3, 0, caca ? .1 : -.1); E.cot.rotation.x = caca ? -.3 : -.25; D.o.rotation.set(caca ? -1.15 + Math.sin(q * 9) * .14 : -.62 + s * .07, 0, .16); D.cot.rotation.x = caca ? -.35 : -.72; lam.rotation.x = caca ? 1.5 + Math.sin(q * 8) * .5 : 1.3 + s * .22; lam.rotation.z = c * .12;
    ab += ((e.susto ? 1 : caca ? .55 : 0) - ab) * (e.susto ? .3 : k); boca.scale.set(.85 + ab * .75, 1.3 + ab * .85, .5 + ab * .3); boca.position.y = -.115 - ab * .012; rosto.scale.set(1, 1 + ab * .07, 1);
    const br = lim(e.brilho == null ? 1 : e.brilho, 0, 1), pisca = .82 + .18 * Math.sin(q * 13) * Math.sin(q * 7.3); luz.intensity = (caca ? 9 : 5.5) * pisca * br; luz.position.set(.3, 1.05, .45); chama.material.color.setRGB(1.6 * pisca * br + .05, 1.05 * pisca * br + .04, .42 * pisca * br + .03);
  }
  return { g, anima, cab, rosto, luz, botas };
}

// ------------------------------------------------------------ filtro final
const FILTRO = { u: { im: { value: null }, t: { value: 0 }, medo: { value: 0 }, apaga: { value: 0 }, sangue: { value: 0 }, brilho: { value: 1 }, res: { value: new T.Vector2(1, 1) }, clarao: { value: 0 } },
  v: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  f: `precision highp float;varying vec2 v;uniform sampler2D im;uniform float t,medo,apaga,sangue,brilho,clarao;uniform vec2 res;
  float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec2 c=v-.5;float r=dot(c,c);vec2 u=.5+c*(1.-.05*r-medo*.03*sin(t*5.)*r);
  float a=(.0016+.007*medo)*(.25+r*2.6);vec2 k=c*a*4.;vec3 x=vec3(texture2D(im,u+k).r,texture2D(im,u).g,texture2D(im,u-k).b);
  vec3 g=vec3(0.);for(int i=0;i<8;i++){float an=float(i)*.785;g+=max(texture2D(im,u+vec2(cos(an),sin(an)*res.x/res.y)*.011).rgb-.75,0.);}x+=g*.075;
  x*=brilho*1.25;x=aces(x);float l=dot(x,vec3(.3,.59,.11));x=mix(vec3(l),x,.86-.4*medo);x=mix(x,x*vec3(.93,1.03,1.),.8);x+=vec3(.0008,.0016,.0017)*(1.-l);
  x*=1.-smoothstep(.12,.62,r*(1.12+medo*.7));x=mix(x,vec3(l*.75+.08,.0,.0),sangue*(.25+r*1.6));x+=clarao*vec3(.5,.6,.62)*(.3+l);
  x=pow(max(x,0.),vec3(1./2.2));x+=(h(floor(v*res*.75)+fract(t*7.)*61.)-.5)*(.05+.075*medo);x*=1.-apaga;gl_FragColor=vec4(x,1.);}` };

raiz.Cena = { montarNavio, montarVigia, fusivel, folhaPapel, FILTRO, ALTO, tela, tex };
})(self);
