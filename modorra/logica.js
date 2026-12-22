// Quarto da Modorra — regras do jogo, sem nada de tela: planta do navio, caminhos,
// visão, barulho e o cérebro do Vigia. Roda no navegador e no Node (testes).
(function (raiz) {
'use strict';

const C = 2.6;            // lado de uma célula, em metros
const W = 27, H = 19;     // planta em células
const FIM = 240;          // o quarto da modorra vai de 00:00 a 04:00 (minutos)

const SALAS = [
  { id: 'camarote',   nome: 'Camarote 12',         r: [1, 1, 3, 3],     tom: 0x9a8f78 },
  { id: 'cozinha',    nome: 'Cozinha',             r: [5, 1, 8, 3],     tom: 0xa9ada0 },
  { id: 'refeitorio', nome: 'Refeitório',          r: [10, 1, 15, 3],   tom: 0x8f9a80 },
  { id: 'enfermaria', nome: 'Enfermaria',          r: [17, 1, 20, 3],   tom: 0xa8b5ae },
  { id: 'radio',      nome: 'Estação rádio',       r: [22, 1, 25, 3],   tom: 0x7f8a86 },
  { id: 'lavanderia', nome: 'Lavanderia',          r: [3, 7, 5, 8],     tom: 0x93a3a6 },
  { id: 'paiol',      nome: 'Paiol',               r: [3, 10, 5, 11],   tom: 0x8a7a62 },
  { id: 'maquinas',   nome: 'Praça de máquinas',   r: [9, 7, 17, 11],   tom: 0x74766c },
  { id: 'frigorifico',nome: 'Frigorífico',         r: [21, 7, 23, 8],   tom: 0xb4c4c8 },
  { id: 'vestiario',  nome: 'Vestiário',           r: [21, 10, 23, 11], tom: 0x8c8a74 },
  { id: 'comandante', nome: 'Câmara do comandante',r: [1, 15, 4, 17],   tom: 0x8f7050 },
  { id: 'cartas',     nome: 'Sala de cartas',      r: [6, 15, 10, 17],  tom: 0x8a7a5c },
  { id: 'porao',      nome: 'Porão',               r: [12, 15, 18, 17], tom: 0x7c6a58 },
  { id: 'lastro',     nome: 'Bombas de lastro',    r: [20, 15, 22, 17], tom: 0x6d7f78 },
  { id: 'baleeira',   nome: 'Baleeira',            r: [24, 15, 25, 17], tom: 0x6f7f8a }
];
const CORREDORES = [
  { id: 'bombordo', nome: 'Corredor de bombordo', r: [1, 5, 25, 5] },
  { id: 'boreste',  nome: 'Corredor de boreste',  r: [1, 13, 25, 13] },
  { id: 'tv1', nome: 'Travessa de vante', r: [1, 5, 1, 13] },
  { id: 'tv2', nome: 'Travessa 2', r: [7, 5, 7, 13] },
  { id: 'tv3', nome: 'Travessa 3', r: [19, 5, 19, 13] },
  { id: 'tv4', nome: 'Travessa de ré', r: [25, 5, 25, 13] }
];
// portas [x, y, sala da placa, tranca]
const PORTAS = [
  [2, 4, 'camarote'], [6, 4, 'cozinha'], [13, 4, 'refeitorio'], [18, 4, 'enfermaria'], [24, 4, 'radio', 'radio'],
  [9, 2], [16, 2],
  [2, 7, 'lavanderia'], [6, 8, 'lavanderia'], [2, 11, 'paiol'], [6, 11, 'paiol'],
  [13, 6, 'maquinas'], [8, 9, 'maquinas'], [18, 9, 'maquinas'], [13, 12, 'maquinas'],
  [20, 7, 'frigorifico'], [24, 8, 'frigorifico'], [20, 11, 'vestiario'], [24, 10, 'vestiario'],
  [3, 14, 'comandante'], [8, 14, 'cartas'], [15, 14, 'porao'], [21, 14, 'lastro'], [25, 14, 'baleeira', 'baleeira'],
  [5, 16], [11, 16], [19, 16]
].map(([x, y, sala, tranca]) => ({ x, y, sala: sala || null, tranca: tranca || null, fechada: !!tranca }));
// porta estanque que desce na travessa de ré depois do pedido de socorro
const ESTANQUE = { x: 25, y: 9, sala: null, tranca: 'estanque', fechada: false };

// largura, profundidade e altura de cada móvel, em metros
const MOVEIS = {
  beliche: [2.0, .9, 1.75], mesa: [1.5, .75, .78], mesao: [3.4, .95, .78], banco: [3.4, .34, .46],
  fogao: [1.8, .7, .95], bancada: [2.4, .65, .92], maca: [1.95, .75, .82], lavadora: [.8, .8, 1.0],
  caixote: [1.15, 1.15, 1.15], pilha: [1.3, 1.3, 2.2], tambor: [.62, .62, .92], armario: [.95, .58, 2.08],
  motor: [9.6, 2.9, 2.2], painel: [1.7, .38, 1.95], console: [2.6, .75, 1.15], estante: [1.7, .36, 2.05],
  tanque: [1.7, 1.7, 2.3], cabideiro: [2.6, .5, 0], ganchos: [2.6, .3, 0], barco: [1.9, 5.0, 1.3], bomba: [1.2, .9, 1.0]
};

function semente(a) { // mulberry32
  a >>>= 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const lim = (v, a, b) => v < a ? a : v > b ? b : v;
const mundo = c => (c + .5) * C;
const celula = v => Math.floor(v / C);
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

class Navio {
  constructor() {
    this.g = new Uint8Array(W * H);
    for (const s of SALAS.concat(CORREDORES)) { const [a, b, c, d] = s.r; for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) this.g[y * W + x] = 1; }
    this.portas = PORTAS.map(p => ({ ...p }));
    this.estanque = { ...ESTANQUE };
    for (const p of this.portas) { this.g[p.y * W + p.x] = 2; p.eixo = this.g[p.y * W + p.x - 1] ? 'x' : 'z'; }
    this.estanque.eixo = 'z';
    this.moveis = []; this.solidos = [];
    this._mobiliar();
    this._batentes();
    // sólidos por célula, para a colisão não varrer o navio inteiro
    this.porCelula = Array.from({ length: W * H }, (_, i) => { const x = i % W * C, z = (i / W | 0) * C; return this.solidos.filter(s => s.x0 < x + C + .6 && s.x1 > x - .6 && s.z0 < z + C + .6 && s.z1 > z - .6); });
    this._ligar();
  }
  v(x, y) { return x < 0 || y < 0 || x >= W || y >= H ? 0 : this.g[y * W + x]; }
  porta(x, y) { const e = this.estanque; return e.x === x && e.y === y ? e : this.portas.find(p => p.x === x && p.y === y); }
  passa(x, y) { const v = this.v(x, y); if (!v) return false; const p = this.porta(x, y); return !(p && p.fechada); }
  sala(x, z) {
    const cx = celula(x), cy = celula(z);
    for (const s of SALAS) if (cx >= s.r[0] && cx <= s.r[2] && cy >= s.r[1] && cy <= s.r[3]) return s;
    for (const s of CORREDORES) if (cx >= s.r[0] && cx <= s.r[2] && cy >= s.r[1] && cy <= s.r[3]) return s;
    return null;
  }

  // encosta um móvel numa parede da sala: lado N, S, L ou O; `ao` = metros ao longo da parede
  _enc(sala, lado, ao, tipo) {
    const s = SALAS.concat(CORREDORES).find(s => s.id === sala), [w, d] = MOVEIS[tipo];
    const x0 = s.r[0] * C, z0 = s.r[1] * C, x1 = (s.r[2] + 1) * C, z1 = (s.r[3] + 1) * C, f = .03;
    if (lado === 'N') return this._por(tipo, x0 + ao, z0 + d / 2 + f, 0);
    if (lado === 'S') return this._por(tipo, x0 + ao, z1 - d / 2 - f, 2);
    if (lado === 'O') return this._por(tipo, x0 + d / 2 + f, z0 + ao, 1);
    return this._por(tipo, x1 - d / 2 - f, z0 + ao, 3);
  }
  _livre(sala, dx, dz, tipo, rot) { const s = SALAS.find(s => s.id === sala); return this._por(tipo, s.r[0] * C + dx, s.r[1] * C + dz, rot || 0); }
  _por(tipo, x, z, rot) {
    const [w, d, h] = MOVEIS[tipo], m = { tipo, x, z, rot, w, d, h }, lx = rot % 2 ? d : w, lz = rot % 2 ? w : d;
    this.moveis.push(m);
    if (h) this.solidos.push({ x0: x - lx / 2, x1: x + lx / 2, z0: z - lz / 2, z1: z + lz / 2, h, m });
    return m;
  }
  _mobiliar() {
    const e = this._enc.bind(this), l = this._livre.bind(this);
    e('camarote', 'O', 1.3, 'beliche'); e('camarote', 'O', 4.9, 'beliche'); e('camarote', 'N', 4.7, 'mesa'); e('camarote', 'L', 5.6, 'armario');
    e('cozinha', 'N', 2.0, 'fogao'); e('cozinha', 'N', 5.0, 'bancada'); e('cozinha', 'S', 7.6, 'bancada'); e('cozinha', 'O', 5.0, 'estante'); l('cozinha', 6.5, 3.9, 'mesa', 0);
    l('refeitorio', 3.9, 2.4, 'mesao', 0); l('refeitorio', 3.9, 1.65, 'banco', 0); l('refeitorio', 10.4, 2.4, 'mesao', 0); l('refeitorio', 10.4, 1.65, 'banco', 0);
    l('refeitorio', 3.9, 5.6, 'mesao', 0); e('refeitorio', 'L', 6.4, 'armario'); e('refeitorio', 'O', 6.6, 'tambor');
    e('enfermaria', 'N', 2.2, 'maca'); e('enfermaria', 'N', 5.4, 'maca'); e('enfermaria', 'L', 5.4, 'armario'); e('enfermaria', 'O', 6.2, 'estante'); e('enfermaria', 'L', 2.2, 'mesa');
    e('radio', 'N', 5.2, 'console'); e('radio', 'O', 3.9, 'armario'); e('radio', 'L', 4.2, 'estante'); e('radio', 'O', 1.4, 'mesa');
    e('lavanderia', 'N', 2.2, 'lavadora'); e('lavanderia', 'N', 3.1, 'lavadora'); e('lavanderia', 'N', 4.0, 'lavadora'); e('lavanderia', 'S', 1.2, 'armario'); e('lavanderia', 'S', 4.0, 'bancada');
    e('paiol', 'N', 1.4, 'estante'); e('paiol', 'N', 3.5, 'estante'); e('paiol', 'S', 3.8, 'caixote'); e('paiol', 'N', 5.6, 'tambor'); e('paiol', 'N', 6.4, 'tambor');
    l('maquinas', 11.7, 6.5, 'motor', 0); e('maquinas', 'N', 4.0, 'painel'); e('maquinas', 'S', 5.2, 'armario'); e('maquinas', 'S', 18.2, 'mesa'); e('maquinas', 'N', 18.5, 'tambor'); e('maquinas', 'N', 19.3, 'tambor'); e('maquinas', 'L', 11.6, 'tanque'); e('maquinas', 'O', 11.6, 'tanque'); e('maquinas', 'L', 1.4, 'bomba');
    l('frigorifico', 3.9, 1.0, 'ganchos', 0); l('frigorifico', 3.9, 4.3, 'ganchos', 0); e('frigorifico', 'N', 6.4, 'caixote');
    e('vestiario', 'N', 2.4, 'cabideiro'); e('vestiario', 'S', 5.6, 'cabideiro'); e('vestiario', 'N', 5.8, 'armario'); e('vestiario', 'S', 2.6, 'armario');
    e('comandante', 'S', 2.0, 'beliche'); e('comandante', 'S', 6.0, 'mesa'); e('comandante', 'O', 3.4, 'estante'); e('comandante', 'N', 9.0, 'armario');
    l('cartas', 6.5, 3.9, 'mesao', 0); e('cartas', 'N', 2.2, 'estante'); e('cartas', 'N', 10.6, 'estante'); e('cartas', 'S', 3.0, 'estante'); e('cartas', 'S', 9.4, 'armario');
    l('porao', 3.9, 1.3, 'pilha', 0); l('porao', 5.3, 1.1, 'caixote', 0); l('porao', 4.0, 6.5, 'pilha', 0); l('porao', 9.1, 5.2, 'caixote', 0); l('porao', 10.4, 5.2, 'pilha', 0); l('porao', 14.3, 1.3, 'pilha', 0); l('porao', 15.6, 1.2, 'caixote', 0); l('porao', 14.3, 6.6, 'caixote', 0); e('porao', 'S', 8.6, 'tambor'); e('porao', 'S', 11.8, 'armario');
    e('lastro', 'N', 1.2, 'tanque'); e('lastro', 'N', 6.6, 'tanque'); e('lastro', 'S', 1.3, 'bomba'); e('lastro', 'S', 3.4, 'bomba'); e('lastro', 'L', 6.4, 'armario');
    l('baleeira', 1.15, 5.0, 'barco', 0);
    e('bombordo', 'N', 22.1, 'armario'); e('bombordo', 'N', 48.6, 'armario'); e('boreste', 'N', 23.0, 'armario'); e('boreste', 'S', 46.0, 'armario'); e('boreste', 'S', 13.6, 'armario');
    e('bombordo', 'S', 39.6, 'tambor'); e('bombordo', 'N', 8.6, 'tambor'); e('boreste', 'N', 40.0, 'caixote'); e('tv1', 'O', 14.2, 'armario'); e('tv4', 'L', 18.2, 'tambor');
    this.armarios = this.moveis.filter(m => m.tipo === 'armario');
  }
  _batentes() { // cada porta estreita a célula para 1,5 m de vão
    const j = (C - 1.5) / 2;
    for (const p of this.portas) {
      const x = p.x * C, z = p.y * C;
      if (p.eixo === 'z') this.solidos.push({ x0: x, x1: x + j, z0: z, z1: z + C, h: 9 }, { x0: x + C - j, x1: x + C, z0: z, z1: z + C, h: 9 });
      else this.solidos.push({ x0: x, x1: x + C, z0: z, z1: z + j, h: 9 }, { x0: x, x1: x + C, z0: z + C - j, z1: z + C, h: 9 });
    }
  }
  _ligar() { // arestas livres entre centros de células vizinhas
    this.viz = Array.from({ length: W * H }, () => []);
    const livre = (ax, az, bx, bz) => !this.solidos.some(s => cruza(ax, az, bx, bz, s.x0 - .28, s.z0 - .28, s.x1 + .28, s.z1 + .28));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (this.v(x, y)) for (const [dx, dy] of [[1, 0], [0, 1]]) {
      if (!this.v(x + dx, y + dy) || !livre(mundo(x), mundo(y), mundo(x + dx), mundo(y + dy))) continue;
      this.viz[y * W + x].push((y + dy) * W + x + dx); this.viz[(y + dy) * W + x + dx].push(y * W + x);
    }
  }
  // célula navegável mais próxima de um ponto
  perto(x, z) {
    const cx = celula(x), cy = celula(z); let m = -1, md = 1e9;
    for (let r = 0; r <= 3 && m < 0; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const a = cx + i, b = cy + j; if (!this.passa(a, b) || !this.viz[b * W + a].length) continue;
      const d = dist(x, z, mundo(a), mundo(b)) + (r ? 1 : 0); if (d < md) { md = d; m = b * W + a; }
    }
    return m;
  }
  campo(de) { // distância em passos de uma célula a todas as outras
    const d = new Int16Array(W * H).fill(-1); if (de < 0) return d;
    const f = [de]; d[de] = 0;
    for (let i = 0; i < f.length; i++) for (const n of this.viz[f[i]]) if (d[n] < 0 && this.passa(n % W, n / W | 0)) { d[n] = d[f[i]] + 1; f.push(n); }
    return d;
  }
  rota(x0, z0, x1, z1) {
    const a = this.perto(x0, z0), b = this.perto(x1, z1); if (a < 0 || b < 0) return null;
    const d = this.campo(b); if (d[a] < 0) return null;
    const r = []; let n = a;
    while (n !== b) { r.push(n); n = this.viz[n].find(k => d[k] === d[n] - 1 && this.passa(k % W, k / W | 0)); }
    r.push(b);
    return r.map(n => ({ x: mundo(n % W), z: mundo(n / W | 0) }));
  }
  // há linha de visão entre dois pontos? móveis mais altos que `alt` tapam
  ve(ax, az, bx, bz, alt) {
    const d = dist(ax, az, bx, bz), n = Math.ceil(d / .35);
    for (let i = 1; i < n; i++) { const t = i / n; if (!this.passa(celula(ax + (bx - ax) * t), celula(az + (bz - az) * t))) return false; }
    for (const s of this.solidos) if (s.h > alt && cruza(ax, az, bx, bz, s.x0, s.z0, s.x1, s.z1)) return false;
    return true;
  }
  // empurra um círculo para fora de paredes e móveis
  colide(p, raio) {
    for (let v = 0; v < 2; v++) {
      const cx = celula(p.x), cy = celula(p.z);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!this.passa(cx + i, cy + j)) empurra(p, raio, (cx + i) * C, (cy + j) * C, (cx + i + 1) * C, (cy + j + 1) * C);
      for (const s of this.porCelula[cy * W + cx] || []) empurra(p, raio, s.x0, s.z0, s.x1, s.z1);
    }
    return p;
  }
}

function empurra(p, r, x0, z0, x1, z1) {
  const qx = lim(p.x, x0, x1), qz = lim(p.z, z0, z1), dx = p.x - qx, dz = p.z - qz, d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return;
  if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; return; }
  const l = p.x - x0, o = x1 - p.x, n = p.z - z0, s = z1 - p.z, m = Math.min(l, o, n, s);
  if (m === l) p.x = x0 - r; else if (m === o) p.x = x1 + r; else if (m === n) p.z = z0 - r; else p.z = z1 + r;
}
function cruza(ax, az, bx, bz, x0, z0, x1, z1) { // segmento × retângulo
  let t0 = 0, t1 = 1;
  for (const [a, d, l, h] of [[ax, bx - ax, x0, x1], [az, bz - az, z0, z1]]) {
    if (Math.abs(d) < 1e-9) { if (a < l || a > h) return false; continue; }
    let u = (l - a) / d, v = (h - a) / d; if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return false;
  }
  return true;
}

