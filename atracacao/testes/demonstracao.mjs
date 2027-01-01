// Prova que cada lição tem solução: a demonstração precisa atracar com nota alta em todas as condições.
import test from 'node:test'; import a from 'node:assert/strict';
import * as F from '../fisica.js'; import * as C from '../cenario.js'; import * as I from '../instrutor.js';
const calmo = { vento: 0, rajada: 0, ventoDe: 45, corrente: 0, correntePara: 'L', fase: 0 };
export function provar(slip) {
for (const calado of [4.5, 6.3]) for (const l of C.LICOES) for (const ventoDe of [45, 135, 315]) for (const falha of l.falha ? ['bb', 'be', 'tunel'] : [null])
  test(`demonstração resolve: ${l.id}, slip ${slip}, calado ${calado}, vento de ${ventoDe}${falha ? `, falha ${falha}` : ''}`, () => {
    const c = C.montar(C.AJUSTE_PADRAO, slip), P = F.parametros(calado, 10), s = F.novoEstado(C.inicio(c, l)), cmd = F.comandoZero(), amb = { ...calmo, vento: 12, rajada: 16, ...l.amb, ventoDe, fase: 1.7 };
    const av = new I.Avaliador(l.sair), d = new I.Demo(c, P, l.sair); let m;
    while (s.t < 1500 && !av.fim) { m = I.medir(s, c); if (falha && m.boca < 12) s.falha = falha; d.passo(s, m, cmd, .05); F.passo(s, .05, cmd, P, c, amb); m = I.medir(s, c); av.passo(s, m, .05); a.ok(Number.isFinite(s.n)); a.ok(I.orientar(m, s, av.seg, l.sair).texto); }
    const r = av.resultado(s, m); if (process.env.VER) console.log(l.id, falha, slip, calado, ventoDe, I.tempo(s.t), r.nota, r.itens.map(i => i.txt).join(" | ")); a.equal(av.fim, l.sair ? 'saiu' : falha === 'tunel' ? 'abortado' : 'atracado', JSON.stringify({ fase: d.fase, m, r: r.itens, t: s.t })); a.ok(r.nota >= 85, JSON.stringify(r));
  });
}
