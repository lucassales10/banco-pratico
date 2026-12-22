/* Adriça — telas. As regras ficam em logica.js.
   Recordes e opções ficam só neste aparelho (localStorage). */
'use strict';
(() => {
const VERSAO = '1.0.0'; // igual ao V de sw.js
const L = window.Logica, tela = document.querySelector('#tela');
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const fala = t => { document.querySelector('#fala').textContent = t; };

/* ---------- guardado ---------- */
const CHAVE = 'adrica-v1';
let G = { rec: {}, ops: { tipo: 'letra', pares: 6, inversa: false } };
try {
  const g = JSON.parse(localStorage.getItem(CHAVE));
  if (g) G = { rec: { ...g.rec }, ops: { ...G.ops, ...g.ops } };
} catch { /* sem armazenamento: joga sem guardar */ }
const guarda = () => { try { localStorage.setItem(CHAVE, JSON.stringify(G)); } catch { /* idem */ } };
// devolve true se bateu o recorde
function registra(chave, novo) {
  if (!L.melhor(novo, G.rec[chave])) return false;
  G.rec[chave] = novo; guarda(); return true;
}

/* ---------- bandeiras (24 x 24) ---------- */
const [R, Y, B, K, W] = ['verm', 'amar', 'azul', 'preto', 'branco'].map(c => `var(--${c})`);
const ret = (c, x, y, w, h) => `<path style="fill:${c}" d="M${x} ${y}h${w}v${h}h${-w}z"/>`;
const pol = (c, d) => `<path style="fill:${c}" d="${d}"/>`;
const TUDO = c => ret(c, 0, 0, 24, 24), RABO = 'M0 0h24l-6 12 6 12H0z';
const horiz = (...cs) => cs.map((c, i) => ret(c, 0, i * 24 / cs.length, 24, 24 / cs.length)).join('');
const vert = (...cs) => cs.map((c, i) => ret(c, i * 24 / cs.length, 0, 24 / cs.length, 24)).join('');
const xis = c => `<path style="stroke:${c}" stroke-width="5" d="M0 0l24 24M24 0L0 24"/>`;
const cruz = c => ret(c, 9.5, 0, 5, 24) + ret(c, 0, 9.5, 24, 5);
const quartos = (a, b) => TUDO(b) + ret(a, 0, 0, 12, 12) + ret(a, 12, 12, 12, 12);
const faixasY = () => { // dez faixas inclinadas, amarela na tralha de cima
  let s = TUDO(Y);
  for (let i = 1; i < 10; i += 2) { const a = i * 4.8, b = a + 4.8; s += pol(R, `M${a} 0H${b}L0 ${b}V${a}z`); }
  return s;
};
const DESENHO = {
  A: pol(B, RABO) + ret(W, 0, 0, 10, 24), B: pol(R, RABO), C: horiz(B, W, R, W, B),
  D: TUDO(Y) + ret(B, 0, 6, 24, 12), E: horiz(B, R), F: TUDO(W) + pol(R, 'M12 0l12 12-12 12L0 12z'),
  G: vert(Y, B, Y, B, Y, B), H: vert(W, R), I: TUDO(Y) + `<circle style="fill:${K}" cx="12" cy="12" r="6"/>`,
  J: horiz(B, W, B), K: vert(Y, B), L: quartos(Y, K), M: TUDO(B) + xis(W),
  N: TUDO(W) + [...Array(16).keys()].filter(i => (i + (i >> 2)) % 2 === 0).map(i => ret(B, i % 4 * 6, (i >> 2) * 6, 6, 6)).join(''),
  O: TUDO(R) + pol(Y, 'M0 0l24 24H0z'), P: TUDO(B) + ret(W, 8, 8, 8, 8), Q: TUDO(Y), R: TUDO(R) + cruz(Y),
  S: TUDO(W) + ret(B, 8, 8, 8, 8), T: vert(R, W, B), U: quartos(R, W), V: TUDO(W) + xis(R),
  W: TUDO(B) + ret(W, 4, 4, 16, 16) + ret(R, 8, 8, 8, 8), X: TUDO(W) + cruz(B), Y: faixasY(),
  Z: pol(K, 'M0 0l12 12L0 24z') + pol(Y, 'M0 0h24L12 12z') + pol(B, 'M24 0v24L12 12z') + pol(R, 'M0 24h24L12 12z')
};
// o svg de dentro recorta em 24 x 24: o xis e as faixas passam da borda
const band = (l, extra = '') => `<svg class="band ${extra}" viewBox="0 0 24 24" aria-hidden="true"><svg width="24" height="24">${DESENHO[l]}</svg><path class="orla" d="${l === 'A' || l === 'B' ? RABO : 'M.25.25h23.5v23.5H.25z'}"/></svg>`;
const nomeB = l => `${L.BANDEIRA[l].nome} (${l})`;

/* ---------- outros desenhos ---------- */
const ROSA = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.500"/><circle cx="12" cy="12" r="7.500"/><path d="M12 0l2 10 10 2-10 2-2 10-2-10-10-2 10-2z"/></svg>';
// Região B da IALA (Brasil): verde cilíndrica, vermelha cônica
const BOIA = {
  verde: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#0e8a4a" stroke="#0a3b22" d="M6 5h12v13H6z"/><path fill="#0a3b22" d="M2 18h20l-3 4H5z"/></svg>',
  vermelha: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#d3222a" stroke="#5c0a0e" stroke-linejoin="round" d="M12 2l7 16H5z"/><path fill="#5c0a0e" d="M2 18h20l-3 4H5z"/></svg>'
};
const VIDA = '<path d="M4 2v20M4 3h13l-4 4.500 4 4.500H4z"/>';
const vidas = n => `<div class="vidas" role="img" aria-label="${plural(n, 'chance', 'chances')}">${[0, 1, 2].map(i => `<svg viewBox="0 0 20 24" class="${i < n ? '' : 'foi'}">${VIDA}</svg>`).join('')}</div>`;
const sonda = (x, y, t) => `<text x="${x}" y="${y}">${t}</text>`;
const FUNDO_CAPA = `<svg class="fundo" viewBox="0 0 800 420" preserveAspectRatio="xMaxYMin slice" aria-hidden="true">
  <path class="so-cel" fill="var(--funda)" stroke="var(--linha)" stroke-width="1.200" d="M-2 250C120 215 190 300 330 285S560 330 802 262V422H-2z"/>
  <path fill="var(--raso)" d="M510 0c10 46 60 54 82 92s70 34 104 66 70 20 104 32V0z"/>
  <path fill="var(--terra)" stroke="var(--tinta)" stroke-width="1.500" d="M600-2c-4 28 26 36 38 58s48 22 76 42 56 4 88 16V-2z"/>
  <g fill="none" stroke="var(--mag)" stroke-width="1.300" opacity=".75"><circle cx="738" cy="46" r="32"/><circle cx="738" cy="46" r="24"/><path d="M738 5l5 36 36 5-36 5-5 36-5-36-36-5 36-5z"/></g>
  <g fill="var(--linha)" font-family="Cabin,sans-serif" font-size="14" text-anchor="middle">${sonda(560, 26, '4')}${sonda(778, 146, '3')}</g></svg>`;
// só água: boia em terra não existe
const FUNDO_CARTA = `<svg class="fundo" viewBox="0 0 100 100" aria-hidden="true">
  <path fill="var(--rasa)" d="M0 0h100v38c-22 6-30-8-48 6S20 74 0 70z"/><path fill="var(--raso)" d="M0 0h52c-3 12-17 9-23 19S14 36 0 34z"/>
  <path fill="none" stroke="var(--linha)" stroke-width=".4" d="M52 0c-3 12-17 9-23 19S14 36 0 34M0 70c20 4 34-12 52-26s26 0 48-6M100 74c-24 0-34 10-48 26"/></svg>`;
const mini = {
  pares: () => `<div class="mini">${['left:14%;top:34%;rotate:-8deg|K', 'left:56%;top:34%;rotate:8deg|K'].map(s => { const [st, l] = s.split('|'); return `<div style="position:absolute;width:29%;${st}">${band(l).replace('class="band', 'style="position:static;width:100%" class="band')}</div>`; }).join('')}</div>`,
  icada: () => `<div class="mini"><i style="left:33%;top:0;bottom:0;width:2px"></i>${['V', 'P', 'Q'].map((l, i) => `<div style="position:absolute;left:35%;width:27%;top:${7 + i * 30}%">${band(l).replace('class="band', 'style="position:static;width:100%" class="band')}</div>`).join('')}</div>`,
  carta: () => `<div class="mini"><svg viewBox="0 0 100 100" aria-hidden="true"><path fill="var(--terra)" d="M0 0h60c-4 16-20 12-30 26S14 48 0 46z"/><path fill="none" stroke="var(--linha)" stroke-dasharray="3 2" d="M33 0v100M66 0v100M0 33h100M0 66h100"/><g transform="translate(37 37)">${BOIA.verde.replace('<svg', '<svg width="26" height="26"')}</g><g transform="translate(70 37)">${BOIA.vermelha.replace('<svg', '<svg width="24" height="24"')}</g><g transform="translate(37 69)">${BOIA.vermelha.replace('<svg', '<svg width="26" height="26"')}</g></svg></div>`
};

/* ---------- navegação ----------
   `vez` muda a cada tela: relógio de uma partida abandonada não mexe na tela seguinte. */
let vez = 0;
const espera = (ms, f) => { const v = vez; return setTimeout(() => v === vez && f(), ms); };
function mostra(html, titulo) {
  vez++; tela.innerHTML = html; scrollTo(0, 0); fala('');
  document.title = titulo ? `${titulo} | Adriça` : 'Adriça'; tela.focus({ preventScroll: true });
}
const q = s => tela.querySelector(s);
const toque = (s, f) => tela.querySelectorAll(s).forEach(e => e.addEventListener('click', () => f(e)));
const barra = (titulo, direita = '') => `<header class="barra"><button data-volta aria-label="Voltar"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h2>${titulo}</h2>${direita}</header>`;
const recado = (t, tom = '') => { const e = q('.recado'); e.className = `recado ${tom}`; e.textContent = t; fala(t); };

/* ---------- jogos: nome, regra e recorde ---------- */
const chavePares = () => `pares-${G.ops.tipo}-${G.ops.pares}`, chaveIcada = () => G.ops.inversa ? 'icada-inversa' : 'icada-direta';
const JOGOS = {
  pares: { nome: 'Pares', curto: 'Vire duas cartas por vez e ache os pares.', regra: 'Vire duas cartas por vez. Quando formam par, ficam abertas. Termine com o mínimo de tentativas.',
    rec: () => { const r = G.rec[chavePares()]; return r && `Recorde: ${plural(r.valor, 'tentativa', 'tentativas')} em ${L.relogio(r.tempo)}`; }, joga: () => jogaPares() },
  icada: { nome: 'Içada', curto: 'Veja as bandeiras subirem e repita a sequência.', regra: 'As bandeiras sobem uma de cada vez. Depois, repita a sequência. A cada acerto vem uma bandeira a mais, e você tem três chances.',
    rec: () => { const r = G.rec[chaveIcada()]; return r && `Recorde: ${plural(r.valor, 'bandeira', 'bandeiras')}`; }, joga: () => jogaIcada() },
  carta: { nome: 'Carta', curto: 'Guarde a posição das boias antes que sumam.', regra: 'As boias aparecem por alguns segundos e somem. Marque onde estavam. Do nível 5 em diante há duas cores, e você só fica sabendo qual marcar depois. São três chances.',
    rec: () => { const r = G.rec.carta; return r && `Recorde: nível ${r.valor}`; }, joga: () => jogaCarta() }
};

/* ---------- início ---------- */
function inicio() {
  const nome = [...'MEMORIA'], y = i => { const x = (i + .5) / 7; return Math.round(4 * 30 * x * (1 - x)); };
  mostra(`<header class="capa">${FUNDO_CAPA}<div class="miolo"><h1>Adriça</h1><p>Jogo da memória com as bandeiras do Código Internacional de Sinais.</p></div>
    <div class="varal"><svg viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0Q50 60 100 0" fill="none" stroke="var(--tinta)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>
    <div>${nome.map((l, i) => `<button data-l="${l}" aria-pressed="false" aria-label="Bandeira ${nomeB(l)}" style="--y:${y(i)};--i:${i}">${band(l)}</button>`).join('')}</div></div>
    <div class="miolo"><p class="legenda">As sete formam a palavra MEMÓRIA. Toque numa para saber o que significa.</p></div></header>
  <div class="miolo"><div class="jogos">${Object.entries(JOGOS).map(([k, j]) => `<button class="jogo" data-j="${k}">${mini[k]()}<div><h2>${j.nome}</h2><p>${j.curto}</p><span class="rec">${j.rec() || 'Sem recorde ainda'}</span></div></button>`).join('')}</div>
  <div class="fim"><button class="bot leve" data-b>Ver as 26 bandeiras</button></div></div>`);
  toque('[data-j]', e => preparo(e.dataset.j)); toque('[data-b]', bandeiras);
  toque('[data-l]', e => {
    tela.querySelectorAll('[data-l]').forEach(x => x.setAttribute('aria-pressed', x === e));
    const b = L.BANDEIRA[e.dataset.l]; q('.legenda').innerHTML = `<b>${b.letra}, ${b.nome}.</b> ${b.texto}`; fala(q('.legenda').textContent);
  });
}

const linhaB = l => { const b = L.BANDEIRA[l]; return `<li>${band(l)}<div><b>${b.letra}, ${b.nome}</b><br>${b.texto}</div></li>`; };
function bandeiras() {
  mostra(`<div class="jogando">${barra('Bandeiras')}<div class="palco larga"><ul class="lista">${L.BANDEIRAS.map(b => linhaB(b.letra)).join('')}</ul></div></div>`, 'Bandeiras');
  toque('[data-volta]', inicio);
}

/* ---------- preparo ---------- */
const opcoes = (nome, titulo, lista) => `<fieldset><legend>${titulo}</legend><div class="ops">${lista.map(([v, t]) => `<button data-op="${nome}" data-v="${v}" aria-pressed="${String(G.ops[nome]) === String(v)}">${t}</button>`).join('')}</div></fieldset>`;
function preparo(k) {
  const j = JOGOS[k];
  mostra(`<div class="jogando">${barra(j.nome)}<div class="prep">${mini[k]()}<p>${j.regra}</p>
    ${k === 'pares' ? opcoes('tipo', 'O par é formado por', [['iguais', 'Bandeiras iguais'], ['letra', 'Bandeira e letra'], ['significado', 'Bandeira e significado']]) + opcoes('pares', 'Quantos pares', [[6, '6'], [9, '9'], [12, '12']]) : ''}
    ${k === 'icada' ? opcoes('inversa', 'Repetir', [[false, 'Na ordem'], [true, 'De trás para a frente']]) : ''}
    <p class="rec f"></p><button class="bot" data-vai>Começar</button></div></div>`, j.nome);
  const rec = () => { q('.rec').textContent = j.rec() || 'Sem recorde ainda nesta opção.'; }; rec();
  toque('[data-volta]', inicio); toque('[data-vai]', j.joga);
  toque('[data-op]', e => {
    const { op, v } = e.dataset; G.ops[op] = op === 'pares' ? +v : op === 'inversa' ? v === 'true' : v; guarda();
    tela.querySelectorAll(`[data-op=${op}]`).forEach(x => x.setAttribute('aria-pressed', x === e)); rec();
  });
}

function resultado(k, { numero, unidade, novo, detalhe = '', extra = '' }) {
  const j = JOGOS[k];
  mostra(`<div class="jogando">${barra(j.nome)}<div class="palco"><div class="res"><strong class="num">${numero}</strong><p>${unidade}</p><p class="${novo ? 'novo' : 'f'}">${novo ? 'Novo recorde' : j.rec() || ''}</p></div>
    <div class="acoes"><button class="bot" data-vai>Jogar de novo</button><button class="bot leve" data-ops>${k === 'carta' ? 'Ver as regras' : 'Mudar as opções'}</button></div>${detalhe}${extra}</div></div>`, j.nome);
  fala(`${numero} ${unidade}. ${novo ? 'Novo recorde.' : ''}`);
  toque('[data-volta]', inicio); toque('[data-vai]', j.joga); toque('[data-ops]', () => preparo(k));
}

/* ---------- Pares ---------- */
let volta = null; // reação da partida de pares quando o app sai e volta da tela
document.addEventListener('visibilitychange', () => volta?.());
function jogaPares() {
  const { tipo, pares } = G.ops, cartas = L.baralho(tipo, pares), col = pares === 12 && tipo !== 'significado' ? 4 : 3, colg = pares === 6 ? 4 : 6;
  const face = c => c.face === 'bandeira' ? band(c.letra) : c.face === 'letra' ? `<b class="letra">${c.letra}</b>` : `<b class="sig">${L.BANDEIRA[c.letra].curto}</b>`;
  mostra(`<div class="jogando">${barra('Pares', '<b class="num" id="tent">0 tentativas</b>')}<div class="palco"><div class="mesa" style="--col:${col};--lin:${2 * pares / col};--colg:${colg};--ling:${2 * pares / colg}">${cartas.map((c, i) =>
    `<button class="ct" data-i="${i}" aria-label="Carta ${i + 1}, fechada"><span class="costas">${ROSA}</span><span class="frente"></span></button>`).join('')}</div></div></div>`, 'Pares');
  const els = [...tela.querySelectorAll('.ct')], minha = vez;
  let abertas = [], achados = 0, tent = 0, relogio = null, soma = 0, desde = null;
  const agora = () => performance.now(), tempo = () => soma + (desde == null ? 0 : agora() - desde);
  volta = () => {
    if (vez !== minha) { volta = null; return; }
    if (document.hidden) { soma = tempo(); desde = null; } else if (tent || abertas.length) desde = agora();
  };
  const fecha = () => {
    clearTimeout(relogio);
    abertas.forEach(i => { els[i].classList.remove('vira', 'nao'); els[i].setAttribute('aria-label', `Carta ${i + 1}, fechada`); });
    abertas = [];
  };
  const dito = c => c.face === 'bandeira' ? `bandeira ${L.BANDEIRA[c.letra].nome}` : c.face === 'letra' ? `letra ${c.letra}` : L.BANDEIRA[c.letra].curto;
  toque('[data-volta]', () => preparo('pares'));
  toque('.ct', e => {
    const i = +e.dataset.i;
    if (abertas.length === 2) fecha(); // quem já viu não precisa esperar
    if (e.classList.contains('vira')) return;
    desde ??= agora();
    // a face só entra na página ao virar, e fica depois
    e.querySelector('.frente').innerHTML ||= face(cartas[i]); e.classList.add('vira'); e.setAttribute('aria-label', `Carta ${i + 1}, ${dito(cartas[i])}`);
    abertas.push(i); fala(dito(cartas[i]));
    if (abertas.length < 2) return;
    q('#tent').textContent = plural(++tent, 'tentativa', 'tentativas');
    const [a, b] = abertas;
    if (cartas[a].letra !== cartas[b].letra) {
      relogio = espera(tipo === 'significado' ? 1900 : 1100, fecha);
      return void espera(280, () => abertas.includes(b) && [a, b].forEach(x => els[x].classList.add('nao')));
    }
    abertas = []; achados++; [a, b].forEach(x => els[x].classList.add('par')); fala('Par encontrado');
    if (achados < pares) return;
    const ms = tempo(); volta = null;
    const novo = registra(chavePares(), { valor: tent, tempo: ms });
    espera(900, () => resultado('pares', { numero: tent, unidade: `${tent === 1 ? 'tentativa' : 'tentativas'} para ${pares} pares, em ${L.relogio(ms)}`, novo,
      extra: `<ul class="lista">${[...new Set(cartas.map(c => c.letra))].sort().map(linhaB).join('')}</ul>` }));
  });
}

/* ---------- Içada ---------- */
const fila = (xs, erro = -1) => `<div class="vagas">${xs.map((l, i) => `<div class="tem ${i === erro ? 'x' : ''}">${band(l)}</div>`).join('')}</div>`;
function jogaIcada() {
  const inversa = G.ops.inversa; let n = 3, chances = 3, recorde = 0;
  const topo = () => barra(plural(n, 'bandeira', 'bandeiras'), vidas(chances));
  function rodada() {
    const { bandeja, seq } = L.icada(n), certo = L.gabarito(seq, inversa); let dado = [];
    mostra(`<div class="jogando">${topo()}<div class="palco"><p class="recado">Olhe a içada</p><div class="mastro"></div><div class="pontos">${seq.map(() => '<i></i>').join('')}</div><div class="baixo"></div></div></div>`, 'Içada');
    toque('[data-volta]', () => preparo('icada'));
    const mastro = q('.mastro'), pontos = tela.querySelectorAll('.pontos i');
    const sobe = i => {
      if (i === n) return pergunta();
      mastro.innerHTML = band(seq[i], 'sobe'); pontos[i].className = 'ja'; fala(L.BANDEIRA[seq[i]].nome);
      espera(1000, () => { mastro.innerHTML = ''; espera(220, () => sobe(i + 1)); });
    };
    espera(900, () => sobe(0));

    function pergunta() {
      recado(inversa ? 'Repita de trás para a frente' : 'Repita na ordem');
      mastro.className = 'mastro-r'; mastro.style.cssText = 'flex:1;display:grid;place-items:center'; q('.pontos').remove();
      q('.baixo').innerHTML = `<div class="bandeja">${bandeja.map(l => `<button data-t="${l}" aria-label="${nomeB(l)}">${band(l)}</button>`).join('')}</div><div class="acoes"><button class="bot leve" data-apaga>Apagar a última</button></div>`;
      const pinta = () => { mastro.innerHTML = `<div class="vagas" role="img" aria-label="${dado.length} de ${n} escolhidas">${certo.map((_, i) => `<div class="${dado[i] ? 'tem' : ''}">${dado[i] ? band(dado[i]) : ''}</div>`).join('')}</div>`; };
      pinta();
      toque('[data-apaga]', () => { if (dado.length < n) { dado.pop(); pinta(); } });
      toque('[data-t]', e => {
        if (dado.length === n) return;
        dado.push(e.dataset.t); pinta(); if (dado.length === n) espera(250, corrige);
      });
    }
    function corrige() {
      const erro = L.primeiroErro(certo, dado);
      if (erro < 0) {
        recorde = n; recado('Certo', 'boa'); q('.baixo').style.visibility = 'hidden';
        return void espera(1000, () => { n++; rodada(); });
      }
      chances--; q('.vidas').outerHTML = vidas(chances);
      recado(`Errou a ${erro + 1}ª bandeira`, 'ruim');
      mastro.innerHTML = `<div class="quadro"><p>A sequência certa</p>${fila(certo)}<p>A sua</p>${fila(dado, erro)}</div>`;
      q('.baixo').innerHTML = `<div class="acoes"><button class="bot" data-segue>${chances ? `Tentar outra com ${n}` : 'Ver o resultado'}</button></div>`;
      toque('[data-segue]', () => chances ? rodada() : fim()); q('[data-segue]').focus({ preventScroll: true });
    }
  }
  function fim() {
    const novo = registra(chaveIcada(), { valor: recorde });
    resultado('icada', { numero: recorde, unidade: recorde ? `bandeiras na maior içada que você repetiu${inversa ? ' de trás para a frente' : ''}` : 'Nenhuma içada completa desta vez', novo });
  }
  rodada();
}

/* ---------- Carta ---------- */
function jogaCarta() {
  let nivel = 1, chances = 3, feito = 0;
  function rodada() {
    const c = L.carta(nivel), marcadas = new Set(), alvo = c.certas.length; let aberto = false;
    const coluna = k => String.fromCharCode(65 + k % c.lado) + (Math.floor(k / c.lado) + 1);
    mostra(`<div class="jogando">${barra(`Nível ${nivel}`, vidas(chances))}<div class="palco"><p class="recado">Guarde onde estão as ${c.boias.size} boias${c.cores === 2 ? ' e a cor de cada uma' : ''}</p>
      <div class="quadra" style="--lado:${c.lado}">${FUNDO_CARTA}${Array.from({ length: c.lado ** 2 }, (_, k) => `<button class="casa" data-k="${k}" aria-label="${coluna(k)}">${BOIA[c.boias.get(k)] || ''}</button>`).join('')}</div>
      <div class="tempo anda"><i style="animation-duration:${c.tempo}ms"></i></div><div class="acoes"></div></div></div>`, 'Carta');
    fala(`Boias em ${[...c.boias].map(([k, cor]) => `${coluna(k)}${c.cores === 2 ? ` ${cor}` : ''}`).join(', ')}`);
    toque('[data-volta]', () => preparo('carta'));
    const casas = [...tela.querySelectorAll('.casa')];
    espera(c.tempo, () => {
      casas.forEach(e => { e.innerHTML = ''; }); q('.tempo').style.visibility = 'hidden'; aberto = true;
      recado(c.alvo ? `Marque só as ${alvo} ${c.alvo === 'verde' ? 'verdes' : 'vermelhas'}` : `Marque as ${alvo} boias`);
    });
    toque('.casa', e => {
      if (!aberto) return;
      const k = +e.dataset.k, tem = marcadas.delete(k); if (!tem) marcadas.add(k);
      e.setAttribute('aria-pressed', !tem);
      if (marcadas.size === alvo) { aberto = false; espera(250, corrige); }
    });
    function corrige() {
      const certas = new Set(c.certas), erros = [...marcadas].filter(k => !certas.has(k)).length;
      casas.forEach((e, k) => {
        e.removeAttribute('aria-pressed'); e.innerHTML = BOIA[c.boias.get(k)] || '';
        if (marcadas.has(k)) e.classList.add(certas.has(k) ? 'certa' : 'errada'); else if (certas.has(k)) e.classList.add('faltou');
      });
      if (!erros) { feito = nivel; recado('Certo', 'boa'); return void espera(1100, () => { nivel++; rodada(); }); }
      chances--; q('.vidas').outerHTML = vidas(chances);
      recado(erros === 1 ? 'Faltou uma, com a borda vermelha' : `Faltaram ${erros}, com a borda vermelha`, 'ruim');
      q('.acoes').innerHTML = `<button class="bot" data-segue>${chances ? `Repetir o nível ${nivel}` : 'Ver o resultado'}</button>`;
      toque('[data-segue]', () => chances ? rodada() : fim()); q('[data-segue]').focus({ preventScroll: true });
    }
  }
  function fim() {
    const novo = registra('carta', { valor: feito });
    resultado('carta', { numero: feito, unidade: feito ? `${feito === 1 ? 'nível completo' : 'níveis completos'}, até ${L.fase(feito).boias} boias na carta` : 'Nenhum nível completo desta vez', novo });
  }
  rodada();
}

inicio();
// na página publicada fora do endereço próprio o navegador pode recusar: o jogo segue igual, sem offline
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
window.Adrica = { VERSAO };
})();