// ---------------------------------------------------------------- itens
// sala, x e z em metros a partir do canto da sala, altura
const FUSIVEIS = [
  [['cozinha', 5.6, .45, .95], ['enfermaria', 5.0, .5, .86], ['refeitorio', 11.4, 2.4, .8]],
  [['lavanderia', 3.1, .5, 1.03], ['frigorifico', 6.4, .7, 1.18], ['paiol', 3.8, 4.55, 1.18]],
  [['comandante', 6.3, 7.35, .8], ['porao', 9.1, 5.2, 1.18], ['lastro', 3.4, 7.3, 1.03]]
];
const LUGAR_PAGINA = [['refeitorio', 3.2, 2.4, .8], ['cartas', 6.0, 3.9, .8], ['cozinha', 6.5, 3.9, .8], ['maquinas', 18.2, 12.6, .8], ['comandante', 5.7, 7.35, .8]];
const abs = ([id, dx, dz, y]) => { const s = SALAS.find(s => s.id === id); return { sala: id, x: s.r[0] * C + dx, z: s.r[1] * C + dz, y }; };
function sortearItens(sem) {
  const r = semente(sem);
  return { fusiveis: FUSIVEIS.map(g => abs(g[Math.floor(r() * g.length)])), paginas: LUGAR_PAGINA.map(abs) };
}

