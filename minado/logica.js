/* Fundo Minado — regras do jogo, sem tela (testadas em testes/logica.test.js).
   Posições em casas: o centro da casa (3, 5) é x = 3, y = 5. Tempos em segundos.
   A mesma semente com os mesmos comandos dá sempre a mesma partida. */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.Logica = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

const LARG = 13, ALT = 11, CASAS = LARG * ALT;
const CHAO = 0, ROCHA = 1, CORAL = 2;
const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // 0 cima, 1 direita, 2 baixo, 3 esquerda
const PAVIO = 2.4, CHAMA = 0.5, DESLIZE = 6.5;
const VEL = 3.3, VEL_MAIS = 0.45;
const AR_FASE = 200, AR_ITEM = 40, QUEDA_EM = 80, QUEDA_CADA = 0.45, MIOLO = 15;
const LIMITE = { minas: 8, alcance: 9, rapidez: 5, vidas: 9 };
const ULTIMA = 10;
const CANTOS = [[1, 1], [LARG - 2, ALT - 2], [LARG - 2, 1], [1, ALT - 2]];

const INIMIGO = {
  caranguejo: { vel: 1.5, pontos: 100 },
  aguaviva: { vel: 1.25, pontos: 200, atravessa: true },
  baiacu: { vel: 2, pontos: 300 },
  moreia: { vel: 2.2, pontos: 500 },
  polvo: { vel: 1.5, pontos: 5000, atravessa: true, vida: 5 }
};
const FASES = [
  { caranguejo: 3 },
  { caranguejo: 3, aguaviva: 1 },
  { caranguejo: 2, baiacu: 2 },
  { aguaviva: 3, baiacu: 2 },
  { caranguejo: 2, baiacu: 2, moreia: 1 },
  { aguaviva: 3, moreia: 2 },
  { baiacu: 4, moreia: 1 },
  { aguaviva: 3, baiacu: 2, moreia: 2 },
  { baiacu: 3, moreia: 3 },
  { polvo: 1, caranguejo: 2 }
];
// prêmios escondidos em cada fase, além da escotilha
const PREMIOS = [
  ['mina', 'alcance', 'alcance'], ['mina', 'rapidez', 'escudo'], ['alcance', 'chute', 'ar'], ['mina', 'rapidez', 'vida'],
  ['alcance', 'escudo', 'ar'], ['mina', 'rapidez', 'chute'], ['alcance', 'escudo', 'vida'], ['mina', 'rapidez', 'ar'],
  ['alcance', 'escudo', 'vida'], ['mina', 'escudo', 'vida', 'rapidez', 'ar']
];
const SORTE = ['mina', 'mina', 'mina', 'alcance', 'alcance', 'alcance', 'rapidez', 'rapidez', 'chute', 'escudo'];
const NIVEL = {
  facil: { espera: 0.32, folga: 0.02, ousadia: 0.3, passo: 0.82 },
  normal: { espera: 0.1, folga: 0.08, ousadia: 0.65, passo: 0.95 },
  dificil: { espera: 0, folga: 0.12, ousadia: 1, passo: 1 }
};

const idx = (x, y) => y * LARG + x;
const casa = e => idx(Math.round(e.x), Math.round(e.y));
const dentro = (x, y) => x >= 0 && y >= 0 && x < LARG && y < ALT;

