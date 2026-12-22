// node --test buraco/testes/licoes.test.js — confere as cartas e as contas das lições com as regras do jogo
const test = require('node:test'), assert = require('node:assert');
const B = require('../logica.js'), L = require('../licoes.js');
const cs = t => t ? t.split(' ').map(B.lerCarta) : [];

function subconjuntos(a) { return a.reduce((r, x) => r.concat(r.map(y => [...y, x])), [[]]); }

test('todo jogo desenhado é válido e está na ordem escrita', () => {
  for (const l of L) for (const p of l.passos) for (const f of p.figs || []) if (f.jogo) assert.deepEqual(B.arrumar(cs(f.c))?.cartas, cs(f.c), `${l.id}: ${f.c}`);
});
test('montar: a resposta vale e é a única', () => {
  for (const l of L) for (const p of l.passos) if (p.t === 'montar') {
    const base = cs(p.base), ok = ids => { const j = ids.length && B.arrumar([...base, ...ids]); return j && (!p.limpa || j.cur < 0); };
    assert.ok(ok(cs(p.resposta)), `${l.id}: ${p.h}`);
    const n = cs(p.resposta).length;
    assert.equal(subconjuntos(cs(p.mao)).filter(x => ok(x) && x.length >= n).length, 1, `${l.id}: ${p.h}`);
  }
});
test('descarte: a carta certa não encaixa no jogo deles', () => {
  for (const l of L) for (const p of l.passos) if (p.t === 'descarte') {
    assert.equal(B.encaixa(B.lerCarta(p.certa), [B.arrumar(cs(p.deles))]), -1);
    assert.deepEqual([...Object.keys(p.erros), p.certa].sort(), p.mao.split(' ').sort());
  }
});
test('as contas da lição de pontos batem', () => {
  assert.equal(B.soma(cs('4C 5C 6C 7C 8C 9C 10C')), 50); assert.equal(B.soma(cs('QE KE AE')), 35);
  assert.equal(B.soma(cs('3P 4P 5P 2O 7P 8P 9P')), 50); assert.equal(B.soma(cs('KC 6E')), 15);
  assert.equal(B.soma(cs('2C 5O 10E')), 25);
});
