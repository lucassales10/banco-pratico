// Rodar: node --test rotina/testes/logica.test.js
'use strict';
const test = require('node:test'), a = require('node:assert/strict'), L = require('../logica.js');
const H = '2026-12-22'; // terça-feira
const novo = () => L.vazio();
const hab = (S, x, criado = '2026-12-01') => { const h = L.cria(S, 'habito', Object.assign({ nome: 'x' }, x), criado); return h; };

test('datas atravessam mês, ano e bissexto', () => {
  a.equal(L.soma('2026-12-31', 1), '2027-01-01'); a.equal(L.soma('2028-02-28', 1), '2028-02-29');
  a.equal(L.diaSemana(H), 2); a.equal(L.difDias('2026-12-22', '2027-01-01'), 10); a.equal(L.ehData('2026-02-30'), false);
});
test('fase segue a escala; desembarque já é folga', () => {
  const S = novo(); L.cria(S, 'embarque', { embarque: '2026-12-10', desembarque: '2026-12-24' }, H);
  a.deepEqual(['2026-12-09', '2026-12-10', '2026-12-23', '2026-12-24'].map(d => L.faseEm(S, d)), ['folga', 'bordo', 'bordo', 'folga']);
});
test('troca manual vale até a próxima data da escala e não muda o passado', () => {
  const S = novo(); L.cria(S, 'embarque', { embarque: '2026-12-10', desembarque: '2026-12-24' }, H);
  L.trocaFase(S, '2026-12-20', 'folga');
  a.equal(L.faseEm(S, '2026-12-19'), 'bordo'); a.equal(L.faseEm(S, '2026-12-21'), 'folga');
  L.cria(S, 'embarque', { embarque: '2027-01-10', desembarque: '2027-01-20' }, H);
  a.equal(L.faseEm(S, '2027-01-12'), 'bordo');
  L.trocaFase(S, '2026-12-21', 'auto'); a.equal(L.faseEm(S, '2026-12-22'), 'bordo');
});
test('sequência: mínimo conta, hoje pendente não quebra, dia não previsto é pulado', () => {
  const S = novo(), h = hab(S, { dias: [1, 3, 5] });
  L.marca(S, h.id, '2026-12-21', 'min'); L.marca(S, h.id, '2026-12-18', 'ok');
  a.equal(L.sequencia(S, h, H), 2); a.equal(L.sequencia(S, h, '2026-12-23'), 2); a.equal(L.sequencia(S, h, '2026-12-24'), 0);
});
test('taxa de 30 dias', () => {
  const S = novo(), h = hab(S, {}, '2026-12-19');
  L.marca(S, h.id, '2026-12-19', 'ok'); L.marca(S, h.id, '2026-12-20', 'ok');
  a.deepEqual(L.taxa(S, h, H), { ok: 2, tot: 3, pct: 67 });
  a.equal(L.taxa(S, hab(S, {}, H), H).pct, null);
});
test('hábito de uma fase não é cobrado na outra', () => {
  const S = novo(), h = hab(S, { fase: 'bordo' }); a.equal(L.esperado(S, h, H), false);
  L.trocaFase(S, H, 'bordo'); a.equal(L.esperado(S, h, H), true);
});
test('mudar os dias não reescreve o passado', () => {
  const S = novo(), h = hab(S, { dias: [1] });
  L.altera(S, 'habito', h, { dias: [0, 1, 2, 3, 4, 5, 6] }, H);
  a.equal(L.esperado(S, h, '2026-12-20'), false); a.equal(L.esperado(S, h, H), true);
  L.altera(S, 'habito', h, { dias: [2] }, H);
  a.equal(L.esperado(S, h, '2026-12-21'), true); a.equal(L.esperado(S, h, '2026-12-23'), false); a.equal(h.ant.length, 1);
});
test('acumular: desligado, com limite, sem limite, recuperar e dispensar', () => {
  const S = novo(), h = hab(S, {}, '2026-12-10'); a.deepEqual(L.pendencias(S, h, H), []);
  h.acumula = true; a.deepEqual(L.pendencias(S, h, H), ['2026-12-19', '2026-12-20', '2026-12-21']);
  h.limite = 0; a.equal(L.pendencias(S, h, H).length, 12);
  L.marca(S, h.id, '2026-12-21', 'ok', H); L.marca(S, h.id, '2026-12-20', 'disp', H);
  a.equal(L.pendencias(S, h, H).length, 10); a.equal(L.feito(S, h, '2026-12-20'), false); a.equal(L.feito(S, h, '2026-12-21'), true);
});
test('ligar acumular hoje não cobra o passado', () => {
  const S = novo(), h = hab(S, {}); L.altera(S, 'habito', h, { acumula: true }, H);
  a.deepEqual(L.pendencias(S, h, H), []); a.deepEqual(L.pendencias(S, h, '2026-12-23'), [H]);
});
test('conta mensal no dia 31 cai no último dia do mês', () => {
  const S = novo(), c = L.cria(S, 'conta', { nome: 'x', vencimento: '2026-01-31', repete: true }, H);
  const v = L.cobrancas(c, H).map(x => x.venc); a.equal(v[1], '2026-02-28'); a.equal(v[3], '2026-04-30'); a.equal(v.at(-1), '2027-01-31');
});
test('grupos de contas e valor por mês', () => {
  const S = novo();
  const c = L.cria(S, 'conta', { nome: 'Cartão', valor: 100, vencimento: '2026-11-10', repete: true }, H);
  c.pagas['2026-11'] = '2026-11-09'; c.valores['2026-12'] = 250.5;
  L.cria(S, 'conta', { nome: 'Mercado', repete: true }, H);
  const g = L.contasPorGrupo(S, H);
  a.deepEqual(g.atrasadas.map(x => [x.venc, x.valor]), [['2026-12-10', 250.5]]);
  a.deepEqual(g.aVencer.map(x => [x.venc, x.valor]), [['2027-01-10', 100]]); a.equal(g.semData.length, 1); a.equal(g.pagas.length, 0);
});
test('conta avulsa paga que vira mensal continua paga', () => {
  const S = novo(), c = L.cria(S, 'conta', { nome: 'x', vencimento: '2026-12-10' }, H); c.pagas.u = H;
  L.altera(S, 'conta', c, { repete: true }, H); a.equal(L.contasPorGrupo(S, H).atrasadas.length, 0);
});
test('backup vai e volta igual', () => {
  const S = novo(); L.MODELO.forEach(m => L.cria(S, 'habito', m, '2026-12-01'));
  L.marca(S, S.habitos[0].id, H, 'ok'); S.registro[H][S.habitos[0].id].nota = 'oi "aspas"';
  L.cria(S, 'conta', { nome: 'c', valor: 1.5, vencimento: H, repete: true }, H).pagas['2026-12'] = H;
  L.cria(S, 'turno', { ini: '00:00', fim: '06:00' }, H); L.trocaFase(S, H, 'bordo');
  a.deepEqual(L.normaliza(JSON.parse(JSON.stringify(S))), S);
  a.throws(() => L.normaliza({ x: 1 })); a.throws(() => L.normaliza({ habitos: [{ id: '"><img>', nome: 'x' }] }));
});
test('IA: valores ocultos por padrão e a resposta passa por validação', () => {
  const S = novo(), h = hab(S, { nome: 'Treinar' }); L.cria(S, 'conta', { nome: 'Cartão', valor: 987.65, vencimento: H, repete: true }, H);
  a.ok(!L.paraIA(S, H, false).includes('987.65')); a.ok(L.paraIA(S, H, true).includes('987.65'));
  a.throws(() => L.daIA(S, L.paraIA(S, H, false), H), /mudancas/); a.throws(() => L.daIA(S, 'oi', H), /JSON/);
  const r = L.daIA(S, 'Claro!\n```json\n' + JSON.stringify({ mudancas: [
    { acao: 'alterar', tipo: 'habito', id: h.id, dados: { hora: '06:30', criado: '2000-01-01' } }, { acao: 'criar', tipo: 'tarefa', dados: { nome: 'T', prazo: '2027-01-15' } },
    { acao: 'criar', tipo: 'tarefa', dados: { nome: 'T', prazo: '15/01' } }, { acao: 'excluir', tipo: 'conta', id: 'nada' }, { acao: 'criar', tipo: 'constructor', dados: {} }, null] }) + '\n```\nPronto {ok}', H);
  a.deepEqual(r.map(x => !!x.erro), [false, false, true, true, true, true]);
  a.equal(L.aplicaIA(S, r, H), 2); a.equal(h.hora, '06:30'); a.equal(h.criado, '2026-12-01'); a.equal(S.tarefas.length, 1);
});
test('calendário: um trecho por fase, aviso de conta 2 dias antes, linhas curtas', () => {
  const S = novo(); L.cria(S, 'embarque', { embarque: '2027-01-04', desembarque: '2027-01-18' }, H);
  hab(S, { nome: 'Estudar, revisão; ação '.repeat(3), fase: 'bordo', hora: '19:00', lembrete: true, dias: [3] });
  L.cria(S, 'conta', { nome: 'Luz', vencimento: '2026-12-28' }, H);
  const t = L.ics(S, H);
  a.match(t, /DTSTART:20270106T190000/); a.match(t, /UNTIL=20270117T235959/); a.match(t, /TRIGGER:-P2D/); a.match(t, /revisão\\;/);
  a.equal((t.match(/BEGIN:VEVENT/g) || []).length, 2); a.ok(t.split('\r\n').every(l => Buffer.byteLength(l) <= 75));
});
test('lembrete sem horário é recusado', () => a.throws(() => hab(novo(), { lembrete: true }), /horário/));