/* ---------- sorteio com semente (mulberry32) ---------- */
function sorteia(S) {
  S.semente = (S.semente + 0x6D2B79F5) | 0;
  let t = Math.imul(S.semente ^ (S.semente >>> 15), 1 | S.semente);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const entre = (S, n) => Math.floor(sorteia(S) * n);
function embaralha(S, v) {
  for (let i = v.length - 1; i > 0; i--) { const j = entre(S, i + 1); [v[i], v[j]] = [v[j], v[i]]; }
  return v;
}

/* ---------- montagem ---------- */
const kitDaFase = f => { const n = Math.floor((f - 1) / 3); return { max: 1 + n, alcance: 2 + n, rapidez: Math.min(n, 2) }; };
const zonaDaFase = f => Math.min(3, Math.floor((f - 1) / 3));

function temPilar(desenho, x, y) {
  if (x % 2 || y % 2) return false;
  if (desenho === 1) return !(x === 6 && y !== 4 && y !== 6);          // corredor no meio
  if (desenho === 2) return (x / 2 + y / 2) % 2 === 0;                 // pilares alternados
  if (desenho === 3) return !((x === 4 || x === 8) && (y === 4 || y === 6)); // duas clareiras
  return true;
}

/* jogadores: [{ tipo: 'humano' | 'robo', nivel, vidas, pontos, max, alcance, rapidez, chute, escudo }] */
function cria({ modo = 'aventura', fase = 1, semente = 1, jogadores = [{}] } = {}) {
  const S = {
    modo, fase, semente: semente | 0, t: 0, mapa: new Uint8Array(CASAS), versao: 0,
    ocultos: new Map(), itens: new Map(), quebrando: new Map(), chamas: new Map(),
    minas: [], inimigos: [], saida: null, aberta: false, ar: AR_FASE, queda: null, proxQueda: 0, chuva: 0,
    eventos: [], fim: null, acabando: 0
  };
  const desenho = modo === 'batalha' ? entre(S, 4) : (fase - 1) % 4;
  for (let y = 0; y < ALT; y++) for (let x = 0; x < LARG; x++)
    if (!x || !y || x === LARG - 1 || y === ALT - 1 || temPilar(desenho, x, y)) S.mapa[idx(x, y)] = ROCHA;

  S.jogadores = jogadores.map((j, i) => {
    const [x, y] = CANTOS[i];
    return Object.assign({ tipo: 'humano', nivel: 'normal', vidas: 1, pontos: 0, max: 1, alcance: 2, rapidez: 0, chute: false, escudo: false }, j,
      { id: i, x, y, dir: 2, anda: false, passo: 0, vivo: true, volta: 0, inv: 0, alvo: null, espera: 0, saiu: false });
  });

  // casas que ficam livres: os cantos de saída e o lugar dos inimigos
  const livre = new Set();
  const reserva = (x, y) => { livre.add(idx(x, y)); DIR.forEach(([a, b]) => livre.add(idx(x + a, y + b))); };
  (modo === 'batalha' ? CANTOS : [CANTOS[0]]).forEach(([x, y]) => reserva(x, y));
  if (modo === 'aventura') {
    const longe = [];
    for (let y = 1; y < ALT - 1; y++) for (let x = 1; x < LARG - 1; x++) if (!S.mapa[idx(x, y)] && x + y >= 9) longe.push([x, y]);
    embaralha(S, longe);
    for (const [tipo, n] of Object.entries(FASES[(fase - 1) % ULTIMA])) for (let i = 0; i < n; i++) {
      const [x, y] = longe.pop(); novoInimigo(S, tipo, x, y); reserva(x, y);
    }
  }
  const corais = [], densidade = modo === 'batalha' ? 0.78 : 0.42 + 0.01 * fase;
  for (let i = 0; i < CASAS; i++) if (!S.mapa[i] && !livre.has(i) && sorteia(S) < densidade) { S.mapa[i] = CORAL; corais.push(i); }
  embaralha(S, corais);
  if (modo === 'aventura') {
    S.ocultos.set(corais.pop(), 'saida');
    for (const p of PREMIOS[(fase - 1) % ULTIMA]) S.ocultos.set(corais.pop(), p);
  } else for (const i of corais.splice(0, Math.round(corais.length * 0.42))) S.ocultos.set(i, SORTE[entre(S, SORTE.length)]);
  return S;
}
function novoInimigo(S, tipo, x, y) {
  const e = { tipo, x, y, dir: entre(S, 4), alvo: null, vida: INIMIGO[tipo].vida || 1, inv: 0, passo: 0 };
  S.inimigos.push(e); return e;
}

/* ---------- mapa ---------- */
const minaEm = (S, x, y) => S.minas.find(m => Math.round(m.x) === x && Math.round(m.y) === y);
const solido = (S, x, y) => !dentro(x, y) || S.mapa[idx(x, y)] !== CHAO || !!minaEm(S, x, y);
const barra = (S, x, y, atravessa) => !dentro(x, y) || S.mapa[idx(x, y)] === ROCHA || (!atravessa && S.mapa[idx(x, y)] === CORAL) || !!minaEm(S, x, y);

/* Casas atingidas por uma mina: [casa, ligações]. Cada bit das ligações é uma direção (1 << dir).
   Rocha segura a explosão; coral quebra e também segura. */
function alcanca(S, x, y, r) {
  const v = [[idx(x, y), 0]];
  DIR.forEach(([dx, dy], d) => {
    const volta = 1 << ((d + 2) % 4), ida = 1 << d;
    let ant = v[0];
    for (let n = 1; n <= r; n++) {
      const a = x + dx * n, b = y + dy * n;
      if (!dentro(a, b) || S.mapa[idx(a, b)] === ROCHA) break;
      ant[1] |= ida; ant = [idx(a, b), volta]; v.push(ant);
      if (S.mapa[idx(a, b)] === CORAL) break;
    }
  });
  return v;
}

/* ---------- andar ----------
   O corpo está sempre alinhado em pelo menos um eixo. Ao virar perto de uma esquina,
   ele escorrega até o corredor em vez de travar. Devolve quanto andou. */
function anda(S, j, d, dist) {
  const [dx, dy] = DIR[d], hor = dx !== 0, eixo = hor ? 'x' : 'y', lado = hor ? 'y' : 'x', s = dx + dy;
  let andou = 0;
  const vai = (e, alvo) => {
    const falta = alvo - j[e], p = Math.min(Math.abs(falta), dist);
    j[e] = p === Math.abs(falta) ? alvo : j[e] + Math.sign(falta) * p;
    dist -= p; andou += p;
  };
  const fora = j[lado] - Math.round(j[lado]);
  if (fora) {
    const cx = Math.round(j.x), cy = Math.round(j.y);
    let alvo = Math.round(j[lado]);
    if (solido(S, cx + dx, cy + dy)) {
      const o = Math.sign(fora), a = hor ? cx : cx + o, b = hor ? cy + o : cy;
      if (solido(S, a, b) || solido(S, a + dx, b + dy)) return 0;
      alvo += o;
    }
    vai(lado, alvo);
    if (dist <= 0) return andou;
  }
  const c = Math.round(j[eixo]);
  if ((c - j[eixo]) * s > 0) vai(eixo, c);
  if (dist <= 0) return andou;
  const nx = Math.round(j.x) + dx, ny = Math.round(j.y) + dy;
  if (!solido(S, nx, ny)) { j[eixo] += s * dist; andou += dist; }
  else if (j.chute) {
    const m = minaEm(S, nx, ny);
    if (m && m.dir == null && !ocupada(S, nx + dx, ny + dy)) { m.dir = d; S.eventos.push({ tipo: 'chute', x: nx, y: ny }); }
  }
  return andou;
}
const ocupada = (S, x, y) => solido(S, x, y) || S.jogadores.some(j => j.vivo && casa(j) === idx(x, y)) || S.inimigos.some(e => casa(e) === idx(x, y));

// robôs e bichos andam de centro em centro; se o caminho fechar, voltam
function rumo(S, e, dist, atravessa) {
  let [ax, ay] = e.alvo;
  if (casa(e) !== idx(ax, ay) && barra(S, ax, ay, atravessa)) { ax = Math.round(e.x); ay = Math.round(e.y); e.alvo = [ax, ay]; }
  const fx = ax - e.x, fy = ay - e.y, falta = Math.abs(fx) + Math.abs(fy);
  if (falta <= dist) { e.x = ax; e.y = ay; e.alvo = null; return; }
  if (Math.abs(fx) > Math.abs(fy)) { e.x += Math.sign(fx) * dist; e.dir = fx > 0 ? 1 : 3; } else { e.y += Math.sign(fy) * dist; e.dir = fy > 0 ? 2 : 0; }
}

/* ---------- minas ---------- */
const armadas = (S, j) => S.minas.filter(m => m.dono === j.id).length;
function arma(S, j) {
  const x = Math.round(j.x), y = Math.round(j.y);
  if (armadas(S, j) >= j.max || minaEm(S, x, y) || S.mapa[idx(x, y)] !== CHAO) return false;
  S.minas.push({ x, y, dono: j.id, alcance: j.alcance, pavio: PAVIO, dir: null });
  S.eventos.push({ tipo: 'arma', x, y });
  return true;
}
function explode(S, m) {
  S.minas.splice(S.minas.indexOf(m), 1);
  const x = Math.round(m.x), y = Math.round(m.y);
  S.eventos.push({ tipo: 'explode', x, y, alcance: m.alcance });
  for (const [i, bits] of alcanca(S, x, y, m.alcance)) {
    const c = S.chamas.get(i);
    S.chamas.set(i, { t: CHAMA, bits: bits | (c ? c.bits : 0), dono: m.dono });
    if (S.mapa[i] === CORAL) {
      if (!S.quebrando.has(i)) {
        S.quebrando.set(i, CHAMA); S.versao++;
        ponto(S, m.dono, 10); S.eventos.push({ tipo: 'quebra', x: i % LARG, y: Math.floor(i / LARG) });
      }
    } else if (S.itens.delete(i)) S.eventos.push({ tipo: 'queima', x: i % LARG, y: Math.floor(i / LARG) });
    for (const o of S.minas) if (casa(o) === i) o.pavio = Math.min(o.pavio, 0.05); // reação em cadeia
  }
}
function passoMinas(S, dt) {
  for (const m of S.minas.slice()) {
    if (m.dir != null) {
      const [dx, dy] = DIR[m.dir], cx = Math.round(m.x), cy = Math.round(m.y), falta = (cx - m.x) * dx + (cy - m.y) * dy;
      let dist = DESLIZE * dt;
      if (falta >= 0 && ocupada(S, cx + dx, cy + dy)) {
        if (dist >= falta) { m.x = cx; m.y = cy; m.dir = null; dist = 0; }
      }
      m.x += dx * dist; m.y += dy * dist;
    }
    m.pavio -= dt;
  }
  for (let m; (m = S.minas.find(m => m.pavio <= 0));) explode(S, m);
}
const ponto = (S, dono, n) => { const j = S.jogadores[dono]; if (j) j.pontos += n; };

/* ---------- prêmios ---------- */
function pega(S, j) {
  const i = casa(j), it = S.itens.get(i); if (!it) return;
  S.itens.delete(i);
  if (it === 'mina') j.max = Math.min(LIMITE.minas, j.max + 1);
  else if (it === 'alcance') j.alcance = Math.min(LIMITE.alcance, j.alcance + 1);
  else if (it === 'rapidez') j.rapidez = Math.min(LIMITE.rapidez, j.rapidez + 1);
  else if (it === 'chute') j.chute = true;
  else if (it === 'escudo') j.escudo = true;
  else if (it === 'vida') j.vidas = Math.min(LIMITE.vidas, j.vidas + 1);
  else if (it === 'ar') S.ar = Math.min(AR_FASE, S.ar + AR_ITEM);
  ponto(S, j.id, 50);
  S.eventos.push({ tipo: 'item', item: it, x: j.x, y: j.y, quem: j.id });
}

/* ---------- golpes ---------- */
function atinge(S, j, forte) {
  if (!j.vivo || j.saiu || (!forte && j.inv > 0)) return;
  if (j.escudo && !forte) { j.escudo = false; j.inv = 1.5; S.eventos.push({ tipo: 'escudo', x: j.x, y: j.y }); return; }
  j.vivo = false; j.vidas--; j.anda = false; j.alvo = null; j.volta = 1.5;
  S.eventos.push({ tipo: 'morre', x: j.x, y: j.y, quem: j.id });
}
function renasce(S, j) {
  const [x, y] = CANTOS[j.id];
  // perde um pouco do que juntou, mas não volta ao zero
  Object.assign(j, { x, y, vivo: true, inv: 2.5, dir: 2, chute: false, max: Math.max(1, j.max - 1), alcance: Math.max(2, j.alcance - 1), rapidez: Math.max(0, j.rapidez - 1) });
  if (S.ar <= 0) S.ar = 90;
}
function golpes(S) {
  for (const e of S.inimigos.slice()) {
    const c = S.chamas.get(casa(e));
    if (!c || e.inv > 0) continue;
    if (--e.vida > 0) {
      e.inv = 1.6; S.eventos.push({ tipo: 'fere', x: e.x, y: e.y });
      if (S.inimigos.length < 7) novoInimigo(S, 'aguaviva', Math.round(e.x), Math.round(e.y)).inv = 1.6;
      continue;
    }
    S.inimigos.splice(S.inimigos.indexOf(e), 1);
    ponto(S, c.dono, INIMIGO[e.tipo].pontos);
    S.eventos.push({ tipo: 'mata', bicho: e.tipo, x: e.x, y: e.y, pontos: INIMIGO[e.tipo].pontos });
  }
  for (const j of S.jogadores) {
    if (!j.vivo || j.saiu) continue;
    if (S.chamas.has(casa(j))) atinge(S, j);
    else if (S.inimigos.some(e => Math.hypot(e.x - j.x, e.y - j.y) < (e.tipo === 'polvo' ? 0.85 : 0.6))) atinge(S, j);
  }
}

/* ---------- perigo e caminhos (robôs e moreia) ---------- */
// para cada casa, os intervalos [começo, fim] em que ela mata, contados a partir de agora
function perigos(S, extra) {
  const per = Array.from({ length: CASAS }, () => []);
  const ms = S.minas.concat(extra || []).map(m => ({ x: Math.round(m.x), y: Math.round(m.y), r: m.alcance, t: Math.max(0, m.pavio) }));
  ms.forEach(m => { m.casas = alcanca(S, m.x, m.y, m.r).map(c => c[0]); });
  for (let mudou = true; mudou;) {
    mudou = false;
    for (const m of ms) for (const o of ms) if (o.t > m.t + 0.06 && m.casas.includes(idx(o.x, o.y))) { o.t = m.t + 0.05; mudou = true; }
  }
  for (const m of ms) for (const c of m.casas) per[c].push([m.t, m.t + CHAMA]);
  for (const [c, f] of S.chamas) per[c].push([0, f.t]);
  if (S.queda) {
    S.queda.slice(0, 14).forEach((c, n) => per[c].push([S.proxQueda + n * QUEDA_CADA, Infinity]));
  }
  return per;
}
function busca(S, x, y, vel, { per, folga = 0, atravessa } = {}) {
  const dist = new Int16Array(CASAS).fill(-1), ant = new Int16Array(CASAS).fill(-1), fila = [idx(x, y)];
  dist[fila[0]] = 0;
  for (let q = 0; q < fila.length; q++) {
    const c = fila[q], cx = c % LARG, cy = (c - cx) / LARG;
    for (const [dx, dy] of DIR) {
      const n = idx(cx + dx, cy + dy);
      if (dist[n] >= 0 || barra(S, cx + dx, cy + dy, atravessa)) continue;
      const d = dist[c] + 1, a = (d - 0.5) / vel - folga, b = (d + 0.5) / vel + folga;
      if (per && per[n].some(([i, f]) => a < f && b > i)) continue;
      dist[n] = d; ant[n] = c; fila.push(n);
    }
  }
  return { dist, ant, fila };
}
function primeiro(b, c) { while (b.dist[c] > 1) c = b.ant[c]; return [c % LARG, Math.floor(c / LARG)]; }

/* ---------- robôs ---------- */
function robo(S, j, dt) {
  const nv = NIVEL[j.nivel], vel = (VEL + VEL_MAIS * j.rapidez) * nv.passo;
  j.espera -= dt; j.anda = !!j.alvo;
  if (j.alvo) { rumo(S, j, vel * dt); return; }
  if (j.espera > 0) return;
  const x = Math.round(j.x), y = Math.round(j.y), aqui = idx(x, y);
  const rivais = S.modo === 'batalha' ? S.jogadores.filter(o => o !== j && o.vivo) : S.inimigos;
  const ve = extra => {
    const per = perigos(S, extra);
    if (S.modo === 'aventura') for (const e of S.inimigos) for (const [a, b] of [[0, 0], ...DIR]) { const c = idx(Math.round(e.x) + a, Math.round(e.y) + b); if (per[c]) per[c].push([0, 1]); }
    return per;
  };
  const vai = (b, c) => { j.alvo = primeiro(b, c); j.anda = true; };
  const per = ve();
  if (per[aqui].length) { // foge para a casa segura mais perto
    for (const folga of [nv.folga, 0]) {
      const b = busca(S, x, y, vel, { per, folga }), c = b.fila.find(c => !per[c].length);
      if (c != null) { vai(b, c); return; }
    }
    j.espera = 0.05; return;
  }
  j.espera = nv.espera * (0.5 + sorteia(S));
  const b = busca(S, x, y, vel, { per, folga: nv.folga });
  if (S.aberta && b.dist[S.saida] > 0) { vai(b, S.saida); return; }
  const it = b.fila.find(c => b.dist[c] > 0 && b.dist[c] <= 8 && S.itens.has(c) && !per[c].length);
  if (it != null) { vai(b, it); return; }

  const podeArmar = armadas(S, j) < j.max;
  const valor = c => {
    const casas = alcanca(S, c % LARG, Math.floor(c / LARG), j.alcance).map(a => a[0]);
    let v = 0;
    for (const a of casas) if (S.mapa[a] === CORAL && !S.quebrando.has(a)) v += 1;
    for (const r of rivais) if (casas.includes(casa(r))) v += 4;
    return v;
  };
  if (podeArmar && valor(aqui) > 0 && sorteia(S) < nv.ousadia) {
    const ex = [{ x, y, alcance: j.alcance, pavio: PAVIO }], p2 = ve(ex), f = busca(S, x, y, vel, { per: p2, folga: nv.folga + 0.05 });
    if (f.fila.some(c => !p2[c].length)) { arma(S, j); j.espera = 0; return; }
  }
  let melhor = aqui, nota = -Infinity;
  for (const c of b.fila) {
    if (per[c].length) continue;
    const cx = c % LARG, cy = Math.floor(c / LARG);
    let n = Math.min(6, valor(c)) - b.dist[c] * 0.45 + sorteia(S) * 0.4;
    if (rivais.length) n -= 0.2 * Math.min(...rivais.map(r => Math.abs(r.x - cx) + Math.abs(r.y - cy)));
    if (c === aqui) n -= 1.5;
    if (n > nota) { nota = n; melhor = c; }
  }
  if (melhor !== aqui) vai(b, melhor); else j.espera = Math.max(j.espera, 0.12);
}

/* ---------- bichos ---------- */
function decide(S, e) {
  const { atravessa } = INIMIGO[e.tipo], x = Math.round(e.x), y = Math.round(e.y);
  let livres = [0, 1, 2, 3].filter(d => !barra(S, x + DIR[d][0], y + DIR[d][1], atravessa));
  if (!livres.length) return;
  const vai = d => { e.dir = d; e.alvo = [x + DIR[d][0], y + DIR[d][1]]; };
  const presas = S.jogadores.filter(j => j.vivo && !j.saiu && j.inv <= 0);
  if (e.tipo === 'baiacu') for (const j of presas) { // corre quando vê o mergulhador na mesma linha
    const jx = Math.round(j.x), jy = Math.round(j.y);
    if ((jx === x) === (jy === y)) continue;
    const d = jx === x ? (jy > y ? 2 : 0) : (jx > x ? 1 : 3), [dx, dy] = DIR[d];
    let n = 1; while (n <= 7 && !barra(S, x + dx * n, y + dy * n) && !(x + dx * n === jx && y + dy * n === jy)) n++;
    if (x + dx * n === jx && y + dy * n === jy && livres.includes(d)) { e.bravo = true; vai(d); return; }
  }
  e.bravo = false;
  if (e.tipo === 'moreia' || (e.tipo === 'polvo' && sorteia(S) < 0.6)) { // persegue; a moreia quase sempre desvia das minas
    const per = e.tipo === 'moreia' && sorteia(S) < 0.65 ? perigos(S) : null, b = busca(S, x, y, INIMIGO[e.tipo].vel, { per, atravessa });
    const c = b.fila.find(c => b.dist[c] > 0 && b.dist[c] <= (e.tipo === 'moreia' ? 6 : 9) && presas.some(j => casa(j) === c));
    if (c != null) { const [a, d] = primeiro(b, c); e.bravo = true; vai(DIR.findIndex(([p, q]) => p === a - x && q === d - y)); return; }
    if (per) {
      if (per[idx(x, y)].length) { const s = b.fila.find(c => !per[c].length); if (s != null) { const [a, d] = primeiro(b, s); vai(DIR.findIndex(([p, q]) => p === a - x && q === d - y)); return; } }
      livres = livres.filter(d => !per[idx(x + DIR[d][0], y + DIR[d][1])].length); if (!livres.length) return;
    }
  }
  const volta = (e.dir + 2) % 4;
  if (livres.includes(e.dir) && sorteia(S) < 0.72) { vai(e.dir); return; }
  const op = livres.filter(d => d !== volta);
  vai(op.length ? op[entre(S, op.length)] : volta);
}
function passoInimigos(S, dt) {
  for (const e of S.inimigos) {
    const T = INIMIGO[e.tipo]; e.inv = Math.max(0, e.inv - dt); e.passo += dt;
    if (!e.alvo) decide(S, e);
    const pressa = e.tipo === 'polvo' ? 1 + (T.vida - e.vida) * 0.16 : e.tipo === 'baiacu' && e.bravo ? 1.45 : 1;
    if (e.alvo) rumo(S, e, T.vel * pressa * dt, T.atravessa);
  }
}

/* ---------- fim da batalha ----------
   Rochas caem em espiral até sobrar um miolo; nele chovem minas, cada vez mais depressa. */
function espiral() {
  const v = []; let a = 1, b = 1, c = LARG - 2, d = ALT - 2;
  while (a <= c && b <= d) {
    for (let x = a; x <= c; x++) v.push(idx(x, b));
    for (let y = b + 1; y <= d; y++) v.push(idx(c, y));
    if (d > b) for (let x = c - 1; x >= a; x--) v.push(idx(x, d));
    if (c > a) for (let y = d - 1; y > b; y--) v.push(idx(a, y));
    a++; b++; c--; d--;
  }
  return v;
}
function passoQueda(S, dt) {
  if (!S.queda) {
    if (S.t < QUEDA_EM) return;
    S.queda = espiral().slice(0, -MIOLO).filter(i => S.mapa[i] !== ROCHA); S.proxQueda = 1.5; S.eventos.push({ tipo: 'aviso' });
  }
  S.proxQueda -= dt;
  if (S.proxQueda > 0) return;
  if (!S.queda.length) {
    const n = S.chuva++; S.proxQueda = Math.max(0.35, 1.8 - n * 0.09);
    const livres = espiral().slice(-MIOLO).filter(i => S.mapa[i] !== ROCHA && !minaEm(S, i % LARG, Math.floor(i / LARG)));
    if (!livres.length) return;
    const i = livres[entre(S, livres.length)], x = i % LARG, y = Math.floor(i / LARG);
    if (S.mapa[i] === CORAL) { S.mapa[i] = CHAO; S.versao++; S.ocultos.delete(i); S.quebrando.delete(i); }
    S.minas.push({ x, y, dono: -1, alcance: 1 + Math.min(4, Math.floor(n / 4)), pavio: 1.7, dir: null });
    S.eventos.push({ tipo: 'arma', x, y });
    return;
  }
  const i = S.queda.shift(); S.proxQueda += QUEDA_CADA;
  S.mapa[i] = ROCHA; S.versao++; S.ocultos.delete(i); S.itens.delete(i); S.quebrando.delete(i); S.chamas.delete(i);
  S.minas = S.minas.filter(m => casa(m) !== i);
  S.eventos.push({ tipo: 'rocha', x: i % LARG, y: Math.floor(i / LARG) });
  for (const j of S.jogadores) if (j.vivo && casa(j) === i) atinge(S, j, true);
}

/* ---------- um passo da partida ----------
   comandos[i] = { dirs: [mais recente, anterior…], mina: true no instante do toque } */
function passo(S, comandos, dt) {
  if (S.fim) return;
  S.t += dt;
  for (const j of S.jogadores) {
    j.inv = Math.max(0, j.inv - dt);
    if (!j.vivo) {
      if (S.modo === 'aventura' && j.vidas > 0 && (j.volta -= dt) <= 0) renasce(S, j);
      continue;
    }
    if (j.saiu) continue;
    if (j.tipo === 'robo') robo(S, j, dt);
    else {
      const c = comandos[j.id] || {}, dist = (VEL + VEL_MAIS * j.rapidez) * dt;
      j.anda = false;
      for (const d of c.dirs || []) if (anda(S, j, d, dist) > 0) { j.dir = d; j.anda = true; break; }
      if (!j.anda && c.dirs && c.dirs.length) j.dir = c.dirs[0];
      if (c.mina) arma(S, j);
    }
    if (j.anda) j.passo += dt;
    pega(S, j);
    if (S.aberta && casa(j) === S.saida && Math.hypot(j.x - Math.round(j.x), j.y - Math.round(j.y)) < 0.3) {
      j.saiu = true; const bonus = Math.ceil(S.ar) * 10; j.pontos += bonus;
      S.fim = { res: 'venceu', bonus }; S.eventos.push({ tipo: 'passou' });
      return;
    }
  }
  passoInimigos(S, dt);
  passoMinas(S, dt);
  golpes(S);
  for (const [i, c] of S.chamas) if ((c.t -= dt) <= 0) S.chamas.delete(i);
  for (const [i, t] of S.quebrando) {
    if (t > dt) { S.quebrando.set(i, t - dt); continue; }
    S.quebrando.delete(i); S.mapa[i] = CHAO; S.versao++;
    const o = S.ocultos.get(i); S.ocultos.delete(i);
    if (o === 'saida') { S.saida = i; S.eventos.push({ tipo: 'saida', x: i % LARG, y: Math.floor(i / LARG) }); } else if (o) S.itens.set(i, o);
  }
  if (S.modo === 'aventura') {
    const j = S.jogadores[0], aberta = S.saida != null && !S.inimigos.length;
    if (aberta && !S.aberta) S.eventos.push({ tipo: 'abre', x: S.saida % LARG, y: Math.floor(S.saida / LARG) });
    S.aberta = aberta;
    if (j.vivo && (S.ar -= dt) <= 0) { S.ar = 0; atinge(S, j, true); }
    if (!j.vivo && j.vidas <= 0 && (S.acabando += dt) > 1.4) S.fim = { res: 'perdeu' };
  } else {
    passoQueda(S, dt);
    const vivos = S.jogadores.filter(j => j.vivo);
    if (vivos.length <= 1 && (S.acabando += dt) > (S.queda ? 0.3 : 0.8)) S.fim = vivos.length ? { res: 'venceu', quem: vivos[0].id } : { res: 'empate' };
  }
}
// o que o mergulhador leva para a próxima fase
const leva = j => ({ vidas: j.vidas, pontos: j.pontos, max: j.max, alcance: j.alcance, rapidez: j.rapidez, chute: j.chute, escudo: j.escudo });

return { LARG, ALT, CHAO, ROCHA, CORAL, DIR, PAVIO, CHAMA, AR_FASE, QUEDA_EM, ULTIMA, INIMIGO, FASES, idx, casa, cria, passo, anda, arma, alcanca, perigos, solido, leva, kitDaFase, zonaDaFase, espiral, novoInimigo };
});
