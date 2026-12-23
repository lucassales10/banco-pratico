// Maré de Luz — controles, telas e ciclo do jogo. As regras estão em logica.js; o desenho, em cena.js.
(() => {
'use strict';
const VERSAO = '1.0.0', L = Logica, $ = i => document.getElementById(i), corpo = document.body;
const CH = 'ml.estado', num = n => Math.floor(n).toLocaleString('pt-BR');
const S = Object.assign(L.novoEstado(), (() => { try { return JSON.parse(localStorage.getItem(CH)); } catch { return null; } })());
const guarda = () => { try { localStorage.setItem(CH, JSON.stringify(S)); } catch { /* sem espaço ou sem permissão: segue sem salvar */ } };
const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
const instalado = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
// Dynamic Island: aparelho de 59 pt ou mais de área segura no topo, com o jogo em tela cheia
const sonda = document.createElement('i'); sonda.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top,0px)'; corpo.append(sonda);
const veIlha = () => corpo.classList.toggle('ilha-real', instalado && sonda.offsetHeight >= 59);

const tela = $('tela');
let abriu = false; try { abriu = Cena.inicia(tela); } catch (e) { console.error(e); }
if (!abriu) { $('falha').hidden = false; $('capa').hidden = true; return; }
tela.addEventListener('webglcontextlost', e => e.preventDefault());
tela.addEventListener('webglcontextrestored', () => { Cena.inicia(tela); ajusta(); });

// ---------- estado ----------
let g, modo = 'menu', provando = null, lento = 0, clarao = 0, apaga = 0, menu = 1, tempo = 0, ultimaEtapa = 0, resumo = null;
const visual = id => { const a = L.ARRAIAS.find(x => x.id === id) || L.ARRAIAS[0], c = Modelos.cor; return { dorso: c(a.dorso), luz: c(a.luz).map(v => v * 1.25 + .02), ventre: c(a.ventre) }; };
let pele = visual(S.usa);
const semente = () => (Math.random() * 1e9) | 0;
function vitrine() { g = L.novoJogo(semente()); g.livre = true; g.mare = .72; Cena.reinicia(); }
function mostraMenu() { modo = 'menu'; corpo.className = 'menu'; veIlha(); fechaFolha(); vitrine(); pele = visual(S.usa); $('recorde').textContent = S.recorde ? `Recorde ${num(S.recorde)} · ${num(S.longe)} m` : 'Atravesse a noite até o amanhecer'; }
function comeca() {
  fechaFolha(); modo = 'jogo'; corpo.className = ''; veIlha(); g = L.novoJogo(semente()); Cena.reinicia(); pele = visual(S.usa); clarao = calmo ? 0 : .5; apaga = 0; lento = 0; ultimaEtapa = 0;
  ent.x = 0; ent.y = 0; ent.dedos.clear(); aula = S.aprendeu ? -1 : 0; aulaT = 0; mudaDica(); visto = {}; $('grito').replaceChildren(); $('etapa').className = ''; pinta(true);
}

// ---------- controles ----------
// O dedo é um manche: lados desviam, para baixo mergulha, para cima plana. Peteleco para cima ou toque curto: salto.
const ent = { x: 0, y: 0, salta: false, dedos: new Map(), teclas: new Set(), usou: { lado: 0, baixo: 0, cima: 0 } };
const area = $('toque'), CURSO = 32;
const px = () => 13.5 / Math.min(innerWidth, 480) * 1.35; // metros por ponto arrastado
area.addEventListener('pointerdown', e => {
  Som.liga(); if (modo === 'menu') { if ($('folha').hidden) comeca(); else fechaFolha(); return; }
  if (modo !== 'jogo') return; e.preventDefault(); try { area.setPointerCapture(e.pointerId); } catch { /* ponteiro já solto */ }
  if (ent.dedos.size) ent.salta = true; // segundo dedo
  ent.dedos.set(e.pointerId, { x: e.clientX, y: e.clientY, y0: e.clientY, x0: e.clientX, a: e.clientY, t: e.timeStamp, h: [[e.timeStamp, e.clientY]], saltou: false });
});
area.addEventListener('pointermove', e => {
  const d = ent.dedos.get(e.pointerId); if (!d || modo !== 'jogo') return;
  const dx = e.clientX - d.x; ent.x = L.prende(ent.x + dx * px(), -L.LARGURA, L.LARGURA); ent.usou.lado += Math.abs(dx); d.x = e.clientX; d.y = e.clientY;
  d.h.push([e.timeStamp, d.y]); while (d.h.length > 2 && e.timeStamp - d.h[0][0] > 110) d.h.shift();
  const sobe = d.h[0][1] - d.y;
  if (!d.saltou && sobe > 26 && sobe / Math.max(8, e.timeStamp - d.h[0][0]) > .42) { ent.salta = true; d.saltou = true; }
  if (d.saltou && sobe < 4) d.saltou = false;
  if (d.y - d.a > CURSO) d.a = d.y - CURSO; if (d.y - d.a < -CURSO) d.a = d.y + CURSO;
  const v = (d.y - d.a) / CURSO; ent.y = Math.abs(v) < .16 ? 0 : v;
});
const solta = e => { const d = ent.dedos.get(e.pointerId); if (!d) return; ent.dedos.delete(e.pointerId); if (e.type === 'pointerup' && e.timeStamp - d.t < 190 && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 12) ent.salta = true; if (!ent.dedos.size) ent.y = 0; };
area.addEventListener('pointerup', solta); area.addEventListener('pointercancel', solta);
for (const t of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(t, () => Som.liga(), { passive: true });
for (const t of ['touchmove', 'gesturestart']) document.addEventListener(t, e => { if (!e.target.closest?.('#folha')) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => e.preventDefault());
const TEC = { ArrowLeft: 'e', a: 'e', ArrowRight: 'd', d: 'd', ArrowDown: 'b', s: 'b', ArrowUp: 'c', w: 'c' };
addEventListener('keydown', e => {
  if (e.target.closest?.('button') && (e.key === ' ' || e.key === 'Enter')) return;
  if (e.key === 'Escape' || e.key === 'p') { if (modo === 'jogo') pausa(); else if (modo === 'pausa') volta(); else if (!$('folha').hidden && modo === 'menu') fechaFolha(); return; }
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (e.repeat) return; if (modo === 'menu') return $('folha').hidden ? comeca() : 0; ent.salta = true; return; }
  const k = TEC[e.key]; if (k) { e.preventDefault(); if (k === 'c' && !e.repeat) ent.salta = true; ent.teclas.add(k); }
});
addEventListener('keyup', e => { const k = TEC[e.key]; if (k) { ent.teclas.delete(k); if (k === 'b' || k === 'c') ent.y = 0; } });
const teclado = dt => { const k = ent.teclas; if (!k.size) return; if (k.has('e')) { ent.x = Math.max(-L.LARGURA, ent.x - 24 * dt); ent.usou.lado += 200 * dt; } if (k.has('d')) { ent.x = Math.min(L.LARGURA, ent.x + 24 * dt); ent.usou.lado += 200 * dt; } if (k.has('b')) ent.y = 1; else if (k.has('c')) ent.y = -1; };

// toque físico: o iPhone vibra quando um interruptor nativo muda de posição
let vib = null; const rotulo = document.createElement('label'); rotulo.className = 'vibra'; rotulo.setAttribute('aria-hidden', 'true'); rotulo.innerHTML = '<input type="checkbox" switch tabindex="-1">'; corpo.append(rotulo);
const vibra = (n = 1) => { if (!S.toque) return; if (navigator.vibrate) { try { navigator.vibrate(n > 1 ? [18, 40, 18] : 9); } catch { /* sem vibração */ } return; } const t = performance.now(); if (vib && t - vib < 45) return; vib = t; rotulo.click(); if (n > 1) setTimeout(() => rotulo.click(), 80); };

// ---------- aula da primeira travessia ----------
const AULA = [
  ['lado', 'Arraste para os lados para seguir a luz', () => ent.usou.lado > 110],
  ['baixo', 'Puxe para baixo na descida da onda: mergulha e acelera', () => ent.usou.baixo > 1.1],
  ['cima', 'Na crista, jogue o dedo para cima: salto', () => ent.usou.cima >= 2],
  ['nada', 'A luz acende as asas. Asas cheias viram maré de luz', () => aulaT > 4.5],
  ['nada', 'O anel lá em cima é a sua luz. Não deixe apagar', () => aulaT > 4.5],
];
let aula = -1, aulaT = 0;
function mudaDica() { const d = $('dica'), a = AULA[aula]; if (!a) { d.className = ''; return; } d.className = a[0] + ' vai'; d.querySelector('p').textContent = a[1]; aulaT = 0; ent.usou = { lado: 0, baixo: 0, cima: 0 }; }
function segueAula(dt) { if (aula < 0) return; aulaT += dt; if (g.p.agua && ent.y > .5 && L.rampa(g.p.x, g.p.z) < 0) ent.usou.baixo += dt; if (aulaT > 1.2 && (AULA[aula][2]() || aulaT > 14)) { aula++; if (!AULA[aula]) { aula = -1; S.aprendeu = true; guarda(); } mudaDica(); } }

// ---------- avisos ----------
let visto = {}, ultGrito = 0;
function grita(txt, pts, classe = '', prio = 1, nota = '') {
  const t = performance.now(), cx = $('grito'); if (prio < 2 && t - ultGrito < 420) return; ultGrito = t;
  const d = document.createElement('div'); d.className = classe; d.textContent = txt; if (pts) { const s = document.createElement('small'); s.textContent = '+' + num(pts) + nota; d.append(s); }
  cx.replaceChildren(d); d.addEventListener('animationend', () => d.remove());
}
const CHEGA = { noite: 'O plâncton acende', tempestade: 'Ondas maiores à frente', boreal: 'Gelo na água', amanhecer: 'Você atravessou a noite', tropico: 'Sol a pino', poente: 'Outra noite vem aí' };
function anuncia(i) { const e = L.ETAPAS[i], d = $('etapa'); d.textContent = e.nome; const s = document.createElement('small'); s.textContent = CHEGA[e.id]; d.append(s); d.className = ''; void d.offsetWidth; d.className = 'vai'; }

function acontece(ev) {
  const ouro = [1.5, 1, .4], E = Cena.efeito;
  switch (ev.t) {
    case 'luz': E('luz', { x: ev.x, y: ev.y, z: ev.z, n: 5, c: ouro, v: g.p.v * .8, f: .7 }); if (modo === 'jogo') { Som.toca('luz'); vibra(); } break;
    case 'pouso': { const f = Math.min(30, ev.forca || 0); if (ev.ar > .22) { E('agua', { x: ev.x, y: ev.y, z: ev.z, n: 6 + f * 1.6 | 0, f: 3 + f * .42, v: ev.v }); Som.toca('pouso', f + ev.ar * 6); } if (ev.perfeito) { grita('Perfeito', ev.pontos); Som.toca('perfeito'); vibra(2); E('luz', { x: ev.x, y: ev.y + .6, z: ev.z, n: 16, c: pele.luz, v: ev.v * .8, f: 1.1 }); } else if (ev.barriga) { grita('Barrigada', 0, 'ruim'); Cena.treme(.45); } else if (ev.pontos) grita(ev.alto > 16 ? 'Voo alto' : 'Belo salto', ev.pontos); break; }
    case 'salto': ent.usou.cima++; E('agua', { x: ev.x, y: ev.y, z: ev.z, n: 16, f: 7, v: ev.v }); Som.toca('salto'); vibra(); break;
    case 'asas': ent.usou.cima++; Som.toca('asas'); vibra(); break;
    case 'anel': grita('Anel', ev.pontos); Som.toca('anel'); vibra(2); E('luz', { ...ev, n: 26, c: ouro, v: g.p.v, f: 1.6 }); break;
    case 'canal': grita('Canal livre', ev.pontos, '', 1, visto.canal ? '' : ' · encarnada por boreste'); visto.canal = 1; Som.toca('canal'); vibra(2); break;
    case 'medusa': grita('Quique', ev.pontos); Som.toca('medusa'); vibra(2); E('luz', { ...ev, y: ev.y + 2, n: 24, c: [1.4, .4, 1], v: g.p.v * .8, f: 1.2 }); break;
    case 'raspao': grita('Raspão', ev.pontos); Som.toca('raspao'); break;
    case 'baleia': grita('Jubarte', ev.pontos, 'forte', 2); vibra(2); break;
    case 'sopro': Som.toca('baleia'); break;
    case 'porcima': grita('Por cima do navio', ev.pontos, '', 2); Som.toca('porcima'); vibra(2); break;
    case 'quebra': grita('Quebrou', ev.pontos); Som.toca('quebra'); Cena.treme(.5); vibra(2); E('luz', { ...ev, n: 34, c: pele.luz, v: g.p.v, f: 2 }); break;
    case 'batida': grita(ev.de === 'navio' ? 'Abalroou o navio' : ev.de === 'canal' ? 'Bateu na boia' : 'Bateu na rocha', 0, 'ruim', 2); Som.toca('batida'); Cena.treme(1); Cena.dano(); lento = .16; vibra(2); E('luz', { ...ev, n: 30, c: pele.luz, f: 1.6 }); break;
    case 'mare': grita('Maré de luz', 0, 'forte', 2); Som.toca('mare'); clarao = calmo ? .1 : .7; Cena.treme(.6); vibra(2); E('luz', { ...ev, n: 60, c: pele.luz, v: g.p.v, f: 2.4 }); break;
    case 'vazante': Som.toca('vazante'); break;
    case 'apaga': grita('Pegue uma luz!', 0, 'ruim', 2); Som.toca('apaga'); break;
    case 'reacende': grita('Por um fio', 0, 'forte', 2); Som.toca('reacende'); vibra(2); break;
    case 'fim': termina(); break;
  }
}

// ---------- placar ----------
const pin = {};
const poeTxt = (k, el, v) => { if (pin[k] !== v) { pin[k] = v; el.textContent = v; return true; } };
function pinta(tudo) {
  if (tudo) for (const k in pin) delete pin[k];
  const m = num(g.p.z - g.z0) + ' m', et = L.etapaEm(g.p.z);
  poeTxt('p', $('pontos'), num(g.pontos)); poeTxt('m', $('metros'), m); poeTxt('o', $('onde'), `${m} · ${L.ETAPAS[et.a].nome}`);
  if (poeTxt('x', $('mult'), g.combo > 1 ? '×' + g.combo : '') && g.combo > 1) { const e = $('mult'); e.className = ''; void e.offsetWidth; e.className = 'pula'; }
  const v = g.febre > 0 ? g.febre / L.FEBRE * 100 : g.energia, q = Math.round(v * 2) / 2; if (pin.v !== q) { pin.v = q; $('ilha').style.setProperty('--v', q); }
  corpo.classList.toggle('perigo', g.energia < 26 && g.febre <= 0); corpo.classList.toggle('febre', g.febre > 0);
}

// ---------- folhas ----------
const X = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const folha = $('folha');
function abre(html) { folha.innerHTML = html; folha.hidden = false; folha.scrollTop = 0; folha.style.animation = 'none'; void folha.offsetWidth; folha.style.animation = ''; corpo.classList.add('aberta'); }
function fechaFolha() { folha.hidden = true; folha.replaceChildren(); corpo.classList.remove('aberta'); if (provando) { provando = null; pele = visual(S.usa); } }
const topo = (t, saldo, fecha = true) => `<header><h2 id="folha-t">${t}</h2>${saldo ? `<span class="saldo">${num(S.luz)}</span>` : ''}${fecha ? `<button class="fecha" data-a="fechar" aria-label="Fechar">${X}</button>` : ''}</header>`;
const val = (m, v) => m.n % 1 ? `${v.toFixed(1).replace('.', ',')} / ${String(m.n).replace('.', ',')} s` : m.n === 1 ? '' : `${num(v)} / ${num(m.n)}`;
const linhas = (ms, conta, prontas = []) => ms.map(m => { const ok = prontas.includes(m), v = ok ? m.n : L.andamento(m, S, conta); return `<li class="m ${ok ? 'ok' : ''}"><b>${m.txt}<span>${ok ? `+${L.PREMIO} luz` : val(m, v)}</span></b><div><i style="--w:${v / m.n * 100}%"></i></div></li>`; }).join('');
const missoes = conta => { const a = L.ativas(S); return a.length ? `<ul>${linhas(a, conta)}</ul>` : '<p>Você cumpriu todas as missões. O mar é seu.</p>'; };
const desenho = a => `<svg viewBox="0 0 76 62" aria-hidden="true"><path fill="${a.dorso}" stroke="${a.luz}" stroke-width="1.500" d="M38 7c3 0 4 3 7 6 8 8 24 11 29 24-11-3-19 0-27 6-3 3-5 5-9 5s-6-2-9-5c-8-6-16-9-27-6 5-13 21-16 29-24 3-3 4-6 7-6z"/><path fill="none" stroke="${a.luz}" stroke-width="2.200" stroke-linecap="round" d="M44 20c7 6 15 8 22 13M43 28c6 3 11 4 16 6M32 20c-7 6-15 8-22 13M33 28c-6 3-11 4-16 6M38 48c0 5 2 8-1 13"/></svg>`;
function telaArraias(id = S.usa, rola = true) {
  provando = id; pele = visual(id); const a = L.ARRAIAS.find(x => x.id === id), tem = S.minhas.includes(id), onde = folha.querySelector('.carr')?.scrollLeft;
  const html = topo('Arraias', true) + `<div class="carr">${L.ARRAIAS.map(x => `<button data-a="ver" data-v="${x.id}" aria-pressed="${x.id === id}">${desenho(x)}<span>${x.nome}</span>${S.minhas.includes(x.id) ? '' : `<span class="preco">${num(x.custo)}</span>`}</button>`).join('')}</div>`
    + (tem ? `<button class="grande" data-a="usar" ${id === S.usa ? 'disabled' : ''}>${id === S.usa ? 'É a sua arraia' : 'Usar ' + a.nome}</button>` : `<button class="grande" data-a="usar" ${S.luz < a.custo ? 'disabled' : ''}>${S.luz < a.custo ? `Faltam ${num(a.custo - S.luz)} de luz` : `Liberar por ${num(a.custo)}`}</button>`);
  if (rola) { abre(html); folha.querySelector('[aria-pressed=true]').scrollIntoView({ inline: 'center', block: 'nearest' }); } else { folha.innerHTML = html; folha.querySelector('.carr').scrollLeft = onde; }
}
const chave = (k, t) => `<button class="op" role="switch" aria-checked="${S[k]}" data-a="chave" data-v="${k}">${t}<i></i></button>`;
const ajustes = () => chave('som', 'Som') + chave('musica', 'Música') + chave('toque', 'Vibração');
function pausa() { if (modo !== 'jogo') return; modo = 'pausa'; corpo.classList.add('parado'); ent.dedos.clear(); ent.teclas.clear(); ent.y = 0; abre(topo('Pausa', false, false) + missoes({ dist: g.p.z - g.z0, ...g.conta }) + `<div style="margin-top:14px">${ajustes()}</div><button class="grande" data-a="voltar">Continuar</button><div class="par"><button data-a="denovo">Recomeçar</button><button data-a="sair">Sair</button></div>`); }
function volta() { fechaFolha(); corpo.classList.remove('parado'); modo = 'jogo'; quando = 0; }
function termina() {
  modo = 'fim'; corpo.classList.add('parado'); corpo.classList.remove('perigo'); aula = -1; mudaDica(); resumo = L.fecha(S, g); guarda(); const r = resumo, c = r.conta;
  const vivas = r.vivas.filter(m => !r.prontas.includes(m));
  setTimeout(() => { if (modo !== 'fim') return;
    abre(`<h2 id="folha-t">${r.dist >= 6000 ? 'Você viu o amanhecer' : 'A luz se apagou'}</h2><div class="total"><strong>${num(r.pontos)}</strong>${r.recorde ? '<span class="selo">Novo recorde</span>' : `<span>Recorde ${num(S.recorde)}</span>`}</div>
      <dl><div><dt>Distância</dt><dd>${num(r.dist)} m</dd></div><div><dt>Luz</dt><dd>${num(c.luz)}</dd></div><div><dt>Perfeitos</dt><dd>${c.perfeitos}</dd></div><div><dt>Maior voo</dt><dd>${c.ar.toFixed(1).replace('.', ',')} s</dd></div></dl>
      <ul>${linhas(r.prontas, null, r.prontas)}${linhas(vivas.filter(m => !m.vez), null)}${linhas(vivas.filter(m => m.vez), c)}</ul>
      <button class="grande" data-a="denovo">Nadar de novo</button><div class="par"><button data-a="menu-arraias">Arraias</button><button data-a="sair">Início</button></div>`);
    if (r.prontas.length || r.recorde) Som.toca('premio');
  }, 500);
}
const FAZ = {
  missoes: () => abre(topo('Missões', true) + missoes() + `<p class="nota">${S.feitas.length} de ${L.MISSOES.length} cumpridas. Cada uma vale ${L.PREMIO} de luz para liberar arraias.</p>`),
  arraias: () => telaArraias(), ajustes: () => abre(topo('Ajustes', false) + ajustes() + `<p class="nota">Sem som? Tire o iPhone do modo silencioso. Seu progresso fica guardado só neste aparelho. Versão ${VERSAO}.</p>`),
  fechar: fechaFolha, voltar: volta, denovo: comeca, sair: mostraMenu, 'menu-arraias': () => { mostraMenu(); telaArraias(); },
  ver: v => telaArraias(v, false), usar: () => { if (L.compra(S, provando)) { guarda(); Som.toca('premio'); telaArraias(provando, false); } },
  chave: v => { S[v] = !S[v]; guarda(); aplica(); folha.querySelectorAll('[data-a=chave]').forEach(b => b.setAttribute('aria-checked', S[b.dataset.v])); vibra(); },
};
const aplica = () => { Som.som(S.som); Som.musica(S.musica); };
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; Som.liga(); Som.toca('botao'); FAZ[b.dataset.a](b.dataset.v); });
$('pausar').addEventListener('click', pausa);
Cena.aoTrovejar(() => { if (modo === 'jogo') Som.toca('trovao'); });

