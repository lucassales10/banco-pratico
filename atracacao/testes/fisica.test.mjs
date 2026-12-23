// Rodar tudo: node --test atracacao/testes/*.test.mjs
import test from 'node:test'; import a from 'node:assert/strict';
import { FICHA, NO, MEIA_LOA } from '../navio.js';
import * as F from '../fisica.js'; import * as C from '../cenario.js'; import * as I from '../instrutor.js';
const calmo = { vento: 0, rajada: 0, ventoDe: 45, corrente: 0, correntePara: 'L', fase: 0 };
const cen = C.montar(C.AJUSTE_PADRAO, 3), longe = { ...cen, obstaculos: [], quinas: [] };
const roda = (s, cmd, t, amb = calmo, P = F.parametros(5, 10), c = longe, cada) => { for (let i = 0; i < t / 0.05; i++) { F.passo(s, 0.05, cmd, P, c, amb); cada?.(s); } return s; };
const mar = o => F.novoEstado({ n: 3000, e: 3000, ...o });

test('deslocamento bate com o porte bruto da ficha', () => {
  const t = F.parametros(FICHA.caladoMax, 10).m / 1000; a.ok(t - FICHA.tpb > 2500 && t - FICHA.tpb < 3300, `leve ${t - FICHA.tpb}`);
});
test('100% de máquina no calado de 5,0 m dá cerca de 15 nós', () => {
  const c = F.comandoZero(); c.bb.pot = c.be.pot = 1; const s = roda(mar(), c, 900); a.ok(Math.abs(s.u / NO - 15) < 0.8, `${s.u / NO}`);
});
test('sinais: túnel para BE gira a proa para BE; azimutais para BE levam a popa para BE', () => {
  let c = F.comandoZero(); c.tunel = 1; a.ok(roda(mar(), c, 30).r > 0);
  c = F.comandoZero(); for (const k of ['bb', 'be']) c[k] = { ang: Math.PI / 2, pot: .6 }; const s = roda(mar(), c, 40); a.ok(s.r < 0 && s.v > 0);
  c = F.comandoZero(); c.bb.pot = .6; a.ok(roda(mar(), c, 40).r > 0, 'só BB avante guina para BE');
});
test('vento de través leva o navio a sotavento e abate a proa', () => {
  const s = roda(mar(), F.comandoZero(), 120, { ...calmo, vento: 20, rajada: 20, ventoDe: 151 }); a.ok(s.e < 2998 && s.r < 0);
});
test('inverter os dois azimutais não dá tranco lateral', () => {
  const s = mar(), c = F.comandoZero(); roda(s, c, 40, calmo, undefined, longe, q => F.alocar(q, c, -3e5, 0, 0)); a.ok(s.u < -.3); a.ok(Math.abs(s.e - 3000) < .15, `${s.e - 3000}`);
});
test('corrente só atua fora do slip', () => {
  const amb = { ...calmo, corrente: .8 }; a.equal(C.correnteEm(cen, amb, -30, cen.alvo.eixo).e, 0); a.ok(C.correnteEm(cen, amb, 60, 50).e > .4);
});
test('retrátil só empurra depois de arriado', () => {
  const c = F.comandoZero(); c.ret = { ang: Math.PI / 2, pot: 1 }; a.equal(roda(mar(), c, 20).ret.rot, 0); c.arriar = true; a.ok(roda(mar(), c, 40).ret.rot > .9);
});
test('defensa segura o navio e o toque é medido', () => {
  const x = cen.alvo, s = F.novoEstado({ n: -15, e: x.eixo, v: .2 }), av = new I.Avaliador(); let pen = 0;
  roda(s, F.comandoZero(), 60, calmo, undefined, cen, q => { av.passo(q, I.medir(q, cen), .05); pen = Math.max(pen, q.e + 9.5 - x.e1); });
  a.equal(av.toques.length >= 1, true); a.ok(av.toques[0].vel > .1 && av.toques[0].vel < .21, `${av.toques[0].vel}`); a.ok(pen < .7, `${pen}`); a.match(I.onde(av.toques[0]), /BE/);
});
test('quina do píer segura o costado e a popa não atravessa a cabeceira', () => {
  const x = cen.alvo, s = F.novoEstado({ n: 0, e: x.e1 - 9.7, psi: .06, v: .15 }); roda(s, F.comandoZero(), 60, calmo, undefined, cen); a.ok(I.medir(s, cen).cantos.proaBE.e < x.e1 + 12);
  const p = F.novoEstado({ n: -8, e: x.eixo, u: -.3 }); let min = 99; roda(p, F.comandoZero(), 90, calmo, undefined, cen, q => { min = Math.min(min, I.medir(q, cen).cabeceira); }); a.ok(min > -.9, `${min}`);
});
test('rumo automático segura a proa com 20 nós', () => {
  const P = F.parametros(5, 10), s = mar({ psi: 0 }), c = F.comandoZero(), mem = {}, amb = { ...calmo, vento: 20, rajada: 25, ventoDe: 151 }; let pior = 0;
  roda(s, c, 400, amb, P, longe, q => { F.alocar(q, c, 0, 0, F.rumoAuto(q, P, 0, mem, .05)); if (q.t > 200) pior = Math.max(pior, Math.abs(q.psi)); });
  a.ok(pior < .035, `${pior * 57.3}°`);
});
test('porto medido: nove slips, passo de 37,7 m e proa do navio-tipo para fora da cobertura', () => {
  a.equal(cen.slips.length, 9); a.ok(Math.abs(cen.slips[1].e0 - 37.7) < .01); const n = C.posFinal(cen).n; a.ok(n + 19 > -C.AJUSTE_PADRAO.recuo + 5, 'casaria fora do telhado'); a.ok(Math.abs(n + MEIA_LOA - 26) < 1.5, 'proa ~26 m além do píer, como na imagem');
  a.equal(C.montar({ ...C.AJUSTE_PADRAO, sentido: 'S' }, 1).alvo.i, 8);
});
test('navio no cais reto também é obstáculo', () => { const s = F.novoEstado({ n: 31, e: cen.cais[0].e, psi: Math.PI / 2, v: .3 }); let bateu = false; roda(s, F.comandoZero(), 60, calmo, undefined, cen, q => { bateu ||= !!q.contato; }); a.ok(bateu && s.n > 28); });
