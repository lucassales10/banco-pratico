const test = require('node:test'), assert = require('node:assert/strict');
const { MUSICAS, lerLinha, montar } = require('../musicas.js');
const { NIVEIS, mapear, Partida, analisar, mediana } = require('../logica.js');
const Banda = require('../sintese.js');
const roda = g => { let r; do r = g.next(); while (!r.done); return r.value; };

test('partituras: compassos fecham e os acordes cobrem a parte inteira', () => {
  for (const m of MUSICAS) m.partes.forEach((p, i) => {
    const onde = `${m.id}, parte ${i}`;
    for (const c of p.g.split('|').map((_, k, a) => lerLinha(a.slice(0, k + 1).join('|')).passos)) assert.equal(c % m.compasso, 0, `${onde}: compasso não fecha em ${c}`);
    assert.equal(lerLinha(p.g).passos, lerLinha(p.h).passos, `${onde}: guitarra e acordes com tamanhos diferentes`);
  });
});

test('mapas: pistas válidas, em ordem, com folga e mais notas a cada nível', () => {
  for (const m of MUSICAS) {
    const mt = montar(m); let antes = 0;
    assert.ok(mt.duracao > 55 && mt.duracao < 110, `${m.id}: ${mt.duracao}`);
    for (const nv in NIVEIS) {
      const mapa = mapear(mt.notas, nv), d = NIVEIS[nv];
      assert.ok(mapa.length >= antes, `${m.id} ${nv}`); antes = mapa.length;
      const usadas = new Set();
      mapa.forEach((n, i) => {
        assert.ok(n.pista >= 0 && n.pista < d.pistas); usadas.add(n.pista);
        const a = mapa[i - 1]; if (!a) return;
        assert.ok(n.t >= a.t);
        if (n.t === a.t) assert.notEqual(n.pista, a.pista);
        else { assert.ok(n.t - a.t >= d.espaco - .01); assert.ok(a.t + a.seg < n.t, 'nota longa invade a seguinte'); }
      });
      assert.equal(usadas.size, d.pistas, `${m.id} ${nv}: pista sem uso`);
      assert.ok(mapa.some(n => n.frase !== undefined));
    }
  }
});

const joga = (nv, desvio, semFalhar) => {
  const mt = montar(MUSICAS[0]), mapa = mapear(mt.notas, nv), p = new Partida(mapa, nv, semFalhar);
  let i = 0; const soltar = [];
  for (let t = 0; t < mt.fim + 1; t += 1 / 60) {
    p.avancar(t);
    while (desvio !== null && i < mapa.length && mapa[i].t + desvio <= t) { const n = mapa[i++]; p.tocar(n.pista, n.t + desvio); if (n.seg) soltar.push(n); }
    for (const n of [...soltar]) if (t > n.t + n.seg) { p.soltar(n.pista, t); soltar.splice(soltar.indexOf(n), 1); }
    p.ligar();
  }
  return p;
};
test('partida perfeita: 100%, 5 estrelas e energia usada', () => {
  for (const nv in NIVEIS) {
    const p = joga(nv, 0);
    assert.equal(p.cont.errou, 0); assert.equal(Math.round(p.precisao), 100); assert.equal(p.estrelas, 5);
    assert.equal(p.maiorSeq, p.mapa.length); assert.ok(p.eventos.some(e => e.tipo === 'ligou'));
    assert.ok(!p.eventos.some(e => e.tipo === 'soltou'));
  }
});
test('toques atrasados valem menos', () => assert.ok(joga('medio', .08).precisao < 80));
test('sem tocar, a plateia vaia; no modo sem falhar, vai até o fim', () => {
  assert.ok(joga('medio', null).acabou);
  const p = joga('medio', null, true); assert.ok(!p.acabou); assert.equal(p.cont.errou, p.mapa.length);
});
test('toque no vazio só pune no Difícil e no Expert', () => {
  for (const nv in NIVEIS) { const p = new Partida([{ t: 9, seg: 0, pista: 0 }], nv); p.seq = 12; p.tocar(0, 1); assert.equal(p.seq, NIVEIS[nv].vazio ? 0 : 12); }
});
test('soltar a nota longa antes da hora para de pontuar, sem zerar a sequência', () => {
  const p = new Partida([{ t: 1, seg: 2, pista: 0, estado: 0 }], 'facil'); p.avancar(.9); p.tocar(0, 1); p.avancar(1.5); p.soltar(0, 1.5);
  const q = p.pontos; p.avancar(2.5); assert.equal(p.pontos, q); assert.equal(p.seq, 1); assert.equal(Math.round(q), 160);
});

test('som: dura o previsto, não estoura e a guitarra soa em cada nota', () => {
  for (const m of MUSICAS) {
    const mt = montar(m), s = roda(Banda.renderizar(m, mt));
    let pico = 0; for (const c of [s.L, s.R, s.solo]) for (const v of c) { assert.ok(!Number.isNaN(v)); pico = Math.max(pico, Math.abs(v)); }
    assert.ok(pico < 1 && pico > .3, `${m.id}: pico ${pico}`);
    for (const n of mt.notas) { let e = 0; const a = Math.round((n.t + .01) * s.sr); for (let i = 0; i < 1000; i++) e += s.solo[a + i] ** 2; assert.ok(Math.sqrt(e / 1000) > .015, `${m.id}: nota muda em ${n.t}`); }
  }
});

test('música do aparelho: acha os ataques no tempo certo', () => {
  const sr = 44100, x = new Float32Array(sr * 20), certo = [];
  for (let t = 1; t < 19; t += .5) { certo.push(t); const f = 220 * 2 ** ((certo.length % 5) / 5); for (let i = 0; i < sr * .4; i++) x[Math.round(t * sr) + i] += Math.sin(2 * Math.PI * f * i / sr) * Math.exp(-i / sr * 8) * (1 - i / (sr * .4)) * .5; }
  const a = roda(analisar([x], sr));
  for (const t of certo) { const e = mediana([Math.min(...a.notas.map(n => Math.abs(n.t - t)))]); assert.ok(e < .025, `ataque em ${t}: erro ${e}`); }
  assert.ok(a.notas.length <= certo.length * 1.2, `${a.notas.length} achados`);
  assert.ok(Math.abs(a.pulsos[1].t - a.pulsos[0].t - .5) < .02);
  assert.deepEqual(roda(analisar([new Float32Array(sr * 3)], sr)).notas, []);
});