// ---------- piloto da vitrine ----------
const demo = { x: 0, y: 0, salta: false };
function pilotaVitrine() { const p = g.p; demo.y = L.pilota(p); const l = g.ents.find(e => (e.t === 'luz' || e.t === 'anel') && e.z > p.z + 7 && !e.vem); if (l && l.z < p.z + 70) demo.x = l.x; for (const e of g.ents) if ((e.t === 'rocha' || e.t === 'navio') && Math.abs(e.z - p.z - 16) < 24 + (e.comp || 0)) { const R = (e.r || e.larg) + 2.6; if (Math.abs(demo.x - e.x) < R) demo.x = e.x + (demo.x > e.x ? R : -R); } }

// ---------- ciclo ----------
let quando = 0, escala = 0, media = 1 / 60, conta = 0, teto = 0, subiu = false;
const dpr = () => Math.min(devicePixelRatio || 1, 3);
function ajusta() { if (!escala) { escala = Math.min(dpr(), 2); teto = Math.min(dpr(), 2.5); } Cena.tamanho(tela.clientWidth, tela.clientHeight, escala); }
// nitidez: sobe se o aparelho aguenta 60 quadros, desce se não aguenta
function calibra(dt) {
  if (dt > .1) return; media += (dt - media) * .03; conta += dt;
  if (conta < 2.5) return;
  if (media > 1 / 51 && escala > 1) { escala = Math.max(1, escala * .86); teto = escala; conta = 0; ajusta(); }
  else if (!subiu && media < 1 / 57 && escala < teto && conta > 5) { subiu = true; escala = teto; conta = 0; ajusta(); }
}
function quadro(agora) {
  requestAnimationFrame(quadro);
  const bruto = quando ? (agora - quando) / 1000 : 1 / 60; quando = agora; if (!corpo.dataset.fixo) calibra(bruto);
  anda(Math.min(bruto, 1 / 20));
}
function anda(dt) {
  tempo += dt; clarao *= Math.exp(-dt * 5); menu += ((modo === 'menu' ? 1 : 0) - menu) * (1 - Math.exp(-dt * 3.2));
  let ds = dt; if (lento > 0) { lento -= dt; ds = dt * .22; }
  if (modo === 'pausa') ds = 0;
  if (modo === 'jogo') { teclado(dt); const antes = ent.salta; ent.salta = false; for (const ev of [...L.avanca(g, { x: ent.x, y: ent.y, salta: antes }, ds)]) acontece(ev); if (g.encosta) { ent.x = g.p.x + g.encosta; g.encosta = 0; }
    if (modo === 'jogo') { segueAula(dt); pinta(); const n = L.etapaEm(g.p.z + 60).n; if (n !== ultimaEtapa) { ultimaEtapa = n; anuncia(n % L.ETAPAS.length); } } }
  else if (modo === 'menu') { pilotaVitrine(); for (const ev of [...L.avanca(g, demo, ds)]) if (ev.t !== 'fim' && ev.t !== 'mare') { const m = Som.toca; Som.toca = () => {}; const gr = $('grito'); acontece(ev); gr.replaceChildren(); Som.toca = m; } g.mare = Math.min(g.mare, .8); if (g.p.z > 1120) { vitrine(); clarao = calmo ? 0 : .6; } }
  apaga += ((g.apagando ? 1 : 0) - apaga) * (1 - Math.exp(-dt * 3)); if (modo === 'fim') g.p.v = 0;
  const p = g.p, et = L.etapaEm(p.z), joga = modo === 'jogo';
  Som.ambiente({ fundo: joga ? p.fundo : 0, ar: joga && !p.agua, v: joga ? p.v : 14, etapa: et.f > .5 ? et.b : et.a, febre: joga && g.febre > 0, forca: joga ? L.prende((p.v - 38) / 40 + (g.combo - 1) * .07, 0, 1) : 0 });
  Cena.desenha({ g, t: tempo, dt: ds, arraia: pele, menu, clarao, apaga: apaga * .8, calmo, mostra: !!provando });
}
addEventListener('resize', () => { veIlha(); ajusta(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pausa(); Som.dorme(true); } else { Som.dorme(false); quando = 0; } });

aplica(); mostraMenu(); ajusta(); requestAnimationFrame(quadro);
if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
// porta de teste: usada por testes/ e pelas capturas de tela
self.MareDeLuz = { anda, comeca, estado: () => ({ modo, g, S }), poe: j => { g = j; Cena.reinicia(); }, ent };
})();
