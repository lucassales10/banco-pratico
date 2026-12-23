/* Banco Prático — app de questões para a prova de Praticante de Prático
   Dados ficam no aparelho (IndexedDB). Formato dos arquivos: ver FORMATO.md. */
'use strict';
{
const VERSAO = '1.9.3';
const INTERVALOS = [1, 3, 7, 15, 30];           // dias por caixa (Leitner)
const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const LETRAS = 'ABCDE';
const idx = q => q.alternativas.map((_, i) => i);
const pesoDe = q => (q && q.peso > 0 ? q.peso : 1);
const fmtPt = x => (Math.round(x * 10) / 10).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const TIPOS = { direta: 'Direta', vf: 'V/F em sequência', quais: 'Quais estão certas' };
// peso aproximado de cada matéria na prova (PSCPP 2012; Manobra inclui arquitetura naval e rebocadores)
const PESOS_PROVA = { 'Manobra': 46, 'Navegação': 18, 'Regulamentos': 14, 'Legislação': 10, 'Arte Naval': 8, 'Meteorologia e Oceanografia': 6 };
// tipos de pegadinha reconhecidos no texto "Pegadinha: …" das explicações
const PEG = [
  ['Troca de bordo ou sentido', /bordo|\bbb\b|\bbe\b|vante|\bré|sentido|barlavento|sotavento|montante|jusante/],
  ['Número vizinho', /número|numero|vizinho|percentual/],
  ['Pode × deve', /pode\s*[×x]\s*deve/],
  ['Exceção esquecida', /exce[çc][ãa]o/],
  ['Termo parecido', /termos? parecidos?/],
  ['Quem age', /quem age|sujeito/],
  ['Absoluto falso', /absolut/],
  ['Causa × efeito', /causa/],
  ['Unidade ou escala', /unidade|escala/],
  ['Sinal trocado', /sinal/],
  ['Meio-certo', /meio.certo/],
  ['Negação no enunciado', /nega[çc][ãa]o|incorreta|exceto/],
  ['Troca de detalhe', /invers|troca/]
];

/* ---------- utilidades ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// fórmulas: $...$ (na linha) e $$...$$ (em destaque), em LaTeX, desenhadas pelo KaTeX
const RE_TEX = /(\$\$[^$]+\$\$|\$(?=\S)[^$\n]*?(?<=\S)\$)/;
const tex = p => {
  const bloco = p.startsWith('$$'), corpo = bloco ? p.slice(2, -2) : p.slice(1, -1);
  try { return window.katex ? katex.renderToString(corpo, { displayMode: bloco, throwOnError: false, output: 'html', strict: false }) : esc(corpo); } catch (e) { return esc(corpo); }
};
const txt = s => { s = String(s ?? ''); return s.indexOf('$') < 0 ? esc(s).replace(/\n/g, '<br>') : s.split(RE_TEX).map((p, i) => i % 2 ? tex(p) : esc(p).replace(/\n/g, '<br>')).join(''); };
// para a voz: troca a fórmula por uma leitura simples
const texFala = t => t.replace(/\\d?frac\{([^{}]*)\}\{([^{}]*)\}/g, ' $1 sobre $2 ').replace(/\\sqrt\{([^{}]*)\}/g, ' raiz de $1 ').replace(/\^\{?2\}?/g, ' ao quadrado ').replace(/\^\{?3\}?/g, ' ao cubo ')
  .replace(/\^\{([^{}]*)\}/g, ' elevado a $1 ').replace(/_\{?([^{}\s]*)\}?/g, ' $1 ').replace(/\\propto/g, ' é proporcional a ').replace(/\\approx/g, ' aproximadamente ').replace(/\\times|\\cdot/g, ' vezes ')
  .replace(/\\rho/g, ' rô ').replace(/\\alpha/g, ' alfa ').replace(/\\beta/g, ' beta ').replace(/\\delta/g, ' delta ').replace(/\\lambda/g, ' lambda ').replace(/\\pi/g, ' pi ').replace(/\\(text|mathrm)\{([^{}]*)\}/g, ' $2 ')
  .replace(/\{,\}/g, ',').replace(/\\[a-zA-Z]+/g, ' ').replace(/[{}\\]/g, ' ').replace(/=/g, ' igual a ').replace(/\//g, ' sobre ');
const diaDe = d => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const hoje = () => diaDe(new Date());
const embaralha = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(ss).padStart(2, '0'); };
const dataBR = t => { const d = new Date(t); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }); };
const carimbo = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const plural = (n, s, p) => n + ' ' + (n === 1 ? s : p);

/* ---------- banco local (IndexedDB) ---------- */
let db;
const abreDB = () => new Promise((ok, erro) => {
  const r = indexedDB.open('banco-pratico', 2);
  r.onupgradeneeded = () => {
    const d = r.result, tem = n => d.objectStoreNames.contains(n);
    if (!tem('q')) d.createObjectStore('q', { keyPath: 'id' });        // questões
    if (!tem('p')) d.createObjectStore('p', { keyPath: 'id' });        // progresso por questão
    if (!tem('log')) d.createObjectStore('log', { autoIncrement: true });// cada resposta
    if (!tem('meta')) d.createObjectStore('meta');                     // configurações, sessão, etc.
    if (!tem('c')) d.createObjectStore('c', { keyPath: 'id' });        // cartões (v2)
    if (!tem('cp')) d.createObjectStore('cp', { keyPath: 'id' });      // progresso por cartão
    if (!tem('clog')) d.createObjectStore('clog', { autoIncrement: true }); // cada revisão de cartão
  };
  r.onblocked = () => erro(new Error('Feche as outras abas do Banco Prático e abra de novo.'));
  r.onsuccess = () => { db = r.result; ok(); };
  r.onerror = () => erro(r.error);
});
const pedido = r => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
const loja = (s, m = 'readonly') => db.transaction(s, m).objectStore(s);
const todos = s => pedido(loja(s).getAll());
const metaLe = async (k, padrao) => { const v = await pedido(loja('meta').get(k)); return v === undefined ? padrao : v; };
const metaGrava = (k, v) => pedido(loja('meta', 'readwrite').put(v, k));
const gravaVarios = (s, arr) => new Promise((ok, erro) => {
  const t = db.transaction(s, 'readwrite'), o = t.objectStore(s);
  arr.forEach(v => o.put(v)); t.oncomplete = ok; t.onerror = () => erro(t.error);
});
const limpa = s => pedido(loja(s, 'readwrite').clear());

/* estado em memória */
const Q = new Map();     // id -> questão
const P = new Map();     // id -> progresso
let LOG = [];            // [{t,id,ok,ms,m}]
let CFG = {};
let CONT = [];           // contestações
let SIMS = [];           // histórico de simulados
let SES = null;          // sessão em andamento
let MARC = new Set();    // questões marcadas para revisar
let NOVOS_REMOTOS = [];  // lotes publicados ainda não baixados
let REMOTO_OK = false;   // existe uma lista de lotes publicados (questoes/indice.json)?
const PEGC = new Map();  // cache: id -> tipos de pegadinha
let VIEW = 'hoje';
let relogio = null;

const CFG_PADRAO = { metaNovas: 50, tema: 'auto', simN: 50, simMin: 120, simCorte: 60, filtros: {}, revF: 'ultima', revQtd: '20', prova: '', desemb: '', escEmb: 28, escFolga: 28, metaBordo: null, metaFolga: null, velFala: 1, baixados: {}, metaCartoes: 30, cTipo: '', statsAba: 'q', cAba: 'treino', tlModo: 'ale', tlBs: [], tlT: '', tlN: '20', tlQ: 'todos', cExcl: [], tlMs: [], tlCs: [], cCatP: {}, cMat: '' };

async function carrega() {
  (await todos('q')).forEach(q => Q.set(q.id, q));
  (await todos('p')).forEach(p => P.set(p.id, p));
  LOG = await todos('log');
  CFG = Object.assign({}, CFG_PADRAO, await metaLe('cfg', {}));
  CONT = await metaLe('cont', []);
  SIMS = await metaLe('sims', []);
  SES = await metaLe('sessao', null);
  MARC = new Set(await metaLe('marc', []));
  (await todos('c')).forEach(c => C.set(c.id, c));
  (await todos('cp')).forEach(p => CP.set(p.id, p));
  CLOG = await todos('clog');
  CSES = await metaLe('csessao', null);
}
const salvaCfg = () => metaGrava('cfg', CFG);
const salvaSes = () => metaGrava('sessao', SES);
const salvaMarc = () => metaGrava('marc', [...MARC]);

/* ---------- interface básica ---------- */
const view = $('#view');
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2600); }
function folha(html, liga) {
  const s = $('#sheet'); $('#sheet-in').innerHTML = html; s.hidden = false;
  s.onclick = e => { if (e.target === s) fechaFolha(); };
  liga && liga($('#sheet-in'));
}
function fechaFolha() { calaFala(); $('#sheet').hidden = true; $('#sheet-in').innerHTML = ''; }
function confirma(titulo, texto, botao, acao, perigo) {
  folha(`<h2>${esc(titulo)}</h2><p class="mut">${esc(texto)}</p><div class="stack"><button class="btn ${perigo ? 'perigo' : ''}" id="sim">${esc(botao)}</button><button class="btn sec" id="nao">Cancelar</button></div>`,
    el => { el.querySelector('#sim').onclick = () => { fechaFolha(); acao(); }; el.querySelector('#nao').onclick = fechaFolha; });
}
function aplicaTema() {
  const r = document.documentElement;
  if (CFG.tema === 'auto') r.removeAttribute('data-theme'); else r.setAttribute('data-theme', CFG.tema);
  const cor = { red: '#000000', dark: '#0b141b', light: '#0b4f7c' }[CFG.tema] ||
    (matchMedia('(prefers-color-scheme: dark)').matches ? '#0b141b' : '#0b4f7c');
  document.querySelector('meta[name=theme-color]').setAttribute('content', cor);
}
function cabecalho(titulo, foco) {
  $('#ttl').textContent = titulo;
  document.body.classList.toggle('foco', !!foco);
  $('#voltar').hidden = !foco;
  $('#hdr').textContent = ''; $('#hdr').className = '';
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === VIEW));
}
function vai(v) {
  VIEW = v; clearInterval(relogio); relogio = null; window.scrollTo(0, 0); calaFala();
  ({ hoje: telaHoje, estudar: telaEstudar, revisao: telaRevisao, simulado: telaSimulado, stats: telaStats, banco: telaBanco, sessao: telaSessao, cartoes: telaCartoes, csessao: telaCSessao })[v]();
}
$('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) vai(b.dataset.v); });
$('#voltar').addEventListener('click', () => {
  if (VIEW === 'csessao') { if (CSES && CSES.fim) { CSES = null; salvaCSes(); } else toast('Rodada salva. Continue pela aba Cartões.'); vai('cartoes'); return; }
  if (SES && SES.fim) { SES = null; salvaSes(); vai('hoje'); return; }
  if (SES && SES.modo === 'simulado') {
    confirma('Sair do simulado?', 'O simulado fica salvo e o tempo continua correndo. Você pode continuar pela tela Hoje.', 'Sair', () => vai('hoje'));
  } else { toast('Sessão salva. Continue pela tela Hoje.'); vai('hoje'); }
});

/* ---------- seleção de questões ---------- */
const ativas = () => [...Q.values()].filter(q => q.ativa !== false);
const vista = id => { const p = P.get(id); return p && p.n > 0; };
function novasHojeFeitas() { const n = CFG.novasDia; return n && n.d === hoje() ? n.n : 0; }
function filaHoje() {
  const d = hoje(), at = ativas();
  const rev = at.filter(q => vista(q.id) && P.get(q.id).due <= d).sort((a, b) => P.get(a.id).due - P.get(b.id).due);
  const restantes = Math.max(0, metaHoje() - novasHojeFeitas());
  const novasDisp = at.filter(q => !vista(q.id)).sort((a, b) => (a.ord || 0) - (b.ord || 0));
  return { rev, novas: novasDisp.slice(0, restantes), novasTotal: novasDisp.length, restantes };
}

/* ---------- registro de respostas (revisão espaçada) ---------- */
async function registra(id, ok, ms, modo, chute) {
  const d = hoje();
  const p = P.get(id) || { id, box: 0, due: 0, ok: 0, err: 0, n: 0, ms: 0, upd: 0 };
  const primeira = p.n === 0;
  // acerto no chute não sobe de caixa e volta amanhã para confirmar
  if (ok && !chute) { p.box = Math.min(p.box + 1, 5); p.ok++; } else if (ok) { p.box = Math.max(1, p.box); p.ok++; } else { p.box = 1; p.err++; }
  p.due = d + (ok && chute ? 1 : INTERVALOS[p.box - 1]);
  p.n++; p.ms += Math.min(ms, 600000); p.upd = Date.now(); p.ult = ok ? 1 : 0; p.uc = chute ? 1 : 0;
  if (chute) p.ch = (p.ch || 0) + 1;
  P.set(id, p);
  const reg = { t: Date.now(), id, ok: ok ? 1 : 0, ms: Math.min(ms, 600000), m: modo, c: chute ? 1 : 0 };
  LOG.push(reg);
  const t = db.transaction(['p', 'log'], 'readwrite');
  t.objectStore('p').put(p); t.objectStore('log').add(reg);
  if (primeira) {
    const n = CFG.novasDia && CFG.novasDia.d === d ? CFG.novasDia.n : 0;
    CFG.novasDia = { d, n: n + 1 }; salvaCfg();
  }
  return new Promise(r => { t.oncomplete = r; t.onerror = r; });
}

/* ---------- sessões ---------- */
async function iniciaSessao(modo, ids, op = {}) {
  if (!ids.length) { toast('Nenhuma questão com esses filtros.'); return; }
  SES = { modo, ids, i: 0, resp: {}, perm: {}, ch: {}, ini: Date.now(), lim: op.min ? op.min * 60000 : null, corte: op.corte || null, tit: op.tit || 'Estudo' };
  ids.forEach(id => { const q = Q.get(id); SES.perm[id] = embaralha(q ? idx(q) : [0, 1, 2, 3]); });
  await salvaSes(); vai('sessao');
}

function questaoHTML(q, perm, sel, revelada) {
  let h = `<div class="qmeta"><span>${esc(q.fonte)}</span><span>${esc(q.topico)}</span><span>Nível ${esc(q.nivel || 1)}</span>${q.peso ? `<span>${fmtPt(q.peso)} pt</span>` : ''}${q.tipo !== 'direta' ? `<span>${esc(TIPOS[q.tipo] || '')}</span>` : ''}</div>`;
  if (q.figura) h += `<div class="fig">${q.figura}</div>`;
  h += `<p class="enun">${txt(q.enunciado)}</p>`;
  if (q.afirmacoes && q.afirmacoes.length) {
    h += `<ol class="afs">${q.afirmacoes.map((a, i) => {
      let r = '';
      if (revelada) {
        const rot = q.tipo === 'vf' ? (a.certa ? 'V' : 'F') : (a.certa ? 'Certa' : 'Errada');
        r = `<em class="${a.certa ? 'v' : 'f'}"><b>${rot}</b>${a.porque ? ' · ' + txt(a.porque) : ''}</em>`;
      }
      return `<li><b>${ROM[i]}</b><span>${txt(a.texto)}</span>${r}</li>`;
    }).join('')}</ol>`;
  }
  h += `<div class="alts">${perm.map((oi, k) => {
    let c = 'alt', tag = '';
    if (revelada) {
      if (oi === q.correta) { c += ' ok'; tag = oi === sel ? 'Sua resposta · correta' : 'Resposta correta'; }
      else if (oi === sel) { c += ' no'; tag = 'Sua resposta'; }
    } else if (oi === sel) c += ' sel';
    const mot = revelada && q.motivos && q.motivos[oi] ? `<span class="mot">${txt(q.motivos[oi])}</span>` : '';
    return `<button class="${c}" data-o="${oi}" ${revelada ? 'disabled' : ''}><span class="lt">${LETRAS[k]}</span><span class="tx">${txt(q.alternativas[oi])}${tag ? `<span class="tag">${tag}</span>` : ''}${mot}</span></button>`;
  }).join('')}</div>`;
  return h;
}
const explicaHTML = (q, ok, letraCerta, chute) =>
  `<div class="exp"><span class="vd ${ok ? 'ok' : 'no'}">${ok ? (chute ? 'Certo, mas no chute.' : 'Certo.') : 'Errado. A correta é a ' + letraCerta + '.'}</span>${ok && chute ? '<span class="mut" style="display:block;margin-bottom:6px">Ela não sobe de caixa e volta amanhã para você confirmar.</span>' : ''}${txt(q.explicacao || '')}${figExp(q)}</div>`;
const figExp = q => q.figura_explicacao ? `<div class="fig figexp">${q.figura_explicacao}</div>` : '';

function telaSessao() {
  if (!SES) { vai('hoje'); return; }
  calaFala();
  if (SES.fim) { (SES.modo === 'simulado' ? resultadoSimulado : resumoEstudo)(); return; }
  const sim = SES.modo === 'simulado';
  cabecalho(SES.tit, true);
  if (sim) { atualizaRelogio(); relogio = setInterval(atualizaRelogio, 1000); }
  else $('#hdr').textContent = (SES.i + 1) + ' / ' + SES.ids.length;
  const id = SES.ids[SES.i], q = Q.get(id);
  if (!q) { SES.ids.splice(SES.i, 1); if (SES.i >= SES.ids.length) return terminaEstudo(); return telaSessao(); }
  let perm = SES.perm[id]; if (!perm || perm.length !== q.alternativas.length) { perm = SES.perm[id] = embaralha(idx(q)); }
  const r = SES.resp[id];
  const revelada = !sim && !!r;
  SES.tq = Date.now();
  let h = `<div class="prog"><b style="width:${pct(SES.i + (revelada ? 1 : 0), SES.ids.length)}%"></b></div>`;
  if (sim) h += `<p class="mut num" style="margin:-6px 0 10px;font-size:14px">Questão ${SES.i + 1} de ${SES.ids.length} · ${Object.keys(SES.resp).length} respondidas</p>`;
  SES.ch = SES.ch || {};
  const chute = !!SES.ch[id];
  h += `<div class="qbar">${podeFalar ? '<button class="mini" id="ouvir">▶ Ouvir</button>' : ''}<button class="mini ${MARC.has(id) ? 'on' : ''}" id="marca">${MARC.has(id) ? '★ Marcada' : '☆ Marcar'}</button>
    ${!revelada ? `<button class="mini ${chute ? 'on' : ''}" id="chute">${chute ? '✓ Estou chutando' : 'Estou chutando'}</button>` : (chute ? '<span class="mini on">Respondida no chute</span>' : '')}</div>`;
  h += questaoHTML(q, perm, r ? r.sel : null, revelada);
  if (revelada) {
    h += explicaHTML(q, r.ok, LETRAS[perm.indexOf(q.correta)], chute);
    h += `<div class="acoes"><button class="btn sec" id="cont">Contestar</button><button class="btn" id="prox">${SES.i === SES.ids.length - 1 ? 'Ver resumo' : 'Próxima'}</button></div>`;
  }
  if (sim) h += `<div class="simnav"><button class="btn sec" id="ant" ${SES.i === 0 ? 'disabled' : ''}>Anterior</button><button class="btn sec" id="seg">${SES.i === SES.ids.length - 1 ? 'Revisar' : 'Próxima'}</button></div>
    <div class="row" style="margin-top:10px"><button class="btn lite" id="mapa">Mapa</button><button class="btn" id="entrega">Entregar</button></div>`;
  view.innerHTML = h;
  view.querySelectorAll('.alt').forEach(b => b.addEventListener('click', () => responde(+b.dataset.o)));
  const on = (s, f) => { const e = view.querySelector(s); e && e.addEventListener('click', f); };
  on('#prox', () => { calaFala(); if (SES.i === SES.ids.length - 1) terminaEstudo(); else { SES.i++; salvaSes(); window.scrollTo(0, 0); telaSessao(); } });
  on('#cont', () => contestar(id));
  on('#chute', () => { SES.ch[id] = !SES.ch[id]; salvaSes(); const b = view.querySelector('#chute'); b.classList.toggle('on', SES.ch[id]); b.textContent = SES.ch[id] ? '✓ Estou chutando' : 'Estou chutando'; });
  on('#marca', () => { alternaMarca(id); const b = view.querySelector('#marca'); b.classList.toggle('on', MARC.has(id)); b.textContent = MARC.has(id) ? '★ Marcada' : '☆ Marcar'; });
  on('#ouvir', () => falaQuestao(q, perm, revelada ? r : null));
  on('#ant', () => { SES.i--; salvaSes(); window.scrollTo(0, 0); telaSessao(); });
  on('#seg', () => { if (SES.i === SES.ids.length - 1) mapa(); else { SES.i++; salvaSes(); window.scrollTo(0, 0); telaSessao(); } });
  on('#mapa', mapa);
  on('#entrega', pedeEntrega);
}
async function responde(oi) {
  const id = SES.ids[SES.i], q = Q.get(id), ms = Date.now() - (SES.tq || Date.now());
  if (SES.modo === 'simulado') {
    const ant = SES.resp[id];
    SES.resp[id] = { sel: oi, ms: (ant ? ant.ms : 0) + ms };
    await salvaSes();
    view.querySelectorAll('.alt').forEach(b => { b.classList.toggle('sel', +b.dataset.o === oi); b.querySelector('.lt'); });
    const info = view.querySelector('p.mut.num'); if (info) info.textContent = `Questão ${SES.i + 1} de ${SES.ids.length} · ${Object.keys(SES.resp).length} respondidas`;
    SES.tq = Date.now();
    return;
  }
  if (SES.resp[id]) return;
  calaFala();
  const ok = oi === q.correta, chute = !!(SES.ch && SES.ch[id]);
  SES.resp[id] = { sel: oi, ok, ms, c: chute };
  await registra(id, ok, ms, SES.modo, chute);
  await salvaSes();
  const y = window.scrollY; telaSessao(); window.scrollTo(0, y);
  const e = view.querySelector('.exp'); e && e.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function terminaEstudo() { SES.fim = Date.now(); salvaSes(); telaSessao(); }
function resumoEstudo() {
  cabecalho('Resumo', true);
  const ids = SES.ids.filter(id => SES.resp[id]);
  const ok = ids.filter(id => SES.resp[id].ok).length, err = ids.filter(id => !SES.resp[id].ok);
  view.innerHTML = `<div class="card res"><div class="big">${ok}/${ids.length}</div><p class="mut">${pct(ok, ids.length)}% de acerto · ${mmss(SES.fim - SES.ini)}</p></div>
    ${err.length ? `<h3 style="margin:6px 0 10px">Erradas nesta sessão</h3><ul class="lista">${err.map(id => itemLista(id, SES.resp[id].sel)).join('')}</ul>` : '<p class="vazio">Nenhum erro nesta sessão.</p>'}
    <div class="stack" style="margin-top:16px">${err.length ? `<button class="btn" id="refaz">Refazer as ${err.length} erradas</button>` : ''}<button class="btn sec" id="fim">Concluir</button></div>`;
  const r = view.querySelector('#refaz'); r && r.addEventListener('click', () => iniciaSessao('estudo', embaralha(err), { tit: 'Refazer erradas' }));
  view.querySelector('#fim').addEventListener('click', () => { SES = null; salvaSes(); vai('hoje'); });
}
function itemLista(id, sel) {
  const q = Q.get(id); if (!q) return '';
  const certa = q.alternativas[q.correta];
  const ok = sel === q.correta, nr = sel === undefined || sel === null;
  return `<li><details><summary><i class="dot ${ok ? 'ok' : nr ? 'nr' : ''}"></i><span>${txt(q.enunciado.length > 140 ? q.enunciado.slice(0, 137) + '…' : q.enunciado)}<small>${esc(q.id)} · ${esc(q.topico)}${nr ? ' · não respondida' : ''}</small></span></summary>
    <div class="det">${!nr && !ok ? `<p><b>Sua resposta:</b> ${txt(q.alternativas[sel])}${q.motivos && q.motivos[sel] ? `<br><span class="mut">${txt(q.motivos[sel])}</span>` : ''}</p>` : ''}<p><b>Correta:</b> ${txt(certa)}${q.motivos && q.motivos[q.correta] ? `<br><span class="mut">${txt(q.motivos[q.correta])}</span>` : ''}</p>${q.afirmacoes ? `<p>${q.afirmacoes.map((a, i) => `<b>${ROM[i]}</b> ${a.certa ? (q.tipo === 'vf' ? 'V' : 'certa') : (q.tipo === 'vf' ? 'F' : 'errada')}${a.porque ? ': ' + txt(a.porque) : ''}`).join('<br>')}</p>` : ''}<p class="mut">${txt(q.explicacao || '')}</p>${figExp(q)}</div></details></li>`;
}
function contestar(id) {
  folha(`<h2>Contestar ${esc(id)}</h2><p class="mut">Descreva o problema: gabarito errado, enunciado ambíguo, regra desatualizada… Depois exporte as contestações em Banco e mande para o Claude.</p>
    <label class="f"><textarea id="ct" placeholder="Ex.: a alternativa B também está correta pela Regra 13(c)."></textarea></label>
    <div class="stack"><button class="btn" id="ok">Salvar contestação</button><button class="btn sec" id="nao">Cancelar</button></div>`, el => {
    el.querySelector('#ok').onclick = async () => {
      const t = el.querySelector('#ct').value.trim(); if (!t) { toast('Escreva o motivo.'); return; }
      CONT.push({ id, t: Date.now(), texto: t }); await metaGrava('cont', CONT); fechaFolha(); toast('Contestação salva.');
    };
    el.querySelector('#nao').onclick = fechaFolha;
  });
}

/* ---------- simulado ---------- */
function atualizaRelogio() {
  if (!SES || SES.modo !== 'simulado' || SES.fim) return;
  const h = $('#hdr');
  if (SES.lim) {
    const resta = SES.ini + SES.lim - Date.now();
    h.textContent = mmss(resta); h.className = resta < 5 * 60000 ? 'alerta' : '';
    if (resta <= 0) { entrega(true); }
  } else h.textContent = mmss(Date.now() - SES.ini);
}
function mapa() {
  folha(`<h2>Mapa das questões</h2><p class="mut">${Object.keys(SES.resp).length} de ${SES.ids.length} respondidas. Toque para ir à questão.</p>
    <div class="mapa">${SES.ids.map((id, i) => `<button data-i="${i}" class="${SES.resp[id] ? 'r' : ''} ${i === SES.i ? 'at' : ''}">${i + 1}</button>`).join('')}</div>
    <div class="stack" style="margin-top:16px"><button class="btn" id="ent">Entregar simulado</button><button class="btn sec" id="nao">Fechar</button></div>`, el => {
    el.querySelectorAll('.mapa button').forEach(b => b.onclick = () => { SES.i = +b.dataset.i; salvaSes(); fechaFolha(); window.scrollTo(0, 0); telaSessao(); });
    el.querySelector('#ent').onclick = () => { fechaFolha(); pedeEntrega(); };
    el.querySelector('#nao').onclick = fechaFolha;
  });
}
function pedeEntrega() {
  const falta = SES.ids.length - Object.keys(SES.resp).length;
  confirma('Entregar o simulado?', falta ? `${plural(falta, 'questão está', 'questões estão')} sem resposta e ${falta === 1 ? 'conta' : 'contam'} como erro.` : 'Todas as questões foram respondidas.', 'Entregar', () => entrega(false));
}
async function entrega(porTempo) {
  if (SES.fim) return;
  clearInterval(relogio); relogio = null;
  SES.fim = Math.min(Date.now(), SES.lim ? SES.ini + SES.lim : Infinity);
  SES.porTempo = porTempo;
  let ok = 0, pts = 0, ptsTot = 0;
  for (const id of SES.ids) { const q = Q.get(id); if (q) ptsTot += pesoDe(q); }
  for (const id of SES.ids) {
    const r = SES.resp[id], q = Q.get(id); if (!r || !q) continue;
    r.ok = r.sel === q.correta; if (r.ok) { ok++; pts += pesoDe(q); }
    await registra(id, r.ok, r.ms || 0, 'simulado', !!(SES.ch && SES.ch[id]));
  }
  SIMS.push({ t: SES.ini, n: SES.ids.length, ok, pts, ptsTot, corte: SES.corte, tempo: SES.fim - SES.ini, lim: SES.lim });
  await metaGrava('sims', SIMS); await salvaSes();
  if (porTempo) toast('Tempo esgotado. Simulado entregue.');
  telaSessao();
}
function resultadoSimulado() {
  cabecalho('Resultado', true);
  const n = SES.ids.length, okIds = SES.ids.filter(id => SES.resp[id] && SES.resp[id].ok), ok = okIds.length;
  const ptsTot = SES.ids.reduce((s, id) => s + pesoDe(Q.get(id)), 0), pts = okIds.reduce((s, id) => s + pesoDe(Q.get(id)), 0);
  const comPeso = SES.ids.some(id => { const q = Q.get(id); return q && q.peso && q.peso !== 1; });
  const nota = ptsTot ? Math.round(pts / ptsTot * 100) : 0;
  const aprov = nota >= (SES.corte || 0);
  const porMat = {};
  SES.ids.forEach(id => { const q = Q.get(id); if (!q) return; const m = porMat[q.materia] || (porMat[q.materia] = { n: 0, ok: 0 }); m.n++; if (SES.resp[id] && SES.resp[id].ok) m.ok++; });
  const erradas = SES.ids.filter(id => !(SES.resp[id] && SES.resp[id].ok));
  view.innerHTML = `<div class="card res"><div class="big">${nota}%</div><p class="mut num">${comPeso ? `${fmtPt(pts)} de ${fmtPt(ptsTot)} pontos · ` : ''}${ok} de ${n} questões · ${mmss(SES.fim - SES.ini)}${SES.porTempo ? ' · tempo esgotado' : ''}</p>
    <span class="selo ${aprov ? 'ok' : 'no'}">${aprov ? 'Acima' : 'Abaixo'} da nota de corte (${SES.corte}%)</span></div>
    <div class="card"><h3>Por matéria</h3><div class="bars">${Object.entries(porMat).map(([m, v]) => barra(m, v.ok, v.n)).join('')}</div></div>
    <h3 style="margin:6px 0 10px">Todas as questões</h3><ul class="lista">${SES.ids.map(id => itemLista(id, SES.resp[id] ? SES.resp[id].sel : undefined)).join('')}</ul>
    <div class="stack" style="margin-top:16px">${erradas.length ? `<button class="btn" id="refaz">Estudar as ${erradas.length} erradas</button>` : ''}<button class="btn sec" id="fim">Concluir</button></div>`;
  const r = view.querySelector('#refaz'); r && r.addEventListener('click', () => iniciaSessao('estudo', erradas, { tit: 'Erradas do simulado' }));
  view.querySelector('#fim').addEventListener('click', () => { SES = null; salvaSes(); vai('hoje'); });
}
function barra(rot, ok, n, extra) {
  const p = pct(ok, n), cls = p < 50 ? 'lo' : p < 70 ? 'mid' : 'hi', f = x => Number.isInteger(x) ? x : fmtPt(x);
  return `<div class="bar"><span>${esc(rot)}</span><span class="v">${p}% · ${f(ok)}/${f(n)}${extra || ''}</span><div class="tr"><i class="${cls}" style="width:${p}%"></i></div></div>`;
}

/* ---------- tela Hoje ---------- */
function telaHoje() {
  cabecalho('Hoje');
  const total = ativas().length;
  const blocoC = `${C.size ? (() => { const fc = cFila(); const n = fc.rev.length + fc.novos.length; return `<div class="card"><h3>Cartões: ${n ? plural(n, 'para hoje', 'para hoje') : 'em dia'}</h3><p class="mut" style="margin:4px 0 12px">${fc.rev.length} para rever · ${fc.novos.length} novos</p><button class="btn sec" id="irc">${n ? 'Estudar cartões' : 'Abrir a aba Cartões'}</button></div>`; })() : ''}`;
  const ligaC = () => { const e = view.querySelector('#irc'); e && e.addEventListener('click', () => { const fc = cFila(), ids = [...fc.rev, ...fc.novos].map(c => c.id); ids.length ? iniciaCartoes(ids, 'Cartões de hoje') : vai('cartoes'); }); };
  if (!total) {
    view.innerHTML = `<div class="hero"><h2>Bem-vindo ao Banco Prático</h2><p>Seu banco ainda está vazio. Importe um arquivo .json de questões gerado pelo Claude para começar.</p>
      <div class="stack" style="margin-top:16px">${REMOTO_OK ? `<button class="btn" id="busq0">Buscar questões novas${NOVOS_REMOTOS.length ? ' (' + plural(NOVOS_REMOTOS.length, 'lote', 'lotes') + ')' : ''}</button>` : ''}<button class="btn ${REMOTO_OK ? 'sec' : ''}" id="imp">Importar questões ou cartões (.json ou Anki)</button></div></div>
      <div class="card"><h3>Como funciona</h3><p class="mut" style="margin:0">1. Peça um lote de questões ao Claude.<br>2. Salve o arquivo .json no app Arquivos (Drive ou iCloud).<br>3. Toque em Importar e escolha o arquivo.<br>Tudo funciona offline depois disso.</p></div>${blocoC}`;
    view.querySelector('#imp').onclick = () => $('#fq').click(); ligaC();
    const b0 = view.querySelector('#busq0'); if (b0) b0.onclick = () => buscaNovas(false);
    return;
  }
  const f = filaHoje(), d = hoje();
  const semana = LOG.filter(l => l.t > Date.now() - 7 * 864e5), okSem = semana.filter(l => l.ok).length;
  const feitasHoje = LOG.filter(l => diaDe(new Date(l.t)) === d).length;
  const cont = SES && !SES.fim;
  const qtd = f.rev.length + f.novas.length;
  const esc_ = escala(), pv = provaInfo();
  const nRem = NOVOS_REMOTOS.reduce((s, a) => s + (+a.n || 0), 0), cRem = NOVOS_REMOTOS.reduce((s, a) => s + (+a.c || 0), 0);
  const topo = `${NOVOS_REMOTOS.length ? `<div class="card destaque"><h3>${plural(NOVOS_REMOTOS.length, 'lote novo', 'lotes novos')} para baixar${nRem ? ' · ' + plural(nRem, 'questão', 'questões') : ''}${cRem ? ' · ' + plural(cRem, 'cartão', 'cartões') : ''}</h3><p class="mut" style="margin:4px 0 12px">${NOVOS_REMOTOS.map(a => esc(a.banco || a.nome)).join('<br>')}</p><button class="btn" id="baixa">Baixar agora</button></div>` : ''}
    ${pv || esc_ ? `<div class="faixa">${pv ? `<div><b>${pv.faltam > 0 ? pv.faltam : pv.faltam === 0 ? 'Hoje' : '–'}</b><span>${pv.faltam > 0 ? (pv.faltam === 1 ? 'dia para a prova' : 'dias para a prova') : pv.faltam === 0 ? 'é o dia da prova' : 'prova já passou'}</span></div>` : ''}
      ${esc_ ? `<div><b>${esc_.bordo ? 'A bordo' : 'De folga'}</b><span>dia ${esc_.dia} de ${esc_.total} · ${esc_.bordo ? 'desembarque' : 'embarque'} em ${esc_.resta + 1} ${esc_.resta ? 'dias' : 'dia'}</span></div>` : ''}
      ${pv && pv.faltam > 0 && pv.naoVistas ? `<div><b>${pv.porDia}/dia</b><span>novas para ver o banco todo até a prova</span></div>` : ''}</div>` : ''}`;
  view.innerHTML = `${topo}${cont ? `<div class="card" style="border:2px solid var(--sea)"><h3>${SES.modo === 'simulado' ? 'Simulado em andamento' : 'Sessão em andamento'}</h3>
      <p class="mut" style="margin:4px 0 12px">${esc(SES.tit)} · questão ${SES.i + 1} de ${SES.ids.length}${SES.lim ? ' · ' + mmss(SES.ini + SES.lim - Date.now()) + ' restantes' : ''}</p>
      <div class="row"><button class="btn" id="cont">Continuar</button><button class="btn sec" id="desc">Descartar</button></div></div>` : ''}
    <div class="hero"><div class="big">${qtd}</div><p>${qtd ? 'questões para hoje' : 'Tudo em dia por hoje.'}</p>
      <div class="duo"><div><b>${f.rev.length}</b><span>revisões vencidas</span></div><div><b>${f.novas.length}</b><span>novas (meta ${metaHoje()}/dia${esc_ ? (esc_.bordo ? ' a bordo' : ' de folga') : ''})</span></div></div>
      ${qtd ? '<button class="btn" id="vai">Começar</button>' : (f.novasTotal ? '<button class="btn sec" id="mais">Fazer mais 20 novas</button>' : '')}</div>
    ${blocoC}
    <div class="kpis"><div class="kpi"><b>${feitasHoje}</b><span>respondidas hoje</span></div><div class="kpi"><b>${semana.length ? pct(okSem, semana.length) + '%' : '–'}</b><span>acerto em 7 dias</span></div>
      <div class="kpi"><b>${total}</b><span>questões no banco</span></div><div class="kpi"><b>${f.novasTotal}</b><span>ainda não vistas</span></div></div>
    ${CONT.length ? `<div class="card"><h3>${plural(CONT.length, 'contestação pendente', 'contestações pendentes')}</h3><p class="mut" style="margin:0 0 8px">Exporte em Banco e mande para o Claude corrigir.</p><button class="link" id="irb">Ir para Banco</button></div>` : ''}`;
  const on = (s, fn) => { const e = view.querySelector(s); e && e.addEventListener('click', fn); };
  on('#vai', () => iniciaSessao('hoje', [...f.rev.map(q => q.id), ...embaralha(f.novas.map(q => q.id))], { tit: 'Sessão de hoje' }));
  on('#mais', () => { const novas = ativas().filter(q => !vista(q.id)).sort((a, b) => (a.ord || 0) - (b.ord || 0)).slice(0, 20); iniciaSessao('estudo', novas.map(q => q.id), { tit: 'Novas extras' }); });
  on('#cont', () => vai('sessao'));
  on('#desc', () => confirma('Descartar a sessão?', 'As respostas já dadas continuam registradas no seu desempenho.', 'Descartar', () => { SES = null; salvaSes(); vai('hoje'); }, true));
  on('#irb', () => vai('banco'));
  ligaC();
  on('#baixa', () => buscaNovas(false));
}

/* ---------- tela Estudar ---------- */
function opcoes(lista, atual, todasRot) {
  return `<option value="">${todasRot}</option>` + lista.map(v => `<option value="${esc(v)}" ${v === atual ? 'selected' : ''}>${esc(v)}</option>`).join('');
}
const unicos = (arr, k) => [...new Set(arr.map(q => q[k]).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true }));
function telaEstudar() {
  cabecalho('Estudar');
  const at = ativas();
  if (!at.length) { view.innerHTML = '<p class="vazio">Importe questões em Banco para começar.</p>'; return; }
  const F = Object.assign({ materia: '', fonte: '', topico: '', nivel: '', tipo: '', sit: '', qtd: '20' }, CFG.filtros);
  const base1 = at.filter(q => !F.materia || q.materia === F.materia);
  const base2 = base1.filter(q => !F.fonte || q.fonte === F.fonte);
  if (F.fonte && !base1.some(q => q.fonte === F.fonte)) F.fonte = '';
  if (F.topico && !base2.some(q => q.topico === F.topico)) F.topico = '';
  const sel = filtra(at, F);
  const QTDS = ['5', '10', '20', '30', '50', 'todas'];
  F.qtd = String(F.qtd || '20');
  view.innerHTML = `<div class="card">
    <label class="f"><span>Matéria</span><select data-k="materia">${opcoes(unicos(at, 'materia'), F.materia, 'Todas as matérias')}</select></label>
    <label class="f"><span>Fonte</span><select data-k="fonte">${opcoes(unicos(base1, 'fonte'), F.fonte, 'Todas as fontes')}</select></label>
    <label class="f"><span>Tópico</span><select data-k="topico">${opcoes(unicos(base2, 'topico'), F.topico, 'Todos os tópicos')}</select></label>
    <div class="grid2"><label class="f"><span>Nível</span><select data-k="nivel"><option value="">Todos</option>${[1, 2, 3].map(n => `<option value="${n}" ${String(n) === String(F.nivel) ? 'selected' : ''}>${n} · ${['básico', 'aplicação', 'avançado'][n - 1]}</option>`).join('')}</select></label>
    <label class="f"><span>Formato</span><select data-k="tipo"><option value="">Todos</option>${Object.entries(TIPOS).map(([k, v]) => `<option value="${k}" ${k === F.tipo ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
    <label class="f"><span>Situação</span><select data-k="sit">${[['', 'Todas'], ['nova', 'Nunca vistas'], ['errei', 'Que já errei'], ['ultima', 'Errei na última vez'], ['cx1', 'Na caixa 1 (mais fracas)'], ['vencida', 'Revisão vencida']].map(([k, v]) => `<option value="${k}" ${k === F.sit ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label class="f" style="margin:0"><span>Quantidade</span><div class="chips">${QTDS.map(n => `<button class="chip ${F.qtd === n ? 'on' : ''}" data-q="${n}">${n === 'todas' ? 'Todas' : n}</button>`).join('')}
      <input type="number" id="qn" class="qtdlivre ${QTDS.includes(F.qtd) ? '' : 'on'}" min="1" max="999" inputmode="numeric" placeholder="Outro" value="${QTDS.includes(F.qtd) ? '' : esc(F.qtd)}"></div></label></div>
    <button class="btn" id="vai" ${sel.length ? '' : 'disabled'}>${sel.length ? `Estudar ${F.qtd === 'todas' ? sel.length : Math.min(+F.qtd, sel.length)} de ${sel.length}` : 'Nenhuma questão com esses filtros'}</button>`;
  view.querySelectorAll('select').forEach(s => s.addEventListener('change', () => { CFG.filtros = Object.assign(F, { [s.dataset.k]: s.value }); salvaCfg(); telaEstudar(); }));
  view.querySelectorAll('.chip').forEach(c => c.addEventListener('click', () => { CFG.filtros = Object.assign(F, { qtd: c.dataset.q }); salvaCfg(); telaEstudar(); }));
  const qn = view.querySelector('#qn');
  qn.addEventListener('change', () => { const n = Math.min(999, Math.max(1, +qn.value || 0)); if (!+qn.value) return; CFG.filtros = Object.assign(F, { qtd: String(n) }); salvaCfg(); telaEstudar(); });
  view.querySelector('#vai').addEventListener('click', () => {
    let ids = embaralha(sel.map(q => q.id)); if (F.qtd !== 'todas') ids = ids.slice(0, +F.qtd);
    iniciaSessao('estudo', ids, { tit: F.topico || F.fonte || F.materia || 'Estudo livre' });
  });
}
function filtra(at, F) {
  const d = hoje();
  return at.filter(q => (!F.materia || q.materia === F.materia) && (!F.fonte || q.fonte === F.fonte) && (!F.topico || q.topico === F.topico)
    && (!F.nivel || String(q.nivel) === String(F.nivel)) && (!F.tipo || q.tipo === F.tipo) && (() => {
      const p = P.get(q.id);
      switch (F.sit) {
        case 'nova': return !p || !p.n;
        case 'errei': return p && p.err > 0;
        case 'ultima': return p && p.n && p.ult === 0;
        case 'cx1': return p && p.n && p.box === 1;
        case 'vencida': return p && p.n && p.due <= d;
        default: return true;
      }
    })());
}

/* ---------- tela Simulado ---------- */
function telaSimulado() {
  cabecalho('Simulado');
  const at = ativas();
  if (!at.length) { view.innerHTML = '<p class="vazio">Importe questões em Banco para montar simulados.</p>'; return; }
  const mats = unicos(at, 'materia');
  const escolha = new Set(CFG.simMats && CFG.simMats.length ? CFG.simMats.filter(m => mats.includes(m)) : mats);
  const desenha = () => {
    const base = at.filter(q => escolha.has(q.materia)), fontes = unicos(base, 'fonte');
    if (CFG.simFonte && !fontes.includes(CFG.simFonte)) CFG.simFonte = '';
    const pool = base.filter(q => !CFG.simFonte || q.fonte === CFG.simFonte), disp = pool.length;
    view.innerHTML = `${SES && !SES.fim && SES.modo === 'simulado' ? '<div class="card" style="border:2px solid var(--sea)"><h3>Há um simulado em andamento</h3><button class="btn" id="cont" style="margin-top:10px">Continuar simulado</button></div>' : ''}
      <div class="card"><h3>Configuração</h3>
      <div class="grid3"><label class="f"><span>Questões</span><input type="number" id="n" min="1" max="500" value="${CFG.simN}" inputmode="numeric"></label>
      <label class="f"><span>Minutos</span><input type="number" id="min" min="1" max="600" value="${CFG.simMin}" inputmode="numeric"></label>
      <label class="f"><span>Corte %</span><input type="number" id="corte" min="0" max="100" value="${CFG.simCorte}" inputmode="numeric"></label></div>
      <label class="f"><span>Matérias</span><div class="chips">${mats.map(m => `<button class="chip ${escolha.has(m) ? 'on' : ''}" data-m="${esc(m)}">${esc(m)}</button>`).join('')}</div></label>
      <label class="f" style="margin:0"><span>Fonte</span><select id="fonte">${opcoes(fontes, CFG.simFonte || '', 'Todas as fontes')}</select></label></div>
      <p class="mut" style="margin:0 0 12px">${disp} questões disponíveis nas matérias marcadas. As alternativas aparecem embaralhadas e o gabarito só sai na entrega.</p>
      <button class="btn" id="vai" ${disp ? '' : 'disabled'}>Iniciar simulado</button>
      ${SIMS.length ? `<div class="card" style="margin-top:14px"><h3>Últimos simulados</h3><div class="bars">${SIMS.slice(-5).reverse().map(s => (s.ptsTot ? barra(dataBR(s.t) + ' · ' + s.n + ' questões', s.pts, s.ptsTot, ' pt · ' + mmss(s.tempo)) : barra(dataBR(s.t) + ' · ' + s.n + ' questões', s.ok, s.n, ' · ' + mmss(s.tempo)))).join('')}</div></div>` : ''}`;
    view.querySelectorAll('.chip').forEach(c => c.addEventListener('click', () => { const m = c.dataset.m; escolha.has(m) ? escolha.delete(m) : escolha.add(m); CFG.simMats = [...escolha]; salvaCfg(); desenha(); }));
    const c = view.querySelector('#cont'); c && c.addEventListener('click', () => vai('sessao'));
    view.querySelector('#fonte').addEventListener('change', e => { CFG.simFonte = e.target.value; salvaCfg(); desenha(); });
    view.querySelector('#vai').addEventListener('click', () => {
      const n = Math.max(1, +view.querySelector('#n').value || 50), min = Math.max(1, +view.querySelector('#min').value || 120), corte = Math.min(100, Math.max(0, +view.querySelector('#corte').value || 0));
      Object.assign(CFG, { simN: n, simMin: min, simCorte: corte }); salvaCfg();
      const ids = embaralha(pool.map(q => q.id)).slice(0, n);
      const go = () => iniciaSessao('simulado', ids, { min, corte, tit: 'Simulado' });
      if (SES && !SES.fim) confirma('Substituir a sessão em andamento?', 'A sessão atual será descartada.', 'Iniciar simulado', go, true); else go();
    });
  };
  desenha();
}

/* ---------- prova, escala 28×28 e metas ---------- */
const diaDeISO = s => { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return y ? diaDe(new Date(y, m - 1, d)) : null; };
function escala() {
  const fim = diaDeISO(CFG.desemb); if (fim === null) return null;
  const emb = Math.max(1, +CFG.escEmb || 28), folga = Math.max(1, +CFG.escFolga || 28), ciclo = emb + folga;
  const ini = fim - emb, pos = (((hoje() - ini) % ciclo) + ciclo) % ciclo;
  const bordo = pos < emb, dia = bordo ? pos + 1 : pos - emb + 1, total = bordo ? emb : folga;
  return { bordo, dia, total, resta: total - dia };
}
function metaHoje() {
  const e = escala();
  if (!e) return CFG.metaNovas;
  const m = e.bordo ? CFG.metaBordo : CFG.metaFolga;
  return m === null || m === undefined || m === '' ? CFG.metaNovas : +m;
}
function provaInfo() {
  const d = diaDeISO(CFG.prova); if (d === null) return null;
  const faltam = d - hoje();
  const naoVistas = ativas().filter(q => !vista(q.id)).length;
  return { faltam, naoVistas, porDia: faltam > 0 ? Math.ceil(naoVistas / faltam) : naoVistas };
}

/* ---------- ouvir (voz do iPhone, funciona offline) ---------- */
const podeFalar = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
function limpaFala(s) {
  return String(s || '').split(RE_TEX).map((p, i) => i % 2 ? texFala(p.replace(/^\$+|\$+$/g, '')) : p).join('').replace(/×/g, ' versus ').replace(/\bart\.\s*/gi, 'artigo ').replace(/\barts\.\s*/gi, 'artigos ')
    .replace(/\bp\.\s*(\d)/g, 'página $1').replace(/\bFigs?\.\s*/g, 'figura ').replace(/\bAAV\b/g, 'por ante a vante').replace(/\bAAR\b/g, 'por ante a ré')
    .replace(/\bBB\b/g, 'bombordo').replace(/\bBE\b/g, 'boreste').replace(/\bAV\b/g, 'a vante').replace(/\bAR\b/g, 'a ré')
    .replace(/\(V\)/g, ' verdadeiro, ').replace(/\(F\)/g, ' falso, ').replace(/_{2,}/g, ' lacuna ').replace(/[—–]/g, ', ').replace(/\s+/g, ' ');
}
function calaFala() { if (podeFalar) speechSynthesis.cancel(); }
function fala(partes, fim) {
  if (!podeFalar) { toast('Este aparelho não tem voz disponível.'); return; }
  speechSynthesis.cancel();
  const voz = speechSynthesis.getVoices().find(v => /pt[-_]BR/i.test(v.lang));
  const lista = partes.filter(Boolean);
  lista.forEach((p, i) => {
    const u = new SpeechSynthesisUtterance(limpaFala(p)); u.lang = 'pt-BR'; if (voz) u.voice = voz; u.rate = +CFG.velFala || 1;
    if (i === lista.length - 1 && fim) u.onend = fim;
    speechSynthesis.speak(u);
  });
}
function falaQuestao(q, perm, r) {
  const partes = [q.enunciado, ...(q.afirmacoes || []).map((a, i) => `Afirmativa ${ROM[i]}: ${a.texto}`)];
  if (!r) partes.push(...perm.map((oi, k) => `Opção ${LETRAS[k]}: ${q.alternativas[oi]}`));
  else partes.push((r.ok ? 'Você acertou.' : 'Você errou.') + ' Resposta correta: ' + q.alternativas[q.correta], q.explicacao);
  fala(partes);
}
function tocaLista(ids, titulo) {
  ids = ids.filter(id => Q.has(id)); if (!ids.length) return;
  let i = 0;
  folha(`<h2>${esc(titulo)}</h2><p class="mut" id="tl-st">Preparando…</p><p class="mut" style="font-size:14px">Lê a questão, a resposta certa e a explicação, uma atrás da outra. Deixe o app aberto.</p>
    <div class="stack"><button class="btn sec" id="tl-pula">Pular</button><button class="btn" id="tl-para">Parar</button></div>`, el => {
    el.querySelector('#tl-para').onclick = fechaFolha;
    el.querySelector('#tl-pula').onclick = () => { speechSynthesis.cancel(); setTimeout(prox, 150); };
  });
  const prox = () => {
    if ($('#sheet').hidden) return;
    if (i >= ids.length) { fechaFolha(); toast('Fim da revisão em áudio.'); return; }
    const q = Q.get(ids[i++]), st = $('#tl-st'); if (st) st.textContent = `Questão ${i} de ${ids.length} · ${q.topico}`;
    fala([`Questão ${i}. ${q.topico}.`, q.enunciado,
      ...(q.afirmacoes || []).map((a, k) => `Afirmativa ${ROM[k]}: ${a.texto}. ${q.tipo === 'vf' ? (a.certa ? 'Verdadeira.' : 'Falsa.') : (a.certa ? 'Certa.' : 'Errada.')}`),
      'Resposta: ' + q.alternativas[q.correta], q.explicacao], () => setTimeout(prox, 800));
  };
  prox();
}

/* ---------- marcadas, pegadinhas e glossário ---------- */
function alternaMarca(id) { MARC.has(id) ? MARC.delete(id) : MARC.add(id); salvaMarc(); toast(MARC.has(id) ? 'Marcada para revisar.' : 'Marca removida.'); }
function pegsDe(q) {
  if (PEGC.has(q.id)) return PEGC.get(q.id);
  const m = /Pegadinha:\s*([\s\S]*)$/i.exec(q.explicacao || '');
  let r = [];
  if (m) { const t = m[1].toLowerCase(); r = PEG.filter(([, re]) => re.test(t)).map(([k]) => k); if (r.length > 1) r = r.filter(k => k !== 'Troca de detalhe'); }
  PEGC.set(q.id, r); return r;
}
function glossario() {
  const g = new Map();
  ativas().forEach(q => (q.termos || []).forEach(t => {
    if (!t || !t.pt || !t.en) return;
    const k = t.pt.toLowerCase().trim(); const o = g.get(k) || { pt: t.pt.trim(), en: t.en.trim(), ids: [] };
    if (!o.ids.includes(q.id)) o.ids.push(q.id); g.set(k, o);
  }));
  return [...g.values()].sort((a, b) => a.pt.localeCompare(b.pt, 'pt-BR'));
}
function cartoes(lista) {
  let i = 0, ladoEn = false, sabia = 0;
  const ordem = embaralha(lista);
  const desenha = () => {
    if (i >= ordem.length) { folha(`<h2>Fim dos cartões</h2><p style="font-size:18px">Você sabia ${sabia} de ${ordem.length}.</p><button class="btn" id="ok">OK</button>`, el => el.querySelector('#ok').onclick = fechaFolha); return; }
    const t = ordem[i], frente = ladoEn ? t.en : t.pt, verso = ladoEn ? t.pt : t.en;
    folha(`<p class="mut num" style="margin:0 0 8px">${i + 1} de ${ordem.length} · ${ladoEn ? 'inglês → português' : 'português → inglês'}</p>
      <button class="cartao" id="vira"><b>${esc(frente)}</b><span id="verso" hidden>${esc(verso)}</span><small id="dica">toque para ver</small></button>
      <div class="row" style="margin-top:12px"><button class="btn sec" id="nao">Não sabia</button><button class="btn" id="sim">Sabia</button></div>
      <div class="row" style="margin-top:8px"><button class="link" id="lado">Inverter idioma</button><button class="link" id="sai">Sair</button></div>`, el => {
      el.querySelector('#vira').onclick = () => { el.querySelector('#verso').hidden = false; el.querySelector('#dica').hidden = true; };
      el.querySelector('#sim').onclick = () => { sabia++; i++; desenha(); };
      el.querySelector('#nao').onclick = () => { ordem.push(t); i++; desenha(); };
      el.querySelector('#lado').onclick = () => { ladoEn = !ladoEn; desenha(); };
      el.querySelector('#sai').onclick = fechaFolha;
    });
  };
  desenha();
}

/* ---------- detalhe de uma questão (para ler e revisar) ---------- */
function detalheHTML(q) {
  return `${q.figura ? `<div class="fig">${q.figura}</div>` : ''}<p>${txt(q.enunciado)}</p>
    ${q.afirmacoes ? `<p>${q.afirmacoes.map((a, i) => `<b>${ROM[i]}</b> ${txt(a.texto)} <em class="${a.certa ? 'v' : 'f'}">${q.tipo === 'vf' ? (a.certa ? 'V' : 'F') : (a.certa ? 'certa' : 'errada')}</em>`).join('<br>')}</p>` : ''}
    <p><b>Correta:</b> ${txt(q.alternativas[q.correta])}${q.motivos && q.motivos[q.correta] ? `<br><span class="mut">${txt(q.motivos[q.correta])}</span>` : ''}</p>
    <p class="mut">${txt(q.explicacao || '')}</p>${figExp(q)}`;
}
function abreQuestao(id) {
  const q = Q.get(id); if (!q) return;
  folha(`<p class="mut" style="margin:0 0 6px;font-size:13px">${esc(q.id)} · ${esc(q.fonte)} · ${esc(q.topico)}</p><div class="det solta">${detalheHTML(q)}</div>
    <div class="stack" style="margin-top:12px"><button class="btn" id="resp">Responder agora</button><button class="btn sec" id="marc">${MARC.has(id) ? '★ Tirar marca' : '☆ Marcar para revisar'}</button><button class="btn sec" id="fec">Fechar</button></div>`, el => {
    el.querySelector('#resp').onclick = () => { fechaFolha(); iniciaSessao('revisao', [id], { tit: 'Revisão' }); };
    el.querySelector('#marc').onclick = () => { alternaMarca(id); fechaFolha(); if (VIEW === 'revisao') telaRevisao(); };
    el.querySelector('#fec').onclick = fechaFolha;
  });
}

/* ---------- buscar lotes publicados (pasta questoes/ do app) ---------- */
async function buscaNovas(silencioso, soCartoes) {
  let ind;
  try { const r = await fetch('questoes/indice.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); ind = await r.json(); }
  catch (e) { if (!silencioso) toast('Sem internet agora. Tente de novo mais tarde.'); return; }
  if (!REMOTO_OK) { REMOTO_OK = true; if (VIEW === 'banco') telaBanco(); }
  const baix = CFG.baixados || {};
  const novos = (ind.arquivos || []).filter(a => a && a.nome && baix[a.nome] !== a.versao);
  NOVOS_REMOTOS = novos;
  if (silencioso) { if (novos.length && (VIEW === 'hoje' || VIEW === 'cartoes') && !document.body.classList.contains('foco')) (VIEW === 'hoje' ? telaHoje : telaCartoes)(); return; }
  const alvo = soCartoes ? (ind.arquivos || []).filter(a => a && a.nome && +a.c > 0 && (baix[a.nome] !== a.versao || ![...C.values()].some(c => c.arquivo === a.nome))) : novos;
  if (!alvo.length) { toast(soCartoes ? 'Nenhum baralho novo para baixar.' : 'Nenhum lote novo. Você já tem tudo.'); return; }
  toast('Baixando ' + (soCartoes ? plural(alvo.length, 'baralho', 'baralhos') : plural(alvo.length, 'lote', 'lotes')) + '…');
  const files = [], ok = [];
  for (const a of alvo) {
    try {
      const r = await fetch('questoes/' + encodeURIComponent(a.nome) + '?v=' + encodeURIComponent(a.versao), { cache: 'no-store' });
      if (!r.ok) continue;
      files.push(new File([await r.text()], a.nome, { type: 'application/json' })); ok.push(a);
    } catch (e) { /* tenta os outros */ }
  }
  if (!files.length) { toast('Não consegui baixar agora. Tente com internet melhor.'); return; }
  await importaQuestoes(files);
  ok.forEach(a => { baix[a.nome] = a.versao; });
  CFG.baixados = baix; await salvaCfg();
  NOVOS_REMOTOS = NOVOS_REMOTOS.filter(a => !ok.includes(a));
}

/* ---------- tela Revisão ---------- */
function telaRevisao() {
  cabecalho('Revisão');
  const at = ativas(), d = hoje();
  if (!at.length) { view.innerHTML = '<p class="vazio">Importe questões em Banco para começar.</p>'; return; }
  const comP = at.filter(q => vista(q.id));
  const grupos = {
    vencidas: comP.filter(q => P.get(q.id).due <= d),
    ultima: comP.filter(q => P.get(q.id).ult === 0),
    errei: comP.filter(q => P.get(q.id).err > 0),
    marcadas: at.filter(q => MARC.has(q.id)),
    chutes: comP.filter(q => P.get(q.id).uc === 1 && P.get(q.id).ult === 1)
  };
  const ROT = { ultima: 'Errei na última', errei: 'Já errei', marcadas: 'Marcadas', chutes: 'Acertos no chute' };
  const qtdRev = String(CFG.revQtd || '20');
  const limite = n => qtdRev === 'todas' ? n : Math.min(n, Math.max(1, +qtdRev || 20));
  const rotQtd = n => n ? (limite(n) === n ? `${n}` : `${limite(n)} de ${n}`) : '0';
  const F = ROT[CFG.revF] ? CFG.revF : 'ultima', lista = grupos[F];
  const porTop = {};
  lista.forEach(q => { (porTop[q.materia + ' · ' + q.topico] = porTop[q.materia + ' · ' + q.topico] || []).push(q); });
  const gl = glossario();
  const fichas = {};
  at.forEach(q => { const k = q.fonte; (fichas[k] = fichas[k] || {}); (fichas[k][q.topico] = fichas[k][q.topico] || []).push(q); });
  const corFicha = q => { const p = P.get(q.id); if (!p || !p.n) return 'nr'; if (p.ult === 0) return ''; return p.box >= 3 && !p.uc ? 'ok' : 'md'; };
  view.innerHTML = `<div class="kpis"><div class="kpi"><b>${grupos.vencidas.length}</b><span>revisões vencidas</span></div><div class="kpi"><b>${grupos.ultima.length}</b><span>erradas na última vez</span></div>
      <div class="kpi"><b>${grupos.marcadas.length}</b><span>marcadas ★</span></div><div class="kpi"><b>${grupos.chutes.length}</b><span>acertos no chute</span></div></div>
    <div class="card"><h3>Revisar agora</h3>
      <label class="f"><span>Quantas questões por revisão</span><div class="chips">${['5', '10', '20', '30', '50', 'todas'].map(n => `<button class="chip ${qtdRev === n ? 'on' : ''}" data-rq="${n}">${n === 'todas' ? 'Todas' : n}</button>`).join('')}
        <input type="number" id="rqn" class="qtdlivre ${!['5', '10', '20', '30', '50', 'todas'].includes(qtdRev) ? 'on' : ''}" min="1" max="999" inputmode="numeric" placeholder="Outro" value="${!['5', '10', '20', '30', '50', 'todas'].includes(qtdRev) ? esc(qtdRev) : ''}"></div></label>
      <div class="stack">
      <button class="btn" data-go="vencidas" ${grupos.vencidas.length ? '' : 'disabled'}>Revisões vencidas · ${rotQtd(grupos.vencidas.length)}</button>
      <button class="btn sec" data-go="ultima" ${grupos.ultima.length ? '' : 'disabled'}>Erradas na última vez · ${rotQtd(grupos.ultima.length)}</button>
      <button class="btn sec" data-go="marcadas" ${grupos.marcadas.length ? '' : 'disabled'}>Marcadas ★ · ${rotQtd(grupos.marcadas.length)}</button>
      <button class="btn sec" data-go="chutes" ${grupos.chutes.length ? '' : 'disabled'}>Confirmar acertos no chute · ${rotQtd(grupos.chutes.length)}</button></div></div>
    <div class="card"><h3>Caderno de erros</h3><div class="chips" style="margin-bottom:12px">${Object.entries(ROT).map(([k, v]) => `<button class="chip ${k === F ? 'on' : ''}" data-f="${k}">${v} · ${grupos[k].length}</button>`).join('')}</div>
      ${lista.length ? Object.entries(porTop).sort().map(([t, qs]) => `<details class="grp"><summary><span>${esc(t)}</span><b>${qs.length}</b></summary><ul class="lista">${qs.map(q => {
        const p = P.get(q.id) || { err: 0, n: 0 };
        return `<li><details><summary><i class="dot ${p.ult === 0 ? '' : 'ok'}"></i><span>${txt(q.resumo || (q.enunciado.length > 120 ? q.enunciado.slice(0, 117) + '…' : q.enunciado))}<small>${esc(q.id)} · ${p.err} erro(s) em ${p.n}${MARC.has(q.id) ? ' · ★' : ''}</small></span></summary><div class="det">${detalheHTML(q)}<button class="link" data-abre="${esc(q.id)}">Responder ou marcar</button></div></details></li>`;
      }).join('')}</ul></details>`).join('')
      + `<div class="row" style="margin-top:12px">${podeFalar ? '<button class="btn sec" id="ouvirc">▶ Ouvir este caderno</button>' : ''}<button class="btn" id="estc">Estudar ${rotQtd(lista.length)}</button></div>`
      : `<p class="mut" style="margin:0">Nada aqui por enquanto.</p>`}</div>
    <div class="card"><h3>Fichas de resumo</h3><p class="mut" style="margin:0 0 10px;font-size:14px">O ponto que cada questão cobra, por tópico. Cor: verde firme, amarelo inseguro, vermelho errou na última, cinza não visto. Toque para ver a questão.</p>
      ${Object.entries(fichas).sort().map(([f, tops]) => `<details class="grp"><summary><span>${esc(f)}</span><b>${Object.values(tops).reduce((s, a) => s + a.length, 0)}</b></summary>${Object.entries(tops).sort((a, b) => a[0].localeCompare(b[0], 'pt-BR', { numeric: true })).map(([t, qs]) => `<p class="ftit">${esc(t)}</p><ul class="fichas">${qs.map(q => `<li data-abre="${esc(q.id)}"><i class="dot ${corFicha(q)}"></i><span>${esc(q.resumo || q.enunciado.slice(0, 100))}</span></li>`).join('')}</ul>`).join('')}</details>`).join('')}</div>
    <div class="card"><h3>Glossário português–inglês</h3>${gl.length ? `<p class="mut" style="margin:0 0 10px;font-size:14px">${plural(gl.length, 'termo', 'termos')} tirados das suas questões.</p>
      <input type="search" id="busca" placeholder="Buscar termo" class="busca">
      <ul class="gloss" id="gl">${gl.map(t => `<li data-t="${esc((t.pt + ' ' + t.en).toLowerCase())}"><b>${esc(t.pt)}</b><span>${esc(t.en)}</span></li>`).join('')}</ul>
      <button class="btn" id="cart" style="margin-top:12px">Treinar com cartões</button>` : '<p class="mut" style="margin:0">Os lotes novos trazem os termos em inglês de cada questão. Busque questões novas em Banco.</p>'}</div>`;
  view.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.go; let ids = grupos[k].map(q => q.id);
    if (k === 'vencidas') ids.sort((a, b2) => P.get(a).due - P.get(b2).due); else ids = embaralha(ids);
    ids = ids.slice(0, limite(ids.length));
    iniciaSessao('revisao', ids, { tit: { vencidas: 'Revisões vencidas', ultima: 'Erradas na última', marcadas: 'Marcadas', chutes: 'Confirmar chutes' }[k] });
  }));
  view.querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => { CFG.revF = b.dataset.f; salvaCfg(); telaRevisao(); }));
  view.querySelectorAll('[data-abre]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); abreQuestao(b.dataset.abre); }));
  const on = (s, fn) => { const e = view.querySelector(s); e && e.addEventListener('click', fn); };
  on('#ouvirc', () => tocaLista(lista.map(q => q.id), 'Caderno de erros em áudio'));
  on('#estc', () => iniciaSessao('revisao', embaralha(lista.map(q => q.id)).slice(0, limite(lista.length)), { tit: ROT[F] }));
  view.querySelectorAll('[data-rq]').forEach(b => b.addEventListener('click', () => { CFG.revQtd = b.dataset.rq; salvaCfg(); const y = window.scrollY; telaRevisao(); window.scrollTo(0, y); }));
  const rq = view.querySelector('#rqn');
  rq && rq.addEventListener('change', () => { const n = Math.max(1, Math.min(999, +rq.value || 0)); if (!+rq.value) return; CFG.revQtd = String(n); salvaCfg(); const y = window.scrollY; telaRevisao(); window.scrollTo(0, y); });
  on('#cart', () => cartoes(gl));
  const bu = view.querySelector('#busca');
  bu && bu.addEventListener('input', () => { const t = bu.value.toLowerCase().trim(); view.querySelectorAll('#gl li').forEach(li => { li.hidden = t && !li.dataset.t.includes(t); }); });
}

/* ---------- tela Estatísticas ---------- */
function telaStats() {
  cabecalho('Estatísticas');
  const aba = CFG.statsAba === 'c' ? 'c' : 'q';
  if (aba === 'c') telaStatsCartoes(); else telaStatsQ();
  view.insertAdjacentHTML('afterbegin', `<div class="seg"><button data-a="q" class="${aba === 'q' ? 'on' : ''}">Questões</button><button data-a="c" class="${aba === 'c' ? 'on' : ''}">Cartões</button></div>`);
  view.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => { CFG.statsAba = b.dataset.a; salvaCfg(); telaStats(); }));
}
function telaStatsQ() {
  cabecalho('Estatísticas');
  const at = ativas();
  const L = LOG.filter(l => Q.has(l.id));
  if (!L.length) { view.innerHTML = '<p class="vazio">Responda algumas questões para ver suas estatísticas aqui.</p>'; return; }
  const ok = L.filter(l => l.ok).length, err = L.length - ok, ms = L.reduce((s, l) => s + (l.ms || 0), 0);
  const vistas = at.filter(q => vista(q.id)).length, d = hoje();
  const agrupa = fn => {
    const g = {};
    L.forEach(l => { const q = Q.get(l.id); [].concat(fn(q, l)).forEach(k => { if (k === null || k === undefined || k === '') return; const o = g[k] || (g[k] = { n: 0, ok: 0, ms: 0 }); o.n++; o.ms += l.ms || 0; if (l.ok) o.ok++; }); });
    return g;
  };
  // sequência de dias e calendário
  const porDia = {}; L.forEach(l => { const k = diaDe(new Date(l.t)); porDia[k] = (porDia[k] || 0) + 1; });
  let seq = 0; for (let k = porDia[d] ? d : d - 1; porDia[k]; k--) seq++;
  const diasAtivos = Object.keys(porDia).length;
  const inicioCal = d - 83 - ((new Date(d * 864e5).getUTCDay() + 6) % 7);
  const maxDia = Math.max(1, ...Object.values(porDia));
  const cal = []; for (let k = inicioCal; k <= d; k++) { const n = porDia[k] || 0; cal.push(`<i class="h${n ? Math.min(4, Math.ceil(n / maxDia * 4)) : 0}" title="${n}"></i>`); }
  // matérias: acertos e erros
  const mat = Object.entries(agrupa(q => q.materia)).sort((a, b) => (b[1].n - b[1].ok) - (a[1].n - a[1].ok));
  // onde estão os pontos
  const acMat = agrupa(q => q.materia), totPeso = Object.values(PESOS_PROVA).reduce((s, v) => s + v, 0);
  let garantido = 0, cobertura = 0;
  const pontos = Object.entries(PESOS_PROVA).map(([m, w]) => {
    const peso = w / totPeso * 100, a = acMat[m], tem = at.some(q => q.materia === m);
    const ac = a && a.n ? a.ok / a.n : null;
    if (ac !== null) { garantido += peso * ac; cobertura += peso; }
    return { m, peso, ac, tem, jogo: peso * (ac === null ? 1 : 1 - ac) };
  }).sort((a, b) => b.jogo - a.jogo);
  // chute × certeza
  const mtz = { cOk: 0, cErr: 0, kOk: 0, kErr: 0 }; L.forEach(l => { if (l.c) l.ok ? mtz.kOk++ : mtz.kErr++; else l.ok ? mtz.cOk++ : mtz.cErr++; });
  // pegadinhas
  const peg = Object.entries(agrupa(q => pegsDe(q))).filter(([, v]) => v.n >= 1).sort((a, b) => pct(a[1].ok, a[1].n) - pct(b[1].ok, b[1].n));
  // turnos do dia
  const TURNOS = ['Madrugada (0–6h)', 'Manhã (6–12h)', 'Tarde (12–18h)', 'Noite (18–24h)'];
  const tur = agrupa((q, l) => TURNOS[Math.floor(new Date(l.t).getHours() / 6)]);
  const formato = agrupa(q => TIPOS[q.tipo] || q.tipo), nivel = agrupa(q => 'Nível ' + (q.nivel || 1));
  const tOk = L.filter(l => l.ok), tErr = L.filter(l => !l.ok);
  const media = a => a.length ? mmss(a.reduce((s, l) => s + (l.ms || 0), 0) / a.length) : '–';
  // semanas
  const sem = []; for (let k = 7; k >= 0; k--) { const ini = d - 7 * k - 6, fim = d - 7 * k; const l = L.filter(x => { const dd = diaDe(new Date(x.t)); return dd >= ini && dd <= fim; }); sem.push({ n: l.length, ok: l.filter(x => x.ok).length, rot: k === 0 ? 'esta' : '-' + k }); }
  const maxN = Math.max(1, ...sem.map(s => s.n));
  const cx = [0, 0, 0, 0, 0, 0]; at.forEach(q => { const p = P.get(q.id); cx[p && p.n ? p.box : 0]++; });
  const barra2 = (rot, v) => { const e = v.n - v.ok; return `<div class="bar"><span>${esc(rot)}</span><span class="v"><b class="okc">✓ ${v.ok}</b> · <b class="noc">✗ ${e}</b> · ${pct(v.ok, v.n)}%</span><div class="tr dupla"><i class="hi" style="width:${pct(v.ok, v.n)}%"></i><i class="lo" style="width:${100 - pct(v.ok, v.n)}%"></i></div></div>`; };
  const nota = cobertura ? Math.round(garantido / cobertura * 100) : 0;
  view.innerHTML = `<div class="card resumo"><div class="donut" style="--p:${pct(ok, L.length)}"><b>${pct(ok, L.length)}%</b><span>acerto</span></div>
      <div class="rl"><p><b class="okc">${ok}</b> acertos</p><p><b class="noc">${err}</b> erros</p><p><b>${L.length}</b> respostas</p><p class="mut">${vistas} de ${at.length} questões vistas</p></div></div>
    <div class="kpis"><div class="kpi"><b>${seq} ${seq === 1 ? 'dia' : 'dias'}</b><span>sequência atual</span></div><div class="kpi"><b>${mmss(ms)}</b><span>tempo total estudando</span></div>
      <div class="kpi"><b>${media(tOk)}</b><span>tempo médio nos acertos</span></div><div class="kpi"><b>${media(tErr)}</b><span>tempo médio nos erros</span></div></div>
    <div class="card"><h3>Acertos e erros por matéria</h3><div class="bars">${mat.map(([k, v]) => barra2(k, v)).join('')}</div></div>
    <div class="card"><h3>Onde estão os pontos</h3><p class="mut" style="margin:0 0 10px;font-size:14px">Peso aproximado de cada matéria na prova (PSCPP 2012) cruzado com o seu acerto. "Em jogo" é o que você ainda perde nela.</p>
      <div class="pts-top"><div><b>${cobertura ? nota + '%' : '–'}</b><span>nota estimada nas matérias que você já estudou</span></div><div><b>${Math.round(cobertura)}%</b><span>do peso da prova já tem questões respondidas</span></div></div>
      <div class="bars">${pontos.map(p => `<div class="bar"><span>${esc(p.m)} <small class="mut">· peso ${Math.round(p.peso)}%</small></span><span class="v">${p.ac === null ? (p.tem ? 'sem respostas' : 'sem questões') : Math.round(p.ac * 100) + '% de acerto'} · <b>${fmtPt(p.jogo)} em jogo</b></span><div class="tr"><i class="${p.ac === null ? 'vz' : p.ac < .5 ? 'lo' : p.ac < .7 ? 'mid' : 'hi'}" style="width:${Math.min(100, p.jogo / Math.max(...pontos.map(x => x.jogo)) * 100)}%"></i></div></div>`).join('')}</div>
      <p class="mut" style="margin:10px 0 0;font-size:14px">Estude primeiro a do topo: é onde há mais pontos a ganhar.</p></div>
    <div class="card"><h3>Certeza × chute</h3><div class="mtz"><span></span><b>Acertou</b><b>Errou</b>
      <b>Com certeza</b><div class="c-ok">${mtz.cOk}</div><div class="c-no">${mtz.cErr}<small>conceito errado</small></div>
      <b>No chute</b><div class="c-md">${mtz.kOk}<small>sorte</small></div><div class="c-nr">${mtz.kErr}</div></div>
      <p class="mut" style="margin:10px 0 0;font-size:14px">${mtz.cErr ? `As ${mtz.cErr} que você errou com certeza são as mais perigosas: indicam algo aprendido errado.` : 'Marque "Estou chutando" antes de responder quando não tiver certeza.'}${mtz.kOk ? ` ${mtz.kOk} acerto(s) vieram de chute.` : ''}</p></div>
    ${peg.length ? `<div class="card"><h3>Raio-X das pegadinhas</h3><p class="mut" style="margin:0 0 10px;font-size:14px">Acerto por tipo de armadilha, do que mais te pega ao que menos pega.</p><div class="bars">${peg.map(([k, v]) => barra(k, v.ok, v.n)).join('')}</div>
      <button class="btn" id="treinapeg" style="margin-top:12px">Treinar: ${esc(peg[0][0])}</button></div>` : ''}
    <div class="card"><h3>Calendário (12 semanas)</h3><div class="heat">${cal.join('')}</div><p class="mut" style="margin:8px 0 0;font-size:14px">${diasAtivos} ${diasAtivos === 1 ? 'dia' : 'dias'} com estudo. Mais escuro = mais questões no dia.</p></div>
    <div class="card"><h3>Evolução semanal</h3><p class="mut" style="margin:0;font-size:14px">% de acerto (altura = quantidade respondida)</p>
      <div class="cols">${sem.map(s => `<div><b>${s.n ? pct(s.ok, s.n) + '%' : ''}</b><i class="${s.n ? '' : 'vz'}" style="height:${Math.max(2, s.n / maxN * 100)}px"></i><span>${s.rot}</span></div>`).join('')}</div></div>
    <div class="card"><h3>Quando você rende mais</h3><div class="bars">${TURNOS.filter(t => tur[t]).map(t => barra(t, tur[t].ok, tur[t].n)).join('')}</div></div>
    <div class="card"><h3>Por formato da questão</h3><div class="bars">${Object.entries(formato).map(([k, v]) => barra(k, v.ok, v.n)).join('')}</div></div>
    <div class="card"><h3>Por nível</h3><div class="bars">${Object.entries(nivel).sort().map(([k, v]) => barra(k, v.ok, v.n)).join('')}</div></div>
    <div class="card"><h3>Por tópico <span class="mut" style="font-weight:500;font-size:14px">(do mais fraco ao mais forte)</span></h3><div class="bars">${Object.entries(agrupa(q => q.fonte + ' · ' + q.topico)).sort((a, b) => pct(a[1].ok, a[1].n) - pct(b[1].ok, b[1].n)).slice(0, 15).map(([k, v]) => barra(k, v.ok, v.n)).join('')}</div></div>
    <div class="card"><h3>Revisão espaçada</h3><div class="caixas">${cx.map((n, i) => `<div><b>${n}</b><span>${i ? 'caixa ' + i : 'novas'}</span></div>`).join('')}</div>
      <p class="mut" style="margin:10px 0 0;font-size:14px">Caixas 1 a 5 voltam em 1, 3, 7, 15 e 30 dias. Errou, volta para a caixa 1. Acertou no chute, não sobe.</p></div>
    ${SIMS.length ? `<div class="card"><h3>Simulados</h3><div class="bars">${SIMS.slice().reverse().map(s => (s.ptsTot ? barra(dataBR(s.t) + ' · ' + s.n + ' q', s.pts, s.ptsTot, ' pt · ' + mmss(s.tempo)) : barra(dataBR(s.t) + ' · ' + s.n + ' q', s.ok, s.n, ' · ' + mmss(s.tempo)))).join('')}</div></div>` : ''}`;
  const t = view.querySelector('#treinapeg');
  t && t.addEventListener('click', () => { const alvo = peg[0][0]; iniciaSessao('estudo', embaralha(at.filter(q => pegsDe(q).includes(alvo)).map(q => q.id)), { tit: 'Pegadinha: ' + alvo }); });
}

