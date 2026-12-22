// Rodar: node --test memoria/testes/logica.test.js
'use strict';
const test = require('node:test'), a = require('node:assert/strict'), L = require('../logica.js');

test('26 bandeiras, de A a Z; só a R fica sem forma curta', () => {
  a.equal(L.BANDEIRAS.map(b => b.letra).join(''), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  a.deepEqual(L.BANDEIRAS.filter(b => !b.curto).map(b => b.letra), ['R']);
  a.equal(new Set(L.BANDEIRAS.map(b => b.curto)).size, 26);
});
test('baralho: cada letra aparece em duas cartas, com as faces do tipo', () => {
  for (const tipo of ['iguais', 'letra', 'significado']) for (const n of [6, 9, 12]) for (let i = 0; i < 50; i++) {
    const b = L.baralho(tipo, n); a.equal(b.length, 2 * n);
    const por = {}; b.forEach(c => (por[c.letra] ??= []).push(c.face));
    a.equal(Object.keys(por).length, n);
    const faces = (tipo === 'iguais' ? ['bandeira', 'bandeira'] : ['bandeira', tipo]).join();
    Object.values(por).forEach(f => a.equal(f.sort().join(), faces));
    if (tipo === 'significado') a.ok(!por.R);
  }
});
test('içada: tamanho certo, sai da bandeja, sem repetir em seguida', () => {
  for (let n = 3; n <= 20; n++) {
    const { bandeja, seq } = L.icada(n);
    a.equal(new Set(bandeja).size, 8); a.equal(seq.length, n);
    a.ok(seq.every((x, i) => bandeja.includes(x) && x !== seq[i - 1]));
  }
});
test('ordem inversa e primeiro erro', () => {
  const s = ['A', 'B', 'C'];
  a.deepEqual(L.gabarito(s, true), ['C', 'B', 'A']); a.deepEqual(s, ['A', 'B', 'C']);
  a.equal(L.primeiroErro(s, ['A', 'B', 'C']), -1); a.equal(L.primeiroErro(s, ['A', 'C', 'B']), 1);
});
test('carta: boias em casas diferentes, com o que marcar em todos os níveis', () => {
  for (let n = 1; n <= 40; n++) for (let i = 0; i < 20; i++) {
    const c = L.carta(n);
    a.equal(c.boias.size, Math.min(n + 2, 18));
    a.ok([...c.boias.keys()].every(k => k >= 0 && k < c.lado ** 2));
    a.ok(c.certas.length >= 3 && c.boias.size <= c.lado ** 2 / 2);
    a.equal(c.alvo === null, n < 5);
    a.ok(c.certas.every(k => !c.alvo || c.boias.get(k) === c.alvo));
  }
});
test('recordes: pares querem menos, os outros querem mais; zero não é recorde', () => {
  a.ok(L.melhor({ valor: 8, tempo: 9e4 }, { valor: 9, tempo: 1e4 })); a.ok(L.melhor({ valor: 8, tempo: 1 }, { valor: 8, tempo: 2 }));
  a.ok(!L.melhor({ valor: 9, tempo: 1 }, { valor: 8, tempo: 2 }));
  a.ok(L.melhor({ valor: 5 }, { valor: 4 })); a.ok(!L.melhor({ valor: 4 }, { valor: 4 })); a.ok(!L.melhor({ valor: 0 }, null));
});
test('relógio', () => { a.equal(L.relogio(65999), '1:05'); a.equal(L.relogio(0), '0:00'); });
