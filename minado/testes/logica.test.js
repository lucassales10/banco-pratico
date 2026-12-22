// Rodar: node --test minado/testes/logica.test.js
'use strict';
const test = require('node:test'), a = require('node:assert/strict'), L = require('../logica.js');
const DT = 1 / 60;
const roda = (S, seg, cmd = {}) => { for (let i = 0; i < Math.round(seg * 60) && !S.fim; i++) L.passo(S, [cmd], DT); };
// arena vazia, só com as bordas e os pilares, para testar uma regra de cada vez
function arena(j = {}) {
  const S = L.cria({ fase: 1, semente: 7, jogadores: [Object.assign({ vidas: 3 }, j)] });
  for (let i = 0; i < S.mapa.length; i++) if (S.mapa[i] === L.CORAL) S.mapa[i] = L.CHAO;
  S.inimigos = []; S.ocultos.clear(); return S;
}
const C = (x, y) => L.idx(x, y);

test('a mesma semente dá a mesma partida', () => {
  const jogo = () => { const S = L.cria({ modo: 'batalha', semente: 42, jogadores: Array(4).fill({ tipo: 'robo' }) }); roda(S, 40); return JSON.stringify([S.jogadores, [...S.mapa], S.t]); };
  a.equal(jogo(), jogo());
});
test('toda fase tem escotilha e prêmios sob corais, saída livre e inimigos longe', () => {
  for (let f = 1; f <= L.ULTIMA; f++) for (let s = 1; s <= 60; s++) {
    const S = L.cria({ fase: f, semente: s * 977 }), tipos = [...S.ocultos.values()];
    a.equal(tipos.filter(t => t === 'saida').length, 1);
    for (const i of S.ocultos.keys()) a.equal(S.mapa[i], L.CORAL);
    for (const [x, y] of [[1, 1], [2, 1], [1, 2]]) a.equal(S.mapa[C(x, y)], L.CHAO);
    a.equal(S.inimigos.length, Object.values(L.FASES[f - 1]).reduce((x, y) => x + y));
    for (const e of S.inimigos) a.ok(e.x + e.y >= 9);
  }
});
test('anda pelo corredor, para na rocha e escorrega na esquina', () => {
  const S = arena(), j = S.jogadores[0];
  roda(S, 0.5, { dirs: [0] }); a.deepEqual([j.x, j.y], [1, 1]);          // borda acima
  roda(S, 10, { dirs: [1] }); a.deepEqual([j.x, j.y], [L.LARG - 2, 1]);
  j.x = 2.3; roda(S, 0.5, { dirs: [2] }); a.equal(j.x, 3); a.ok(j.y > 1); // pilar em (2,2): vai para a coluna 3
  j.x = 1.4; j.y = 1; roda(S, 0.5, { dirs: [2] }); a.equal(j.x, 1); a.ok(j.y > 1);
  j.x = 2; j.y = 1; roda(S, 0.2, { dirs: [2, 1] }); a.ok(j.x > 2);        // bloqueado: usa a direção anterior
});
test('nunca entra em rocha nem coral, com comandos ao acaso', () => {
  for (let s = 1; s < 30; s++) {
    const S = L.cria({ fase: 1, semente: s, jogadores: [{ vidas: 9, rapidez: 5, chute: true, max: 3 }] }), j = S.jogadores[0];
    let r = s; const ac = n => (r = (r * 16807) % 2147483647) % n;
    let dirs = [1];
    for (let i = 0; i < 3000 && !S.fim; i++) {
      if (i % 11 === 0) dirs = [ac(4), ac(4)];
      L.passo(S, [{ dirs, mina: ac(90) === 0 }], DT);
      if (j.vivo) a.notEqual(S.mapa[L.casa(j)], L.ROCHA);
      a.ok(Number.isInteger(j.x) || Number.isInteger(j.y), `fora do eixo: ${j.x}, ${j.y}`);
    }
  }
});
test('mina explode no tempo, em cruz, e a rocha segura', () => {
  const S = arena({ alcance: 3 }), j = S.jogadores[0];
  j.x = 3; j.y = 2; a.ok(L.arma(S, j)); a.equal(L.arma(S, j), false);
  j.x = 9; j.y = 9; roda(S, L.PAVIO - 0.1); a.equal(S.chamas.size, 0);
  roda(S, 0.2);
  a.deepEqual([...S.chamas.keys()].sort((x, y) => x - y), [C(3, 1), C(3, 2), C(3, 3), C(3, 4), C(3, 5)]);
  roda(S, L.CHAMA); a.equal(S.chamas.size, 0);
});
test('coral quebra, segura a explosão e revela o prêmio; prêmio exposto queima', () => {
  const S = arena({ alcance: 5 }), j = S.jogadores[0];
  S.mapa[C(5, 1)] = S.mapa[C(6, 1)] = L.CORAL; S.ocultos.set(C(5, 1), 'mina'); S.itens.set(C(1, 5), 'vida');
  j.x = 3; L.arma(S, j); j.x = 9; j.y = 9; roda(S, L.PAVIO + L.CHAMA + 0.1);
  a.equal(S.mapa[C(5, 1)], L.CHAO); a.equal(S.mapa[C(6, 1)], L.CORAL); a.equal(S.itens.get(C(5, 1)), 'mina'); a.equal(j.pontos, 10);
  j.x = 5; j.y = 1; roda(S, 0.05); a.equal(j.max, 2);
  j.x = 1; j.y = 3; L.arma(S, j); j.x = 9; j.y = 9; roda(S, L.PAVIO + 0.1); a.equal(S.itens.size, 0);
});
test('reação em cadeia', () => {
  const S = arena({ alcance: 3, max: 2 }), j = S.jogadores[0];
  j.x = 3; L.arma(S, j); roda(S, 1.5); j.x = 5; L.arma(S, j); j.x = 9; j.y = 9;
  roda(S, L.PAVIO - 1.5 + 0.1); a.equal(S.minas.length, 0);
});
test('chute empurra a mina até o obstáculo; sem o prêmio ela segura', () => {
  for (const chute of [false, true]) {
    const S = arena({ chute }), j = S.jogadores[0]; S.mapa[C(8, 1)] = L.CORAL;
    j.x = 4; L.arma(S, j); j.x = 3; roda(S, 1.2, { dirs: [1] });
    a.deepEqual([S.minas[0].x, S.minas[0].y], [chute ? 7 : 4, 1]);
    a.ok(j.x <= (chute ? 6 : 3));
  }
});
test('escudo aguenta um golpe; depois perde a vida, volta ao canto e perde um pouco', () => {
  const S = arena({ escudo: true, max: 3, alcance: 4, vidas: 2 }), j = S.jogadores[0];
  j.x = 5; L.arma(S, j); roda(S, L.PAVIO + 0.1); a.ok(j.vivo); a.equal(j.escudo, false);
  roda(S, 2); L.arma(S, j); roda(S, L.PAVIO + 0.1); a.equal(j.vivo, false); a.equal(j.vidas, 1);
  roda(S, 2); a.ok(j.vivo); a.deepEqual([j.x, j.y, j.max, j.alcance], [1, 1, 2, 3]);
});
test('a escotilha só abre sem inimigos, e o ar que sobra vira pontos', () => {
  const S = arena(), j = S.jogadores[0]; S.saida = C(3, 1);
  L.novoInimigo(S, 'caranguejo', 11, 9);
  j.x = 3; roda(S, 0.1); a.equal(S.fim, null);
  S.inimigos = []; roda(S, 0.1); a.equal(S.fim.res, 'venceu'); a.equal(j.pontos, S.fim.bonus); a.ok(S.fim.bonus > 1900);
});
test('sem ar perde a vida; sem vidas, acaba', () => {
  const S = arena({ vidas: 1 }); S.ar = 0.5; roda(S, 3); a.equal(S.fim.res, 'perdeu');
});
test('o polvo aguenta cinco golpes', () => {
  const S = arena(), e = L.novoInimigo(S, 'polvo', 11, 9);
  for (let n = 0; n < 5; n++) { a.ok(S.inimigos.includes(e)); e.inv = 0; S.chamas.set(L.casa(e), { t: 0.05, bits: 0, dono: 0 }); L.passo(S, [{}], DT); S.chamas.clear(); }
  a.ok(!S.inimigos.includes(e));
});
test('a espiral passa uma vez por casa de dentro', () => {
  const v = L.espiral(); a.equal(v.length, (L.LARG - 2) * (L.ALT - 2)); a.equal(new Set(v).size, v.length);
});
test('toda batalha entre robôs termina, e os difíceis ganham dos fáceis', () => {
  let dificil = 0, facil = 0, empates = 0;
  for (let s = 1; s <= 60; s++) {
    const S = L.cria({ modo: 'batalha', semente: s * 31, jogadores: ['dificil', 'facil', 'facil', 'dificil'].map(nivel => ({ tipo: 'robo', nivel })) });
    roda(S, 200); a.ok(S.fim, 'não terminou: ' + s);
    if (S.fim.quem != null) S.jogadores[S.fim.quem].nivel === 'dificil' ? dificil++ : facil++; else empates++;
  }
  a.ok(empates <= 9, `empates demais: ${empates}`);
  a.ok(dificil > facil * 2, `difícil ${dificil} × fácil ${facil}`);
});