/* ---------- atualizar o app na hora ---------- */
async function atualizaApp(botao) {
  const volta = t => { if (botao) { botao.disabled = false; botao.textContent = t || 'Atualizar o app'; } };
  if (botao) { botao.disabled = true; botao.textContent = 'Procurando versão nova…'; }
  let remota = null;
  try {
    const t = await (await fetch('sw.js?t=' + Date.now(), { cache: 'no-store' })).text();
    const m = /bp-([\d.]+)/.exec(t); remota = m && m[1];
  } catch (e) { toast('Sem internet agora. Tente de novo com conexão.'); volta(); return; }
  if (!remota) { toast('Não consegui ver a versão publicada.'); volta(); return; }
  if (remota === VERSAO) { toast('Você já está na versão mais nova (' + VERSAO + ').'); volta(); return; }
  if (botao) botao.textContent = 'Baixando a versão ' + remota + '…';
  await salvaSes();
  const recarrega = async () => {
    try { for (const k of await caches.keys()) if (k.startsWith('bp-')) await caches.delete(k); } catch (e) { /* segue */ }
    location.reload();
  };
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return recarrega();
    await reg.update();
    const novo = reg.installing || reg.waiting;
    if (!novo) return recarrega();
    const pronto = await new Promise(ok => {
      const fim = setTimeout(() => ok(false), 20000);
      if (novo.state === 'activated') { clearTimeout(fim); ok(true); }
      novo.addEventListener('statechange', () => { if (novo.state === 'activated') { clearTimeout(fim); ok(true); } if (novo.state === 'redundant') { clearTimeout(fim); ok(false); } });
    });
    if (pronto) location.reload(); else recarrega();
  } catch (e) { recarrega(); }
}

