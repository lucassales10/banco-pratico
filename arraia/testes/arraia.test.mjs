// Rodar: node --test arraia/testes/arraia.test.mjs
import test from 'node:test';
import a from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
const L = createRequire(import.meta.url)('../logica.js'), Q = 1 / 60;
const arq = f => new URL('../' + f, import.meta.url);

// joga com o piloto do percurso: segue a luz e desvia de rocha e navio
function robo(semente, s, comando = L.pilota) {
  const g = L.novoJogo(semente), c = { x: 0, y: 0, salta: false }, ev = [];
  for (let i = 0; i < s * 60 && !g.fim; i++) {
    const p = g.p, l = g.ents.find(e => (e.t === 'luz' || e.t === 'anel') && e.z > p.z + 7);
    if (l) c.x = l.x;
    for (const e of g.ents) if ((e.t === 'rocha' || e.t === 'navio') && Math.abs(e.z - p.z - 20) < 26 + (e.comp || 0)) { const R = (e.r || e.larg) + 2.6; if (Math.abs(c.x - e.x) < R) c.x = e.x + (p.x > e.x ? R : -R); }
    c.y = comando(p); ev.push(...L.avanca(g, c, Q));
  }
  return { g, ev };
}

test('a mesma semente dá o mesmo percurso', () => {
  const r = s => { const g = L.novoJogo(s); return g.ents.map(e => e.t + e.x.toFixed(3) + e.z.toFixed(2)).join(); };
  a.equal(r(5), r(5)); a.notEqual(r(5), r(6));
});

test('na água a arraia acompanha a onda; nada vira NaN nem sai do corredor', () => {
  for (const s of [1, 2, 3]) {
    const g = L.novoJogo(s); g.livre = true;
    for (let i = 0; i < 60 * 90; i++) { L.avanca(g, { x: Math.sin(i / 40) * 30, y: Math.sin(i / 25), salta: i % 90 === 0 }, Q); a.ok(Number.isFinite(g.p.y + g.p.v + g.p.x)); a.ok(g.p.y >= L.mar(g.p.x, g.p.z) - .35); a.ok(Math.abs(g.p.x) < 22); if (g.p.agua) a.ok(Math.abs(g.p.y - L.mar(g.p.x, g.p.z)) < .35); }
  }
});

test('mergulhar na descida acelera mais do que só deixar correr', () => {
  const v = y => { const p = L.novoCorpo(0, 0, 36); let s = 0; for (let i = 0; i < 1800; i++) { L.move(p, { x: 0, y: y(p), salta: false }, Q, 36); s += p.v; } return s / 1800; };
  a.ok(v(L.pilota) > v(() => 0) * 1.12);
});

test('saltar tira da água, a segunda batida só existe no ar, e acaba', () => {
  const p = L.novoCorpo(0, 0, 20), c = { x: 0, y: 0, salta: true };
  a.equal(L.move(p, c, Q, 20).t, 'salto'); a.equal(p.agua, false);
  let asas = 0; for (let i = 0; i < 30; i++) if (L.move(p, c, Q, 20)?.t === 'asas') asas++;
  a.equal(asas, 1);
});

test('quem joga bem vai mais longe do que quem não toca na tela', () => {
  const d = f => [11, 12, 13, 14, 15, 16].map(f).sort((x, y) => x - y)[3];
  const parado = d(s => { const g = L.novoJogo(s); for (let i = 0; i < 60 * 400 && !g.fim; i++) L.avanca(g, { x: 0, y: 0, salta: false }, Q); a.ok(g.fim); return g.p.z; });
  a.ok(d(s => robo(s, 160).g.p.z) > parado * 2.2);
});

test('o percurso traz tudo: luz, rocha, canal, anel, água-viva, baleia, navio e farol', () => {
  const g = L.novoJogo(9), v = new Set(); g.livre = true;
  for (let i = 0; i < 60 * 120; i++) { L.avanca(g, { x: 0, y: L.pilota(g.p), salta: false }, Q); g.ents.forEach(e => v.add(e.t)); }
  for (const t of ['luz', 'rocha', 'canal', 'anel', 'medusa', 'baleia', 'navio', 'farol']) a.ok(v.has(t), t);
  a.ok(g.ents.length < 260);
});

