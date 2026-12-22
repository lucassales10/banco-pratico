// node --test modorra/testes/*.test.js
const test = require('node:test'), assert = require('node:assert');
const R = require('../logica.js');
const { Navio, W, H } = R;

test('toda célula livre é alcançável com as trancas abertas', () => {
  const n = new Navio(); n.portas.forEach(p => p.fechada = false);
  const d = n.campo(n.perto(R.mundo(2), R.mundo(2)));
  for (const s of R.SALAS) { let ok = 0; for (let y = s.r[1]; y <= s.r[3]; y++) for (let x = s.r[0]; x <= s.r[2]; x++) if (d[y * W + x] >= 0) ok++; assert.ok(ok > 1, s.id); }
  n.estanque.fechada = true;
  const e = n.campo(n.perto(R.mundo(24), R.mundo(2)));
  assert.ok(e[17 * W + 25] >= 0 || e[16 * W + 25] >= 0, 'baleeira com a estanque fechada');
  assert.ok(e[13 * W + 25] >= 0);
});
test('rádio e baleeira começam trancados', () => {
  const n = new Navio(), d = n.campo(n.perto(R.mundo(2), R.mundo(2)));
  assert.ok(d[2 * W + 24] < 0); assert.ok(d[16 * W + 25] < 0);
});
test('itens, armários e painéis podem ser alcançados a pé', () => {
  const n = new Navio(); n.portas.forEach(p => p.fechada = false);
  const d = n.campo(n.perto(R.mundo(2), R.mundo(2)));
  const pts = R.FUSIVEIS.flat().map(R.abs).concat(R.sortearItens(1).paginas, n.moveis.filter(m => ['armario', 'painel', 'console', 'barco'].includes(m.tipo)).map(m => ({ x: m.x, z: m.z, sala: m.tipo })));
  for (const p of pts) {
    let melhor = 1e9;
    // caminha um círculo do tamanho do jogador, em passos de 10 cm, a partir das células próximas
    for (let i = 0; i < d.length; i++) { if (d[i] < 0) continue; const q = { x: R.mundo(i % W), z: R.mundo(i / W | 0) }; if (R.dist(q.x, q.z, p.x, p.z) > 5) continue;
      for (let k = 0; k < 70; k++) { const dd = R.dist(q.x, q.z, p.x, p.z); if (dd < .2) break; q.x += (p.x - q.x) / dd * .1; q.z += (p.z - q.z) / dd * .1; n.colide(q, .3); melhor = Math.min(melhor, R.dist(q.x, q.z, p.x, p.z)); } }
    assert.ok(melhor < (p.sala === 'barco' ? 2 : 1.35), `${p.sala} ${melhor.toFixed(2)}`);
  }
});
test('móveis não se atravessam nem entram em paredes', () => {
  const n = new Navio(), s = n.solidos.filter(s => s.m);
  for (let i = 0; i < s.length; i++) {
    for (let k = i + 1; k < s.length; k++) { const a = s[i], b = s[k]; assert.ok(!(a.x0 < b.x1 - .02 && b.x0 < a.x1 - .02 && a.z0 < b.z1 - .02 && b.z0 < a.z1 - .02), a.m.tipo + JSON.stringify([a.x0, a.z0]) + ' x ' + b.m.tipo); }
    for (const [x, z] of [[s[i].x0, s[i].z0], [s[i].x1, s[i].z0], [s[i].x0, s[i].z1], [s[i].x1, s[i].z1]]) assert.ok(n.v(R.celula(x), R.celula(z)) === 1, 'fora: ' + s[i].m.tipo + JSON.stringify([x, z]));
  }
});
test('nenhum móvel fecha a frente de uma porta', () => {
  const n = new Navio();
  for (const p of n.portas) for (const k of [-1, 1]) {
    const x = p.eixo === 'x' ? p.x + k : p.x, y = p.eixo === 'x' ? p.y : p.y + k;
    assert.ok(n.viz[p.y * W + p.x].includes(y * W + x), `porta ${p.x},${p.y} lado ${k}`);
  }
});
test('relógio e água', () => { assert.equal(R.relogio(0), '00:00'); assert.equal(R.relogio(999), '04:00'); assert.ok(R.nivelAgua(0) < 0); assert.ok(R.nivelAgua(240) > .6); });