/* ---------- tela Banco (importar, exportar, ajustes) ---------- */
function telaBanco() {
  cabecalho('Banco');
  const at = ativas(), fontes = {};
  at.forEach(q => { const k = q.materia + ' · ' + q.fonte; fontes[k] = (fontes[k] || 0) + 1; });
  const inat = Q.size - at.length;
  view.innerHTML = `<div class="card"><h3>Questões</h3>
      ${Object.keys(fontes).length ? `<div class="bars" style="margin-bottom:12px">${Object.entries(fontes).sort().map(([k, n]) => `<div class="bar"><span>${esc(k)}</span><span class="v">${n}</span></div>`).join('')}</div>` : '<p class="mut">Nenhuma questão ainda.</p>'}
      ${inat ? `<p class="mut" style="font-size:14px">${plural(inat, 'questão desativada', 'questões desativadas')} (fora dos estudos, histórico mantido).</p>` : ''}
      <div class="stack">${REMOTO_OK ? '<button class="btn" id="busq">Buscar questões novas</button>' : ''}<button class="btn ${REMOTO_OK ? 'sec' : ''}" id="impq">Importar questões ou cartões (.json ou Anki)</button><button class="btn sec" id="indice" ${Q.size ? '' : 'disabled'}>Exportar índice para o Claude</button></div></div>
    ${C.size ? `<div class="card"><h3>Cartões por matéria</h3><div class="bars">${grupos().map(g => `<div class="bar"><span>${esc(g.mat)} · ${plural(g.conts.length, 'conteúdo', 'conteúdos')}</span><span class="v">${g.total}</span></div>`).join('')}</div></div>` : ''}
    <div class="card"><h3>Progresso entre aparelhos</h3><p class="mut" style="margin:0 0 12px;font-size:15px">Exporte para a pasta do Drive e importe no outro aparelho. Em conflito, vale o registro mais recente de cada questão.</p>
      <div class="row"><button class="btn sec" id="expp">Exportar</button><button class="btn sec" id="impp">Importar</button></div></div>
    <div class="card"><h3>Contestações</h3><p class="mut" style="margin:0 0 12px;font-size:15px">${CONT.length ? plural(CONT.length, 'contestação salva', 'contestações salvas') + '. Exporte e mande para o Claude corrigir as questões.' : 'Nenhuma contestação. Use o botão Contestar depois de responder uma questão.'}</p>
      ${CONT.length ? '<div class="row"><button class="btn sec" id="expc">Exportar</button><button class="btn sec" id="limc">Limpar</button></div>' : ''}</div>
    <div class="card"><h3>Aplicativo</h3><p class="mut" style="margin:0 0 12px;font-size:15px">Versão instalada: <b>${VERSAO}</b>. Toque para baixar a versão mais nova (precisa de internet). Suas questões e seu progresso não mudam.</p>
      <button class="btn" id="atualiza">Atualizar o app</button></div>
    <div class="card"><h3>Prova e escala</h3>
      <label class="f"><span>Data da prova</span><input type="date" id="prova" value="${esc(CFG.prova || '')}"></label>
      <label class="f"><span>Próximo desembarque (fim do embarque atual ou do próximo)</span><input type="date" id="desemb" value="${esc(CFG.desemb || '')}"></label>
      <div class="grid2"><label class="f"><span>Dias a bordo</span><input type="number" id="escEmb" min="1" max="120" value="${CFG.escEmb}" inputmode="numeric"></label>
      <label class="f"><span>Dias de folga</span><input type="number" id="escFolga" min="1" max="120" value="${CFG.escFolga}" inputmode="numeric"></label>
      <label class="f"><span>Novas/dia a bordo</span><input type="number" id="metaBordo" min="0" max="1000" value="${CFG.metaBordo ?? ''}" placeholder="${CFG.metaNovas}" inputmode="numeric"></label>
      <label class="f"><span>Novas/dia de folga</span><input type="number" id="metaFolga" min="0" max="1000" value="${CFG.metaFolga ?? ''}" placeholder="${CFG.metaNovas}" inputmode="numeric"></label></div>
      <p class="mut" style="margin:0;font-size:14px">Com a escala preenchida, a tela Hoje mostra se você está a bordo ou de folga e usa a meta certa de cada fase.</p></div>
    <div class="card"><h3>Ajustes</h3>
      <label class="f"><span>Tema</span><select id="tema">${[['auto', 'Automático (segue o iPhone)'], ['light', 'Claro'], ['dark', 'Escuro'], ['red', 'Noturno vermelho (passadiço)']].map(([k, v]) => `<option value="${k}" ${CFG.tema === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="f"><span>Meta de questões novas por dia (sem escala)</span><input type="number" id="meta" min="0" max="1000" value="${CFG.metaNovas}" inputmode="numeric"></label>
      <label class="f"><span>Meta de cartões novos por dia</span><input type="number" id="metac" min="0" max="1000" value="${+CFG.metaCartoes || 0}" inputmode="numeric"></label>
      <label class="f" style="margin:0"><span>Velocidade da voz (Ouvir)</span><select id="vel">${[[0.8, 'Devagar'], [1, 'Normal'], [1.2, 'Rápida'], [1.4, 'Bem rápida']].map(([k, v]) => `<option value="${k}" ${+CFG.velFala === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
    <div class="card"><h3>Zona de perigo</h3><p class="mut" style="margin:0 0 12px;font-size:15px">Apaga questões, cartões, progresso e histórico deste aparelho. Exporte o progresso antes.</p><button class="btn perigo" id="zera">Apagar tudo deste aparelho</button></div>
    <p class="mut" style="text-align:center;font-size:13px">Banco Prático ${VERSAO} · dados salvos só neste aparelho</p>`;
  const on = (s, f) => { const e = view.querySelector(s); e && e.addEventListener('click', f); };
  on('#impq', () => $('#fq').click());
  on('#busq', () => buscaNovas(false));
  on('#atualiza', e => atualizaApp(e.currentTarget));
  ['prova', 'desemb'].forEach(k => view.querySelector('#' + k).addEventListener('change', e => { CFG[k] = e.target.value; salvaCfg(); toast('Salvo.'); }));
  ['escEmb', 'escFolga'].forEach(k => view.querySelector('#' + k).addEventListener('change', e => { CFG[k] = Math.max(1, +e.target.value || 28); salvaCfg(); toast('Salvo.'); }));
  ['metaBordo', 'metaFolga'].forEach(k => view.querySelector('#' + k).addEventListener('change', e => { CFG[k] = e.target.value === '' ? null : Math.max(0, +e.target.value || 0); salvaCfg(); toast('Salvo.'); }));
  view.querySelector('#vel').addEventListener('change', e => { CFG.velFala = +e.target.value; salvaCfg(); if (podeFalar) fala(['Velocidade da voz ajustada.']); });
  on('#impp', () => $('#fp').click());
  on('#indice', exportaIndice);
  on('#expp', exportaProgresso);
  on('#expc', exportaContestacoes);
  on('#limc', () => confirma('Limpar contestações?', 'Faça isso depois de mandar o arquivo para o Claude.', 'Limpar', async () => { CONT = []; await metaGrava('cont', CONT); telaBanco(); }, true));
  on('#zera', () => confirma('Apagar tudo?', 'Questões, cartões, progresso, simulados e contestações deste aparelho serão apagados. Não dá para desfazer.', 'Apagar tudo', async () => {
    for (const s of ['q', 'p', 'log', 'meta', 'c', 'cp', 'clog']) await limpa(s);
    C.clear(); CP.clear(); CLOG = []; CSES = null;
    Q.clear(); P.clear(); LOG = []; CONT = []; SIMS = []; SES = null; CFG = Object.assign({}, CFG_PADRAO); aplicaTema(); toast('Tudo apagado.'); vai('hoje');
  }, true));
  view.querySelector('#tema').addEventListener('change', e => { CFG.tema = e.target.value; salvaCfg(); aplicaTema(); });
  view.querySelector('#meta').addEventListener('change', e => { CFG.metaNovas = Math.max(0, +e.target.value || 0); salvaCfg(); toast('Meta atualizada.'); });
  view.querySelector('#metac').addEventListener('change', e => { CFG.metaCartoes = Math.max(0, +e.target.value || 0); salvaCfg(); toast('Meta atualizada.'); });
}

/* ---------- importação de questões ---------- */
function limpaSVG(s) {
  if (!s || typeof s !== 'string') return '';
  try {
    const d = new DOMParser().parseFromString(s, 'image/svg+xml'), svg = d.documentElement;
    if (!svg || svg.nodeName.toLowerCase() !== 'svg' || d.getElementsByTagName('parsererror').length) return '';
    svg.querySelectorAll('script,foreignObject,iframe,image,use[href^="http"]').forEach(n => n.remove());
    [svg, ...svg.querySelectorAll('*')].forEach(n => [...n.attributes].forEach(a => {
      if (/^on/i.test(a.name) || /javascript:/i.test(a.value) || (/href$/i.test(a.name) && !/^#/.test(a.value))) n.removeAttribute(a.name);
    }));
    svg.removeAttribute('width'); svg.removeAttribute('height'); svg.setAttribute('role', 'img');
    if (!svg.getAttribute('xmlns')) svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    return new XMLSerializer().serializeToString(svg);
  } catch (e) { return ''; }
}
function valida(q) {
  if (!q || typeof q !== 'object') return 'item inválido';
  if (!q.id || typeof q.id !== 'string') return 'sem id';
  if (!q.enunciado) return 'sem enunciado';
  if (!Array.isArray(q.alternativas) || q.alternativas.length < 4 || q.alternativas.length > 5) return 'precisa de 4 ou 5 alternativas';
  if (!Number.isInteger(q.correta) || q.correta < 0 || q.correta >= q.alternativas.length) return 'correta fora do intervalo';
  if (q.motivos && (!Array.isArray(q.motivos) || q.motivos.length !== q.alternativas.length)) return 'motivos deve ter um item por alternativa';
  if (q.peso !== undefined && !(+q.peso > 0 && +q.peso <= 10)) return 'peso inválido';
  if (q.tipo && !TIPOS[q.tipo]) return 'tipo desconhecido';
  if ((q.tipo === 'vf' || q.tipo === 'quais') && (!Array.isArray(q.afirmacoes) || q.afirmacoes.length < 2)) return 'faltam afirmações';
  return '';
}
// baralhos do Anki (.apkg/.colpkg): o leitor e as bibliotecas só são baixados na primeira vez
async function ehAnki(f) {
  if (/\.(apkg|colpkg)$/i.test(f.name)) return true;
  try { const b = new Uint8Array(await f.slice(0, 2).arrayBuffer()); return b[0] === 0x50 && b[1] === 0x4b; } catch (e) { return false; }
}
let ANKI_OK = null;
function carregaAnki() {
  if (window.lerApkg) return Promise.resolve();
  const js = src => new Promise((ok, falha) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => falha(new Error('não consegui carregar o leitor do Anki; abra o app uma vez com internet')); document.head.appendChild(s); });
  ANKI_OK = ANKI_OK || Promise.all(['vendor/anki/fflate.js', 'vendor/anki/fzstd.js', 'vendor/anki/sql-wasm.js'].map(js)).then(() => js('anki.js')).catch(e => { ANKI_OK = null; throw e; });
  return ANKI_OK;
}
async function importaQuestoes(files) {
  let novas = 0, atual = 0, desat = 0, cNov = 0, cAt = 0, cPul = 0; const erros = [], avisos = [], loteC = [], novosC = [];
  let ord = Math.max(0, ...[...Q.values()].map(q => q.ord || 0));
  const lote = [];
  for (const f of files) {
    let dados;
    if (await ehAnki(f)) {
      try {
        await carregaAnki();
        const r = await lerApkg(f, m => toast(m));
        r.avisos.forEach(a => avisos.push(`${f.name}: ${a}`));
        if (!r.cartoes.length) { erros.push(`${f.name}: nenhum cartão pôde ser lido`); continue; }
        dados = { tipo: 'cartoes-banco-pratico', baralho: r.baralho, fonte: 'Anki', cartoes: r.cartoes };
      } catch (e) { erros.push(`${f.name}: ${e && e.message || e}`); continue; }
    } else
    try { dados = JSON.parse(await f.text()); } catch (e) { erros.push(`${f.name}: não é um JSON válido nem um baralho do Anki (.apkg)`); continue; }
    if (dados && dados.tipo === 'progresso-banco-pratico') { erros.push(`${f.name}: é um arquivo de progresso; use Importar em "Progresso entre aparelhos"`); continue; }
    const lista = Array.isArray(dados) ? dados : (dados && Array.isArray(dados.questoes) ? dados.questoes : null);
    const cart = dados && !Array.isArray(dados) && Array.isArray(dados.cartoes) ? dados.cartoes : null;
    if (!lista && !cart) { erros.push(`${f.name}: não encontrei a lista "questoes" nem "cartoes"`); continue; }
    if (cart) { const r = importaCartoes(cart, dados, f.name, erros, loteC, novosC); cNov += r.novos; cAt += r.atual; cPul += r.pul; }
    for (const raw of lista || []) {
      const e = valida(raw); if (e) { erros.push(`${raw && raw.id ? raw.id : f.name}: ${e}`); continue; }
      const velho = Q.get(raw.id);
      const q = {
        id: raw.id.trim(), materia: raw.materia || 'Sem matéria', fonte: raw.fonte || 'Sem fonte', topico: raw.topico || 'Geral',
        nivel: [1, 2, 3].includes(+raw.nivel) ? +raw.nivel : 1, tipo: raw.tipo || 'direta', enunciado: String(raw.enunciado),
        afirmacoes: Array.isArray(raw.afirmacoes) && raw.afirmacoes.length ? raw.afirmacoes.map(a => ({ texto: String(a.texto || ''), certa: !!a.certa, porque: a.porque ? String(a.porque) : '' })) : null,
        alternativas: raw.alternativas.map(String), correta: raw.correta, explicacao: raw.explicacao ? String(raw.explicacao) : '',
        motivos: Array.isArray(raw.motivos) ? raw.motivos.map(m => String(m || '')) : null, peso: raw.peso !== undefined ? +raw.peso : null,
        resumo: raw.resumo ? String(raw.resumo) : '', figura: limpaSVG(raw.figura), figura_explicacao: limpaSVG(raw.figura_explicacao), ativa: raw.ativa !== false,
        termos: Array.isArray(raw.termos) ? raw.termos.filter(t => t && t.pt && t.en).map(t => ({ pt: String(t.pt), en: String(t.en) })) : null,
        ord: velho ? velho.ord : ++ord, arquivo: f.name, imp: Date.now()
      };
      if (velho) atual++; else novas++;
      if (!q.ativa) desat++;
      Q.set(q.id, q); lote.push(q);
    }
  }
  if (lote.length) { await gravaVarios('q', lote); PEGC.clear(); }
  if (novosC.length) await classificaNovos(novosC);
  if (loteC.length) { await gravaVarios('c', loteC); await salvaCfg(); }
  const msg = lote.length || !loteC.length ? [`${plural(novas, 'questão nova', 'questões novas')}`, `${plural(atual, 'atualizada', 'atualizadas')}`] : [];
  if (loteC.length) msg.push(plural(cNov, 'cartão novo', 'cartões novos'), plural(cAt, 'cartão atualizado', 'cartões atualizados'));
  if (cPul) msg.push(cPul === 1 ? '1 cartão que você excluiu não voltou' : cPul + ' cartões que você excluiu não voltaram');
  if (desat) msg.push(`${plural(desat, 'desativada', 'desativadas')}`);
  folha(`<h2>Importação concluída</h2><p style="font-size:18px">${msg.join(' · ')}</p>
    ${erros.length ? `<div class="card"><h3>${plural(erros.length, 'problema', 'problemas')}</h3><p class="mut" style="font-size:14px;margin:0">${erros.slice(0, 30).map(esc).join('<br>')}${erros.length > 30 ? '<br>…' : ''}</p></div>` : ''}
    ${avisos.length ? `<div class="card"><h3>Do Anki</h3><p class="mut" style="font-size:14px;margin:0">${avisos.slice(0, 30).map(esc).join('<br>')}</p></div>` : ''}
    <div class="stack">${loteC.length ? '<button class="btn" id="jogar">Estudar os cartões agora</button>' : ''}<button class="btn ${loteC.length ? 'sec' : ''}" id="ok">OK</button></div>`, el => {
    el.querySelector('#ok').onclick = () => { fechaFolha(); vai(loteC.length && !lote.length ? 'cartoes' : VIEW === 'sessao' || VIEW === 'csessao' ? 'hoje' : VIEW); };
    const j = el.querySelector('#jogar'); if (j) j.onclick = () => { fechaFolha(); const f = cFila(c => loteC.some(x => x.id === c.id)); const ids = [...f.rev, ...f.novos].map(c => c.id); ids.length ? iniciaCartoes(ids, 'Cartões novos') : vai('cartoes'); };
  });
}
$('#fq').addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) importaQuestoes(f); });

/* ---------- exportações ---------- */
async function entregaArquivo(nome, conteudo, mime) {
  const blob = new Blob([conteudo], { type: mime });
  const file = new File([blob], nome, { type: mime });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: nome }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
function exportaIndice() {
  const lin = [...Q.values()].sort((a, b) => a.id.localeCompare(b.id, 'pt-BR', { numeric: true }))
    .map(q => `${q.id} | ${q.fonte} | ${q.topico} | N${q.nivel} | ${q.tipo}${q.ativa === false ? ' | DESATIVADA' : ''} | ${(q.resumo || q.enunciado).replace(/\s+/g, ' ').slice(0, 110)}`);
  const cab = `# Índice do Banco Prático — ${carimbo()} — ${Q.size} questões\n# id | fonte | tópico | nível | formato | ponto cobrado\n`;
  entregaArquivo(`indice_banco_${carimbo()}.txt`, cab + lin.join('\n') + '\n', 'text/plain');
}
function exportaProgresso() {
  const dados = { tipo: 'progresso-banco-pratico', versao: 1, exportado: new Date().toISOString(), progresso: [...P.values()], log: LOG, contestacoes: CONT, simulados: SIMS, marcadas: [...MARC], cartoes: [...CP.values()], cartoesLog: CLOG,
    materias: minhasMats(), cartoesCat: [...C.values()].filter(c => c.catU).map(c => ({ id: c.id, m: c.materia, ct: c.conteudo, u: c.catU })) };
  entregaArquivo(`progresso_banco_${carimbo()}.json`, JSON.stringify(dados), 'application/json');
}
function exportaContestacoes() {
  const itens = CONT.map(c => { const q = Q.get(c.id); return { id: c.id, data: new Date(c.t).toISOString(), motivo: c.texto, questao: q ? { enunciado: q.enunciado, afirmacoes: q.afirmacoes, alternativas: q.alternativas, correta: q.correta, explicacao: q.explicacao, arquivo: q.arquivo } : null }; });
  entregaArquivo(`contestacoes_${carimbo()}.json`, JSON.stringify({ tipo: 'contestacoes-banco-pratico', itens }, null, 2), 'application/json');
}
async function importaProgresso(file) {
  let d; try { d = JSON.parse(await file.text()); } catch (e) { toast('Arquivo inválido.'); return; }
  if (!d || d.tipo !== 'progresso-banco-pratico') { toast('Este não é um arquivo de progresso do Banco Prático.'); return; }
  let np = 0; const lp = [];
  (d.progresso || []).forEach(p => { if (!p || !p.id) return; const l = P.get(p.id); if (!l || (p.upd || 0) > (l.upd || 0)) { P.set(p.id, p); lp.push(p); np++; } });
  if (lp.length) await gravaVarios('p', lp);
  const chaves = new Set(LOG.map(l => l.t + '|' + l.id)), novos = (d.log || []).filter(l => l && l.id && !chaves.has(l.t + '|' + l.id));
  if (novos.length) { await gravaVarios('log', novos); LOG = LOG.concat(novos).sort((a, b) => a.t - b.t); }
  const cc = new Set(CONT.map(c => c.t + '|' + c.id)); (d.contestacoes || []).forEach(c => { if (c && !cc.has(c.t + '|' + c.id)) CONT.push(c); }); await metaGrava('cont', CONT);
  (d.marcadas || []).forEach(id => MARC.add(id)); await salvaMarc();
  const lc = []; (d.cartoes || []).forEach(p => { if (!p || !p.id) return; const l = CP.get(p.id); if (!l || (p.upd || 0) > (l.upd || 0)) { CP.set(p.id, p); lc.push(p); } });
  if (lc.length) await gravaVarios('cp', lc);
  const ck = new Set(CLOG.map(l => l.t + '|' + l.id)), cn = (d.cartoesLog || []).filter(l => l && l.id && !ck.has(l.t + '|' + l.id));
  if (cn.length) { await gravaVarios('clog', cn); CLOG = CLOG.concat(cn).sort((a, b) => a.t - b.t); }
  // classificação dos cartões: vale a mudança mais recente; a de cartões que ainda não estão aqui fica guardada para quando chegarem
  const cats = [], pend = Object.assign({}, CFG.cCatP);
  (d.cartoesCat || []).forEach(x => {
    if (!x || !x.id || !x.m || !x.ct) return; const c = C.get(x.id);
    if (c) { if ((x.u || 0) > (c.catU || 0)) { c.materia = x.m; c.conteudo = x.ct; c.catU = x.u; cats.push(c); } }
    else if (!pend[x.id] || (x.u || 0) > pend[x.id].u) pend[x.id] = { m: x.m, ct: x.ct, u: x.u || 0 };
  });
  if (cats.length) await gravaVarios('c', cats);
  if (Array.isArray(d.materias)) CFG.cMats = [...new Set([...minhasMats(), ...d.materias.map(String)])];
  CFG.cCatP = pend; await salvaCfg();
  const sc = new Set(SIMS.map(s => s.t)); (d.simulados || []).forEach(s => { if (s && !sc.has(s.t)) SIMS.push(s); }); SIMS.sort((a, b) => a.t - b.t); await metaGrava('sims', SIMS);
  folha(`<h2>Progresso importado</h2><p>${plural(np, 'questão atualizada', 'questões atualizadas')} · ${plural(novos.length, 'resposta nova no histórico', 'respostas novas no histórico')}${lc.length ? ' · ' + plural(lc.length, 'cartão atualizado', 'cartões atualizados') : ''}${cats.length ? ' · ' + plural(cats.length, 'cartão mudou de categoria', 'cartões mudaram de categoria') : ''}.</p><button class="btn" id="ok">OK</button>`,
    el => el.querySelector('#ok').onclick = () => { fechaFolha(); vai(VIEW === 'sessao' ? 'hoje' : VIEW); });
}
$('#fp').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) importaProgresso(f); });

