const test = require('node:test'), assert = require('node:assert');
const R = require('../logica.js');
const { Navio, Vigia } = R;

// um jogador-robô que só anda e se esconde: o jogo tem de ser vencível e o Vigia tem de incomodar
function partida(sem, nivel) {
  const n = new Navio(), v = new Vigia(n, R.NIVEIS[nivel], sem), it = R.sortearItens(sem), r = R.semente(sem);
  const j = { x: R.mundo(2), z: R.mundo(2), lanterna: true, agachado: false, escondido: false, prende: false };
  const painel = n.moveis.find(m => m.tipo === 'painel'), radio = n.moveis.find(m => m.tipo === 'console');
  const metas = [...it.fusiveis, { ...painel, abre: 'radio' }, { ...radio, abre: 'baleeira' }, { x: R.mundo(25), z: R.mundo(15) }];
  let t = 0, mortes = 0, passo = 0, cacas = 0, esc = null, tEsc = 0; v.aviso = m => { if (m === 'caca') cacas++; };
  v.acorda(R.mundo(25), R.mundo(13));
  while (t < 1500 && metas.length) {
    const dt = 1 / 20; t += dt;
    const perigo = v.modo === 'caca';
    if (j.escondido) { tEsc += dt; j.prende = R.dist(v.x, v.z, j.x, j.z) < 4 && tEsc % 9 < 7; if (tEsc > 8 && R.dist(v.x, v.z, j.x, j.z) > 7) { j.escondido = false; } }
    else {
      let alvo = metas[0];
      if (perigo) alvo = n.armarios.slice().sort((a, b) => R.dist(a.x, a.z, j.x, j.z) - R.dist(b.x, b.z, j.x, j.z)).find(a => R.dist(a.x, a.z, v.x, v.z) > R.dist(a.x, a.z, j.x, j.z)) || alvo;
      const rota = n.rota(j.x, j.z, alvo.x, alvo.z); assert.ok(rota, 'sem rota até a meta');
      const p = rota.length > 1 ? rota[1] : alvo, d = R.dist(j.x, j.z, p.x, p.z) || 1, vel = perigo ? 4.1 : 2.2;
      j.x += (p.x - j.x) / d * Math.min(d, vel * dt); j.z += (p.z - j.z) / d * Math.min(d, vel * dt); n.colide(j, .3);
      passo += vel * dt; if (passo > 1.6) { passo = 0; v.ouve(j.x, j.z, perigo ? 12 : 5); }
      const da = R.dist(j.x, j.z, alvo.x, alvo.z);
      if (perigo && alvo.tipo === 'armario' && da < 1.3 && v.semVer > .6) { j.escondido = true; tEsc = 0; j.x = alvo.x; j.z = alvo.z; }
      else if (alvo === metas[0] && da < 1.5) { if (alvo.abre) n.portas.find(p => p.tranca === alvo.abre).fechada = false; if (alvo.abre === 'baleeira') n.estanque.fechada = true; metas.shift(); }
    }
    if (v.passo(dt, j) === 'pegou') { mortes++; j.x = R.mundo(2); j.z = R.mundo(2); j.escondido = j.entregue = false; v.muda('afasta'); v.x = R.mundo(25); v.z = R.mundo(13); v.alerta = 0; }
    assert.ok(Number.isFinite(v.x) && n.passa(R.celula(v.x), R.celula(v.z)), 'Vigia dentro da parede');
  }
  return { t, mortes, cacas, fim: !metas.length };
}
module.exports = nv => test('cem partidas simuladas: ' + nv, () => {
  const p = Array.from({ length: 100 }, (_, i) => partida(i + 1, nv)), m = k => (p.reduce((s, q) => s + q[k], 0) / 100).toFixed(2);
  console.log(nv, 'vencidas', p.filter(q => q.fim).length, 'mortes', m('mortes'), 'caçadas', m('cacas'), 'tempo', m('t'));
  assert.ok(p.filter(q => q.fim).length > 90); assert.ok(p.some(q => q.cacas > 0));
});
