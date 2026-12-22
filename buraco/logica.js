/* Buraco — regras do jogo, contagem e jogadas do computador. Sem tela: roda também no Node (testes). */
const Buraco = (() => {
  // Carta = número de 0 a 103 (dois baralhos de 52). Naipes: 0 paus, 1 ouros, 2 espadas, 3 copas.
  const NAIPES = ['paus', 'ouros', 'espadas', 'copas'], SIMB = ['♣', '♦', '♠', '♥'];
  const LETRA = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
  const naipe = c => Math.floor((c % 52) / 13);
  const num = c => (c % 13) + 1;
  const letra = n => LETRA[n] || String(n);
  const curto = c => letra(num(c)) + SIMB[naipe(c)];
  // '6C' = 6 de copas (P paus, O ouros, E espadas, C copas); ' no fim = segundo baralho
  const lerCarta = t => {
    const m = /^(\d+|[AJQK])([POEC])('?)$/.exec(t);
    return (m[3] ? 52 : 0) + 'POEC'.indexOf(m[2]) * 13 + ({ A: 1, J: 11, Q: 12, K: 13 }[m[1]] || +m[1]) - 1;
  };
  const ehDois = c => num(c) === 2;
  const valor = c => { const n = num(c); return n === 1 ? 15 : n === 2 || n >= 8 ? 10 : 5; };
  const soma = cs => cs.reduce((t, c) => t + valor(c), 0);
  const time = p => p % 2;
  const lista = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1];

  /* ---------- jogos na mesa ---------- */

  // Põe as cartas em ordem de sequência. Devolve {cartas, ini, cur, naipe} ou null se não formam jogo.
  // ini: posição da primeira carta (1 = ás baixo, 14 = ás alto); cur: índice do curinga, ou -1 se o jogo é limpo.
  function arrumar(ids) {
    if (ids.length < 3 || ids.length > 14) return null;
    const dois = ids.filter(ehDois), outros = ids.filter(c => !ehDois(c));
    if (!outros.length || outros.some(c => naipe(c) !== naipe(outros[0]))) return null;
    const np = naipe(outros[0]), ases = outros.filter(c => num(c) === 1), nums = outros.filter(c => num(c) !== 1);
    const jeitosAs = [[[]], [[1], [14]], [[1, 14]]][ases.length];
    if (!jeitosAs) return null;
    for (const cur of [null, ...dois]) {
      const nat = dois.filter(d => d !== cur);
      if (nat.length > 1 || nat.some(d => naipe(d) !== np)) continue;
      for (const jeito of jeitosAs) {
        const m = new Map();
        nums.concat(nat).forEach(c => m.set(num(c), c));
        ases.forEach((c, i) => m.set(jeito[i], c));
        if (m.size !== ids.length - (cur === null ? 0 : 1)) continue;
        let min = Math.min(...m.keys()), max = Math.max(...m.keys());
        const falta = max - min + 1 - m.size;
        let pos = 0;
        if (cur === null ? falta !== 0 : falta > 1) continue;
        if (cur !== null) {
          if (falta === 1) { pos = min; while (m.has(pos)) pos++; }
          else if (max < 14) pos = ++max;
          else if (min > 1) pos = --min;
          else continue;
          m.set(pos, cur);
        }
        const cartas = [];
        for (let i = min; i <= max; i++) cartas.push(m.get(i));
        return { cartas, ini: min, cur: cur === null ? -1 : pos - min, naipe: np };
      }
    }
    return null;
  }

  // Por que estas cartas não formam um jogo (texto para quem está aprendendo).
  function explicar(ids) {
    if (!ids.length) return 'Toque nas cartas da sua mão para escolher o jogo.';
    if (ids.length < 3) return `Um jogo novo precisa de pelo menos 3 cartas. Você escolheu ${ids.length}.`;
    const dois = ids.filter(ehDois), outros = ids.filter(c => !ehDois(c));
    if (!outros.length) return 'Só curingas não formam jogo. Eles completam uma sequência.';
    if (outros.length > 1 && outros.every(c => num(c) === num(outros[0]))) return `São cartas do mesmo número, uma trinca. Aqui só vale sequência do mesmo naipe.`;
    const ns = [...new Set(outros.map(naipe))];
    if (ns.length > 1) return `Tem naipe misturado: ${lista(ns.map(n => NAIPES[n]))}. A sequência é toda do mesmo naipe.`;
    const pos = outros.map(num);
    if (pos.length !== new Set(pos).size && pos.filter(p => p === 1).length < 2) return 'Tem carta repetida. Na sequência, cada número entra uma vez.';
    const falta = buracos(pos);
    if (dois.length > 1 && dois.length - 1 >= falta.length) return 'Só cabe um curinga por jogo.';
    if (falta.length) return `A sequência tem falha: falta ${lista(falta.map(n => letra(n) + SIMB[ns[0]]))}.${dois.length ? ' Um curinga só cobre uma falta.' : ''}`;
    return 'Essas cartas não formam uma sequência.';
  }
  function buracos(pos) {
    const conta = ps => { const s = new Set(ps), f = []; for (let i = Math.min(...ps); i < Math.max(...ps); i++) if (!s.has(i)) f.push(i); return f; };
    const a = conta(pos), b = conta(pos.map(p => p === 1 ? 14 : p));
    return a.length <= b.length ? a : b;
  }

  // 'limpa' 200, 'suja' 100, 'quinhentos' (13 cartas limpas), 'mil' (de ás a ás, limpa)
  function canastra(j) {
    const n = j.cartas.length;
    if (n < 7) return null;
    if (j.cur >= 0) return { tipo: 'suja', pontos: 100, nome: 'Canastra suja' };
    if (n === 14) return { tipo: 'mil', pontos: 1000, nome: 'Canastra de ás a ás' };
    if (n === 13) return { tipo: 'quinhentos', pontos: 500, nome: 'Canastra de 500' };
    return { tipo: 'limpa', pontos: 200, nome: 'Canastra limpa' };
  }
  const ehLimpa = j => j.cartas.length >= 7 && j.cur < 0;
  const nomeJogo = j => `${letra(j.ini)} a ${letra(j.ini + j.cartas.length - 1)} de ${NAIPES[j.naipe]}`;

  /* ---------- rodada ---------- */

  function sorteio(semente) { // gerador simples com semente, para repetir uma partida nos testes
    let a = semente >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function nova({ modo = 'aberto', n = 4, inicia = 0, rnd = Math.random } = {}) {
    const b = Array.from({ length: 104 }, (_, i) => i);
    for (let i = 103; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
    return {
      modo, n, vez: inicia, fase: 'comprar',
      maos: Array.from({ length: n }, () => b.splice(0, 11)),
      mortos: [b.splice(0, 11), b.splice(0, 11)], pegou: [false, false], virou: 0,
      monte: b, lixo: [], jogos: [[], []], novas: [], proibida: null, bateu: null,
    };
  }
  const temMorto = (s, t) => !s.pegou[t] && s.mortos.length > 0;
  const temLimpa = (s, t) => s.jogos[t].some(ehLimpa);

  // A jogada deixa a mão com 0 ou 1 carta? Então é preciso poder pegar o morto ou bater.
  function sobraRuim(s, p) {
    const t = time(p);
    if (s.maos[p].length > 1 || temMorto(s, t) || temLimpa(s, t)) return null;
    return 'Você ficaria sem cartas para continuar. Para bater, é preciso ter uma canastra limpa na mesa. Guarde pelo menos 2 cartas.';
  }
  function esvaziou(s, p, ev, descartando) {
    const t = time(p);
    if (s.maos[p].length) return;
    if (temMorto(s, t)) {
      s.maos[p] = s.mortos.pop(); s.pegou[t] = true; s.novas = [...s.maos[p]]; s.proibida = null;
      ev.push({ t: 'morto', p, direto: !descartando });
    } else { s.bateu = p; s.fase = 'fim'; ev.push({ t: 'bateu', p }); }
  }

  // Faz uma jogada de quem tem a vez. Não altera s: devolve {ok, s, ev} ou {ok:false, erro}.
  function aplicar(s0, a) {
    const s = JSON.parse(JSON.stringify(s0)), p = s.vez, t = time(p), mao = s.maos[p], ev = [];
    const nao = erro => ({ ok: false, erro });
    const tira = ids => ids.forEach(c => mao.splice(mao.indexOf(c), 1));
    if (s.fase === 'fim') return nao('A rodada acabou.');
    if (a.ids && (new Set(a.ids).size !== a.ids.length || a.ids.some(c => !mao.includes(c)))) return nao('Essa carta não está na sua mão.');

    if (a.t === 'monte' || a.t === 'lixo') {
      if (s.fase !== 'comprar') return nao('Você já comprou nesta vez. Agora baixe jogos, se quiser, e descarte uma carta.');
      if (a.t === 'monte') {
        const c = s.monte.pop();
        mao.push(c); s.novas = [c]; s.fase = 'jogar'; s.proibida = null;
        ev.push({ t: 'monte', p });
        return { ok: true, s, ev };
      }
      if (!s.lixo.length) return nao('O lixo está vazio. Compre do monte.');
      const topo = s.lixo[s.lixo.length - 1], qtd = s.lixo.length;
      if (s.modo === 'aberto') {
        mao.push(...s.lixo); s.novas = s.lixo; s.proibida = qtd === 1 ? topo : null;
      } else {
        const ids = a.ids || [];
        let k = a.jogo ?? -1;
        if (!ids.length && k < 0) k = melhorJogo(s, t, [topo]);
        const base = k >= 0 ? s.jogos[t][k].cartas : [], j = arrumar([...base, ...ids, topo]);
        if (!j) return nao(ids.length ? `Com o ${curto(topo)} de cima do lixo, essas cartas não fazem jogo. ${explicar([...ids, topo])}`
          : `No lixo fechado, você só leva a pilha se usar o ${curto(topo)} na hora: num jogo da mesa ou com 2 cartas da sua mão. Escolha as cartas e toque no lixo.`);
        if (k >= 0) s.jogos[t][k] = j; else s.jogos[t].push(j);
        tira(ids); s.novas = s.lixo.slice(0, -1); mao.push(...s.novas); s.proibida = null;
      }
      s.lixo = []; s.fase = 'jogar';
      ev.push({ t: 'lixo', p, qtd, topo });
      const r = sobraRuim(s, p); if (r) return nao(r);
      esvaziou(s, p, ev, false);
      return { ok: true, s, ev };
    }

    if (s.fase !== 'jogar') return nao('Primeiro compre: uma carta do monte ou o lixo.');

    if (a.t === 'baixar' || a.t === 'juntar') {
      const antigo = a.t === 'juntar' ? s.jogos[t][a.jogo] : null;
      if (a.t === 'juntar' && !antigo) return nao('Esse jogo não é da sua dupla.');
      if (antigo && !a.ids.length) return nao('Escolha na mão as cartas que quer juntar a esse jogo.');
      const j = arrumar([...(antigo ? antigo.cartas : []), ...a.ids]);
      if (!j) return nao(antigo ? `${lista(a.ids.map(curto))} não encaixa no jogo de ${nomeJogo(antigo)}.` : explicar(a.ids));
      if (antigo) s.jogos[t][a.jogo] = j; else s.jogos[t].push(j);
      tira(a.ids); s.novas = s.novas.filter(c => !a.ids.includes(c));
      const r = sobraRuim(s, p); if (r) return nao(r);
      ev.push({ t: a.t, p, ids: a.ids, jogo: antigo ? a.jogo : s.jogos[t].length - 1 });
      const c = canastra(j), antes = antigo && canastra(antigo);
      if (c && (!antes || antes.tipo !== c.tipo)) ev.push({ t: 'canastra', p, tipo: c.tipo });
      esvaziou(s, p, ev, false);
      return { ok: true, s, ev };
    }

    if (a.t === 'descartar') {
      if (a.ids.length !== 1) return nao(a.ids.length ? 'O descarte é de uma carta só.' : 'Escolha na mão a carta que vai para o lixo.');
      const c = a.ids[0];
      if (c === s.proibida && mao.length > 1) return nao('Você pegou o lixo de uma carta só. Não vale devolver a mesma carta.');
      if (mao.length === 1 && !temMorto(s, t) && !temLimpa(s, t)) return nao(sobraRuim(s, p));
      tira([c]); s.lixo.push(c); s.novas = []; s.proibida = null;
      ev.push({ t: 'descartar', p, ids: [c] });
      esvaziou(s, p, ev, true);
      if (s.fase !== 'fim') {
        s.vez = (p + 1) % s.n; s.fase = 'comprar';
        if (!s.monte.length) {
          if (s.mortos.length) { s.monte = s.mortos.pop(); s.virou++; ev.push({ t: 'virou', p }); }
          else { s.fase = 'fim'; ev.push({ t: 'acabou', p }); }
        }
      }
      return { ok: true, s, ev };
    }
    return nao('Jogada desconhecida.');
  }

  function contar(s) {
    return [0, 1].map(t => {
      const js = s.jogos[t], mesa = js.reduce((x, j) => x + soma(j.cartas), 0);
      const cans = js.map(canastra).filter(Boolean), bonus = cans.reduce((x, c) => x + c.pontos, 0);
      const mao = s.maos.reduce((x, m, p) => time(p) === t ? x + soma(m) : x, 0);
      const batida = s.bateu !== null && time(s.bateu) === t ? 100 : 0, morto = !s.pegou[t] && !s.virou ? -100 : 0;
      return { mesa, bonus, canastras: cans, batida, morto, mao: -mao || 0, total: mesa + bonus + batida + morto - mao };
    });
  }

  /* ---------- jogadas do computador e dicas ---------- */

  // jogo da dupla em que as cartas entram sem sujar; -1 se nenhum
  function melhorJogo(s, t, ids) {
    let melhor = -1, nota = -1;
    s.jogos[t].forEach((j, k) => {
      const r = arrumar([...j.cartas, ...ids]);
      if (!r || (j.cur < 0 && r.cur >= 0)) return;
      const n = r.cartas.length + (r.cur < 0 ? 20 : 0) + (r.cartas.length === 7 ? 30 : 0);
      if (n > nota) { nota = n; melhor = k; }
    });
    return melhor;
  }
  // sequências limpas de 3 ou mais nas cartas dadas, da maior para a menor
  function corridas(cs) {
    const res = [];
    for (let np = 0; np < 4; np++) {
      const m = new Map();
      cs.filter(c => naipe(c) === np).forEach(c => { if (num(c) === 1) { if (!m.has(14)) m.set(14, c); else m.set(1, c); } else m.set(num(c), c); });
      if (m.has(14) && !m.has(1) && m.has(2) && m.has(3) && !(m.has(13) && m.has(12))) { m.set(1, m.get(14)); m.delete(14); }
      let r = [];
      for (let i = 1; i <= 15; i++) { if (m.has(i)) r.push(m.get(i)); else { if (r.length > 2) res.push(r); r = []; } }
    }
    return res.sort((a, b) => b.length - a.length);
  }
  const posicoes = c => num(c) === 1 ? [1, 14] : [num(c)];
  const distancia = (a, b) => naipe(a) !== naipe(b) ? 99 : Math.min(...posicoes(a).flatMap(x => posicoes(b).map(y => Math.abs(x - y))));
  const perto = (c, j) => naipe(c) !== j.naipe ? 99 : Math.min(...posicoes(c).map(x => x < j.ini ? j.ini - x : Math.max(0, x - (j.ini + j.cartas.length - 1))));
  const encaixa = (c, js) => js.findIndex(j => { const r = arrumar([...j.cartas, c]); return r && !(ehDois(c) && r.cur >= 0); });

  function notaDescarte(s, p, c) { // menor = melhor para jogar fora
    const t = time(p), deles = s.jogos[1 - t], mao = s.maos[p].filter(x => x !== c);
    let n = ehDois(c) ? 70 : 0;
    const d = mao.filter(x => !ehDois(x)).map(x => distancia(x, c));
    n += 12 * Math.min(2, d.filter(x => x === 1).length) + 6 * Math.min(1, d.filter(x => x === 2).length);
    if (d.includes(0)) n -= 3;
    const nossos = Math.min(99, ...s.jogos[t].map(j => perto(c, j)));
    if (nossos <= 2) n += 9;
    const k = encaixa(c, deles);
    if (k >= 0) n += deles[k].cartas.length >= 6 ? 45 : 28;
    else if (deles.some(j => perto(c, j) === 2)) n += 5;
    return n - valor(c) * (s.monte.length < 20 ? 0.5 : 0.15);
  }

  // Próxima jogada recomendada para quem tem a vez, com o motivo. Só olha o que essa pessoa enxerga.
  function sugerir(s) {
    const p = s.vez, t = time(p), mao = s.maos[p], js = s.jogos[t], topo = s.lixo[s.lixo.length - 1];
    const vale = a => aplicar(s, a).ok;
    if (s.fase === 'comprar') {
      const doMonte = motivo => ({ t: 'monte', motivo });
      if (!s.lixo.length) return doMonte('O lixo está vazio, então a compra é do monte.');
      const risco = s.monte.length < 10 || s.maos.some((m, q) => time(q) !== t && m.length < 4 && !temMorto(s, 1 - t));
      if (s.modo === 'aberto') {
        const todas = [...mao, ...s.lixo], uteis = new Set(), nomes = [];
        s.lixo.forEach(c => { const k = melhorJogo(s, t, [c]); if (k >= 0) { uteis.add(c); nomes.push(`o ${curto(c)} encaixa no jogo de ${nomeJogo(js[k])}`); } });
        corridas(todas).forEach(r => { const doLixo = r.filter(c => s.lixo.includes(c)); if (doLixo.length && doLixo.some(c => !uteis.has(c))) { doLixo.forEach(c => uteis.add(c)); nomes.push(`dá para fazer ${r.map(curto).join(' ')}`); } });
        s.lixo.filter(ehDois).forEach(c => { if (!uteis.has(c)) { uteis.add(c); nomes.push(`tem um curinga, o ${curto(c)}`); } });
        const resto = s.lixo.length - uteis.size;
        if (uteis.size && resto <= (risco ? uteis.size : 4 + 3 * uteis.size)) return { t: 'lixo', motivo: `Leve o lixo: ${lista(nomes.slice(0, 2))}.` };
        return doMonte(uteis.size ? 'O lixo ajuda pouco e traz muita carta solta, que desconta pontos se ficar na mão.' : 'Nada no lixo encaixa nos seus jogos. Compre do monte.');
      }
      const k = melhorJogo(s, t, [topo]);
      if (k >= 0 && vale({ t: 'lixo', ids: [], jogo: k })) return { t: 'lixo', ids: [], jogo: k, motivo: `Leve o lixo: o ${curto(topo)} encaixa no jogo de ${nomeJogo(js[k])}.` };
      const r = corridas([...mao, topo]).find(x => x.includes(topo));
      if (r) { const ids = r.filter(c => c !== topo); if (vale({ t: 'lixo', ids })) return { t: 'lixo', ids, motivo: `Com o ${curto(topo)} do lixo você baixa ${r.map(curto).join(' ')} e leva a pilha.` }; }
      if (s.lixo.length >= 5 && !risco && !ehDois(topo)) {
        const cur = mao.find(ehDois), par = mao.find(c => !ehDois(c) && [1, 2].includes(distancia(c, topo)));
        if (cur !== undefined && par !== undefined && vale({ t: 'lixo', ids: [par, cur] })) return { t: 'lixo', ids: [par, cur], motivo: `A pilha está grande. Vale gastar um curinga: ${curto(par)}, ${curto(topo)} e o ${curto(cur)}.` };
      }
      return doMonte(`Você não consegue usar o ${curto(topo)} de cima do lixo agora. Compre do monte.`);
    }

    // 1. juntar cartas aos jogos da mesa, sem sujar
    let melhor = null;
    for (const c of mao) {
      const k = melhorJogo(s, t, [c]);
      if (k < 0 || !vale({ t: 'juntar', jogo: k, ids: [c] })) continue;
      const n = js[k].cartas.length;
      if (!melhor || (n === 6) > melhor.fecha || ((n === 6) === melhor.fecha && n > melhor.n)) melhor = { t: 'juntar', jogo: k, ids: [c], n, fecha: n === 6 };
    }
    if (melhor) {
      const { jogo, ids, fecha } = melhor;
      return { t: 'juntar', jogo, ids, motivo: `Junte o ${curto(ids[0])} ao jogo de ${nomeJogo(js[jogo])}.${fecha ? ` Com 7 cartas, vira canastra ${arrumar([...js[jogo].cartas, ...ids]).cur < 0 ? 'limpa' : 'suja'}.` : ''}` };
    }
    // 2. baixar sequências limpas
    for (const r of corridas(mao)) for (let n = r.length; n > 2; n--) {
      const ids = r.slice(0, n);
      if (vale({ t: 'baixar', ids })) return { t: 'baixar', ids, motivo: `Baixe ${ids.map(curto).join(' ')}: sequência limpa de ${NAIPES[naipe(ids.find(c => !ehDois(c)))]}.` };
    }
    // 3. gastar curinga só quando compensa
    const cur = mao.find(ehDois), resto = mao.length;
    if (cur !== undefined) {
      const fim = s.monte.length < 8 && !s.mortos.length, limpa = temLimpa(s, t);
      const outraLimpa = k => limpa || js.some((j, i) => i !== k && j.cur < 0 && j.cartas.length > 4);
      for (let k = 0; k < js.length; k++) {
        const j = js[k];
        if (j.cur >= 0 || ehLimpa(j)) continue;
        const zera = resto <= 2, fecha = j.cartas.length === 6 && (outraLimpa(k) || s.monte.length < 15);
        if ((zera || fecha || fim) && (limpa || zera || outraLimpa(k) || fim) && vale({ t: 'juntar', jogo: k, ids: [cur] }))
          return { t: 'juntar', jogo: k, ids: [cur], motivo: fecha ? `Use o curinga ${curto(cur)} para fechar uma canastra suja, que vale 100.` : `Use o curinga ${curto(cur)} no jogo de ${nomeJogo(j)} para ${zera ? 'esvaziar a mão' : 'não perder pontos com ele no fim'}.` };
      }
      const pares = mao.flatMap((a, i) => mao.slice(i + 1).filter(b => !ehDois(a) && !ehDois(b) && [1, 2].includes(distancia(a, b))).map(b => [a, b]));
      if ((resto <= 6 && (temMorto(s, t) || limpa)) || fim) for (const par of pares) {
        const ids = [...par, cur];
        if (vale({ t: 'baixar', ids })) return { t: 'baixar', ids, motivo: `Baixe ${arrumar(ids).cartas.map(curto).join(' ')} com o curinga. Sua mão está curta e isso adianta ${temMorto(s, t) ? 'o morto' : 'a batida'}.` };
      }
    }
    // 4. descartar
    const c = mao.filter(x => x !== s.proibida || mao.length === 1).map(x => [notaDescarte(s, p, x), x]).sort((a, b) => a[0] - b[0])[0][1];
    return { t: 'descartar', ids: [c], motivo: motivoDescarte(s, p, c) };
  }
  function motivoDescarte(s, p, c) {
    const t = time(p), mao = s.maos[p].filter(x => x !== c);
    if (!mao.length) return `Descarte o ${curto(c)}: é a última carta, e com ela você ${temMorto(s, t) ? 'pega o morto' : 'bate'}.`;
    const solta = !mao.some(x => !ehDois(x) && distancia(x, c) <= 2), segura = encaixa(c, s.jogos[1 - t]) < 0;
    if (solta && segura) return `Descarte o ${curto(c)}: não combina com nada na sua mão e não encaixa nos jogos deles.`;
    if (segura) return `Descarte o ${curto(c)}: é a carta que menos faz falta e não encaixa nos jogos deles.`;
    return `Descarte o ${curto(c)}: serve para eles, mas as outras cartas fazem mais falta a você.`;
  }
  // O que o treinador avisa antes de um descarte ruim; null se está tudo bem.
  function alertaDescarte(s, c) {
    const p = s.vez, t = time(p), deles = s.jogos[1 - t], k = encaixa(c, deles);
    if (s.maos[p].length === 1) return null;
    if (ehDois(c)) return `O ${curto(c)} é curinga: completa qualquer sequência. Quase nunca vale jogar fora.`;
    const d = sugerir(s);
    if (d.t === 'juntar' || d.t === 'baixar') return `Você ainda tem o que baixar. ${d.motivo}`;
    if (k >= 0 && notaDescarte(s, p, d.ids[0]) + 8 < notaDescarte(s, p, c)) return `O ${curto(c)} encaixa no jogo deles de ${nomeJogo(deles[k])}. O ${curto(d.ids[0])} é mais seguro.`;
    return null;
  }

  const ordemMao = cs => [...cs].sort((a, b) => ehDois(a) - ehDois(b) || naipe(a) - naipe(b) || (num(a) === 1 ? 14 : num(a)) - (num(b) === 1 ? 14 : num(b)) || a - b);

  return { NAIPES, SIMB, naipe, num, letra, curto, lerCarta, ehDois, valor, soma, time, lista, arrumar, explicar, canastra, ehLimpa, nomeJogo, sorteio, nova, temMorto, temLimpa, aplicar, contar, corridas, encaixa, sugerir, alertaDescarte, ordemMao };
})();
if (typeof module !== 'undefined') module.exports = Buraco;