test('bater custa luz e zera o multiplicador; na maré de luz a rocha quebra', () => {
  const cena = () => { const g = L.novoJogo(3); g.ents = [{ t: 'rocha', x: 0, y: L.mar(0, g.p.z + 6), z: g.p.z + 6, r: 3, alt: 30, s: 0 }]; g.combo = 5; return g; };
  let g = cena(), ev = []; for (let i = 0; i < 20; i++) ev.push(...L.avanca(g, { x: 0, y: 0, salta: false }, Q));
  a.ok(ev.some(e => e.t === 'batida')); a.ok(g.energia < 75); a.equal(g.combo, 1);
  g = cena(); g.febre = 3; ev = []; for (let i = 0; i < 20; i++) ev.push(...L.avanca(g, { x: 0, y: 0, salta: false }, Q));
  a.ok(ev.some(e => e.t === 'quebra')); a.ok(!ev.some(e => e.t === 'batida'));
});

test('ao apagar, uma luz ainda salva; sem luz, acaba', () => {
  const g = L.novoJogo(4); g.energia = .001; g.ents = [];
  const ev = []; for (let i = 0; i < 30; i++) ev.push(...L.avanca(g, { x: 0, y: 0, salta: false }, Q).map(e => e.t));
  a.ok(ev.includes('apaga')); a.ok(!g.fim);
  g.ents.push({ t: 'luz', x: g.p.x, y: g.p.y, z: g.p.z + .5, s: 0 });
  for (let i = 0; i < 30; i++) ev.push(...L.avanca(g, { x: 0, y: 0, salta: false }, Q).map(e => e.t));
  a.ok(ev.includes('reacende')); a.equal(g.apagando, 0); a.ok(g.energia > 5);
  g.energia = .001; for (let i = 0; i < 400 && !g.fim; i++) { g.ents = []; L.avanca(g, { x: 0, y: 0, salta: false }, Q); } a.ok(g.fim);
});

test('missões: "numa travessia" não acumula, as outras acumulam, e o prêmio entra uma vez', () => {
  const s = L.novoEstado(), g = L.novoJogo(1); g.fim = true;
  g.conta.luz = 30; g.conta.perfeitos = 2; let r = L.fecha(s, g);
  a.equal(r.prontas.length, 0); a.equal(s.luz, 30); a.equal(s.soma.perf3, 2); a.equal(s.soma.luz40, undefined);
  g.conta.luz = 41; g.conta.perfeitos = 1; r = L.fecha(s, g);
  a.deepEqual(r.prontas.map(m => m.id), ['luz40', 'perf3']); a.equal(s.luz, 30 + 41 + 2 * L.PREMIO);
  a.ok(!L.ativas(s).some(m => m.id === 'luz40')); a.equal(L.ativas(s).length, 3);
  a.equal(new Set(L.MISSOES.map(m => m.id)).size, L.MISSOES.length);
});

test('só libera arraia com luz suficiente, e cobra uma vez', () => {
  const s = L.novoEstado(); s.luz = 300;
  a.equal(L.compra(s, 'gelo'), false); a.equal(s.usa, 'jamanta');
  a.equal(L.compra(s, 'coral'), true); a.equal(s.luz, 50); L.compra(s, 'jamanta'); L.compra(s, 'coral'); a.equal(s.luz, 50); a.equal(s.usa, 'coral');
});

test('o app offline guarda todos os arquivos, e as versões batem', () => {
  const sw = readFileSync(arq('sw.js'), 'utf8'), html = readFileSync(arq('index.html'), 'utf8');
  const lista = [...sw.match(/FILES = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
  for (const f of lista) if (f !== './') a.ok(existsSync(arq(f)), f);
  for (const [, f] of html.matchAll(/(?:src|href)="([^"]+)"/g)) a.ok(lista.includes(f), f);
  a.equal(sw.match(/ml-([\d.]+)/)[1], readFileSync(arq('jogo.js'), 'utf8').match(/VERSAO = '([\d.]+)'/)[1]);
});