/* ---------- cartões (flashcards com revisão espaçada própria) ---------- */
const C = new Map();     // id -> cartão
const CP = new Map();    // id -> progresso do cartão
let CLOG = [];           // [{t,id,n,ms}]  n: 0 errei · 1 difícil · 2 bom · 3 fácil
let CSES = null;         // sessão de cartões em andamento
// dois tipos de cartão: Inglês (tradução PT ↔ EN) e Conteúdo (regras, definições, situações — com ou sem imagem)
const TIPOS_C = { ingles: 'Inglês (tradução)', conteudo: 'Conteúdo' };
const cTipoDe = c => /^(termo|ingles|traducao)$/.test(c.tipo) ? 'ingles' : 'conteudo';
// categorias dos cartões: Matéria → Conteúdo. O arquivo sugere; você confirma na importação e pode mudar depois.
const MAT_FONTE = [[/crenshaw|shiphandling|manobra|rebocad|arquitetura naval/i, 'Manobra'], [/ripeam|colreg|regulamento/i, 'Regulamentos'], [/arte naval/i, 'Arte Naval'],
  [/valgas|meteorolog|oceanogra/i, 'Meteorologia e Oceanografia'], [/miguens|navega[çc][ãa]o|balizamento|iala|farol|cartas? n[áa]utica/i, 'Navegação'], [/normam|lesta|rlesta|legisla|\blei\b|decreto/i, 'Legislação']];
