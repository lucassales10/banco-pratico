// Maré de Luz — regras do jogo: mar, física, percurso, pontos e missões.
// Nada aqui desenha ou toca som; quem mostra é cena.js, som.js e jogo.js.
(raiz => {
'use strict';
const TAU = Math.PI * 2;
const prende = (v, a, b) => v < a ? a : v > b ? b : v;
const mistura = (a, b, t) => a + (b - a) * t;
const suave = (a, b, v) => { const t = prende((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const sorteio = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------- travessia ----------
// A arraia sai no poente, atravessa a noite e chega ao amanhecer. "onda" é a altura do mar.
const ETAPAS = [
  { id: 'poente', nome: 'Poente', onda: .82 },
  { id: 'noite', nome: 'Noite alta', onda: 1 },
  { id: 'tempestade', nome: 'Tempestade', onda: 1.3 },
  { id: 'boreal', nome: 'Aurora boreal', onda: 1.05 },
  { id: 'amanhecer', nome: 'Amanhecer', onda: .9 },
  { id: 'tropico', nome: 'Mar aberto', onda: 1.08 },
];
const TRECHO = 1500, PASSAGEM = 320, LARGURA = 13;
const etapaEm = z => { const n = Math.max(0, Math.floor(z / TRECHO)); return { n, a: n % ETAPAS.length, b: (n + 1) % ETAPAS.length, f: suave(TRECHO - PASSAGEM, TRECHO, z - n * TRECHO) }; };
const ondaEm = z => { const e = etapaEm(z); return mistura(ETAPAS[e.a].onda, ETAPAS[e.b].onda, e.f); };

// ---------- mar ----------
// [amplitude, comprimento, inclinação em x, fase]. A cena usa a mesma tabela no shader.
const ONDAS = [[4.6, 92, .011, 0], [1.6, 58, -.024, 1.7], [1.7, 211, .017, 4.1]];
const CRISTA = .03;
const mar = (x, z) => {
  let s = 0;
  for (const o of ONDAS) s += o[0] * Math.sin(z * TAU / o[1] + x * o[2] + o[3]);
  s *= ondaEm(z);
  return s + CRISTA * s * s;
};
const rampa = (x, z) => (mar(x, z + .25) - mar(x, z - .25)) * 2;

// ---------- física ----------
const G = 34, MERGULHO = 1.9, VMAX = 98;
const novoCorpo = (x, z, v) => ({ x, y: mar(x, z), z, vx: 0, vy: 0, v, agua: true, ar: 0, alto: 0, fundo: 0, espera: 0, asas: 1, folga: 0, bate: 0 });

// c: { x: alvo lateral, y: +1 mergulha … −1 sobe, salta: bool }.  Devolve o pouso, se houve.
function move(p, c, dt, cruzeiro) {
  let ev = null;
  const desce = Math.max(0, c.y), sobe = Math.max(0, -c.y);
  p.vx = mistura(p.vx, prende((prende(c.x, -LARGURA, LARGURA) - p.x) * 9, -34, 34), 1 - Math.exp(-dt * 16));
  p.x += p.vx * dt;
  p.espera = Math.max(0, p.espera - dt);
  p.bate = Math.max(0, p.bate - dt * 1.6);
  let g = G * (1 + MERGULHO * desce);
  if (!p.agua && p.vy < 0) g *= 1 - .5 * sobe;
  // correnteza: puxa para a velocidade de cruzeiro; o excesso se perde devagar
  p.v += (cruzeiro - p.v) * (p.v < cruzeiro ? .75 : p.agua ? .16 : .05) * dt;

  if (c.salta && p.espera <= 0) {
    if (p.agua || p.folga > 0) { p.vy = Math.max(p.vy, 0) + 13.5; p.agua = false; p.folga = 0; p.ar = 0; p.alto = 0; p.espera = .28; p.bate = 1; ev = { t: 'salto' }; p.y += .05; }
    else if (p.asas > 0) { p.vy = Math.max(p.vy, -2) + 11; p.asas--; p.espera = .28; p.bate = 1; ev = { t: 'asas' }; }
  }
  if (p.agua) {
    const s = rampa(p.x, p.z);
    p.v = prende(p.v - g * s / (1 + s * s) * dt, 14, VMAX);
    const vy = p.v * s, z = p.z + p.v * dt, h = mar(p.x, z), livre = p.y + vy * dt - g * dt * dt * .5;
    p.z = z;
    if (livre > h + 1e-5) { p.agua = false; p.vy = vy - g * dt; p.y = livre; p.ar = 0; p.alto = 0; p.folga = .12; }
    else { p.y = h; p.vy = vy; p.asas = 1; }
  } else {
    p.folga -= dt; p.ar += dt;
    p.vy -= g * dt; p.y += p.vy * dt; p.z += p.v * dt;
    const h = mar(p.x, p.z);
    p.alto = Math.max(p.alto, p.y - h);
    if (p.y <= h) {
      const s = rampa(p.x, p.z), n = Math.hypot(1, s), vt = (p.v + p.vy * s) / n, vn = (p.vy - p.v * s) / n;
      const angulo = Math.atan2(Math.abs(vn), Math.max(1, vt)) * 57.3;
      p.v = prende(vt / n, 14, VMAX); p.y = h; p.vy = p.v * s; p.agua = true; p.asas = 1;
      ev = { t: 'pouso', ar: p.ar, alto: p.alto, angulo, forca: -vn };
      if (p.ar > .5 && angulo < 15) { p.v = Math.min(VMAX, p.v + 5); ev.perfeito = true; }
      else if (p.ar > .5 && angulo > 36) { p.v = Math.max(18, p.v * .82); ev.barriga = true; }
    }
  }
  p.fundo = mistura(p.fundo, p.agua ? desce : 0, 1 - Math.exp(-dt * 9));
  return ev;
}

// ---------- percurso ----------
// Um guia invisível nada à frente com a mesma física. A luz fica onde ele passou e os
// obstáculos ficam fora da rota dele: tudo o que aparece é alcançável, e sempre há saída.
// ângulo do próximo pouso se a arraia segurar o comando y até lá
const pousoCom = (p, y) => {
  let h = p.y, vy = p.vy, z = p.z;
  const d = 1 / 24;
  for (let i = 0; i < 80; i++) { vy -= G * (1 + MERGULHO * Math.max(0, y)) * (vy < 0 && y < 0 ? 1 + y * .5 : 1) * d; h += vy * d; z += p.v * d; if (h <= mar(p.x, z)) break; }
  return Math.abs(Math.atan2(vy, p.v) - Math.atan(rampa(p.x, z))) * 57.3;
};
const pilota = p => {
  if (p.agua) return rampa(p.x, p.z) < -.02 ? 1 : 0;
  let melhor = 0, menor = pousoCom(p, 0) - 3;
  for (const y of [.5, 1, -.8]) { const a = pousoCom(p, y); if (a < menor) { menor = a; melhor = y; } }
  return melhor;
};
const nivelEm = z => prende(z / 6000, 0, 1);
// quanto a luz da arraia cai por segundo; continua subindo depois do amanhecer
const fomeEm = z => 3.3 + 3.2 * nivelEm(z) + Math.max(0, z - 6000) / 3200;
const cruzeiroEm = z => mistura(35, 48, nivelEm(z));

function novoJogo(semente, z0 = 0) {
  const r = sorteio(semente);
  const g = {
    r, p: novoCorpo(0, z0, 36), guia: novoCorpo(0, z0 + 70, 40), ents: [], ev: [], t: 0, z0,
    energia: 100, mare: 0, febre: 0, combo: 1, prazo: 0, pontos: 0, imune: 0, apagando: 0, fim: false, livre: false,
    conta: { luz: 0, perfeitos: 0, aneis: 0, canais: 0, medusas: 0, baleias: 0, raspoes: 0, mares: 0, quebradas: 0, ar: 0, alto: 0, combo: 1, batidas: 0, vmax: 0 },
    g: { x: 0, luz: 5, vazio: 0, obst: z0 + 190, baleia: z0 + 620, navio: z0 + 1150, farol: z0 + 420, anel: z0 + 120, medusa: z0 + 300, canal: z0 + 240, id: 0 },
  };
  povoa(g);
  return g;
}
const poe = (g, e) => { e.id = ++g.g.id; e.s = g.r(); g.ents.push(e); return e; };

function povoa(g) {
  const f = g.guia, s = g.g, r = g.r;
  while (f.z < g.p.z + 470) {
    const antesVy = f.vy, noAr = !f.agua, za = f.z;
    if (r() < .02) s.x = (r() * 2 - 1) * (LARGURA - 3);
    const alvo = f.x + prende(s.x - f.x, -1.5, 1.5);
    move(f, { x: alvo, y: pilota(f), salta: false }, 1 / 60, cruzeiroEm(f.z - g.z0));
    f.v = Math.min(f.v, 66);
    const h = mar(f.x, f.z), n = nivelEm(f.z - g.z0);
    // luz em fileiras
    if (s.luz > 0) {
      s.vazio -= f.z - za;
      if (s.vazio <= 0) { poe(g, { t: 'luz', x: f.x, y: f.y + 1.1, z: f.z }); s.vazio = 6; if (--s.luz === 0) s.vazio = mistura(34, 74, r()) + n * 22; }
    } else if ((s.vazio -= f.z - za) <= 0) { s.luz = 7 + Math.floor(r() * 8); s.vazio = 0; }
    // anel no alto do voo
    if (noAr && antesVy > 0 && f.vy <= 0 && f.y - h > 2.6 && f.z > s.anel) { poe(g, { t: 'anel', x: f.x, y: f.y + .6, z: f.z, r: 3.4 }); s.anel = f.z + 170 + r() * 260; }
    // canal: entrando do mar, encarnada por boreste e verde por bombordo (IALA B)
    if (f.agua && f.z > s.canal) { poe(g, { t: 'canal', x: f.x, z: f.z, y: h, meia: mistura(4.6, 3.6, n) }); s.canal = f.z + 330 + r() * 420; s.obst = Math.max(s.obst, f.z + 45); }
    if (f.z > s.medusa) { const x = prende(f.x + (r() < .5 ? -1 : 1) * (4.5 + r() * 3), -LARGURA + 1, LARGURA - 1); poe(g, { t: 'medusa', x, z: f.z, y: mar(x, f.z), r: 2.5 }); s.medusa = f.z + 260 + r() * 420; }
    if (f.z > s.baleia) { poe(g, { t: 'baleia', x: (f.x > 0 ? -1 : 1) * (7 + r() * 3), z: f.z + 30, y: 0, anda: 0 }); s.baleia = f.z + 1000 + r() * 700; s.obst = Math.max(s.obst, f.z + 100); }
    if (f.z > s.navio) { const lado = f.x > 0 ? -1 : 1; poe(g, { t: 'navio', x: lado * 13.5, z: f.z + 70, y: 0, larg: 6.5, comp: 48, alt: 13 }); s.x = -lado * 6; s.navio = f.z + 1300 + r() * 900; s.obst = Math.max(s.obst, f.z + 150); s.medusa = Math.max(s.medusa, f.z + 170); }
    if (f.z > s.farol) { poe(g, { t: 'farol', x: (r() < .5 ? -1 : 1) * (34 + r() * 12), z: f.z + 40, y: 0 }); s.farol = f.z + 700 + r() * 800; }
    if (f.z > s.obst) {
      const larga = r() < .25 + n * .4, k = larga ? 2 : 1;
      let lado = r() < .5 ? -1 : 1;
      for (let i = 0; i < k; i++, lado = -lado) {
        const raio = 1.9 + r() * 1.5, folga = raio + mistura(3.9, 2.8, n) + r() * (larga ? 1.5 : 5), x = f.x + lado * folga;
        if (Math.abs(x) > LARGURA + 2.5) continue;
        poe(g, { t: 'rocha', x, z: f.z + r() * 6 - 3, y: mar(x, f.z), r: raio, alt: raio * (2.3 + r() * 1.6), forma: Math.floor(r() * 3) });
      }
      s.obst = f.z + mistura(88, 44, n) * (.7 + r() * .8);
    }
  }
}

// ---------- uma fração de segundo de jogo ----------
const FEBRE = 6.5, CHEIA = 70;
const soma = (g, base) => { const v = Math.round(base * g.combo); g.pontos += v; return v; };
const encadeia = (g, n = 1) => { g.combo = Math.min(12, g.combo + n); g.prazo = 9; g.conta.combo = Math.max(g.conta.combo, g.combo); };
function bate(g, e, perda) {
  if (g.imune > 0 || g.febre > 0 || g.livre) return false;
  g.energia = Math.max(0, g.energia - perda); g.imune = 1.5; g.combo = 1; g.conta.batidas++; g.p.v = Math.max(16, g.p.v * .55);
  g.ev.push({ t: 'batida', x: g.p.x, y: g.p.y, z: g.p.z, de: e.t });
  return true;
}

function avanca(g, c, tempo) {
  g.ev.length = 0;
  if (g.fim) return g.ev;
  const passos = Math.max(1, Math.ceil(tempo * 120)), dt = tempo / passos;
  for (let i = 0; i < passos && !g.fim; i++) { passo(g, i ? { x: c.x, y: c.y, salta: false } : c, dt); }
  povoa(g);
  const corte = g.p.z - 34;
  if (g.ents.some(e => e.fora || e.z + (e.comp || 0) < corte)) g.ents = g.ents.filter(e => !e.fora && e.z + (e.comp || 0) >= corte);
  return g.ev;
}

function passo(g, c, dt) {
  const p = g.p, za = p.z, q = g.conta;
  g.t += dt;
  const morrendo = g.apagando > 0;
  const cruz = morrendo ? 15 : cruzeiroEm(p.z - g.z0) + (g.febre > 0 ? 24 : 0);
  const po = move(p, morrendo ? { x: p.x, y: 0, salta: false } : c, dt, cruz);
  g.imune = Math.max(0, g.imune - dt);
  g.pontos += p.z - za;
  q.vmax = Math.max(q.vmax, p.v);
  if (g.prazo > 0 && (g.prazo -= dt) <= 0 && g.combo > 1) { g.combo--; g.prazo = g.combo > 1 ? 3 : 0; }
  if (po) {
    if (po.t === 'pouso') {
      q.ar = Math.max(q.ar, po.ar); q.alto = Math.max(q.alto, po.alto);
      if (po.perfeito) { encadeia(g); q.perfeitos++; g.energia = Math.min(100, g.energia + 3); po.pontos = soma(g, 40 + po.ar * 30); }
      else if (po.ar > 1.1 && !po.barriga) po.pontos = soma(g, po.ar * 20);
      else if (po.barriga && g.combo > 1 && g.febre <= 0) g.combo--;
    }
    g.ev.push(Object.assign(po, { x: p.x, y: p.y, z: p.z, v: p.v }));
  }

  const ima = g.febre > 0 ? 11 : 3;
  for (const e of g.ents) {
    const dz = e.z - p.z;
    if (e.t === 'baleia') { // salta quando a arraia chega perto
      if (dz < 100 && e.anda < 1) { if (!e.anda) g.ev.push({ t: 'sopro', x: e.x, y: 0, z: e.z }); e.anda = Math.min(1, e.anda + dt / 3.4); }
      const a = Math.sin(e.anda * Math.PI);
      e.y = -13 + a * 24;
      if (!e.feito && Math.abs(dz) < 13 && Math.abs(e.x - p.x) < 8.5 && e.anda > .1) { e.feito = true; q.baleias++; encadeia(g, 2); g.energia = Math.min(100, g.energia + 22); g.ev.push({ t: 'baleia', x: e.x, y: e.y, z: e.z, pontos: soma(g, 250) }); }
      continue;
    }
    if (e.t === 'luz' && e.vem) {
      e.vem += dt; const k = 1 - Math.exp(-dt * (9 + e.vem * 40));
      e.x += (p.x - e.x) * k; e.y += (p.y + .4 - e.y) * k; e.z += (p.z + p.v * .02 - e.z) * k;
      if (e.vem > .2 || Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z) < 1.4) pega(g, e);
      continue;
    }
    if (dz > 60 || dz < -52 - (e.comp || 0) || e.fora) continue;
    const dx = p.x - e.x;
    if (e.t === 'luz') { if (Math.abs(dz) < ima && dx * dx + (p.y - e.y + .4) ** 2 * .55 < ima * ima) e.vem = .001; }
    else if (e.t === 'anel') {
      if (!e.feito && za <= e.z && p.z > e.z) { e.feito = true; if (Math.hypot(dx, p.y - e.y) < e.r + 1.3) { e.pego = g.t; q.aneis++; encadeia(g); p.v = Math.min(VMAX, p.v + 9); g.energia = Math.min(100, g.energia + 8); g.ev.push({ t: 'anel', x: e.x, y: e.y, z: e.z, pontos: soma(g, 80) }); } }
    } else if (e.t === 'canal') {
      if (!e.feito && za <= e.z && p.z > e.z) {
        e.feito = true;
        if (Math.abs(dx) < e.meia - .7) { e.pego = g.t; q.canais++; encadeia(g); g.ev.push({ t: 'canal', x: e.x, y: p.y, z: e.z, pontos: soma(g, 60) }); }
        else if (Math.abs(Math.abs(dx) - e.meia) < 1.5 && p.y - e.y < 5) { if (g.febre <= 0) p.vx += Math.sign(dx - Math.sign(dx) * e.meia) * 14; bate(g, e, 14); }
      }
    } else if (e.t === 'medusa') {
      if (!e.pego && Math.abs(dz) < 2.6 && Math.abs(dx) < e.r + .9 && p.y < e.y + 3) {
        e.pego = g.t; p.vy = 27 + Math.min(8, Math.max(0, -p.vy) * .3); p.agua = false; p.ar = 0; p.alto = 0; p.y = Math.max(p.y, e.y + 1.6); p.asas = 1; p.bate = 1;
        q.medusas++; encadeia(g); g.ev.push({ t: 'medusa', x: e.x, y: e.y, z: e.z, pontos: soma(g, 60) });
      }
    } else if (e.t === 'rocha') {
      const alt = p.y - e.y, larg = e.r * mistura(1, .55, prende(alt / e.alt, 0, 1)), d = Math.hypot(dx, dz);
      if (d < larg + 1 && alt < e.alt) {
        if (g.febre > 0) { e.fora = true; q.quebradas++; g.ev.push({ t: 'quebra', x: e.x, y: e.y + 2, z: e.z, r: e.r, pontos: soma(g, 60) }); }
        else if (bate(g, e, 28)) { p.vx = Math.sign(dx || 1) * 16; e.feito = true; }
      } else if (!e.feito && za <= e.z && p.z > e.z) {
        e.feito = true;
        if (d < larg + 2.5 && g.imune <= 0) { q.raspoes++; g.prazo = Math.max(g.prazo, 5); g.ev.push({ t: 'raspao', x: p.x, y: p.y, z: p.z, pontos: soma(g, 30) }); }
      }
    } else if (e.t === 'navio') {
      if (Math.abs(dz) < e.comp && Math.abs(dx) < e.larg + 1.2 && p.y < e.alt) {
        const lado = Math.sign(dx || -e.x);
        bate(g, e, 24);
        if (e.alt - p.y < 3 && p.vy < 0) { p.vy = 15; p.agua = false; p.ar = 0; p.y = e.alt + .1; }
        else { p.x = e.x + lado * (e.larg + 1.25); p.vx = lado * 14; g.encosta = lado; }
      } else if (!e.feito && Math.abs(dz) < e.comp && Math.abs(dx) < e.larg + 1.2 && p.y >= e.alt) { e.feito = true; encadeia(g, 2); g.ev.push({ t: 'porcima', x: e.x, y: p.y, z: p.z, pontos: soma(g, 300) }); }
    }
  }

  if (g.livre) { g.energia = 100; return; }
  if (g.febre > 0) { if ((g.febre -= dt) <= 0) { g.febre = 0; g.mare = 0; g.imune = 1; g.ev.push({ t: 'vazante' }); } }
  else if (g.mare >= 1 && !morrendo) { g.febre = FEBRE; q.mares++; g.energia = Math.min(100, g.energia + 20); g.ev.push({ t: 'mare', x: p.x, y: p.y, z: p.z }); }
  else g.energia -= fomeEm(p.z - g.z0) * dt;
  if (g.energia > 0) g.apagando = 0;
  else { g.energia = 0; if (!g.apagando) g.ev.push({ t: 'apaga' }); if ((g.apagando += dt) > 2.4) { g.fim = true; g.ev.push({ t: 'fim' }); } }
}
function pega(g, e) {
  e.fora = true; g.conta.luz++;
  if (g.apagando) g.ev.push({ t: 'reacende' });
  g.energia = Math.min(100, g.energia + (g.apagando ? 12 : 1.2));
  if (g.febre <= 0) g.mare = Math.min(1, g.mare + 1 / CHEIA);
  g.ev.push({ t: 'luz', x: e.x, y: e.y, z: e.z, pontos: soma(g, 10) });
}

// ---------- missões ----------
// "vez": precisa acontecer numa travessia só. Sem "vez", soma entre as travessias.
const MISSOES = [
  { id: 'luz40', q: 'luz', n: 40, vez: 1, txt: 'Junte 40 luzes numa travessia' },
  { id: 'dist800', q: 'dist', n: 800, vez: 1, txt: 'Nade 800 m sem apagar' },
  { id: 'perf3', q: 'perfeitos', n: 3, txt: 'Faça 3 pousos perfeitos' },
  { id: 'anel3', q: 'aneis', n: 3, txt: 'Atravesse 3 anéis' },
  { id: 'canal3', q: 'canais', n: 3, txt: 'Passe por 3 canais balizados' },
  { id: 'mare1', q: 'mares', n: 1, txt: 'Acenda a maré de luz' },
  { id: 'noite', q: 'dist', n: 1500, vez: 1, txt: 'Chegue à noite alta' },
  { id: 'medusa4', q: 'medusas', n: 4, txt: 'Quique em 4 águas-vivas' },
  { id: 'ar25', q: 'ar', n: 2.5, vez: 1, txt: 'Fique 2,5 s no ar num salto' },
  { id: 'baleia1', q: 'baleias', n: 1, txt: 'Nade ao lado de uma baleia' },
  { id: 'rasp5', q: 'raspoes', n: 5, txt: 'Raspe em 5 rochas sem bater' },
  { id: 'combo5', q: 'combo', n: 5, vez: 1, txt: 'Chegue ao multiplicador ×5' },
  { id: 'quebra6', q: 'quebradas', n: 6, txt: 'Quebre 6 rochas na maré de luz' },
  { id: 'temp', q: 'dist', n: 3000, vez: 1, txt: 'Entre na tempestade' },
  { id: 'perf8', q: 'perfeitos', n: 8, vez: 1, txt: 'Faça 8 pousos perfeitos numa travessia' },
  { id: 'alto14', q: 'alto', n: 14, vez: 1, txt: 'Voe a 14 m de altura' },
  { id: 'luz200', q: 'luz', n: 200, vez: 1, txt: 'Junte 200 luzes numa travessia' },
  { id: 'boreal', q: 'dist', n: 4500, vez: 1, txt: 'Alcance a aurora boreal' },
  { id: 'combo10', q: 'combo', n: 10, vez: 1, txt: 'Chegue ao multiplicador ×10' },
  { id: 'baleia5', q: 'baleias', n: 5, txt: 'Encontre 5 baleias' },
  { id: 'dia', q: 'dist', n: 6000, vez: 1, txt: 'Atravesse a noite e veja o amanhecer' },
  { id: 'mare4', q: 'mares', n: 4, vez: 1, txt: 'Acenda 4 marés numa travessia' },
  { id: 'volta', q: 'dist', n: 9000, vez: 1, txt: 'Volte ao poente: 9.000 m' },
];
const PREMIO = 60;
const feita = (m, s) => s.feitas.includes(m.id);
const ativas = s => MISSOES.filter(m => !feita(m, s)).slice(0, 3);
const andamento = (m, s, conta) => { const v = conta ? conta[m.q] || 0 : 0; return Math.min(m.n, m.vez ? v : (s.soma[m.id] || 0) + v); };
// Fecha a travessia: soma a luz, confere as missões e devolve as que acabaram.
function fecha(s, g) {
  const conta = Object.assign({ dist: Math.floor(g.p.z - g.z0) }, g.conta), pts = Math.floor(g.pontos);
  const vivas = ativas(s), prontas = vivas.filter(m => andamento(m, s, conta) >= m.n);
  for (const m of vivas) if (!m.vez) s.soma[m.id] = (s.soma[m.id] || 0) + (conta[m.q] || 0);
  for (const m of prontas) { s.feitas.push(m.id); delete s.soma[m.id]; }
  s.luz += conta.luz + prontas.length * PREMIO;
  const recorde = pts > s.recorde && s.partidas > 0;
  s.recorde = Math.max(s.recorde, pts); s.longe = Math.max(s.longe, conta.dist); s.partidas++;
  return { pontos: pts, dist: conta.dist, conta, vivas, prontas, recorde };
}

const ARRAIAS = [
  { id: 'jamanta', nome: 'Jamanta', custo: 0, dorso: '#10284a', luz: '#4fe6ff', ventre: '#e8f4f6' },
  { id: 'coral', nome: 'Coral', custo: 250, dorso: '#c43d4b', luz: '#ffd08a', ventre: '#ffe9dc' },
  { id: 'carta', nome: 'Carta náutica', custo: 600, dorso: '#efe3bf', luz: '#e0309a', ventre: '#a9d5e6' },
  { id: 'abissal', nome: 'Abissal', custo: 1200, dorso: '#0a0714', luz: '#a4ff5e', ventre: '#3b2a5c' },
  { id: 'gelo', nome: 'Gelo', custo: 2200, dorso: '#dff2f7', luz: '#7da8ff', ventre: '#ffffff' },
  { id: 'poente', nome: 'Sol poente', custo: 4000, dorso: '#5c1f66', luz: '#ff8a3c', ventre: '#ffc27a' },
];
const novoEstado = () => ({ recorde: 0, longe: 0, luz: 0, partidas: 0, feitas: [], soma: {}, minhas: ['jamanta'], usa: 'jamanta', som: true, musica: true, toque: true, aprendeu: false });
const compra = (s, id) => {
  const a = ARRAIAS.find(x => x.id === id);
  if (!a) return false;
  if (!s.minhas.includes(id)) { if (s.luz < a.custo) return false; s.luz -= a.custo; s.minhas.push(id); }
  s.usa = id; return true;
};

const Logica = { TAU, prende, mistura, suave, sorteio, ETAPAS, TRECHO, PASSAGEM, LARGURA, FEBRE, etapaEm, ondaEm, ONDAS, CRISTA, mar, rampa, novoCorpo, move, pilota, nivelEm, cruzeiroEm, novoJogo, avanca, MISSOES, PREMIO, ativas, andamento, fecha, ARRAIAS, novoEstado, compra };
if (typeof module === 'object' && module.exports) module.exports = Logica; else raiz.Logica = Logica;
})(typeof self !== 'undefined' ? self : this);