const NIVEIS = {
  grumete:    { nome: 'Grumete',    dica: 'Ele é mais lento e demora a te notar.', min: .19, vel: .86, faro: .75, castigo: 15 },
  marinheiro: { nome: 'Marinheiro', dica: 'O jeito certo de sentir medo.',         min: .25, vel: 1,   faro: 1,   castigo: 25 },
  naufrago:   { nome: 'Náufrago',   dica: 'Ele ouve tudo. A água sobe depressa.',  min: .32, vel: 1.1, faro: 1.3, castigo: 35 }
};
const nivelAgua = min => lim((min - 30) / (FIM - 30), -.08, 1) * .62; // metros de água no piso
const relogio = min => { const m = Math.floor(lim(min, 0, FIM)); return String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

// ---------------------------------------------------------------- o Vigia
const PASSO = { ronda: 1.35, investiga: 2.15, caca: 3.75, procura: 1.75, afasta: 2.3 };
class Vigia {
  constructor(navio, nivel, sem) {
    this.n = navio; this.nv = nivel; this.r = semente(sem || 7);
    this.x = mundo(13); this.z = mundo(13); this.ang = 0; this.vel = 0;
    this.modo = 'dorme'; this.rota = []; this.alerta = 0; this.ameaca = 0; this.semVer = 99; this.escuta = 0;
    this.t = 0; this.tRota = 0; this.tPensa = 0; this.furia = 1; this.vendo = false; this.pausa = 0; this.reacao = 0; this.pontos = []; this.alvo = null;
    this.aviso = () => {};
  }
  acorda(x, z) { this.x = x; this.z = z; this.muda('ronda'); }
  muda(m) {
    if (this.modo === m) return;
    const antes = this.modo; this.modo = m; this.t = 0; this.rota = []; this.pausa = 0; this.alvo = null;
    if (m === 'caca') this.semVer = 0;
    this.aviso(m, antes);
  }
  vai(x, z) { const r = this.n.rota(this.x, this.z, x, z); this.rota = r || []; if (this.rota.length > 1) this.rota.shift(); this.alvo = { x, z }; return !!r; }
  // chega um som: x, z e alcance em metros
  ouve(x, z, raio) {
    if (this.modo === 'dorme' || this.modo === 'caca' || this.modo === 'parado') return;
    const d = dist(x, z, this.x, this.z) / this.nv.faro; if (d > raio) return;
    if (this.modo === 'afasta' && d > raio * .5) return;
    const erro = d * .18, px = x + (this.r() - .5) * 2 * erro, pz = z + (this.r() - .5) * 2 * erro;
    if (this.modo !== 'investiga') { this.muda('investiga'); this.reacao = .5; }
    this.t = 0; this.vai(px, pz);
  }
  enxerga(j) {
    if (j.escondido) return 0;
    const d = dist(j.x, j.z, this.x, this.z), alt = j.agachado ? .85 : 1.4;
    let max = j.lanterna ? 15 : j.agachado ? 4 : 7; max *= this.nv.faro;
    if (this.modo === 'caca') max = Math.max(max, 12);
    if (d > max) return 0;
    const a = Math.atan2(j.x - this.x, j.z - this.z), da = Math.abs(((a - this.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (da > (this.modo === 'caca' ? 1.9 : 1.05) && d > 1.5) return 0;
    if (!this.n.ve(this.x, this.z, j.x, j.z, alt)) return 0;
    return lim(1.15 - d / max, .15, 1);
  }
  sorteiaRonda(j) {
    const campo = this.n.campo(this.n.perto(j.x, j.z)), meu = this.n.campo(this.n.perto(this.x, this.z));
    const ops = [];
    for (const s of SALAS.concat(CORREDORES)) { const cx = s.r[0] + Math.floor(this.r() * (s.r[2] - s.r[0] + 1)), cy = s.r[1] + Math.floor(this.r() * (s.r[3] - s.r[1] + 1)), i = cy * W + cx; if (meu[i] > 3) ops.push([i, campo[i]]); }
    const longe = this.modo === 'afasta';
    let boas = ops.filter(o => longe ? o[1] > 13 : o[1] >= 2 && o[1] <= 11);
    if (!boas.length || (!longe && this.r() < .35)) boas = ops;
    if (!boas.length) return;
    const i = boas[Math.floor(this.r() * boas.length)][0]; this.vai(mundo(i % W), mundo(i / W | 0));
  }
  // devolve 'pegou' quando alcança o jogador
  passo(dt, j) {
    if (this.modo === 'dorme' || this.modo === 'parado') { this.vel = 0; return null; }
    this.t += dt;
    const d = dist(j.x, j.z, this.x, this.z);
    this.tPensa -= dt;
    if (this.tPensa <= 0) { this.tPensa = .1; this.nota = this.enxerga(j); this.vendo = this.nota > 0; }
    if (this.vendo) { this.semVer = 0; this.alerta = Math.min(1.2, this.alerta + dt * this.nota * 2.6 * this.nv.faro); } else { this.semVer += dt; this.alerta = Math.max(0, this.alerta - dt * .22); }

    if (this.modo !== 'caca') {
      if (this.alerta >= 1) this.muda('caca');
      else if (this.vendo && this.modo === 'ronda' && this.alerta > .35) { this.muda('investiga'); this.vai(j.x, j.z); this.reacao = .7; }
      if (d < 10 && this.modo !== 'afasta') { this.ameaca += dt; if (this.ameaca > 26 && this.modo === 'ronda') { this.ameaca = 0; this.muda('afasta'); } } else this.ameaca = Math.max(0, this.ameaca - dt * .4);
    }
    // escondido por perto: respirar entrega
    if (j.escondido && this.modo !== 'caca' && d < 3.6) {
      if (!j.prende) this.escuta += dt * (this.modo === 'procura' ? .75 : .5) * this.nv.faro;
      if (this.escuta >= 1) { this.escuta = 0; j.entregue = true; this.muda('caca'); }
    } else this.escuta = Math.max(0, this.escuta - dt * .3);

    if (this.modo === 'caca') {
      this.tRota -= dt;
      if (this.semVer < 1.1 || j.entregue) this.ultimo = { x: j.x, z: j.z };
      if (this.tRota <= 0 && this.ultimo) { this.tRota = .25; this.vai(this.ultimo.x, this.ultimo.z); }
      if (d < 1.15 && (j.entregue || (!j.escondido && this.n.ve(this.x, this.z, j.x, j.z, 1.7)))) return 'pegou';
      if (this.semVer > 1.1 && !j.entregue && (!this.rota.length || this.t > 40 && this.semVer > 6)) { this.muda('procura'); this._pontos(); }
    } else if (!this.rota.length) {
      if (this.pausa > 0) this.pausa -= dt;
      else if (this.modo === 'ronda') { if (this.parou) { this.parou = false; this.sorteiaRonda(j); } else { this.parou = true; this.pausa = .6 + this.r() * 2.2; } }
      else if (this.modo === 'investiga') { if (this.t > 1.5) { this.muda('procura'); this._pontos(); } }
      else if (this.modo === 'procura') { if (this.t > 16 || !this.pontos.length) { this.alerta = 0; this.muda(this.r() < .6 ? 'afasta' : 'ronda'); this.sorteiaRonda(j); } else { const p = this.pontos.shift(); this.vai(p.x, p.z); this.pausa = p.t; } }
      else if (this.modo === 'afasta') { if (this.t > 14) this.muda('ronda'); else this.sorteiaRonda(j); }
    }
    this._anda(dt, d, j);
    return null;
  }
  _pontos() { // onde procurar: o armário mais próximo e cantos ao redor
    const arm = this.n.armarios.map(a => [dist(a.x, a.z, this.x, this.z), a]).filter(a => a[0] < 9).sort((a, b) => a[0] - b[0]).slice(0, 2);
    this.pontos = arm.filter(() => this.r() < .75).map(([, a]) => ({ x: a.x + Math.sin(a.rot * Math.PI / 2) * 1.1, z: a.z + Math.cos(a.rot * Math.PI / 2) * 1.1, t: 2.6 }));
    const de = this.n.campo(this.n.perto(this.x, this.z)), cel = [];
    for (let i = 0; i < de.length; i++) if (de[i] > 0 && de[i] <= 4) cel.push(i);
    for (let k = 0; k < 3 && cel.length; k++) { const i = cel.splice(Math.floor(this.r() * cel.length), 1)[0]; this.pontos.push({ x: mundo(i % W), z: mundo(i / W | 0), t: 1 }); }
  }
  _anda(dt, d, j) {
    let v = PASSO[this.modo] * this.nv.vel * this.furia;
    if (this.reacao > 0 && this.modo === 'investiga') { // para e vira a cabeça antes de ir ver
      this.reacao -= dt; const o = this.alvo || j; this._vira(Math.atan2(o.x - this.x, o.z - this.z), dt * 3); this.vel = 0; return;
    }
    let px, pz;
    // de perto e à vista, vai direto
    if (this.modo === 'caca' && (this.vendo || j.entregue) && d < 3.2 && this.n.ve(this.x, this.z, j.x, j.z, .5)) { px = j.x; pz = j.z; }
    else {
      while (this.rota.length && dist(this.x, this.z, this.rota[0].x, this.rota[0].z) < .22) this.rota.shift();
      if (!this.rota.length) {
        // último metro até alguém que está num canto fora da malha
        if (this.modo === 'caca' && this.ultimo && (this.vendo || j.entregue) && d < 4) { px = j.x; pz = j.z; } else { this.vel = 0; return; }
      } else { px = this.rota[0].x; pz = this.rota[0].z; }
    }
    const a = Math.atan2(px - this.x, pz - this.z), gir = this._vira(a, dt * (this.modo === 'caca' ? 9 : 4.5));
    v *= gir > 1.2 ? .25 : 1; this.vel = v;
    const passo = Math.min(v * dt, dist(this.x, this.z, px, pz)); this.x += Math.sin(a) * passo; this.z += Math.cos(a) * passo;
    this.n.colide(this, .24);
  }
  _vira(a, max) { let d = ((a - this.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI; if (d < -Math.PI) d += Math.PI * 2; this.ang += lim(d, -max, max); return Math.abs(d); }
}

const api = { C, W, H, FIM, SALAS, CORREDORES, MOVEIS, NIVEIS, FUSIVEIS, Navio, Vigia, sortearItens, abs, semente, lim, mundo, celula, dist, nivelAgua, relogio, cruza };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Regras = api;
})(typeof self !== 'undefined' ? self : this);