const adivinhaMat = s => { for (const [re, m] of MAT_FONTE) if (re.test(s)) return m; return ''; };
const cMat = c => c.materia || 'Sem matéria';
const cCont = c => c.conteudo || c.baralho || 'Geral';
const cKey = c => cMat(c) + ' › ' + cCont(c);
const minhasMats = () => Array.isArray(CFG.cMats) ? CFG.cMats : Object.keys(PESOS_PROVA);
const ordMat = (a, b) => { const k = minhasMats(), ia = k.indexOf(a), ib = k.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b, 'pt-BR'); };
const ordTxt = (a, b) => a.localeCompare(b, 'pt-BR', { numeric: true });
const materiasC = () => [...new Set([...minhasMats(), ...[...C.values()].map(cMat)])].filter(m => m !== 'Sem matéria').sort(ordMat);
const salvaMats = l => { CFG.cMats = [...new Set(l.map(x => String(x).trim()).filter(Boolean))]; return salvaCfg(); };
const mesmoNome = (a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }) === 0;
// renomeia (ou junta, se o nome já existir) uma matéria: cartões, lista e filtros
async function renomeiaMat(velho, novo) {
  const ja = materiasC().find(m => mesmoNome(m, novo) && m !== velho); if (ja) novo = ja;
  const lote = [...C.values()].filter(c => cMat(c) === velho), u = Date.now();
  lote.forEach(c => { c.materia = novo; c.conteudo = cCont(c); c.catU = u; });
  if (lote.length) await gravaVarios('c', lote);
  const l = materiasC().slice(), i = l.indexOf(velho);
  if (i >= 0) { if (ja) l.splice(i, 1); else l[i] = novo; } else if (!l.includes(novo)) l.push(novo);
  CFG.tlMs = (CFG.tlMs || []).map(m => m === velho ? novo : m); CFG.tlCs = [];
  if (CFG.cMat === velho) CFG.cMat = novo;
  if (CSES) await salvaCSes();
  await salvaMats(l);
  return { n: lote.length, juntou: !!ja, nome: novo };
}
// folha para digitar um nome de matéria; devolve o nome ou null
function pedeNomeMat(tit, sub, atual, botao) {
  return new Promise(fim => {
    let feito = false; const sai = v => { if (feito) return; feito = true; fechaFolha(); fim(v); };
    folha(`<h2>${esc(tit)}</h2>${sub ? `<p class="mut" style="margin-top:-4px">${sub}</p>` : ''}<input type="text" class="tin" id="nm" maxlength="60" placeholder="Ex.: Arte Naval, Miguens, Inglês técnico" autocomplete="off">
      <div class="stack" style="margin-top:14px"><button class="btn" id="ns">${esc(botao)}</button><button class="btn sec" id="nc">Cancelar</button></div>`, el => {
      const i = el.querySelector('#nm'); i.value = atual || ''; i.focus();
      const ok = () => { const v = i.value.trim().replace(/\s+/g, ' '); if (!v) { toast('Escreva o nome da matéria.'); return; } if (v === 'Sem matéria') { toast('Escolha outro nome.'); return; } sai(v); };
      el.querySelector('#ns').onclick = ok; i.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
      el.querySelector('#nc').onclick = () => sai(null);
      $('#sheet').onclick = e => { if (e.target === $('#sheet')) sai(null); };
    });
  });
}
const conteudosDe = (m, fora) => [...new Set([...C.values()].filter(c => cMat(c) === m && !(fora && fora.has(c.id))).map(cCont))].sort(ordTxt);
// seletor de Matéria + Conteúdo; devolve {mat, cont} ou null (cancelado). o.fora = o que vale se tocar fora da folha
function escolheCat(o) {
  return new Promise(fim => {
    let mat = o.mat || '', cont = null, feito = false;   // cont: nome de um conteúdo que já existe, ou null = novo
    const sai = v => { if (feito) return; feito = true; fechaFolha(); fim(v); };
    folha(`<h2>${esc(o.tit)}</h2>${o.sub ? `<p class="mut" style="margin-top:-4px">${o.sub}</p>` : ''}
      <p class="rot">Matéria</p><div class="chips" id="cms"></div>
      <div id="cnova" hidden style="margin-top:10px"><input type="text" class="tin" id="cnm" placeholder="Nome da nova matéria" autocomplete="off"></div>
      <p class="rot">Conteúdo</p><div class="opcs" id="ccs"></div>
      <div id="cnv" style="margin-top:8px"><input type="text" class="tin" id="cct" placeholder="Nome do novo conteúdo. Ex.: Cap. 3 – Leme" autocomplete="off"></div>
      ${o.separa ? `<button class="link" id="csep" style="margin-top:6px">Separar: mandar parte dos cartões para outro conteúdo</button>` : ''}
      <div class="pfim stack"><button class="btn" id="cok"></button>${o.cancela ? `<button class="btn sec" id="cno">${esc(o.cancela)}</button>` : ''}</div>`, el => {
      const ct = el.querySelector('#cct'), nm = el.querySelector('#cnm'), nv = el.querySelector('#cnova'), ok = el.querySelector('#cok'), cnv = el.querySelector('#cnv');
      const matAt = () => (nv.hidden ? mat : nm.value.trim());
      const lista = () => { const m = matAt(); return m ? conteudosDe(m, o.excl) : []; };
      if (o.cont && lista().includes(o.cont)) cont = o.cont; else ct.value = o.cont || '';
      const pinta = () => {
        const ms = materiasC(); if (mat && !ms.includes(mat)) ms.push(mat);
        el.querySelector('#cms').innerHTML = ms.map(m => `<button class="chip ${m === mat && nv.hidden ? 'on' : ''}" data-m="${esc(m)}">${esc(m)}</button>`).join('') + `<button class="chip ${nv.hidden ? '' : 'on'}" data-m="">+ Nova matéria</button>`;
        const m = matAt(), cs = lista();
        if (cont !== null && !cs.includes(cont)) cont = null;
        el.querySelector('#ccs').innerHTML = !m ? '<p class="mut" style="margin:0;font-size:14px">Escolha a matéria primeiro.</p>'
          : cs.map(c => `<button class="opc ${c === cont ? 'on' : ''}" data-c="${esc(c)}"><i></i><span>${esc(c)}</span></button>`).join('') + (cs.length ? `<button class="opc ${cont === null ? 'on' : ''}" data-c=""><i></i><span>Novo conteúdo</span></button>` : '');
        cnv.hidden = !m || cont !== null;
        const v = cont !== null ? cont : ct.value.trim();
        ok.disabled = !(m && v); ok.textContent = m && v ? o.rot : m ? 'Escreva o nome do conteúdo' : 'Escolha a matéria';
      };
      el.querySelector('#cms').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; if (b.dataset.m) { mat = b.dataset.m; nv.hidden = true; } else { nv.hidden = false; nm.focus(); } pinta(); });
      el.querySelector('#ccs').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; cont = b.dataset.c || null; pinta(); if (cont === null) ct.focus(); });
      ct.addEventListener('input', pinta); nm.addEventListener('input', pinta);
      ok.onclick = () => sai({ mat: matAt(), cont: cont !== null ? cont : ct.value.trim() });
      const no = el.querySelector('#cno'); if (no) no.onclick = () => sai(null);
      const sp = el.querySelector('#csep'); if (sp) sp.onclick = () => sai({ separar: true });
      $('#sheet').onclick = e => { if (e.target === $('#sheet')) sai(o.fora === undefined ? null : o.fora); };
      pinta();
    });
  });
}
async function mudaCat(ids, mat, cont) {
  const u = Date.now(), lote = ids.map(id => C.get(id)).filter(Boolean);
  lote.forEach(c => { c.materia = mat; c.conteudo = cont; c.catU = u; });
  if (lote.length) await gravaVarios('c', lote);
  if (CSES) await salvaCSes();
  return lote.length;
}
// pergunta onde guardar os cartões novos de cada arquivo/baralho importado
async function classificaNovos(novos) {
  const g = new Map(); novos.forEach(c => { const k = c.arquivo + '|' + c.baralho; (g.get(k) || g.set(k, []).get(k)).push(c); });
  const gs = [...g.values()]; let i = 0;
  const guarda = (cs, v) => { const u = Date.now(); cs.forEach(c => { c.materia = v.mat || ''; c.conteudo = v.cont || c.baralho; c.catU = u; }); };
  for (const todos of gs) {
    i++;
    const ids0 = new Set(todos.map(c => c.id)), irmao = [...C.values()].find(c => !ids0.has(c.id) && c.baralho === todos[0].baralho && c.catU);
    const sug = { mat: irmao ? irmao.materia : todos[0].materia, cont: irmao ? irmao.conteudo : todos[0].conteudo };
    let resto = todos.slice(), ultMat = sug.mat;
    while (resto.length) {
      const parte = resto.length < todos.length, excl = new Set(resto.map(c => c.id));
      const r = await escolheCat({ tit: parte ? 'E os cartões que sobraram?' : 'Onde guardar estes cartões?',
        sub: `${esc(todos[0].baralho)}<br>${parte ? `Faltam ${plural(resto.length, 'cartão', 'cartões')}.` : plural(resto.length, 'cartão novo', 'cartões novos') + '.'}${gs.length > 1 ? ` Arquivo ${i} de ${gs.length}.` : ''} ${!parte ? (sug.mat ? 'O app leu a matéria e o conteúdo do arquivo; confira ou mude.' : 'O arquivo não diz a matéria; escolha uma.') : ''}`,
        mat: parte ? ultMat : sug.mat, cont: parte ? '' : sug.cont, rot: parte ? 'Guardar o resto aqui' : 'Guardar todos aqui', fora: parte ? null : sug, excl, separa: resto.length > 1 });
      if (r && r.separar) {
        const sel = await escolheCartoes(resto, 'Quais vão para outro conteúdo?', 'Marque os cartões. Use os filtros de tipo e a busca. Os outros você escolhe depois.', 'Escolher destino');
        if (!sel.length) continue;
        const S = new Set(sel), parteC = resto.filter(c => S.has(c.id));
        const r2 = await escolheCat({ tit: `Para onde vão ${parteC.length === 1 ? 'este cartão' : 'estes ' + parteC.length + ' cartões'}?`, sub: esc(todos[0].baralho), mat: ultMat, cont: '', rot: 'Guardar aqui', cancela: 'Voltar', excl });
        if (!r2) continue;
        guarda(parteC, r2); ultMat = r2.mat; resto = resto.filter(c => !S.has(c.id));
        continue;
      }
      guarda(resto, r || (parte ? { mat: ultMat, cont: resto[0].conteudo } : sug)); resto = [];
    }
  }
}
const NOTAS = [['Errei', 'no'], ['Difícil', 'dif'], ['Bom', 'bom'], ['Fácil', 'fac']];
const salvaCSes = () => metaGrava('csessao', CSES);
const cAtivos = () => [...C.values()].filter(c => c.ativa !== false);
const cVisto = id => { const p = CP.get(id); return p && p.n > 0; };
const cNovosHoje = () => { const n = CFG.cNovosDia; return n && n.d === hoje() ? n.n : 0; };
const TL_SEL = new Set();   // cartões marcados um a um para o treino
const ICO = {
  play: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/></svg>',
  dado: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
  lista: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 6h10M10 12h10M10 18h10M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17"/></svg>'
};
function cFila(filtro) {
  const d = hoje(), at = cAtivos().filter(filtro || (() => true));
  const rev = at.filter(c => cVisto(c.id) && CP.get(c.id).due <= d).sort((a, b) => CP.get(a.id).due - CP.get(b.id).due);
  const resta = Math.max(0, (+CFG.metaCartoes || 0) - cNovosHoje());
  const novosDisp = at.filter(c => !cVisto(c.id)).sort((a, b) => (a.ord || 0) - (b.ord || 0));
  return { rev, novos: novosDisp.slice(0, resta), novosTotal: novosDisp.length, total: at.length };
}
function cProxima(p, nota) {
  const b = p ? p.box || 0 : 0;
  const box = nota === 0 ? 1 : nota === 1 ? Math.max(1, b) : nota === 2 ? Math.min(5, b + 1) : Math.min(5, b + 2);
  return { box, dias: nota === 0 ? 1 : INTERVALOS[box - 1] };
}
async function cRegistra(id, nota, ms) {
  const d = hoje(), p = CP.get(id) || { id, box: 0, due: 0, n: 0, err: 0, ms: 0, upd: 0 };
  const primeira = p.n === 0, px = cProxima(p, nota);
  p.box = px.box; p.due = d + px.dias; p.n++; if (nota === 0) p.err++;
  p.ms += Math.min(ms, 120000); p.upd = Date.now(); p.ult = nota;
  CP.set(id, p);
  const reg = { t: Date.now(), id, n: nota, ms: Math.min(ms, 120000) };
  CLOG.push(reg);
  const t = db.transaction(['cp', 'clog'], 'readwrite');
  t.objectStore('cp').put(p); t.objectStore('clog').add(reg);
  if (primeira) { const n = cNovosHoje(); CFG.cNovosDia = { d, n: n + 1 }; salvaCfg(); }
  return new Promise(r => { t.oncomplete = r; t.onerror = r; });
}
async function iniciaCartoes(ids, tit) {
  if (!ids.length) { toast('Nenhum cartão para estudar aqui.'); return; }
  CSES = { ids, i: 0, ini: Date.now(), vistos: 0, lemb: 0, n0: ids.length, tit: tit || 'Cartões' };
  await salvaCSes(); vai('csessao');
}
function falaCartao(c, virado) {
  if (!podeFalar) { toast('Este aparelho não tem voz disponível.'); return; }
  speechSynthesis.cancel();
  const vozes = speechSynthesis.getVoices();
  const diz = (texto, en) => {
    const u = new SpeechSynthesisUtterance(en ? String(texto) : limpaFala(texto)); u.lang = en ? 'en-US' : 'pt-BR';
    const v = vozes.find(x => (en ? /en[-_]US/i : /pt[-_]BR/i).test(x.lang)); if (v) u.voice = v;
    u.rate = +CFG.velFala || 1; speechSynthesis.speak(u);
  };
  diz(c.frente, c.lf === 'en');
  if (virado) { diz(c.verso, c.lv === 'en'); if (c.porque) diz('Por quê? ' + c.porque, false); if (c.extra) diz(c.extra, false); }
}
const ehFoto = u => /^data:image\/(jpeg|webp)/.test(u);
const figLado = (svg, img) => svg ? `<div class="fig">${svg}</div>` : img ? `<div class="fig figimg ${ehFoto(img) ? 'foto' : ''}"><img alt="" src="${img}"></div>` : '';
const figCartao = c => figLado(c.figura, c.imagem), figVerso = c => figLado(c.figura_verso, c.imagem_verso);
const temImg = c => !!(c.figura || c.imagem || c.figura_verso || c.imagem_verso);
function telaCSessao() {
  if (!CSES) { vai('cartoes'); return; }
  if (CSES.fim) { resumoCartoes(); return; }
  while (CSES.i < CSES.ids.length && !C.get(CSES.ids[CSES.i])) CSES.i++;
  if (CSES.i >= CSES.ids.length) { CSES.fim = Date.now(); salvaCSes(); resumoCartoes(); return; }
  cabecalho(CSES.tit, true);
  const c = C.get(CSES.ids[CSES.i]), p = CP.get(c.id);
  $('#hdr').textContent = (CSES.i + 1) + ' / ' + CSES.ids.length;
  let virado = false; const t0 = Date.now();
  const desenha = () => {
    view.innerHTML = `<div class="prog"><b style="width:${pct(CSES.i, CSES.ids.length)}%"></b></div>
      <div class="fc ${virado ? 'virado' : ''}" id="fc" role="button" tabindex="0">
        <span class="fc-meta">${TIPOS_C[cTipoDe(c)]}${c.topico ? ' · ' + esc(c.topico) : ''}${p && p.n ? ' · caixa ' + p.box : ' · novo'}</span>
        ${figCartao(c)}
        <b class="fc-frente ${c.lf === 'en' ? 'en' : ''}">${txt(c.frente)}</b>
        ${!virado && c.dica ? `<small class="fc-dica">${esc(c.dica)}</small>` : ''}
        ${virado ? `<hr><span class="fc-verso ${c.lv === 'en' ? 'en' : ''}">${txt(c.verso)}</span>${c.porque || figVerso(c) ? `<div class="fc-pq">${c.porque ? `<b>Por quê</b><p>${txt(c.porque)}</p>` : ''}${figVerso(c)}</div>` : ''}${c.extra ? `<span class="fc-extra">${txt(c.extra)}</span>` : ''}${c.ref ? `<small class="fc-ref">${esc(c.ref)}</small>` : ''}` : '<small class="fc-toque">toque para ver a resposta</small>'}
      </div>
      ${virado ? `<p class="mut" style="text-align:center;margin:12px 0 8px;font-size:14px">Como foi lembrar?</p><div class="notas">${NOTAS.map(([rot, cl], n) => { const px = cProxima(p, n); return `<button class="nota ${cl}" data-n="${n}"><b>${rot}</b><span>${n === 0 ? 'volta hoje' : px.dias === 1 ? 'amanhã' : px.dias + ' dias'}</span></button>`; }).join('')}</div>` : '<button class="btn" id="vira" style="margin-top:14px">Mostrar resposta</button>'}
      <div class="row" style="margin-top:10px"><button class="link" id="ouve">Ouvir</button><button class="link" id="pula">Pular</button></div>`;
    const vira = () => { if (!virado) { virado = true; desenha(); } };
    view.querySelector('#fc').addEventListener('click', e => { if (!e.target.closest('.fig')) vira(); });
    const bv = view.querySelector('#vira'); bv && bv.addEventListener('click', vira);
    view.querySelector('#ouve').addEventListener('click', () => falaCartao(c, virado));
    view.querySelector('#pula').addEventListener('click', () => { CSES.ids.push(CSES.ids.splice(CSES.i, 1)[0]); salvaCSes(); telaCSessao(); });
    view.querySelectorAll('.nota').forEach(b => b.addEventListener('click', async () => {
      const n = +b.dataset.n; calaFala();
      await cRegistra(c.id, n, Date.now() - t0);
      CSES.vistos++; if (n > 0) CSES.lemb++;
      if (n === 0 && CSES.ids.filter(x => x === c.id).length < 4) CSES.ids.push(c.id);   // errou: volta no fim da rodada
      CSES.i++; await salvaCSes(); window.scrollTo(0, 0); telaCSessao();
    }));
  };
  desenha();
}
function resumoCartoes() {
  cabecalho('Resumo', true);
  const erradas = [...new Set(CLOG.filter(l => l.t >= CSES.ini && l.n === 0).map(l => l.id))].filter(id => C.has(id));
  view.innerHTML = `<div class="card res"><div class="big">${CSES.n0}</div><p class="mut">${CSES.n0 === 1 ? 'cartão revisto' : 'cartões revistos'} · ${pct(CSES.lemb, CSES.vistos)}% lembrados · ${mmss(CSES.fim - CSES.ini)}</p></div>
    ${erradas.length ? `<h3 style="margin:6px 0 10px">Os que você errou nesta rodada</h3><ul class="lista">${erradas.map(id => { const c = C.get(id); return `<li><b>${txt(c.frente)}</b><small>${txt(c.verso)}</small></li>`; }).join('')}</ul>` : '<p class="vazio">Nenhum erro nesta rodada.</p>'}
    <div class="stack" style="margin-top:16px"><button class="btn" id="fim">Concluir</button></div>`;
  view.querySelector('#fim').addEventListener('click', () => { CSES = null; salvaCSes(); vai('cartoes'); });
}
// exclui cartões com o progresso e o histórico deles; lembrar = não deixar voltar numa reimportação
async function excluiCartoes(ids, lembrar) {
  ids = ids.filter(id => C.has(id)); if (!ids.length) return 0;
  const S = new Set(ids);
  await new Promise((ok, erro) => { const t = db.transaction(['c', 'cp'], 'readwrite'); ids.forEach(id => { t.objectStore('c').delete(id); t.objectStore('cp').delete(id); }); t.oncomplete = ok; t.onerror = () => erro(t.error); });
  ids.forEach(id => { C.delete(id); CP.delete(id); TL_SEL.delete(id); });
  if (CLOG.some(l => S.has(l.id))) { CLOG = CLOG.filter(l => !S.has(l.id)); await limpa('clog'); if (CLOG.length) await gravaVarios('clog', CLOG); }
  const ex = new Set(CFG.cExcl || []); ids.forEach(id => lembrar ? ex.add(id) : ex.delete(id)); CFG.cExcl = [...ex];
  if (CSES) { CSES.ids = CSES.ids.filter(id => !S.has(id)); if (!CSES.ids.length || CSES.i >= CSES.ids.length) CSES = null; await salvaCSes(); }
  await salvaCfg();
  return ids.length;
}
async function excluiTodosCartoes() {
  for (const st of ['c', 'cp', 'clog']) await limpa(st);
  C.clear(); CP.clear(); CLOG = []; CSES = null; TL_SEL.clear(); CFG.cExcl = [];
  await salvaCSes(); await salvaCfg();
}
const miniC = c => c.imagem ? `<img class="cmini ${ehFoto(c.imagem) ? 'foto' : ''}" alt="" loading="lazy" src="${c.imagem}">` : c.figura ? `<span class="cmini">${c.figura}</span>` : '';
// lista de cartões com busca e caixinhas de marcar; o.fim(ids) recebe os marcados
function marcaCartoes(o) {
  const sel = new Set(o.sel || []), tps = [...new Set(o.base.map(cTipoDe))];
  folha(`<h2>${esc(o.tit)}</h2>${o.sub ? `<p class="mut" style="margin-top:-4px">${esc(o.sub)}</p>` : ''}<input type="search" id="pbusca" placeholder="Buscar na frente, no verso, na matéria ou no conteúdo" autocomplete="off">
    ${tps.length > 1 ? `<div class="chips" id="ptipo" style="margin-top:10px"><button class="chip on" data-t="">Todos</button>${tps.map(t => `<button class="chip" data-t="${t}">${esc(TIPOS_C[t])}</button>`).join('')}</div>` : ''}
    <div class="row" style="margin:10px 0"><button class="btn sec mini" id="ptodos">Marcar todos</button><button class="btn sec mini" id="pnada">Limpar</button></div>
    <ul class="lista clista plista">${o.base.map(c => `<li data-id="${esc(c.id)}" data-t="${cTipoDe(c)}" data-s="${esc((c.frente + ' ' + c.verso + ' ' + cKey(c)).toLowerCase())}"><i class="cx"></i>${miniC(c)}<span><b>${txt(c.frente)}</b><small>${txt(c.verso)}</small>${o.cat ? `<small class="mut">${esc(cKey(c))}</small>` : ''}</span></li>`).join('')}</ul>
    <div class="pfim">${o.acoes ? `<p class="mut" id="pcont" style="margin:0 0 8px;font-size:14px;text-align:center"></p><div class="row">${o.acoes.map((a, k) => `<button class="btn ${a.perigo ? 'perigo' : 'sec'}" data-ac="${k}">${esc(a.nome)}</button>`).join('')}</div>` : `<button class="btn ${o.perigo ? 'perigo' : ''}" id="pok"></button>`}</div>`, el => {
    const lis = [...el.querySelectorAll('.plista li')], ok = el.querySelector('#pok'), acs = [...el.querySelectorAll('[data-ac]')];
    let tipo = '', busca = '';
    const pinta = () => {
      lis.forEach(li => li.classList.toggle('on', sel.has(li.dataset.id)));
      if (ok) { ok.textContent = sel.size ? o.rot(sel.size) : o.vazio; ok.classList.toggle('perigo', !!o.perigo && sel.size > 0); }
      acs.forEach(b => { b.disabled = !sel.size; }); const pc = el.querySelector('#pcont'); if (pc) pc.textContent = sel.size ? plural(sel.size, 'cartão marcado', 'cartões marcados') : 'Marque os cartões';
    };
    const filtra = () => lis.forEach(li => { li.hidden = (!!busca && !li.dataset.s.includes(busca)) || (!!tipo && li.dataset.t !== tipo); });
    const visiveis = () => lis.filter(li => !li.hidden);
    lis.forEach(li => li.addEventListener('click', () => { sel.has(li.dataset.id) ? sel.delete(li.dataset.id) : sel.add(li.dataset.id); pinta(); }));
    el.querySelector('#pbusca').addEventListener('input', ev => { busca = ev.target.value.trim().toLowerCase(); filtra(); });
    const pt = el.querySelector('#ptipo'); if (pt) pt.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; tipo = b.dataset.t; pt.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b)); filtra(); });
    el.querySelector('#ptodos').onclick = () => { visiveis().forEach(li => sel.add(li.dataset.id)); pinta(); };
    el.querySelector('#pnada').onclick = () => { visiveis().forEach(li => sel.delete(li.dataset.id)); pinta(); };
    if (ok) ok.onclick = () => { fechaFolha(); o.fim([...sel]); };
    acs.forEach(b => b.onclick = () => { if (!sel.size) return; fechaFolha(); o.acoes[+b.dataset.ac].fim([...sel]); });
    pinta();
  });
}
// marcaCartoes como promessa (para a importação): devolve os ids marcados, ou [] se voltar
const escolheCartoes = (base, tit, sub, rot) => new Promise(fim => {
  let feito = false; const sai = v => { if (feito) return; feito = true; fim(v); };
  marcaCartoes({ tit, sub, base, rot: n => rot + ' (' + n + ')', vazio: 'Voltar', fim: ids => sai(ids) });
  $('#sheet').onclick = e => { if (e.target === $('#sheet')) { fechaFolha(); sai([]); } };
});
// matérias com os conteúdos de cada uma (só cartões ativos)
function grupos() {
  const g = new Map(), d = hoje(), soma = (o, c) => { o.total++; o.ids.push(c.id); const p = CP.get(c.id); if (!p || !p.n) o.novos++; else if (p.due <= d) o.venc++; };
  cAtivos().forEach(c => {
    const m = cMat(c), k = cCont(c);
    const om = g.get(m) || g.set(m, { mat: m, total: 0, novos: 0, venc: 0, ids: [], cs: new Map() }).get(m);
    const oc = om.cs.get(k) || om.cs.set(k, { mat: m, nome: k, total: 0, novos: 0, venc: 0, ids: [] }).get(k);
    soma(om, c); soma(oc, c);
  });
  return [...g.values()].sort((a, b) => ordMat(a.mat, b.mat)).map(o => Object.assign(o, { conts: [...o.cs.values()].sort((a, b) => ordTxt(a.nome, b.nome)) }));
}
// todas as matérias para a subaba Conteúdos: as com cartões e as que você criou (mesmo vazias)
function gruposTodos() {
  const gs = grupos(), vazio = m => ({ mat: m, total: 0, novos: 0, venc: 0, ids: [], conts: [] });
  return [...new Set([...materiasC(), ...gs.map(g => g.mat)])].sort(ordMat).map(m => gs.find(g => g.mat === m) || vazio(m));
}
function telaCartoes() {
  cabecalho('Cartões');
  if (!C.size) {
    const rem = NOVOS_REMOTOS.filter(a => +a.c > 0), nc = rem.reduce((t, a) => t + (+a.c || 0), 0);
    view.innerHTML = `<div class="hero"><h2>Cartões de memória</h2><p>${rem.length ? `Há ${plural(rem.length, 'baralho pronto', 'baralhos prontos')} para você (${plural(nc, 'cartão', 'cartões')}). Baixe com um toque e comece a estudar.` : 'Termos em português e inglês, números e regras do livro e situações com desenho, com revisão espaçada própria.'}</p>
      ${rem.length ? `<ul class="hero-li">${rem.map(a => `<li>${esc(a.banco || a.nome)}</li>`).join('')}</ul>` : ''}
      <div class="stack" style="margin-top:16px"><button class="btn" id="baixac">${ICO.play}Baixar os cartões e começar</button><button class="btn sec" id="imp">Importar um arquivo (.json ou Anki .apkg)</button></div></div>`;
    view.querySelector('#imp').onclick = () => $('#fq').click();
    view.querySelector('#baixac').onclick = () => buscaNovas(false, true); return;
  }
  const d = hoje();
  const hojeN = CLOG.filter(l => diaDe(new Date(l.t)) === d).length, gs = grupos();
  const tipos = ['ingles', 'conteudo'].filter(t => cAtivos().some(c => cTipoDe(c) === t));
  const on = (s, fn) => { const e = view.querySelector(s); e && e.addEventListener('click', fn); };
  const aba = ['conteudos', 'lista'].includes(CFG.cAba) ? CFG.cAba : 'treino';
  const seg = `<div class="seg s3">${[['treino', 'Treinar'], ['conteudos', 'Conteúdos'], ['lista', 'Meus cartões']].map(([k, r]) => `<button class="${aba === k ? 'on' : ''}" data-a="${k}">${r}</button>`).join('')}</div>`;
  const ligaSeg = () => view.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => { CFG.cAba = b.dataset.a; salvaCfg(); telaCartoes(); window.scrollTo(0, 0); }));
  // ações comuns às subabas Conteúdos e Meus cartões
  const volta = () => { const y = window.scrollY; telaCartoes(); window.scrollTo(0, y); };
  const todosG = () => { const g = new Map(); [...C.values()].forEach(c => { const k = cKey(c); (g.get(k) || g.set(k, []).get(k)).push(c.id); }); return [...g.entries()].sort((a, b) => ordTxt(a[0], b[0])); };
  const excluiGrupo = (nome, ids) => confirma('Excluir este conteúdo?', `"${nome}": ${plural(ids.length, 'cartão', 'cartões')} e o progresso ${ids.length === 1 ? 'dele' : 'deles'} serão apagados deste aparelho. Não dá para desfazer.`, 'Excluir', async () => { const n = await excluiCartoes(ids, false); toast(plural(n, 'cartão excluído', 'cartões excluídos') + '.'); telaCartoes(); }, true);
  const move = async (ids, tit, sub, mat, cont) => {
    const r = await escolheCat({ tit, sub, mat, cont, rot: 'Salvar', cancela: 'Cancelar' });
    if (!r) { volta(); return; }
    const n = await mudaCat(ids, r.mat, r.cont); toast(`${plural(n, 'cartão movido', 'cartões movidos')} para ${r.mat} › ${r.cont}.`); volta();
  };
  const linha = (dado, tit, sub) => `<li><button class="linha" ${dado}><span><b>${esc(tit)}</b><small>${sub}</small></span><i aria-hidden="true">›</i></button></li>`;
  const resumoG = o => `${plural(o.total, 'cartão', 'cartões')}${o.venc ? ` · <em class="venc">${o.venc} para rever</em>` : ''}${o.novos ? ` · ${o.novos} ${o.novos === 1 ? 'novo' : 'novos'}` : ''}`;

  if (CFG.cAba === 'conteudos') {
    const todas = gruposTodos(), m = todas.find(g => g.mat === CFG.cMat);
    // editar a lista de matérias: renomear, mudar a ordem, excluir as vazias
    const editaMats = () => {
      const l = gruposTodos();
      folha(`<h2>Editar matérias</h2><p class="mut" style="margin-top:-4px">Renomeie, mude a ordem com ↑ ou exclua. Só dá para excluir matéria vazia (mova os cartões antes).</p>
        <ul class="lista">${l.map((g, i) => `<li class="ed-li"><span><b>${esc(g.mat)}</b><small>${g.total ? plural(g.total, 'cartão', 'cartões') : 'vazia'}</small></span>
          <button class="ic2" data-up="${i}" ${i ? '' : 'disabled'} aria-label="Subir">↑</button><button class="btn sec mini" data-rn="${i}">Renomear</button>${g.total ? '' : `<button class="btn perigo mini" data-del="${i}">Excluir</button>`}</li>`).join('')}</ul>
        <div class="stack" style="margin-top:12px"><button class="btn" id="ef">Pronto</button></div>`, el => {
        el.querySelector('#ef').onclick = () => { fechaFolha(); telaCartoes(); };
        $('#sheet').onclick = e => { if (e.target === $('#sheet')) { fechaFolha(); telaCartoes(); } };
        el.querySelectorAll('[data-up]').forEach(b => b.onclick = async () => { const i = +b.dataset.up, o = l.map(g => g.mat); [o[i - 1], o[i]] = [o[i], o[i - 1]]; await salvaMats(o); editaMats(); });
        el.querySelectorAll('[data-rn]').forEach(b => b.onclick = async () => {
          const g = l[+b.dataset.rn], v = await pedeNomeMat('Renomear matéria', `Os cartões de "${esc(g.mat)}" vão junto. Se o nome já existir, as duas se juntam.`, g.mat, 'Salvar');
          if (v && v !== g.mat) { const r = await renomeiaMat(g.mat, v); toast(r.juntou ? `Juntou com "${r.nome}".` : `Renomeada para ${r.nome}.`); }
          editaMats();
        });
        el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { const g = l[+b.dataset.del];
          confirma('Excluir a matéria?', `"${g.mat}" está vazia e sai da lista. Dá para criar de novo quando quiser.`, 'Excluir', async () => { await salvaMats(materiasC().filter(x => x !== g.mat)); toast('Matéria excluída.'); editaMats(); }, true); });
      });
    };
    if (!m) {
      // nível 1: as matérias
      if (CFG.cMat) { CFG.cMat = ''; salvaCfg(); }
      view.innerHTML = `${seg}<p class="mut intro">Toque numa matéria para ver os conteúdos dela.</p>
        <ul class="lista navl">${todas.map((g, i) => linha(`data-mi="${i}"`, g.mat, g.total ? `${plural(g.conts.length, 'conteúdo', 'conteúdos')} · ${resumoG(g)}` : 'nenhum cartão ainda')).join('')}</ul>
        <div class="row" style="margin-top:16px"><button class="btn" id="nmat">+ Nova matéria</button><button class="btn sec" id="emat">Editar matérias</button></div>
        <div class="stack" style="margin-top:10px"><button class="btn lite" id="gm1">Mover cartões de lugar</button></div>`;
      ligaSeg();
      view.querySelectorAll('[data-mi]').forEach(b => b.addEventListener('click', () => { CFG.cMat = todas[+b.dataset.mi].mat; salvaCfg(); telaCartoes(); window.scrollTo(0, 0); }));
      on('#nmat', async () => {
        const v = await pedeNomeMat('Nova matéria', 'Ela aparece aqui e na hora de importar ou mover cartões.', '', 'Criar'); if (!v) return;
        const ja = materiasC().find(x => mesmoNome(x, v)); if (ja) { toast(`"${ja}" já existe.`); return; }
        await salvaMats([...materiasC(), v]); toast(`Matéria "${v}" criada.`); telaCartoes();
      });
      on('#emat', editaMats);
      on('#gm1', () => marcaCartoes({ tit: 'Mover cartões', sub: 'Marque um ou vários. Depois escolha a matéria e o conteúdo de destino.', base: [...C.values()].sort((a, b) => ordTxt(cKey(a), cKey(b)) || (a.ord || 0) - (b.ord || 0)), rot: n => 'Mover ' + plural(n, 'cartão', 'cartões'), vazio: 'Fechar sem mover', cat: true,
        fim: ids => { if (!ids.length) return; const c0 = C.get(ids[0]); move(ids, ids.length === 1 ? 'Mover este cartão' : `Mover ${ids.length} cartões`, ids.length === 1 ? esc(c0.frente) : '', cMat(c0), cCont(c0)); } }));
      return;
    }
    // nível 2: os conteúdos de uma matéria
    const ft = cFila(c => cMat(c) === m.mat), hj = [...ft.rev, ...ft.novos].map(c => c.id), fora = [...C.values()].filter(c => cMat(c) !== m.mat);
    view.innerHTML = `${seg}<button class="link" id="vm">‹ Todas as matérias</button>
      <div class="mhead"><h2>${esc(m.mat)}</h2><p class="mut">${m.total ? `${plural(m.conts.length, 'conteúdo', 'conteúdos')} · ${resumoG(m)}` : 'Nenhum cartão nesta matéria ainda.'}</p>
        ${m.total ? `<div class="row"><button class="btn" id="m1" ${hj.length ? '' : 'disabled'}>${ICO.play}Hoje (${hj.length})</button><button class="btn sec" id="m2">Treino livre</button></div>` : ''}</div>
      ${m.total ? `<p class="rot">Conteúdos</p><ul class="lista navl">${m.conts.map((c, j) => linha(`data-ci="${j}"`, c.nome, resumoG(c))).join('')}</ul>`
        : `<p class="mut" style="font-size:15px">Para colocar cartões aqui, escolha esta matéria quando importar um baralho, ou traga cartões que já estão no app.</p>`}
      <div class="row" style="margin-top:18px">${fora.length ? '<button class="btn lite" id="m5">Trazer cartões para cá</button>' : ''}<button class="btn lite" id="m3">Renomear</button>${m.total ? '' : '<button class="btn lite" id="m6" style="border-color:var(--port);color:var(--port)">Excluir matéria</button>'}</div>`;
    ligaSeg();
    on('#vm', () => { CFG.cMat = ''; salvaCfg(); telaCartoes(); window.scrollTo(0, 0); });
    on('#m1', () => iniciaCartoes(hj, m.mat));
    on('#m2', () => iniciaCartoes(embaralha(m.ids), m.mat + ' · treino livre'));
    on('#m5', () => marcaCartoes({ tit: 'Trazer cartões para ' + m.mat, sub: 'Marque os cartões. Depois escolha em qual conteúdo eles ficam.', base: fora.sort((a, b) => ordTxt(cKey(a), cKey(b)) || (a.ord || 0) - (b.ord || 0)), rot: n => 'Trazer ' + plural(n, 'cartão', 'cartões'), vazio: 'Fechar sem trazer', cat: true,
      fim: ids => { if (!ids.length) return; move(ids, ids.length === 1 ? 'Trazer este cartão' : `Trazer ${ids.length} cartões`, `Para ${esc(m.mat)}. Escolha ou escreva o conteúdo.`, m.mat, m.conts.length ? m.conts[0].nome : cCont(C.get(ids[0]))); } }));
    on('#m3', async () => {
      const v = await pedeNomeMat('Renomear matéria', `${m.total ? `Os ${plural(m.total, 'cartão', 'cartões')} vão junto. ` : ''}Se o nome já existir, as duas se juntam.`, m.mat, 'Salvar');
      if (!v || v === m.mat) return; const r = await renomeiaMat(m.mat, v); toast(r.juntou ? `Juntou com "${r.nome}".` : `Renomeada para ${r.nome}.`); telaCartoes();
    });
    on('#m6', () => confirma('Excluir a matéria?', `"${m.mat}" está vazia e sai da lista. Dá para criar de novo quando quiser.`, 'Excluir', async () => { CFG.cMat = ''; await salvaMats(materiasC().filter(x => x !== m.mat)); toast('Matéria excluída.'); telaCartoes(); }, true));
    // menu de um conteúdo
    view.querySelectorAll('[data-ci]').forEach(bt => bt.addEventListener('click', () => {
      const b = m.conts[+bt.dataset.ci], doG = c => cMat(c) === b.mat && cCont(c) === b.nome;
      const fc = cFila(doG), hc = [...fc.rev, ...fc.novos].map(c => c.id), tit = b.mat + ' › ' + b.nome;
      const menu = () => folha(`<h2>${esc(b.nome)}</h2><p class="mut" style="margin-top:-4px">${esc(b.mat)} · ${resumoG(b)}</p>
        <div class="stack"><button class="btn" id="b1" ${hc.length ? '' : 'disabled'}>Treinar os de hoje (${hc.length})</button>
        <button class="btn sec" id="b2">Treino livre com todos (${b.total})</button><button class="btn sec" id="b4">Ver os cartões</button>
        <button class="btn sec" id="b7">Selecionar cartões (mover ou excluir)</button><button class="btn sec" id="b6">Mudar de matéria ou renomear</button>
        <button class="btn lite" id="b5" style="border-color:var(--port);color:var(--port)">Excluir todos os cartões deste conteúdo</button><button class="btn sec" id="b3">Fechar</button></div>`, el => {
        el.querySelector('#b7').onclick = () => marcaCartoes({ tit: 'Selecionar cartões', sub: tit, base: [...C.values()].filter(doG).sort((x, y) => (x.ord || 0) - (y.ord || 0)),
          acoes: [{ nome: 'Mover', fim: ids => move(ids, ids.length === 1 ? 'Mover este cartão' : `Mover ${ids.length} cartões`, esc(tit), b.mat, b.nome) },
            { nome: 'Excluir', perigo: true, fim: ids => confirma(ids.length === 1 ? 'Excluir este cartão?' : `Excluir ${ids.length} cartões?`, 'Os cartões e o progresso deles serão apagados deste aparelho. Não dá para desfazer.', 'Excluir', async () => { const n = await excluiCartoes(ids, true); toast(plural(n, 'cartão excluído', 'cartões excluídos') + '.'); volta(); }, true) }] });
        el.querySelector('#b5').onclick = () => excluiGrupo(tit, [...C.values()].filter(doG).map(c => c.id));  // todos de uma vez
        el.querySelector('#b6').onclick = () => move([...C.values()].filter(doG).map(c => c.id), 'Mudar a categoria', `${esc(tit)} · ${plural(b.total, 'cartão', 'cartões')}. Para juntar com outro conteúdo, toque no nome dele.`, b.mat, b.nome);
        el.querySelector('#b1').onclick = () => { fechaFolha(); iniciaCartoes(hc, b.nome); };
        el.querySelector('#b2').onclick = () => { fechaFolha(); iniciaCartoes(embaralha(b.ids), b.nome + ' · treino livre'); };
        el.querySelector('#b3').onclick = fechaFolha;
        el.querySelector('#b4').onclick = () => folha(`<h2>${esc(b.nome)}</h2><p class="mut" style="margin-top:-4px">Toque num cartão para mudá-lo de matéria ou conteúdo.</p><ul class="lista clista">${b.ids.map(id => { const c = C.get(id), p = CP.get(id); return `<li data-id="${esc(id)}" role="button" style="cursor:pointer">${miniC(c)}<span><b>${txt(c.frente)}</b><small>${txt(c.verso)}</small><small class="mut">${TIPOS_C[cTipoDe(c)]} · ${p && p.n ? 'caixa ' + p.box : 'novo'}</small></span></li>`; }).join('')}</ul>
          <div class="stack" style="margin-top:12px"><button class="btn sec" id="bv">Voltar</button></div>`, e2 => {
          e2.querySelector('#bv').onclick = menu;
          e2.querySelectorAll('li[data-id]').forEach(li => li.onclick = () => { const c = C.get(li.dataset.id); move([c.id], 'Mover este cartão', esc(c.frente), cMat(c), cCont(c)); });
        });
      });
      menu();
    }));
    return;
  }

  if (CFG.cAba === 'lista') {
    view.innerHTML = `${seg}<div class="kpis"><div class="kpi"><b>${cAtivos().length}</b><span>cartões no total</span></div><div class="kpi"><b>${cAtivos().filter(temImg).length}</b><span>com imagem</span></div></div>
      <div class="stack" style="margin:0 0 14px"><button class="btn sec" id="novosb">Buscar baralhos novos ou atualizados</button><button class="btn sec" id="imp">Importar cartões (.json ou Anki .apkg)</button><button class="btn lite" id="est">Ver estatísticas dos cartões</button></div>
      <div class="card"><h3>Gerenciar cartões</h3><p class="mut" style="margin:4px 0 12px;font-size:14px">Excluir apaga o cartão e o progresso dele neste aparelho. Não dá para desfazer.</p>
        <div class="stack"><button class="btn sec" id="gx1">Excluir cartões (um ou vários)</button><button class="btn sec" id="gxb">Excluir um conteúdo inteiro</button><button class="btn perigo" id="gxt">Excluir todos os cartões</button></div>
        ${(CFG.cExcl || []).length ? `<p class="mut" style="margin:12px 0 8px;font-size:14px">${plural(CFG.cExcl.length, 'cartão excluído', 'cartões excluídos')} um a um não ${CFG.cExcl.length === 1 ? 'volta' : 'voltam'} quando o baralho é baixado de novo.</p><button class="btn lite" id="gxr">Deixar voltar na próxima importação</button>` : ''}</div>`;
    ligaSeg(); on('#imp', () => $('#fq').click()); on('#novosb', () => buscaNovas(false, true));
    on('#gx1', () => marcaCartoes({ tit: 'Excluir cartões', sub: 'Marque um ou vários. Use a busca para achar o cartão.', base: [...C.values()].sort((a, b) => (a.ord || 0) - (b.ord || 0)), rot: n => 'Excluir ' + plural(n, 'cartão', 'cartões'), vazio: 'Fechar sem excluir', perigo: true, cat: true,
      fim: ids => { if (!ids.length) return; confirma(ids.length === 1 ? 'Excluir este cartão?' : `Excluir ${ids.length} cartões?`, 'O cartão e o progresso dele serão apagados deste aparelho. Não dá para desfazer.', 'Excluir', async () => { const n = await excluiCartoes(ids, true); toast(plural(n, 'cartão excluído', 'cartões excluídos') + '.'); telaCartoes(); }, true); } }));
    on('#gxb', () => { const lg = todosG(); folha(`<h2>Excluir um conteúdo</h2><ul class="lista">${lg.map(([n, ids], i) => `<li class="bar-li"><span><b>${esc(n)}</b><small>${plural(ids.length, 'cartão', 'cartões')}</small></span><button class="btn perigo mini" data-x="${i}">Excluir</button></li>`).join('')}</ul><div class="stack" style="margin-top:12px"><button class="btn sec" id="gf">Fechar</button></div>`, el => {
      el.querySelector('#gf').onclick = fechaFolha;
      el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => excluiGrupo(...lg[+b.dataset.x])); }); });
    on('#gxt', () => confirma('Excluir todos os cartões?', `${plural(C.size, 'cartão', 'cartões')}, com todo o progresso e o histórico de revisões, serão apagados deste aparelho. As questões não são afetadas. Não dá para desfazer.`, 'Excluir tudo', async () => { await excluiTodosCartoes(); toast('Todos os cartões foram excluídos.'); telaCartoes(); }, true));
    on('#gxr', () => { CFG.cExcl = []; salvaCfg(); toast('Pronto. Eles voltam quando você baixar ou importar o baralho de novo.'); telaCartoes(); });
    on('#est', () => { CFG.statsAba = 'c'; salvaCfg(); vai('stats'); });
    return;
  }
  const fh = cFila(), qh = fh.rev.length + fh.novos.length;
  CFG.tlMs = (CFG.tlMs || []).filter(m => gs.some(g => g.mat === m));
  const contsV = gs.filter(g => !CFG.tlMs.length || CFG.tlMs.includes(g.mat)).flatMap(g => g.conts);
  CFG.tlCs = (CFG.tlCs || []).filter(k => contsV.some(c => c.mat + ' \u203a ' + c.nome === k));
  if (CFG.tlT && !tipos.includes(CFG.tlT)) CFG.tlT = '';
  const esc_ = CFG.tlModo === 'esc';
  const daQual = c => CFG.tlQ === 'err' ? (CP.get(c.id) || {}).err > 0 : CFG.tlQ === 'novos' ? !cVisto(c.id) : CFG.tlQ === 'img' ? temImg(c) : true;
  const tlFiltro = () => cAtivos().filter(c => (!CFG.tlMs.length || CFG.tlMs.includes(cMat(c))) && (!CFG.tlCs.length || CFG.tlCs.includes(cKey(c))) && (!CFG.tlT || cTipoDe(c) === CFG.tlT));
  const marc = [...TL_SEL].filter(id => C.has(id));
  const pool = !esc_ ? cAtivos() : marc.length ? marc.map(id => C.get(id)) : tlFiltro().filter(daQual);
  const tlQt = CFG.tlN === 'todos' || (esc_ && marc.length) ? pool.length : Math.min(+CFG.tlN || 20, pool.length);
  const chip = (g, v, r, on_) => `<button class="chip ${on_ ? 'on' : ''}" data-g="${g}" data-v="${esc(v)}">${r}</button>`;
  const remC = NOVOS_REMOTOS.filter(a => +a.c > 0);
  view.innerHTML = `${seg}${remC.length ? `<div class="card destaque"><h3>${remC.length === 1 ? 'Baralho novo ou atualizado' : 'Baralhos novos ou atualizados'}</h3><p class="mut" style="margin:4px 0 12px">${remC.map(a => esc(a.banco || a.nome)).join('<br>')}</p><button class="btn" id="novosb">Baixar agora</button></div>` : ''}${CSES && !CSES.fim ? `<div class="card" style="border:2px solid var(--sea)"><h3>Rodada em andamento</h3><p class="mut" style="margin:4px 0 12px">${esc(CSES.tit)} · cartão ${Math.min(CSES.i + 1, CSES.ids.length)} de ${CSES.ids.length}</p>
      <div class="row"><button class="btn" id="cont">Continuar</button><button class="btn sec" id="desc">Descartar</button></div></div>` : ''}
    <div class="hero"><div class="big">${qh}</div><p>${qh ? 'cartões para hoje' : 'Cartões em dia por hoje.'}</p>
      <div class="duo"><div><b>${fh.rev.length}</b><span>revisões vencidas</span></div><div><b>${fh.novos.length}</b><span>novos (meta ${+CFG.metaCartoes || 0}/dia)</span></div></div>
      ${qh ? `<button class="btn" id="vai">${ICO.play}Começar a estudar</button>` : (fh.novosTotal ? `<button class="btn" id="mais">${ICO.play}Estudar mais 10 novos</button>` : '')}</div>
    <div class="card"><h3>Montar um treino</h3>
      <div class="modo"><button class="${esc_ ? '' : 'on'}" data-m="ale">${ICO.dado}<b>Aleatório</b><span>O app sorteia entre todos os seus cartões</span></button>
        <button class="${esc_ ? 'on' : ''}" data-m="esc">${ICO.lista}<b>Eu escolho</b><span>Por matéria, conteúdo, tipo ou cartão por cartão</span></button></div>
      ${esc_ ? `${gs.length > 1 ? `<p class="rot">Matéria</p><div class="chips">${chip('m', '', 'Todas', !CFG.tlMs.length)}${gs.map(g => chip('m', g.mat, esc(g.mat) + ' <i>' + g.total + '</i>', CFG.tlMs.includes(g.mat))).join('')}</div>` : ''}
        ${contsV.length > 1 ? `<p class="rot">Conteúdo</p><div class="chips">${chip('c', '', 'Todos', !CFG.tlCs.length)}${contsV.map(c => chip('c', c.mat + ' \u203a ' + c.nome, esc(c.nome) + ' <i>' + c.total + '</i>', CFG.tlCs.includes(c.mat + ' \u203a ' + c.nome))).join('')}</div>` : ''}
        ${tipos.length > 1 ? `<p class="rot">Tipo de cartão</p><div class="chips">${chip('t', '', 'Todos', !CFG.tlT)}${tipos.map(t => chip('t', t, esc(TIPOS_C[t] || t), CFG.tlT === t)).join('')}</div>` : ''}
        <p class="rot">Quais</p><div class="chips">${[['todos', 'Todos'], ['err', 'Que já errei'], ['novos', 'Que nunca vi'], ['img', 'Com imagem']].map(([v, r]) => chip('q', v, r, !marc.length && CFG.tlQ === v)).join('')}</div>
        <button class="pick ${marc.length ? 'on' : ''}" id="pick">${ICO.lista}<span><b>${marc.length ? plural(marc.length, 'cartão marcado', 'cartões marcados') : 'Escolher cartão por cartão'}</b><small>${marc.length ? 'Toque para mudar a seleção' : 'Marque na lista só os que quer treinar'}</small></span>${marc.length ? '<i id="limpa" role="button" aria-label="Limpar seleção">×</i>' : ''}</button>` : ''}
      ${esc_ && marc.length ? '' : `<p class="rot">Quantos cartões</p><div class="chips">${[['10', '10'], ['20', '20'], ['30', '30'], ['50', '50'], ['todos', 'Todos']].map(([v, r]) => chip('n', v, r, CFG.tlN === v)).join('')}</div>`}
      <button class="btn" id="tlvai" ${tlQt ? '' : 'disabled'} style="margin-top:16px">${tlQt ? `${ICO.play}${esc_ ? 'Treinar' : 'Sortear e treinar'} (${tlQt})` : 'Nenhum cartão com esse filtro'}</button>
      <p class="mut" style="font-size:13px;margin:10px 0 0">A ordem é sorteada. Este treino também conta na revisão espaçada.</p></div>
    <div class="kpis"><div class="kpi"><b>${hojeN}</b><span>revistos hoje</span></div><div class="kpi"><b>${cAtivos().length}</b><span>cartões no total</span></div></div>
    <div class="stack"><button class="btn lite" id="est">Ver estatísticas dos cartões</button></div>`;
  ligaSeg(); on('#est', () => { CFG.statsAba = 'c'; salvaCfg(); vai('stats'); }); on('#novosb', () => buscaNovas(false, true));
  const redes = () => { const y = window.scrollY; salvaCfg(); telaCartoes(); window.scrollTo(0, y); };
  on('#vai', () => iniciaCartoes([...fh.rev.map(c => c.id), ...fh.novos.map(c => c.id)], 'Cartões de hoje'));
  on('#mais', () => iniciaCartoes(cAtivos().filter(c => !cVisto(c.id)).sort((a, b) => (a.ord || 0) - (b.ord || 0)).slice(0, 10).map(c => c.id), 'Novos extras'));
  on('#cont', () => vai('csessao'));
  on('#desc', () => { CSES = null; salvaCSes(); telaCartoes(); });
  on('#tlvai', () => iniciaCartoes(embaralha(pool.map(c => c.id)).slice(0, tlQt), esc_ ? 'Meu treino' : 'Treino aleatório'));
  view.querySelectorAll('.modo button').forEach(b => b.addEventListener('click', () => { CFG.tlModo = b.dataset.m; redes(); }));
  view.querySelectorAll('.chip[data-g]').forEach(c => c.addEventListener('click', () => {
    const g = c.dataset.g, v = c.dataset.v;
    const alterna = (k, v) => { if (!v) CFG[k] = []; else CFG[k] = CFG[k].includes(v) ? CFG[k].filter(x => x !== v) : [...CFG[k], v]; };
    if (g === 'm') alterna('tlMs', v); else if (g === 'c') alterna('tlCs', v);
    else if (g === 't') CFG.tlT = v; else if (g === 'q') { CFG.tlQ = v; TL_SEL.clear(); } else CFG.tlN = v;
    redes();
  }));
  on('#pick', e => {
    if (e.target.id === 'limpa') { TL_SEL.clear(); redes(); return; }
    marcaCartoes({ tit: 'Escolher cartões', base: tlFiltro(), sel: marc, rot: n => 'Usar ' + plural(n, 'cartão', 'cartões'), vazio: 'Fechar sem marcar', cat: true,
      fim: ids => { TL_SEL.clear(); ids.forEach(id => TL_SEL.add(id)); redes(); } });
  });
}
function telaStatsCartoes() {
  const L = CLOG.filter(l => C.has(l.id)), at = cAtivos(), d = hoje();
  if (!L.length) { view.innerHTML = `<p class="vazio">${C.size ? 'Revise alguns cartões para ver as estatísticas aqui.' : 'Importe um baralho de cartões na aba Cartões.'}</p>`; return; }
  const lemb = L.filter(l => l.n > 0).length, ms = L.reduce((s, l) => s + (l.ms || 0), 0);
  const vistos = at.filter(c => cVisto(c.id)).length, maduros = at.filter(c => (CP.get(c.id) || {}).box === 5).length;
  const dias = new Set(L.map(l => diaDe(new Date(l.t)))); let seq = 0; for (let k = dias.has(d) ? d : d - 1; dias.has(k); k--) seq++;
  const cx = [0, 0, 0, 0, 0, 0]; at.forEach(c => { const p = CP.get(c.id); cx[p && p.n ? p.box : 0]++; });
  const prev = []; for (let k = 0; k < 7; k++) prev.push(at.filter(c => { const p = CP.get(c.id); return p && p.n && (k === 0 ? p.due <= d : p.due === d + k); }).length);
  const mxP = Math.max(1, ...prev), nomeDia = k => k === 0 ? 'hoje' : k === 1 ? 'amanhã' : new Date(Date.now() + k * 864e5).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
  const sem = []; for (let k = 7; k >= 0; k--) { const l = L.filter(x => { const dd = diaDe(new Date(x.t)); return dd >= d - 7 * k - 6 && dd <= d - 7 * k; }); sem.push({ n: l.length, ok: l.filter(x => x.n > 0).length, rot: k === 0 ? 'esta' : '-' + k }); }
  const mxS = Math.max(1, ...sem.map(s => s.n));
  const agr = fn => { const g = {}; L.forEach(l => { const k = fn(C.get(l.id)); const o = g[k] || (g[k] = { n: 0, ok: 0 }); o.n++; if (l.n > 0) o.ok++; }); return Object.entries(g).sort((a, b) => pct(a[1].ok, a[1].n) - pct(b[1].ok, b[1].n)); };
  const notas = [0, 1, 2, 3].map(n => L.filter(l => l.n === n).length), mxN = Math.max(1, ...notas);
  const piores = at.filter(c => (CP.get(c.id) || {}).err > 0).sort((a, b) => CP.get(b.id).err - CP.get(a.id).err).slice(0, 15);
  view.innerHTML = `<div class="kpis"><div class="kpi"><b>${pct(lemb, L.length)}%</b><span>lembrados (retenção)</span></div><div class="kpi"><b>${L.length}</b><span>revisões feitas</span></div>
      <div class="kpi"><b>${vistos}/${at.length}</b><span>cartões já vistos</span></div><div class="kpi"><b>${(ms / L.length / 1000).toFixed(1).replace('.', ',')} s</b><span>tempo médio por cartão</span></div>
      <div class="kpi"><b>${seq}</b><span>${seq === 1 ? 'dia seguido' : 'dias seguidos'} com cartões</span></div><div class="kpi"><b>${maduros}</b><span>dominados (caixa 5)</span></div></div>
    <div class="card"><h3>Revisões dos próximos 7 dias</h3><div class="cols c7">${prev.map((n, k) => `<div><b>${n || ''}</b><i class="${n ? '' : 'vz'}" style="height:${Math.max(2, n / mxP * 100)}px"></i><span>${nomeDia(k)}</span></div>`).join('')}</div>
      <p class="mut" style="margin:10px 0 0;font-size:14px">"Hoje" inclui os atrasados. Cartões novos entram além disso (meta ${+CFG.metaCartoes || 0}/dia).</p></div>
    <div class="card"><h3>Caixas</h3><div class="caixas">${cx.map((n, i) => `<div><b>${n}</b><span>${i ? 'caixa ' + i : 'novos'}</span></div>`).join('')}</div>
      <p class="mut" style="margin:10px 0 0;font-size:14px">Errei volta para a caixa 1. Difícil fica na mesma caixa. Bom sobe uma. Fácil sobe duas.</p></div>
    <div class="card"><h3>Como você se avaliou</h3><div class="bars">${NOTAS.map(([rot], n) => `<div class="bar"><span>${rot}</span><span class="v">${pct(notas[n], L.length)}% · ${notas[n]}</span><div class="tr"><i class="${n === 0 ? 'lo' : n === 1 ? 'mid' : 'hi'}" style="width:${notas[n] / mxN * 100}%"></i></div></div>`).join('')}</div></div>
    <div class="card"><h3>Evolução semanal</h3><p class="mut" style="margin:0;font-size:14px">% lembrados (altura = quantidade revista)</p>
      <div class="cols">${sem.map(s => `<div><b>${s.n ? pct(s.ok, s.n) + '%' : ''}</b><i class="${s.n ? '' : 'vz'}" style="height:${Math.max(2, s.n / mxS * 100)}px"></i><span>${s.rot}</span></div>`).join('')}</div></div>
    <div class="card"><h3>Por matéria</h3><div class="bars">${agr(cMat).map(([k, v]) => barra(k, v.ok, v.n)).join('')}</div></div>
    <div class="card"><h3>Por conteúdo</h3><div class="bars">${agr(cKey).map(([k, v]) => barra(k, v.ok, v.n)).join('')}</div></div>
    <div class="card"><h3>Por tipo de cartão</h3><div class="bars">${agr(c => TIPOS_C[cTipoDe(c)]).map(([k, v]) => barra(k, v.ok, v.n)).join('')}</div></div>
    ${piores.length ? `<div class="card"><h3>Os que você mais erra</h3><ul class="lista">${piores.map(c => { const p = CP.get(c.id); return `<li><b>${txt(c.frente)}</b><small>${txt(c.verso)} · ${p.err} erro(s) em ${p.n}</small></li>`; }).join('')}</ul>
      <button class="btn" id="treina" style="margin-top:12px">Treinar estes ${piores.length}</button></div>` : ''}`;
  const t = view.querySelector('#treina'); t && t.addEventListener('click', () => iniciaCartoes(embaralha(piores.map(c => c.id)), 'Mais errados'));
}
function importaCartoes(lista, dados, nome, erros, lote, novosL) {
  let novos = 0, atual = 0, pul = 0, ord = Math.max(0, ...[...C.values()].map(c => c.ord || 0));
  const excl = new Set(CFG.cExcl || []);
  const IMG = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
  const pend = CFG.cCatP || {};
  for (const raw of lista) {
    if (!raw || typeof raw.id !== 'string' || !raw.frente || !raw.verso) { erros.push(`${raw && raw.id ? raw.id : nome}: cartão sem id, frente ou verso`); continue; }
    if (excl.has(raw.id.trim())) { pul++; continue; }
    const velho = C.get(raw.id);
    const c = {
      id: raw.id.trim(), baralho: String(raw.baralho || dados.baralho || nome.replace(/\.json$/i, '')), materia: String(raw.materia || dados.materia || ''),
      fonte: String(raw.fonte || dados.fonte || ''), topico: raw.topico ? String(raw.topico) : '', tipo: String(raw.tipo || 'fato'),
      frente: String(raw.frente), verso: String(raw.verso), extra: raw.extra ? String(raw.extra) : '', porque: raw.porque ? String(raw.porque) : '', ref: raw.ref ? String(raw.ref) : '', dica: raw.dica ? String(raw.dica) : '',
      lf: raw.lf === 'en' ? 'en' : 'pt', lv: raw.lv === 'en' ? 'en' : 'pt', figura: limpaSVG(raw.figura), figura_verso: limpaSVG(raw.figura_verso),
      imagem: typeof raw.imagem === 'string' && IMG.test(raw.imagem) ? raw.imagem : '',
      imagem_verso: typeof raw.imagem_verso === 'string' && IMG.test(raw.imagem_verso) ? raw.imagem_verso : '', ativa: raw.ativa !== false,
      ord: velho ? velho.ord : ++ord, arquivo: nome, imp: Date.now()
    };
    // classificação: a que você escolheu vale sobre a do arquivo
    const pd = pend[c.id];
    if (velho && velho.catU) { c.materia = velho.materia; c.conteudo = velho.conteudo; c.catU = velho.catU; }
    else if (pd) { c.materia = pd.m; c.conteudo = pd.ct; c.catU = pd.u; delete pend[c.id]; }
    else {
      c.materia = c.materia || adivinhaMat([raw.fonte, dados.fonte, c.baralho, nome].join(' '));
      c.conteudo = String(raw.conteudo || dados.conteudo || c.baralho);
      if (!velho && novosL) novosL.push(c);
    }
    if (velho) atual++; else novos++;
    C.set(c.id, c); lote.push(c);
  }
  return { novos, atual, pul };
}

