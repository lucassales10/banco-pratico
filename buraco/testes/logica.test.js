// node --test buraco/testes/logica.test.js
const test = require('node:test'), assert = require('node:assert');
const B = require('../logica.js');
const c = B.lerCarta;
const cs = t => t.split(' ').map(c);
const jogo = t => B.arrumar(cs(t));
const estado = x => ({ modo: 'aberto', n: 2, vez: 0, fase: 'jogar', maos: [cs('KP 9O'), cs('3P 4P')], mortos: [], pegou: [true, true], virou: 0, monte: cs('5P 6P 7P'), lixo: [], jogos: [[], []], novas: [], proibida: null, bateu: null, ...x });

test('sequências: ás baixo, ás alto e sem dar a volta', () => {
  assert.equal(jogo('6C 5C 7C').ini, 5);
  assert.equal(jogo('AE 2E 3E').ini, 1);
  assert.equal(jogo('AE 2E 3E').cur, -1);
  assert.equal(jogo('AE QE KE').ini, 12);
  assert.equal(jogo('KE AE 3E'), null);
  assert.equal(jogo('9C 9E 9O'), null);
  assert.equal(jogo('5C 6C 7E'), null);
  assert.equal(jogo("5C 5C' 6C"), null);
});
test('curinga: um por jogo, tapa falha ou estica, e o 2 do naipe volta ao lugar', () => {
  assert.deepEqual(jogo('5O 7O 2P'), { cartas: cs('5O 2P 7O'), ini: 5, cur: 1, naipe: 1 });
  assert.equal(jogo('5O 8O 2P'), null);
  assert.equal(jogo('5O 7O 9O 2P 2E'), null);
  assert.equal(jogo('QE KE AE 2O').ini, 11);
  assert.equal(jogo('4C 5C 2C').cur, 2);
  assert.equal(jogo('3C 4C 5C 2C').cur, -1);
  assert.equal(jogo("3C 2C 2P").cur, 2);
});
test('canastras', () => {
  const tipo = t => (B.canastra(jogo(t)) || {}).tipo;
  assert.equal(tipo('4C 5C 6C 7C 8C 9C'), undefined);
  assert.equal(tipo('4C 5C 6C 7C 8C 9C 10C'), 'limpa');
  assert.equal(tipo('4C 5C 6C 7C 2P 9C 10C'), 'suja');
  assert.equal(tipo('AC 2C 3C 4C 5C 6C 7C 8C 9C 10C JC QC KC'), 'quinhentos');
  assert.equal(tipo("AC 2C 3C 4C 5C 6C 7C 8C 9C 10C JC QC KC AC'"), 'mil');
});
test('explicações de jogo errado', () => {
  assert.match(B.explicar(cs('5C 6C')), /pelo menos 3/);
  assert.match(B.explicar(cs('9C 9E 9O')), /trinca/);
  assert.match(B.explicar(cs('5C 6C 7E')), /misturado/);
  assert.match(B.explicar(cs('5C 6C 9C')), /7♥ e 8♥/);
  assert.match(B.explicar(cs('5C 7C 2P 2E')), /um curinga/);
});
test('sem canastra limpa não bate; com ela, bate e ganha 100', () => {
  let r = B.aplicar(estado({ maos: [cs('KP'), cs('3P')] }), { t: 'descartar', ids: cs('KP') });
  assert.equal(r.ok, false);
  r = B.aplicar(estado({ maos: [cs('KP'), cs('3P')], jogos: [[jogo('4C 5C 6C 7C 8C 9C 10C')], []] }), { t: 'descartar', ids: cs('KP') });
  assert.equal(r.s.bateu, 0);
  assert.deepEqual(B.contar(r.s).map(x => x.total), [50 + 200 + 100, -5]);
});
test('morto direto continua a vez; indireto passa a vez', () => {
  const base = { pegou: [false, false], mortos: [cs('AP AO AE AC'), cs('KP KO KE KC')] };
  let r = B.aplicar(estado({ ...base, maos: [cs('7E 8E 9E'), cs('3P')] }), { t: 'baixar', ids: cs('7E 8E 9E') });
  assert.equal(r.s.vez, 0); assert.equal(r.s.fase, 'jogar'); assert.equal(r.s.maos[0].length, 4);
  r = B.aplicar(estado({ ...base, maos: [cs('7E'), cs('3P')] }), { t: 'descartar', ids: cs('7E') });
  assert.equal(r.s.vez, 1); assert.equal(r.s.maos[0].length, 4); assert.deepEqual(r.s.pegou, [true, false]);
});
test('lixo fechado exige usar a carta de cima; aberto não', () => {
  const x = { fase: 'comprar', lixo: cs('3O QO KO'), maos: [cs('10O JO 5P 8E'), cs('3P')] };
  assert.equal(B.aplicar(estado(x), { t: 'lixo' }).s.maos[0].length, 7);
  assert.equal(B.aplicar(estado({ ...x, modo: 'fechado' }), { t: 'lixo', ids: cs('10O JO') }).ok, false);
  const r = B.aplicar(estado({ ...x, modo: 'fechado', lixo: cs('3O QO') }), { t: 'lixo', ids: cs('10O JO') });
  assert.equal(r.ok, true); assert.deepEqual(r.s.maos[0], cs('5P 8E 3O')); assert.equal(r.s.jogos[0].length, 1);
});
test('800 partidas do computador: sem jogada inválida, sem carta perdida, sempre termina', () => {
  const conta = {};
  for (let i = 0; i < 800; i++) {
    const modo = i % 2 ? 'aberto' : 'fechado', n = i % 4 < 2 ? 2 : 4;
    let s = B.nova({ modo, n, rnd: B.sorteio(i + 1) }), k = 0;
    while (s.fase !== 'fim') {
      const a = B.sugerir(s), r = B.aplicar(s, a);
      assert.ok(r.ok, `${modo} ${i}: ${JSON.stringify(a)} ${r.erro}`);
      s = r.s;
      const todas = [...s.maos, ...s.mortos, s.monte, s.lixo, ...s.jogos.flat().map(j => j.cartas)].flat();
      assert.equal(new Set(todas).size, 104); assert.equal(todas.length, 104);
      assert.ok(++k < 2000, 'não termina');
    }
    const q = conta[modo + n] ||= { rodadas: 0, batidas: 0, limpas: 0, sujas: 0, pontos: 0, jogadas: 0 }, pts = B.contar(s);
    q.rodadas++; q.jogadas += k; q.batidas += s.bateu !== null; q.pontos += pts[0].total + pts[1].total;
    pts.forEach(x => x.canastras.forEach(y => y.tipo === 'suja' ? q.sujas++ : q.limpas++));
  }
  console.log(conta);
});
