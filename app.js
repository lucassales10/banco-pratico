/* Banco Prático — app de questões para a prova de Praticante de Prático
   Dados ficam no aparelho (IndexedDB). Formato dos arquivos: ver FORMATO.md. */
'use strict';
{
const VERSAO = '1.2.0';
const INTERVALOS = [1, 3, 7, 15, 30];           // dias por caixa (Leitner)
const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const LETRAS = 'ABCDE';
const idx = q => q.alternativas.map((_, i) => i);
const pesoDe = q => (q && q.peso > 0 ? q.peso : 1);
const fmtPt = x => (Math.round(x * 10) / 10).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const TIPOS = { direta: 'Direta', vf: 'V/F em sequência', quais: 'Quais estão certas' };

/* ---------- utilidades ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const txt = s => esc(s).replace(/\n/g, '<br>');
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
  const r = indexedDB.open('banco-pratico', 1);
  r.onupgradeneeded = () => {
    const d = r.result;
    d.createObjectStore('q', { keyPath: 'id' });       // questões
    d.createObjectStore('p', { keyPath: 'id' });       // progresso por questão
    d.createObjectStore('log', { autoIncrement: true });// cada resposta
    d.createObjectStore('meta');                       // configurações, sessão, etc.
  };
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
let VIEW = 'hoje';
let relogio = null;

const CFG_PADRAO = { metaNovas: 50, tema: 'auto', simN: 50, simMin: 120, simCorte: 60, filtros: {} };

async function carrega() {
  (await todos('q')).forEach(q => Q.set(q.id, q));
  (await todos('p')).forEach(p => P.set(p.id, p));
  LOG = await todos('log');
  CFG = Object.assign({}, CFG_PADRAO, await metaLe('cfg', {}));
  CONT = await metaLe('cont', []);
  SIMS = await metaLe('sims', []);
  SES = await metaLe('sessao', null);
}
const salvaCfg = () => metaGrava('cfg', CFG);
const salvaSes = () => metaGrava('sessao', SES);

/* ---------- interface básica ---------- */
const view = $('#view');
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2600); }
function folha(html, liga) {
  const s = $('#sheet'); $('#sheet-in').innerHTML = html; s.hidden = false;
  s.onclick = e => { if (e.target === s) fechaFolha(); };
  liga && liga($('#sheet-in'));
}
function fechaFolha() { $('#sheet').hidden = true; $('#sheet-in').innerHTML = ''; }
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
  VIEW = v; clearInterval(relogio); relogio = null; window.scrollTo(0, 0);
  ({ hoje: telaHoje, estudar: telaEstudar, simulado: telaSimulado, stats: telaStats, banco: telaBanco, sessao: telaSessao })[v]();
}
$('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) vai(b.dataset.v); });
$('#voltar').addEventListener('click', () => {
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
  const restantes = Math.max(0, CFG.metaNovas - novasHojeFeitas());
  const novasDisp = at.filter(q => !vista(q.id)).sort((a, b) => (a.ord || 0) - (b.ord || 0));
  return { rev, novas: novasDisp.slice(0, restantes), novasTotal: novasDisp.length, restantes };
}

/* ---------- registro de respostas (revisão espaçada) ---------- */
async function registra(id, ok, ms, modo) {
  const d = hoje();
  const p = P.get(id) || { id, box: 0, due: 0, ok: 0, err: 0, n: 0, ms: 0, upd: 0 };
  const primeira = p.n === 0;
  if (ok) { p.box = Math.min(p.box + 1, 5); p.ok++; } else { p.box = 1; p.err++; }
  p.due = d + INTERVALOS[p.box - 1];
  p.n++; p.ms += Math.min(ms, 600000); p.upd = Date.now(); p.ult = ok ? 1 : 0;
  P.set(id, p);
  const reg = { t: Date.now(), id, ok: ok ? 1 : 0, ms: Math.min(ms, 600000), m: modo };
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
  SES = { modo, ids, i: 0, resp: {}, perm: {}, ini: Date.now(), lim: op.min ? op.min * 60000 : null, corte: op.corte || null, tit: op.tit || 'Estudo' };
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
const explicaHTML = (q, ok, letraCerta) =>
  `<div class="exp"><span class="vd ${ok ? 'ok' : 'no'}">${ok ? 'Certo.' : 'Errado. A correta é a ' + letraCerta + '.'}</span>${txt(q.explicacao || '')}${figExp(q)}</div>`;
const figExp = q => q.figura_explicacao ? `<div class="fig figexp">${q.figura_explicacao}</div>` : '';

function telaSessao() {
  if (!SES) { vai('hoje'); return; }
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
  h += questaoHTML(q, perm, r ? r.sel : null, revelada);
  if (revelada) {
    h += explicaHTML(q, r.ok, LETRAS[perm.indexOf(q.correta)]);
    h += `<div class="acoes"><button class="btn sec" id="cont">Contestar</button><button class="btn" id="prox">${SES.i === SES.ids.length - 1 ? 'Ver resumo' : 'Próxima'}</button></div>`;
  }
  if (sim) h += `<div class="simnav"><button class="btn sec" id="ant" ${SES.i === 0 ? 'disabled' : ''}>Anterior</button><button class="btn sec" id="seg">${SES.i === SES.ids.length - 1 ? 'Revisar' : 'Próxima'}</button></div>
    <div class="row" style="margin-top:10px"><button class="btn lite" id="mapa">Mapa</button><button class="btn" id="entrega">Entregar</button></div>`;
  view.innerHTML = h;
  view.querySelectorAll('.alt').forEach(b => b.addEventListener('click', () => responde(+b.dataset.o)));
  const on = (s, f) => { const e = view.querySelector(s); e && e.addEventListener('click', f); };
  on('#prox', () => { if (SES.i === SES.ids.length - 1) terminaEstudo(); else { SES.i++; salvaSes(); window.scrollTo(0, 0); telaSessao(); } });
  on('#cont', () => contestar(id));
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
  const ok = oi === q.correta;
  SES.resp[id] = { sel: oi, ok, ms };
  await registra(id, ok, ms, SES.modo);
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
    await registra(id, r.ok, r.ms || 0, 'simulado');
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
  if (!total) {
    view.innerHTML = `<div class="hero"><h2>Bem-vindo ao Banco Prático</h2><p>Seu banco ainda está vazio. Importe um arquivo .json de questões gerado pelo Claude para começar.</p>
      <div style="margin-top:16px"><button class="btn" id="imp">Importar questões</button></div></div>
      <div class="card"><h3>Como funciona</h3><p class="mut" style="margin:0">1. Peça um lote de questões ao Claude.<br>2. Salve o arquivo .json no app Arquivos (Drive ou iCloud).<br>3. Toque em Importar e escolha o arquivo.<br>Tudo funciona offline depois disso.</p></div>`;
    view.querySelector('#imp').onclick = () => $('#fq').click();
    return;
  }
  const f = filaHoje(), d = hoje();
  const semana = LOG.filter(l => l.t > Date.now() - 7 * 864e5), okSem = semana.filter(l => l.ok).length;
  const feitasHoje = LOG.filter(l => diaDe(new Date(l.t)) === d).length;
  const cont = SES && !SES.fim;
  const qtd = f.rev.length + f.novas.length;
  view.innerHTML = `${cont ? `<div class="card" style="border:2px solid var(--sea)"><h3>${SES.modo === 'simulado' ? 'Simulado em andamento' : 'Sessão em andamento'}</h3>
      <p class="mut" style="margin:4px 0 12px">${esc(SES.tit)} · questão ${SES.i + 1} de ${SES.ids.length}${SES.lim ? ' · ' + mmss(SES.ini + SES.lim - Date.now()) + ' restantes' : ''}</p>
      <div class="row"><button class="btn" id="cont">Continuar</button><button class="btn sec" id="desc">Descartar</button></div></div>` : ''}
    <div class="hero"><div class="big">${qtd}</div><p>${qtd ? 'questões para hoje' : 'Tudo em dia por hoje.'}</p>
      <div class="duo"><div><b>${f.rev.length}</b><span>revisões vencidas</span></div><div><b>${f.novas.length}</b><span>novas (meta ${CFG.metaNovas}/dia)</span></div></div>
      ${qtd ? '<button class="btn" id="vai">Começar</button>' : (f.novasTotal ? '<button class="btn sec" id="mais">Fazer mais 20 novas</button>' : '')}</div>
    <div class="kpis"><div class="kpi"><b>${feitasHoje}</b><span>respondidas hoje</span></div><div class="kpi"><b>${semana.length ? pct(okSem, semana.length) + '%' : '–'}</b><span>acerto em 7 dias</span></div>
      <div class="kpi"><b>${total}</b><span>questões no banco</span></div><div class="kpi"><b>${f.novasTotal}</b><span>ainda não vistas</span></div></div>
    ${CONT.length ? `<div class="card"><h3>${plural(CONT.length, 'contestação pendente', 'contestações pendentes')}</h3><p class="mut" style="margin:0 0 8px">Exporte em Banco e mande para o Claude corrigir.</p><button class="link" id="irb">Ir para Banco</button></div>` : ''}`;
  const on = (s, fn) => { const e = view.querySelector(s); e && e.addEventListener('click', fn); };
  on('#vai', () => iniciaSessao('hoje', [...f.rev.map(q => q.id), ...embaralha(f.novas.map(q => q.id))], { tit: 'Sessão de hoje' }));
  on('#mais', () => { const novas = ativas().filter(q => !vista(q.id)).sort((a, b) => (a.ord || 0) - (b.ord || 0)).slice(0, 20); iniciaSessao('estudo', novas.map(q => q.id), { tit: 'Novas extras' }); });
  on('#cont', () => vai('sessao'));
  on('#desc', () => confirma('Descartar a sessão?', 'As respostas já dadas continuam registradas no seu desempenho.', 'Descartar', () => { SES = null; salvaSes(); vai('hoje'); }, true));
  on('#irb', () => vai('banco'));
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
  view.innerHTML = `<div class="card">
    <label class="f"><span>Matéria</span><select data-k="materia">${opcoes(unicos(at, 'materia'), F.materia, 'Todas as matérias')}</select></label>
    <label class="f"><span>Fonte</span><select data-k="fonte">${opcoes(unicos(base1, 'fonte'), F.fonte, 'Todas as fontes')}</select></label>
    <label class="f"><span>Tópico</span><select data-k="topico">${opcoes(unicos(base2, 'topico'), F.topico, 'Todos os tópicos')}</select></label>
    <div class="grid2"><label class="f"><span>Nível</span><select data-k="nivel"><option value="">Todos</option>${[1, 2, 3].map(n => `<option value="${n}" ${String(n) === String(F.nivel) ? 'selected' : ''}>${n} · ${['básico', 'aplicação', 'avançado'][n - 1]}</option>`).join('')}</select></label>
    <label class="f"><span>Formato</span><select data-k="tipo"><option value="">Todos</option>${Object.entries(TIPOS).map(([k, v]) => `<option value="${k}" ${k === F.tipo ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
    <label class="f"><span>Situação</span><select data-k="sit">${[['', 'Todas'], ['nova', 'Nunca vistas'], ['errei', 'Que já errei'], ['ultima', 'Errei na última vez'], ['cx1', 'Na caixa 1 (mais fracas)'], ['vencida', 'Revisão vencida']].map(([k, v]) => `<option value="${k}" ${k === F.sit ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label class="f" style="margin:0"><span>Quantidade</span><div class="chips">${['10', '20', '50', 'todas'].map(n => `<button class="chip ${F.qtd === n ? 'on' : ''}" data-q="${n}">${n === 'todas' ? 'Todas' : n}</button>`).join('')}</div></label></div>
    <button class="btn" id="vai" ${sel.length ? '' : 'disabled'}>${sel.length ? `Estudar ${F.qtd === 'todas' ? sel.length : Math.min(+F.qtd, sel.length)} de ${sel.length}` : 'Nenhuma questão com esses filtros'}</button>`;
  view.querySelectorAll('select').forEach(s => s.addEventListener('change', () => { CFG.filtros = Object.assign(F, { [s.dataset.k]: s.value }); salvaCfg(); telaEstudar(); }));
  view.querySelectorAll('.chip').forEach(c => c.addEventListener('click', () => { CFG.filtros = Object.assign(F, { qtd: c.dataset.q }); salvaCfg(); telaEstudar(); }));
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

/* ---------- tela Desempenho ---------- */
function telaStats() {
  cabecalho('Desempenho');
  const at = ativas();
  if (!LOG.length) { view.innerHTML = '<p class="vazio">Responda algumas questões para ver seu desempenho aqui.</p>'; return; }
  const ok = LOG.filter(l => l.ok).length, ms = LOG.reduce((s, l) => s + (l.ms || 0), 0);
  const vistas = at.filter(q => vista(q.id)).length;
  const agrupa = k => {
    const g = {}; at.forEach(q => { const p = P.get(q.id); if (!p || !p.n) return; const o = g[q[k]] || (g[q[k]] = { n: 0, ok: 0 }); o.n += p.n; o.ok += p.ok; });
    return Object.entries(g).sort((a, b) => pct(a[1].ok, a[1].n) - pct(b[1].ok, b[1].n));
  };
  const cx = [0, 0, 0, 0, 0, 0]; at.forEach(q => { const p = P.get(q.id); cx[p && p.n ? p.box : 0]++; });
  const d = hoje(), sem = [];
  for (let k = 7; k >= 0; k--) {
    const ini = d - 7 * k - 6, fim = d - 7 * k;
    const l = LOG.filter(x => { const dd = diaDe(new Date(x.t)); return dd >= ini && dd <= fim; });
    sem.push({ n: l.length, ok: l.filter(x => x.ok).length, rot: k === 0 ? 'esta' : '-' + k });
  }
  const maxN = Math.max(1, ...sem.map(s => s.n));
  const piores = at.filter(q => { const p = P.get(q.id); return p && p.err > 0; })
    .sort((a, b) => { const pa = P.get(a.id), pb = P.get(b.id); return (pb.err - pa.err) || (pb.err / pb.n - pa.err / pa.n); }).slice(0, 20);
  const topicos = agrupa('topico');
  view.innerHTML = `<div class="kpis"><div class="kpi"><b>${pct(ok, LOG.length)}%</b><span>acerto geral</span></div><div class="kpi"><b>${LOG.length}</b><span>respostas dadas</span></div>
      <div class="kpi"><b>${vistas}/${at.length}</b><span>questões já vistas</span></div><div class="kpi"><b>${mmss(ms / LOG.length)}</b><span>tempo médio por questão</span></div></div>
    <div class="card"><h3>Revisão espaçada</h3><div class="caixas">${cx.map((n, i) => `<div><b>${n}</b><span>${i ? 'caixa ' + i : 'novas'}</span></div>`).join('')}</div>
      <p class="mut" style="margin:10px 0 0;font-size:14px">Caixas 1 a 5 voltam em 1, 3, 7, 15 e 30 dias. Errou, volta para a caixa 1.</p></div>
    <div class="card"><h3>Evolução semanal</h3><p class="mut" style="margin:0;font-size:14px">% de acerto (altura = quantidade respondida)</p>
      <div class="cols">${sem.map(s => `<div><b>${s.n ? pct(s.ok, s.n) + '%' : ''}</b><i class="${s.n ? '' : 'vz'}" style="height:${Math.max(2, s.n / maxN * 100)}px"></i><span>${s.rot}</span></div>`).join('')}</div></div>
    <div class="card"><h3>Por matéria</h3><div class="bars">${agrupa('materia').map(([k, v]) => barra(k, v.ok, v.n)).join('')}</div></div>
    <div class="card"><h3>Por fonte</h3><div class="bars">${agrupa('fonte').map(([k, v]) => barra(k, v.ok, v.n)).join('')}</div></div>
    <div class="card"><h3>Por tópico <span class="mut" style="font-weight:500;font-size:14px">(do mais fraco ao mais forte)</span></h3><div class="bars">${topicos.slice(0, 12).map(([k, v]) => barra(k, v.ok, v.n)).join('')}</div>
      ${topicos.length > 12 ? `<details style="margin-top:10px"><summary class="link">Ver todos os ${topicos.length} tópicos</summary><div class="bars" style="margin-top:10px">${topicos.slice(12).map(([k, v]) => barra(k, v.ok, v.n)).join('')}</div></details>` : ''}</div>
    ${piores.length ? `<div class="card"><h3>As que você mais erra</h3><ul class="lista">${piores.map(q => { const p = P.get(q.id); return `<li><details><summary><i class="dot"></i><span>${txt(q.enunciado.length > 120 ? q.enunciado.slice(0, 117) + '…' : q.enunciado)}<small>${esc(q.id)} · ${p.err} erro(s) em ${p.n}</small></span></summary><div class="det"><p><b>Correta:</b> ${txt(q.alternativas[q.correta])}</p><p class="mut">${txt(q.explicacao || '')}</p>${figExp(q)}</div></details></li>`; }).join('')}</ul>
      <button class="btn" id="treina" style="margin-top:12px">Estudar estas ${piores.length}</button></div>` : ''}
    ${SIMS.length ? `<div class="card"><h3>Simulados</h3><div class="bars">${SIMS.slice().reverse().map(s => (s.ptsTot ? barra(dataBR(s.t) + ' · ' + s.n + ' q', s.pts, s.ptsTot, ' pt · ' + mmss(s.tempo)) : barra(dataBR(s.t) + ' · ' + s.n + ' q', s.ok, s.n, ' · ' + mmss(s.tempo)))).join('')}</div></div>` : ''}`;
  const t = view.querySelector('#treina'); t && t.addEventListener('click', () => iniciaSessao('estudo', embaralha(piores.map(q => q.id)), { tit: 'Mais erradas' }));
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
      <div class="stack"><button class="btn" id="impq">Importar questões (.json)</button><button class="btn sec" id="indice" ${Q.size ? '' : 'disabled'}>Exportar índice para o Claude</button></div></div>
    <div class="card"><h3>Progresso entre aparelhos</h3><p class="mut" style="margin:0 0 12px;font-size:15px">Exporte para a pasta do Drive e importe no outro aparelho. Em conflito, vale o registro mais recente de cada questão.</p>
      <div class="row"><button class="btn sec" id="expp">Exportar</button><button class="btn sec" id="impp">Importar</button></div></div>
    <div class="card"><h3>Contestações</h3><p class="mut" style="margin:0 0 12px;font-size:15px">${CONT.length ? plural(CONT.length, 'contestação salva', 'contestações salvas') + '. Exporte e mande para o Claude corrigir as questões.' : 'Nenhuma contestação. Use o botão Contestar depois de responder uma questão.'}</p>
      ${CONT.length ? '<div class="row"><button class="btn sec" id="expc">Exportar</button><button class="btn sec" id="limc">Limpar</button></div>' : ''}</div>
    <div class="card"><h3>Ajustes</h3>
      <label class="f"><span>Tema</span><select id="tema">${[['auto', 'Automático (segue o iPhone)'], ['light', 'Claro'], ['dark', 'Escuro'], ['red', 'Noturno vermelho (passadiço)']].map(([k, v]) => `<option value="${k}" ${CFG.tema === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="f" style="margin:0"><span>Meta de questões novas por dia</span><input type="number" id="meta" min="0" max="1000" value="${CFG.metaNovas}" inputmode="numeric"></label></div>
    <div class="card"><h3>Zona de perigo</h3><p class="mut" style="margin:0 0 12px;font-size:15px">Apaga questões, progresso e histórico deste aparelho. Exporte o progresso antes.</p><button class="btn perigo" id="zera">Apagar tudo deste aparelho</button></div>
    <p class="mut" style="text-align:center;font-size:13px">Banco Prático ${VERSAO} · dados salvos só neste aparelho</p>`;
  const on = (s, f) => { const e = view.querySelector(s); e && e.addEventListener('click', f); };
  on('#impq', () => $('#fq').click());
  on('#impp', () => $('#fp').click());
  on('#indice', exportaIndice);
  on('#expp', exportaProgresso);
  on('#expc', exportaContestacoes);
  on('#limc', () => confirma('Limpar contestações?', 'Faça isso depois de mandar o arquivo para o Claude.', 'Limpar', async () => { CONT = []; await metaGrava('cont', CONT); telaBanco(); }, true));
  on('#zera', () => confirma('Apagar tudo?', 'Questões, progresso, simulados e contestações deste aparelho serão apagados. Não dá para desfazer.', 'Apagar tudo', async () => {
    for (const s of ['q', 'p', 'log', 'meta']) await limpa(s);
    Q.clear(); P.clear(); LOG = []; CONT = []; SIMS = []; SES = null; CFG = Object.assign({}, CFG_PADRAO); aplicaTema(); toast('Tudo apagado.'); vai('hoje');
  }, true));
  view.querySelector('#tema').addEventListener('change', e => { CFG.tema = e.target.value; salvaCfg(); aplicaTema(); });
  view.querySelector('#meta').addEventListener('change', e => { CFG.metaNovas = Math.max(0, +e.target.value || 0); salvaCfg(); toast('Meta atualizada.'); });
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
async function importaQuestoes(files) {
  let novas = 0, atual = 0, desat = 0; const erros = [];
  let ord = Math.max(0, ...[...Q.values()].map(q => q.ord || 0));
  const lote = [];
  for (const f of files) {
    let dados;
    try { dados = JSON.parse(await f.text()); } catch (e) { erros.push(`${f.name}: não é um JSON válido`); continue; }
    if (dados && dados.tipo === 'progresso-banco-pratico') { erros.push(`${f.name}: é um arquivo de progresso; use Importar em "Progresso entre aparelhos"`); continue; }
    const lista = Array.isArray(dados) ? dados : (dados && Array.isArray(dados.questoes) ? dados.questoes : null);
    if (!lista) { erros.push(`${f.name}: não encontrei a lista "questoes"`); continue; }
    for (const raw of lista) {
      const e = valida(raw); if (e) { erros.push(`${raw && raw.id ? raw.id : f.name}: ${e}`); continue; }
      const velho = Q.get(raw.id);
      const q = {
        id: raw.id.trim(), materia: raw.materia || 'Sem matéria', fonte: raw.fonte || 'Sem fonte', topico: raw.topico || 'Geral',
        nivel: [1, 2, 3].includes(+raw.nivel) ? +raw.nivel : 1, tipo: raw.tipo || 'direta', enunciado: String(raw.enunciado),
        afirmacoes: Array.isArray(raw.afirmacoes) && raw.afirmacoes.length ? raw.afirmacoes.map(a => ({ texto: String(a.texto || ''), certa: !!a.certa, porque: a.porque ? String(a.porque) : '' })) : null,
        alternativas: raw.alternativas.map(String), correta: raw.correta, explicacao: raw.explicacao ? String(raw.explicacao) : '',
        motivos: Array.isArray(raw.motivos) ? raw.motivos.map(m => String(m || '')) : null, peso: raw.peso !== undefined ? +raw.peso : null,
        resumo: raw.resumo ? String(raw.resumo) : '', figura: limpaSVG(raw.figura), figura_explicacao: limpaSVG(raw.figura_explicacao), ativa: raw.ativa !== false,
        ord: velho ? velho.ord : ++ord, arquivo: f.name, imp: Date.now()
      };
      if (velho) atual++; else novas++;
      if (!q.ativa) desat++;
      Q.set(q.id, q); lote.push(q);
    }
  }
  if (lote.length) await gravaVarios('q', lote);
  const msg = [`${plural(novas, 'questão nova', 'questões novas')}`, `${plural(atual, 'atualizada', 'atualizadas')}`];
  if (desat) msg.push(`${plural(desat, 'desativada', 'desativadas')}`);
  folha(`<h2>Importação concluída</h2><p style="font-size:18px">${msg.join(' · ')}</p>
    ${erros.length ? `<div class="card"><h3>${plural(erros.length, 'problema', 'problemas')}</h3><p class="mut" style="font-size:14px;margin:0">${erros.slice(0, 30).map(esc).join('<br>')}${erros.length > 30 ? '<br>…' : ''}</p></div>` : ''}
    <button class="btn" id="ok">OK</button>`, el => el.querySelector('#ok').onclick = () => { fechaFolha(); vai(VIEW === 'sessao' ? 'hoje' : VIEW); });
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
  const dados = { tipo: 'progresso-banco-pratico', versao: 1, exportado: new Date().toISOString(), progresso: [...P.values()], log: LOG, contestacoes: CONT, simulados: SIMS };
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
  const sc = new Set(SIMS.map(s => s.t)); (d.simulados || []).forEach(s => { if (s && !sc.has(s.t)) SIMS.push(s); }); SIMS.sort((a, b) => a.t - b.t); await metaGrava('sims', SIMS);
  folha(`<h2>Progresso importado</h2><p>${plural(np, 'questão atualizada', 'questões atualizadas')} · ${plural(novos.length, 'resposta nova no histórico', 'respostas novas no histórico')}.</p><button class="btn" id="ok">OK</button>`,
    el => el.querySelector('#ok').onclick = () => { fechaFolha(); vai(VIEW === 'sessao' ? 'hoje' : VIEW); });
}
$('#fp').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) importaProgresso(f); });

/* ---------- início ---------- */
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aplicaTema);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && VIEW === 'hoje' && !document.body.classList.contains('foco')) telaHoje(); });
(async () => {
  try {
    await abreDB(); await carrega(); aplicaTema();
    vai(SES && !SES.fim && SES.modo === 'simulado' ? 'sessao' : 'hoje');
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  } catch (e) {
    view.innerHTML = `<div class="card"><h3>Não foi possível abrir o banco</h3><p class="mut">${esc(e && e.message || e)}</p><p class="mut">No iPhone, abra pelo Safari (não em aba privada) e adicione à Tela de Início.</p></div>`;
  }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
}