/* ---------- início ---------- */
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aplicaTema);
view.addEventListener('click', e => {
  const f = e.target.closest('.fig'); if (!f || e.target.closest('button,summary,a')) return;
  const svg = f.querySelector('svg') || f.querySelector('img'); if (!svg) return;
  folha(`<div class="${f.className} zoom">${svg.outerHTML}</div><p class="mut" style="text-align:center;font-size:14px;margin:6px 0 12px">Gire o iPhone para ver ainda maior.</p><button class="btn sec" id="fz">Fechar</button>`, el => el.querySelector('#fz').onclick = fechaFolha);
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && VIEW === 'hoje' && !document.body.classList.contains('foco')) telaHoje(); });
(async () => {
  try {
    await abreDB(); await carrega(); aplicaTema();
    vai(SES && !SES.fim && SES.modo === 'simulado' ? 'sessao' : 'hoje');
    if (navigator.onLine !== false && location.protocol !== 'file:') buscaNovas(true);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  } catch (e) {
    view.innerHTML = `<div class="card"><h3>Não foi possível abrir o banco</h3><p class="mut">${esc(e && e.message || e)}</p><p class="mut">No iPhone, abra pelo Safari (não em aba privada) e adicione à Tela de Início.</p></div>`;
  }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // quando uma versão nova do app assume, recarrega na hora (a sessão em andamento fica salva)
    const tinha = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (tinha && !window.__recarregou) { window.__recarregou = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {});
  }
})();
}
