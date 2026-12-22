// Palheta — telas, som e desenho.
'use strict';
const VERSAO = '1.1.0';
const $ = id => document.getElementById(id);
const { MUSICAS, montar } = Repertorio, { NIVEIS, mapear, Partida, analisar, mediana } = Logica;
const CORES = ['#2fa84f', '#e02b2b', '#f7c81e', '#2a7de8', '#f27d1c'];
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const espera = ms => new Promise(r => setTimeout(r, ms));

// ---------- dados guardados ----------
const CHAVE = 'palheta-v1';
const dados = { nivel: 'facil', vel: 3, solo: 100, atraso: 0, semFalhar: false, canhoto: false, viuComo: false, recordes: {} };
try { Object.assign(dados, JSON.parse(localStorage.getItem(CHAVE)) || {}); } catch (e) { /* sem armazenamento: joga do mesmo jeito */ }
if (!NIVEIS[dados.nivel]) dados.nivel = 'facil';
const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch (e) { /* idem */ } };

const banco = (() => { // músicas do aparelho, no IndexedDB
  let db; const abrir = () => db ||= new Promise((ok, no) => { const r = indexedDB.open('palheta', 1); r.onupgradeneeded = () => r.result.createObjectStore('musicas', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const pede = async (modo, f) => { const s = (await abrir()).transaction('musicas', modo).objectStore('musicas'); return new Promise((ok, no) => { const r = f(s); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); };
  return { todas: () => pede('readonly', s => s.getAll()), uma: id => pede('readonly', s => s.get(id)), guarda: m => pede('readwrite', s => s.put(m)), apaga: id => pede('readwrite', s => s.delete(id)) };
})();
let minhas = []; // { id, nome, duracao, analise, audio? } — `audio` só quando não deu para guardar

// ---------- som ----------
let ctx, mesa, gSolo, abafado;
function ligarSom() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    mesa = ctx.createGain(); mesa.gain.value = .7; mesa.connect(ctx.destination);
    abafado = ctx.createBuffer(1, ctx.sampleRate * .09, ctx.sampleRate); // corda abafada, para o erro
    const d = abafado.getChannelData(0); let v = 0;
    for (let i = 0; i < d.length; i++) { v += (Math.random() * 2 - 1 - v) * .18; d[i] = v * Math.exp(-i / d.length * 6) * 1.6; }
  }
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* iPhone: toca mesmo no silencioso */ }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
function toca(buf, quando, destino, ganho) {
  const s = ctx.createBufferSource(); s.buffer = buf;
  if (ganho !== undefined) { const g = ctx.createGain(); g.gain.value = ganho; s.connect(g).connect(destino); } else s.connect(destino);
  s.start(quando); return s;
}
const latencia = () => (ctx.outputLatency || ctx.baseLatency || 0) + dados.atraso / 1000;

// ---------- menu ----------
const pals = n => { const d = document.createElement('span'); d.className = 'pals'; d.innerHTML = Array.from({ length: 5 }, (_, i) => `<svg class="${i < n ? 'on' : ''}"><use href="#pal"/></svg>`).join(''); d.setAttribute('aria-label', `${n} de 5 palhetas`); d.setAttribute('role', 'img'); return d; };
const cria = (tag, txt, cls) => { const e = document.createElement(tag); if (txt !== undefined) e.textContent = txt; if (cls) e.className = cls; return e; };
const minutos = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const duracoes = new Map(MUSICAS.map(m => [m.id, montar(m).fim]));

function linha(m, sub, apagar) {
  const li = cria('li'), b = cria('button'), rec = dados.recordes[m.id + ':' + dados.nivel], r = cria('span', undefined, 'rec');
  if (rec) { r.append(pals(rec.e), `${Math.floor(rec.p)}%`); } else r.textContent = 'Tocar';
  b.append(cria('b', m.nome), cria('small', sub), r);
  b.onclick = () => comecar(m);
  li.append(b);
  if (apagar) {
    const x = cria('button', 'Apagar', 'apaga'); let certeza = false;
    x.onclick = async () => { if (!certeza) { certeza = true; x.textContent = 'Apagar mesmo?'; setTimeout(() => { certeza = false; x.textContent = 'Apagar'; }, 3000); return; }
      minhas = minhas.filter(o => o !== m); for (const k in dados.recordes) if (k.startsWith(m.id + ':')) delete dados.recordes[k]; salvar(); menu(); try { await banco.apaga(m.id); } catch (e) { /* não estava guardada */ } };
    li.append(x);
  }
  return li;
}
function menu() {
  $('niveis').replaceChildren(...Object.entries(NIVEIS).map(([id, n]) => { const b = cria('button', n.nome); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', id === dados.nivel); b.onclick = () => { dados.nivel = id; salvar(); menu(); }; return b; }));
  $('musicas').replaceChildren(...MUSICAS.map(m => linha(m, `${m.autor} · ${minutos(duracoes.get(m.id))}`)));
  $('minhas').hidden = !minhas.length;
  $('minhas').replaceChildren(...minhas.map(m => linha(m, minutos(m.duracao), true)));
}
function mostra(qual) { for (const t of ['menu', 'palco', 'espera']) $(t).hidden = t !== qual; }
function carregando(titulo, texto) { $('espera-t').textContent = titulo; $('espera-d').textContent = texto; $('espera').querySelector('i').style.transform = 'scaleX(0)'; mostra('espera'); }
async function executa(g) {
  const barra = $('espera').querySelector('i'); let r, t = performance.now();
  for (;;) { r = g.next(); if (r.done) return r.value; if (performance.now() - t > 30) { barra.style.transform = `scaleX(${r.value})`; await espera(0); t = performance.now(); } }
}

// ---------- música do aparelho ----------
$('escolher').onclick = () => { ligarSom(); $('arq').click(); };
$('arq').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const nome = f.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim() || 'Sem nome';
  carregando(nome, 'Ouvindo a gravação para criar as notas…'); await espera(60);
  try {
    const bytes = await f.arrayBuffer();
    const buf = await ctx.decodeAudioData(bytes.slice(0));
    const analise = await executa(analisar(Array.from({ length: Math.min(2, buf.numberOfChannels) }, (_, i) => buf.getChannelData(i)), buf.sampleRate));
    if (analise.notas.length < 10) throw new Error('poucas');
    const m = { id: 'meu-' + Date.now(), nome, duracao: buf.duration, analise };
    try { await banco.guarda({ ...m, audio: bytes }); } catch (er) { m.audio = bytes; }
    minhas.push(m); pronta = { id: m.id, solo: buf, base: null }; menu(); comecar(m);
  } catch (er) {
    menu(); mostra('menu');
    recado(er.message === 'poucas' ? 'Não achei batidas suficientes nessa gravação. Tente uma música com ritmo mais marcado.' : 'Não consegui abrir esse arquivo. Use MP3, M4A ou WAV sem proteção.');
  }
};
function recado(txt) { const d = cria('dialog'); d.append(cria('p', txt)); const b = cria('button', 'Fechar', 'grande'); b.onclick = () => d.close(); d.append(b); d.onclose = () => d.remove(); document.body.append(d); d.showModal(); }

// ---------- partida ----------
let pronta = null; // áudio da última música, para recomeçar na hora
let J = null;      // jogo em andamento
let pedido = 0;
async function comecar(m) {
  ligarSom();
  if (!dados.viuComo) { dados.viuComo = true; salvar(); const d = $('como'); d.showModal(); await new Promise(r => d.addEventListener('close', r, { once: true })); ligarSom(); }
  const meu = ++pedido, propria = !!m.analise;
  if (!pronta || pronta.id !== m.id) {
    carregando(m.nome, propria ? 'Abrindo o arquivo…' : 'A banda está afinando…'); await espera(60);
    try {
      if (propria) {
        const bytes = m.audio || (await banco.uma(m.id)).audio;
        pronta = { id: m.id, solo: await ctx.decodeAudioData(bytes.slice(0)), base: null };
      } else {
        const mt = montar(m), s = await executa(Banda.renderizar(m, mt));
        const base = ctx.createBuffer(2, s.L.length, s.sr), solo = ctx.createBuffer(1, s.solo.length, s.sr);
        base.getChannelData(0).set(s.L); base.getChannelData(1).set(s.R); solo.getChannelData(0).set(s.solo);
        pronta = { id: m.id, base, solo };
      }
    } catch (e) { pronta = null; mostra('menu'); recado('Não consegui preparar essa música. Tente de novo.'); return; }
  }
  if (meu !== pedido) return;
  const fonte = propria ? m.analise : montar(m), mapa = mapear(fonte.notas, dados.nivel);
  parar();
  if (gSolo) gSolo.disconnect();
  gSolo = ctx.createGain(); gSolo.connect(mesa);
  const inicio = ctx.currentTime + (propria ? 2.2 : .25);
  J = { m, propria, mapa, pulsos: fonte.pulsos, nivel: dados.nivel, N: NIVEIS[dados.nivel].pistas, p: new Partida(mapa, dados.nivel, dados.semFalhar), inicio,
    fim: Math.max(mapa[mapa.length - 1].t + mapa[mapa.length - 1].seg + 1, Math.min(fonte.fim, pronta.solo.duration)) + .4, cheio: propria ? 1 : dados.solo / 100, mudo: propria ? .35 : .04,
    fontes: [toca(pronta.solo, inicio, gSolo)], off: null, t: -9, dedos: new Map(), aperto: Array(5).fill(0), brilho: Array(5).fill(0), corda: Array(5).fill(0), faiscas: [], texto: null, pausado: false, acabou: false, ini: 0, pul: 0 };
  if (pronta.base) J.fontes.push(toca(pronta.base, inicio, mesa));
  gSolo.gain.value = J.cheio;
  mostra('palco'); medir(); hud(true); aviso('');
  cancelAnimationFrame(quadroId); quadroId = requestAnimationFrame(quadro);
}
function parar() { if (J) for (const f of J.fontes) try { f.stop(); } catch (e) { /* já parou */ } }
let quadroId = 0;

// O relógio de áudio anda aos saltos em alguns celulares: segue performance.now() e corrige aos poucos.
function relogio(agora) {
  const medido = ctx.currentTime - J.inicio - agora / 1000;
  if (J.off === null || Math.abs(medido - J.off) > .05) J.off = medido; else J.off += (medido - J.off) * .06;
  return tempo(agora);
}
const tempo = agora => agora / 1000 + J.off - latencia();
const guitarra = alta => gSolo.gain.setTargetAtTime(alta ? J.cheio : J.mudo, ctx.currentTime, alta ? .004 : .02);

function aperta(pista, quando) {
  if (!J || J.pausado || J.acabou || J.off === null) return;
  const agora = performance.now(), hora = agora - quando < 120 && agora >= quando ? quando : agora;
  J.aperto[pista]++; J.p.tocar(pista, tempo(hora)); eventos();
}
function solta(pista) { if (!J) return; J.aperto[pista] = Math.max(0, J.aperto[pista] - 1); if (J.pausado || J.off === null) return; if (!J.aperto[pista]) { J.p.soltar(pista, tempo(performance.now())); eventos(); } }
function energia() { if (J && !J.pausado && J.p.ligar()) eventos(); }

function eventos() {
  for (const e of J.p.eventos) {
    if (e.tipo === 'acerto') {
      guitarra(true); J.brilho[e.pista] = 1; J.corda[e.pista] = 1;
      J.texto = { t: performance.now(), s: e.nota === 'perfeito' ? 'Perfeito' : e.nota === 'bom' ? 'Bom' : e.cedo ? 'Cedo' : 'Tarde', c: e.nota === 'perfeito' ? '#2fd3c0' : '#fff' };
      if (!calmo) for (let i = 0; i < (e.nota === 'perfeito' ? 9 : 5); i++) J.faiscas.push({ p: e.pista, x: 0, y: 0, vx: (Math.random() - .5) * 420, vy: -160 - Math.random() * 380, v: 1 });
      if (J.p.seq === 50 || (J.p.seq % 100 === 0 && J.p.seq)) aviso(`${J.p.seq} seguidas`, 1100);
    } else if (e.tipo === 'errou') { guitarra(false); J.texto = { t: performance.now(), s: 'Errou', c: '#ff8f8f' }; }
    else if (e.tipo === 'vazio' && e.pune) { toca(abafado, 0, mesa, .8); if (!J.propria) guitarra(false); J.texto = { t: performance.now(), s: 'Sem nota', c: '#ff8f8f' }; }
    else if (e.tipo === 'soltou') guitarra(false);
    else if (e.tipo === 'carga') aviso(J.p.energia >= .5 && !J.p.ligada ? 'Válvula pronta' : 'Energia +25%', 1000);
    else if (e.tipo === 'ligou') aviso('Pontos em dobro', 1000);
    else if (e.tipo === 'vaia') terminar(true);
  }
  J.p.eventos.length = 0;
}
let avisoT; function aviso(s, ms) { clearTimeout(avisoT); $('aviso').textContent = s; if (ms) avisoT = setTimeout(() => { $('aviso').textContent = ''; }, ms); }

let hudAntes = {};
function hud(tudo) {
  if (tudo) hudAntes = {};
  const p = J.p, muda = (k, v, f) => { if (hudAntes[k] !== v) { hudAntes[k] = v; f(v); } };
  muda('pts', Math.round(p.pontos), v => $('pontos').textContent = v.toLocaleString('pt-BR'));
  muda('and', Math.round(Math.max(0, Math.min(1, J.t / J.fim)) * 300) / 300, v => $('andamento').firstElementChild.style.transform = `scaleX(${v})`);
  muda('vu', Math.round(p.plateia * 50), v => $('agulha').style.transform = `rotate(${v * 2 - 50}deg)`);
  muda('mul', p.mult, v => $('multi').firstElementChild.textContent = '×' + v);
  muda('seq', p.seq, v => $('seq').textContent = v > 1 ? `${v} seguidas` : '');
  muda('car', Math.round(p.energia * 80), v => $('carga').setAttribute('y', 80 - v));
  muda('lig', p.ligada, v => $('multi').classList.toggle('ligada', v));
  muda('pro', p.energia >= .5 && !p.ligada, v => { $('valvula').classList.toggle('pronta', v); $('valvula').lastElementChild.textContent = v ? 'Ligar' : 'Energia'; });
}

async function pausar() {
  if (!J || J.acabou || (J.pausado && $('pausa').open)) return;
  J.pausado = true; ctx.suspend(); J.contando = 0; aviso('');
  for (const [, p] of J.dedos) J.aperto[p] = 0; J.dedos.clear(); J.p.segurando.fill(null);
  if (!$('pausa').open) $('pausa').showModal();
}
async function voltar() {
  $('pausa').close(); const j = J, vez = j.contando = Date.now();
  for (const n of [3, 2, 1]) { aviso(n); await espera(600); if (J !== j || j.contando !== vez) return; }
  aviso(''); await ctx.resume(); j.off = null; j.pausado = false;
}
function sair() { parar(); J = null; pedido++; cancelAnimationFrame(quadroId); for (const d of ['pausa', 'fim']) $(d).close(); if (ctx.state !== 'running') ctx.resume(); menu(); mostra('menu'); }
$('pausar').onclick = pausar;
document.addEventListener('visibilitychange', () => { if (document.hidden) pausar(); });
for (const d of ['pausa', 'fim']) {
  $(d).addEventListener('cancel', e => { e.preventDefault(); if (d === 'pausa') voltar(); else sair(); });
  $(d).addEventListener('click', e => { const a = e.target.dataset.p; if (!a) return; if (a === 'voltar') voltar(); else if (a === 'sair') sair(); else { const m = J.m; $(d).close(); parar(); J = null; comecar(m); } });
}

function terminar(vaia) {
  const j = J, p = j.p; j.acabou = true; p.acabou = true;
  if (vaia) for (const g of [mesa.gain]) { g.setTargetAtTime(0, ctx.currentTime, .18); setTimeout(() => { parar(); g.cancelScheduledValues(0); g.value = .7; }, 900); }
  const chave = j.m.id + ':' + j.nivel, ant = dados.recordes[chave], pts = Math.round(p.pontos), novo = !vaia && (!ant || pts > ant.pts);
  if (!vaia) { dados.recordes[chave] = { pts: Math.max(pts, ant ? ant.pts : 0), p: Math.max(p.precisao, ant ? ant.p : 0), e: Math.max(p.estrelas, ant ? ant.e : 0) }; salvar(); }
  setTimeout(() => {
    if (J !== j) return;
    $('fim-t').textContent = vaia ? 'A plateia vaiou' : p.cont.errou === 0 ? 'Nenhum erro!' : p.estrelas >= 4 ? 'Show de bola!' : 'Fim do show';
    $('fim-m').textContent = `${j.m.nome} · ${NIVEIS[j.nivel].nome}`;
    $('fim-pal').replaceChildren(...pals(vaia ? 0 : p.estrelas).children);
    $('fim-pts').textContent = pts.toLocaleString('pt-BR');
    $('fim-rec').textContent = vaia ? `Você chegou a ${Math.round(Math.max(0, j.t) / j.fim * 100)}% da música.` : novo ? 'Novo recorde' : `Recorde: ${ant.pts.toLocaleString('pt-BR')}`;
    const l = [['Precisão', (vaia ? '–' : Math.floor(p.precisao) + '%')], ['Maior sequência', p.maiorSeq], ['Perfeitos', p.cont.perfeito], ['Bons', p.cont.bom], ['Quase', p.cont.quase], ['Erros', p.cont.errou]];
    $('fim-d').replaceChildren(...l.map(([a, b]) => { const d = cria('div'); d.append(cria('dt', a), cria('dd', b)); return d; }));
    $('fim').showModal();
  }, vaia ? 950 : 300);
}

// ---------- toque e teclado ----------
const tela = $('tela'), g = tela.getContext('2d', { alpha: false });
const pistaEm = x => { const i = Math.max(0, Math.min(J.N - 1, Math.floor((x - (G.cx - G.meia)) / (2 * G.meia) * J.N))); return dados.canhoto ? J.N - 1 - i : i; };
tela.addEventListener('pointerdown', e => {
  if (!J) return;
  if (e.clientY < G.H * .45) { energia(); return; }
  const p = pistaEm(e.clientX); J.dedos.set(e.pointerId, p); aperta(p, e.timeStamp);
});
for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, e => { if (J && J.dedos.has(e.pointerId)) { const p = J.dedos.get(e.pointerId); J.dedos.delete(e.pointerId); solta(p); } });
for (const t of ['touchstart', 'touchmove']) tela.addEventListener(t, e => e.preventDefault(), { passive: false });
$('palco').addEventListener('contextmenu', e => e.preventDefault());
$('valvula').addEventListener('pointerdown', energia);
const TECLAS = { KeyA: 0, KeyS: 1, KeyD: 2, KeyF: 3, KeyG: 4, Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4 };
const daTecla = c => { const i = TECLAS[c]; return i === undefined || i >= J.N ? null : dados.canhoto ? J.N - 1 - i : i; };
addEventListener('keydown', e => {
  if (!J || J.pausado || J.acabou || e.repeat) return;
  if (e.code === 'Space') { e.preventDefault(); energia(); } else if (e.code === 'Escape') { e.preventDefault(); pausar(); } else { const p = daTecla(e.code); if (p !== null) aperta(p, e.timeStamp); }
});
addEventListener('keyup', e => { if (J && !J.pausado) { const p = daTecla(e.code); if (p !== null) solta(p); } });

// ---------- desenho ----------
let G = { W: 0, H: 0 }, fundo, sprites = [], spEspecial = [], luzes = [];
const K = 1.9; // quanto a pista se afasta
function folha(w, h) { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return [c, c.getContext('2d')]; }
function forma(c, s) { c.beginPath(); c.moveTo(-.16 * s, .9 * s); c.quadraticCurveTo(0, 1.08 * s, .16 * s, .9 * s); c.bezierCurveTo(.5 * s, .45 * s, s, -.2 * s, .98 * s, -.55 * s); c.bezierCurveTo(.95 * s, -.95 * s, .4 * s, -s, 0, -s); c.bezierCurveTo(-.4 * s, -s, -.95 * s, -.95 * s, -.98 * s, -.55 * s); c.bezierCurveTo(-s, -.2 * s, -.5 * s, .45 * s, -.16 * s, .9 * s); c.closePath(); }
const mistura = (a, b, q) => { const v = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = v(a), y = v(b); return `rgb(${x.map((c, i) => Math.round(c + (y[i] - c) * q)).join()})`; };
function palheta(cor, especial) {
  const [c, k] = folha(200, 170); k.translate(100, 80); k.scale(1, .72);
  k.save(); k.translate(0, 18); forma(k, 88); k.fillStyle = 'rgba(0,0,0,.45)'; k.fill(); k.restore();
  k.save(); k.translate(0, 10); forma(k, 86); k.fillStyle = mistura(cor, '#1c1214', .55); k.fill(); k.restore();
  forma(k, 86); k.fillStyle = especial ? '#ffffff' : cor; k.fill();
  k.save(); k.clip();
  if (!especial) { k.strokeStyle = mistura(cor, '#ffffff', .32); k.lineWidth = 9; for (const x of [-70, -20, 34]) { k.beginPath(); k.moveTo(x, -90); k.bezierCurveTo(x + 40, -40, x - 30, 10, x + 30, 90); k.stroke(); } }
  k.fillStyle = 'rgba(255,255,255,.4)'; k.beginPath(); k.ellipse(-18, -66, 58, 13, -.06, 0, 7); k.fill(); k.restore();
  forma(k, 80); k.lineWidth = especial ? 15 : 7; k.strokeStyle = especial ? cor : '#ffffff'; k.stroke();
  if (especial) { k.fillStyle = '#0c8f82'; k.beginPath(); k.moveTo(10, -46); k.lineTo(-26, 4); k.lineTo(-3, 4); k.lineTo(-10, 42); k.lineTo(26, -12); k.lineTo(3, -12); k.closePath(); k.fill(); }
  return c;
}
function clarao(cor) { const [c, k] = folha(128, 128), q = k.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, '#fff'); q.addColorStop(.25, cor); q.addColorStop(1, cor + '00'); k.fillStyle = q; k.fillRect(0, 0, 128, 128); return c; }
sprites = CORES.map(c => palheta(c)); spEspecial = CORES.map(c => palheta(c, true)); luzes = CORES.map(clarao); const luzEnergia = clarao('#2fd3c0');

function medir() {
  const W = innerWidth, H = innerHeight, D = Math.min(devicePixelRatio || 1, 2), deitado = W > H;
  tela.width = W * D; tela.height = H * D;
  const meia = deitado ? Math.min(W * .3, H * .62) : Math.min(W * .485, 330);
  const topo = deitado ? H * .12 : Math.max(H * .2, 150), hit = H - Math.max(deitado ? 62 : 96, meia / (J ? J.N : 5) * 1.05 + 30), s1 = 1 / (1 + K), yV = (topo - hit * s1) / (1 - s1);
  G = { W, H, D, cx: W / 2, meia, topo, hit, yV, s1 };
  // cenário parado: cortina, caixas de som e o braço da guitarra
  let k; [fundo, k] = folha(W * D, H * D); k.scale(D, D);
  let q = k.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#7a0f1d'); q.addColorStop(.35, '#a31526'); q.addColorStop(.6, '#3b060e'); q.addColorStop(1, '#22040a'); k.fillStyle = q; k.fillRect(0, 0, W, H);
  k.fillStyle = 'rgba(50,4,12,.5)'; const dobra = Math.max(34, W / 14); for (let x = 6; x < W; x += dobra) { k.beginPath(); k.moveTo(x, 0); k.lineTo(x + dobra * .36, 0); k.lineTo(x + dobra * .46, H * .6); k.lineTo(x - dobra * .08, H * .6); k.fill(); }
  // caixas empilhadas dos dois lados
  const cw = Math.min(150, Math.max(92, W * .27)), base = topo + (hit - topo) * .62;
  for (const lado of [-1, 1]) for (let i = 0; i < 2; i++) {
    const x = lado < 0 ? (deitado ? W * .5 - meia * 1.02 - cw : -cw * .28) : (deitado ? W * .5 + meia * 1.02 : W - cw * .72), y = base - (i + 1) * cw * .98;
    k.fillStyle = '#170d0f'; k.beginPath(); k.roundRect(x, y, cw, cw * .96, 7); k.fill();
    k.fillStyle = '#2e1f22'; k.beginPath(); k.roundRect(x + 6, y + 6, cw - 12, cw * .96 - 12, 4); k.fill();
    for (const [a, b] of [[.29, .27], [.71, .27], [.29, .69], [.71, .69]]) { k.fillStyle = '#170d0f'; k.beginPath(); k.arc(x + cw * a, y + cw * b, cw * .17, 0, 7); k.fill(); k.fillStyle = '#3f2d31'; k.beginPath(); k.arc(x + cw * a, y + cw * b, cw * .07, 0, 7); k.fill(); }
  }
  q = k.createLinearGradient(0, base - 20, 0, base + H * .14); q.addColorStop(0, '#22040a00'); q.addColorStop(1, '#22040a'); k.fillStyle = q; k.fillRect(0, base - 20, W, H);
  // braço de jacarandá
  const pf = 1 / (1 - .5), yb = yV + (hit - yV) * pf, tz = (m, e) => { k.beginPath(); k.moveTo(G.cx - m * e * s1, topo); k.lineTo(G.cx + m * e * s1, topo); k.lineTo(G.cx + m * e * pf, yb); k.lineTo(G.cx - m * e * pf, yb); k.closePath(); };
  tz(meia, 1.045); q = k.createLinearGradient(0, topo, 0, hit); q.addColorStop(0, '#8d8582'); q.addColorStop(1, '#f1ece4'); k.fillStyle = q; k.fill();
  tz(meia, 1.005); q = k.createLinearGradient(0, topo, 0, H); q.addColorStop(0, '#1d0f0b'); q.addColorStop(.5, '#3a2015'); q.addColorStop(1, '#4b2b1b'); k.fillStyle = q; k.fill();
  k.save(); k.clip(); k.lineWidth = 1; let z = 9; const ale = () => (z = z * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 70; i++) { const u = (ale() * 2 - 1) * meia; k.strokeStyle = ale() > .5 ? 'rgba(18,8,4,.35)' : 'rgba(150,92,60,.16)'; k.beginPath(); k.moveTo(G.cx + u * s1, topo); k.lineTo(G.cx + u * pf, yb); k.stroke(); }
  k.restore();
}
addEventListener('resize', () => { if (J) medir(); });

const Z = p => 1 / (1 + K * p);                        // p: 0 no botão, 1 no fundo
const yDe = z => G.yV + (G.hit - G.yV) * z;
const uDe = pista => { const i = dados.canhoto ? J.N - 1 - pista : pista; return ((i + .5) / J.N * 2 - 1) * G.meia; };
function quadro(agora) {
  quadroId = requestAnimationFrame(quadro);
  if (!J) return;
  const dt = Math.min(.05, (agora - (J.antes || agora)) / 1000); J.antes = agora;
  if (!J.pausado && !J.acabou) {
    if (ctx.state !== 'running' && ctx.state !== 'suspended' && !document.hidden) ctx.resume().catch(() => {});
    J.t = relogio(agora); J.p.avancar(J.t); eventos(); hud();
    if (J && !J.acabou && J.t > J.fim) terminar(false);
  }
  desenha(J.t, dt, agora);
}
function desenha(t, dt, agora) {
  const { D, W, H, cx, meia } = G, N = J.N, adiante = 2.5 - dados.vel * .24, larg = 2 * meia / N;
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(fundo, 0, 0); g.setTransform(D, 0, 0, D, 0, 0);
  while (J.pul < J.pulsos.length && J.pulsos[J.pul].t < t - .4) J.pul++;
  // refletores: mais fortes no pulso
  let forca = .25; if (!calmo && J.pul) { const u = J.pulsos.slice(Math.max(0, J.pul - 1), J.pul + 3).filter(x => x.t <= t).pop(); if (u) forca += Math.max(0, 1 - (t - u.t) * 3.4) * (u.forte ? .4 : .22); }
  g.globalAlpha = forca * (.4 + J.p.plateia * .6);
  for (const [x, d, c] of [[.12, .22, J.p.ligada ? '#2fd3c0' : '#ffd9b8'], [.88, -.22, J.p.ligada ? '#2fd3c0' : '#ffd9b8'], [.34, -.16, '#fff'], [.66, .16, '#fff']]) {
    const q = g.createLinearGradient(0, 0, 0, H * .5); q.addColorStop(0, c); q.addColorStop(1, c === '#fff' ? '#ffffff00' : c + '00'); g.fillStyle = q;
    const balanco = calmo ? 0 : Math.sin(agora / 1700 + x * 9) * W * .05;
    g.beginPath(); g.moveTo(W * x - 6, 0); g.lineTo(W * x + 6, 0); g.lineTo(W * (x + d) + balanco + W * .12, H * .5); g.lineTo(W * (x + d) + balanco - W * .12, H * .5); g.fill();
  }
  g.globalAlpha = 1;
  // redesenha só o braço por cima dos feixes
  g.save(); g.beginPath(); g.moveTo(cx - meia * 1.045 * G.s1, G.topo); g.lineTo(cx + meia * 1.045 * G.s1, G.topo); g.lineTo(cx + meia * 2.09, yDe(2)); g.lineTo(cx - meia * 2.09, yDe(2)); g.clip();
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(fundo, 0, 0); g.setTransform(D, 0, 0, D, 0, 0);
  // pista apertada acende
  for (let p = 0; p < N; p++) if (J.aperto[p]) { const u = uDe(p); g.globalAlpha = .28; g.fillStyle = CORES[p]; g.beginPath(); g.moveTo(cx + (u - larg / 2) * G.s1, G.topo); g.lineTo(cx + (u + larg / 2) * G.s1, G.topo); g.lineTo(cx + (u + larg / 2) * 2, yDe(2)); g.lineTo(cx + (u - larg / 2) * 2, yDe(2)); g.fill(); }
  // trastes (pulsos) e marcações de madrepérola
  for (let i = J.pul; i < J.pulsos.length; i++) {
    const b = J.pulsos[i], p = (b.t - t) / adiante; if (p > 1) break; if (p < -.4) continue;
    const z = Z(p), y = yDe(z); g.globalAlpha = Math.min(1, (1 - p) * 4) * (b.forte ? 1 : .5);
    g.fillStyle = '#6f6a66'; g.fillRect(cx - meia * z, y, 2 * meia * z, (b.forte ? 7 : 3.5) * z); g.fillStyle = '#e9e4dc'; g.fillRect(cx - meia * z, y - z, 2 * meia * z, (b.forte ? 3.5 : 1.8) * z);
  }
  // cordas
  for (let p = 0; p < N; p++) {
    const u = uDe(p); J.corda[p] = Math.max(0, J.corda[p] - dt * 2.2); const a = calmo ? 0 : J.corda[p] * 5 * Math.sin(agora * .09);
    g.globalAlpha = .8; g.strokeStyle = J.p.ligada ? '#8ff3e6' : '#cfc7bd'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx + u * G.s1, G.topo); g.quadraticCurveTo(cx + u * .72 + a, yDe(.72), cx + u, G.hit); g.lineTo(cx + u * 2, yDe(2)); g.stroke();
  }
  // botões
  const r = larg * .44, hy = G.hit;
  for (let p = 0; p < N; p++) {
    const x = cx + uDe(p), baixo = J.aperto[p] ? 4 : 0; g.globalAlpha = 1;
    g.fillStyle = '#120a0b'; g.beginPath(); g.ellipse(x, hy + 7, r * 1.05, r * .7, 0, 0, 7); g.fill();
    g.fillStyle = '#d9dedd'; g.beginPath(); g.ellipse(x, hy + 1, r * 1.02, r * .68, 0, 0, 7); g.fill();
    g.fillStyle = '#22040a'; g.beginPath(); g.ellipse(x, hy + 1, r * .88, r * .57, 0, 0, 7); g.fill();
    g.fillStyle = CORES[p]; g.globalAlpha = J.aperto[p] ? 1 : .8; g.beginPath(); g.ellipse(x, hy + baixo - 3, r * .72, r * .46, 0, 0, 7); g.fill();
    g.globalAlpha = J.aperto[p] ? .9 : .35; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, hy + baixo - 3 - r * .2, r * .42, r * .13, 0, 0, 7); g.fill();
  }
  // notas: das mais longe para as mais perto
  const M = J.mapa; while (J.ini < M.length && M[J.ini].t + M[J.ini].seg < t - .6) J.ini++;
  let ate = J.ini; while (ate < M.length && M[ate].t < t + adiante) ate++;
  for (let i = ate - 1; i >= J.ini; i--) {
    const n = M[i], u = uDe(n.pista), viva = J.p.segurando[n.pista] === n;
    if (n.seg && (n.estado !== 1 || viva)) {
      const a = Z(Math.max(viva ? 0 : -.4, (n.t - t) / adiante)), b = Z(Math.min(1, (n.t + n.seg - t) / adiante));
      if ((n.t + n.seg - t) / adiante > (viva ? 0 : -.4)) { const l = larg * (viva ? .17 : .12); g.globalAlpha = n.estado === 2 ? .35 : .95; g.fillStyle = n.estado === 2 ? '#8b7f7c' : J.p.ligada ? '#2fd3c0' : CORES[n.pista]; g.beginPath(); g.moveTo(cx + (u - l) * a, yDe(a)); g.lineTo(cx + (u + l) * a, yDe(a)); g.lineTo(cx + (u + l) * b, yDe(b)); g.lineTo(cx + (u - l) * b, yDe(b)); g.fill();
        g.globalAlpha *= .6; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx + (u - l * .2) * a, yDe(a)); g.lineTo(cx + (u + l * .2) * a, yDe(a)); g.lineTo(cx + (u + l * .2) * b, yDe(b)); g.lineTo(cx + (u - l * .2) * b, yDe(b)); g.fill(); }
    }
    if (n.estado === 1) continue;
    const p = (n.t - t) / adiante; if (p < -.4) continue;
    const z = Z(p), w = larg * .98 * z, h = w * .85, especial = n.frase !== undefined && J.p.frases[n.frase].ok;
    g.globalAlpha = Math.min(1, (1 - p) * 6) * (n.estado === 2 ? .35 : 1);
    if (J.p.ligada && n.estado === 0) g.drawImage(luzEnergia, cx + u * z - w * .75, yDe(z) - w * .62, w * 1.5, w * 1.2);
    g.drawImage((especial ? spEspecial : sprites)[n.pista], cx + u * z - w / 2, yDe(z) - h * .52, w, h);
  }
  g.restore(); g.globalAlpha = 1;
  // clarões e faíscas
  g.globalCompositeOperation = 'lighter';
  for (let p = 0; p < N; p++) {
    if (J.p.segurando[p]) J.brilho[p] = Math.max(J.brilho[p], .55 + (calmo ? 0 : Math.sin(agora * .05) * .12));
    if (J.brilho[p] > 0) { const x = cx + uDe(p), w = larg * (1.3 + (1 - J.brilho[p]) * .9); g.globalAlpha = J.brilho[p]; g.drawImage(J.p.ligada ? luzEnergia : luzes[p], x - w / 2, hy - w * .5, w, w * .9); J.brilho[p] = Math.max(0, J.brilho[p] - dt * 4.5); }
  }
  for (const f of J.faiscas) { f.v -= dt * 2.4; f.vy += 1100 * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.v > 0) { g.globalAlpha = f.v; g.fillStyle = J.p.ligada ? '#2fd3c0' : CORES[f.p]; g.fillRect(cx + uDe(f.p) + f.x - 2.5, hy + f.y - 2.5, 5, 5); } }
  J.faiscas = J.faiscas.filter(f => f.v > 0);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  if (J.texto) { const id = (agora - J.texto.t) / 380; if (id < 1) { g.globalAlpha = 1 - id * id; g.font = `400 ${Math.min(26, W * .058)}px "Bowlby One","Arial Black",sans-serif`; g.textAlign = 'center'; const y = hy - larg * .95 - 18 - id * 10; g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = '#22040a'; g.strokeText(J.texto.s, cx, y); g.fillStyle = J.texto.c; g.fillText(J.texto.s, cx, y); g.globalAlpha = 1; } }
}

// ---------- ajustes ----------
function ajustes() {
  $('vel').value = dados.vel; $('vel-v').textContent = dados.vel; $('solo').value = dados.solo; $('solo-v').textContent = dados.solo + '%';
  $('semfalhar').checked = dados.semFalhar; $('canhoto').checked = dados.canhoto; $('atraso-v').textContent = `${dados.atraso > 0 ? '+' : ''}${dados.atraso} ms`;
}
const muda = f => { f(); salvar(); ajustes(); };
$('abre-ajustes').onclick = () => { ajustes(); $('ajustes').showModal(); };
$('abre-como').onclick = () => { dados.viuComo = true; salvar(); $('como').showModal(); };
document.querySelectorAll('[data-fecha]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
$('vel').oninput = e => muda(() => { dados.vel = +e.target.value; });
$('solo').oninput = e => muda(() => { dados.solo = +e.target.value; });
$('semfalhar').onchange = e => muda(() => { dados.semFalhar = e.target.checked; });
$('canhoto').onchange = e => muda(() => { dados.canhoto = e.target.checked; });
$('menos').onclick = () => muda(() => { dados.atraso = Math.max(-300, dados.atraso - 10); });
$('mais').onclick = () => muda(() => { dados.atraso = Math.min(500, dados.atraso + 10); });

let medicao = null;
function fimMedicao() { if (medicao) { medicao.fontes.forEach(f => { try { f.stop(); } catch (e) { /* já parou */ } }); medicao = null; } $('bater').hidden = true; $('calibrar').hidden = false; }
$('calibrar').onclick = () => {
  ligarSom(); const b = ctx.createBuffer(1, ctx.sampleRate * .05, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.sin(i / ctx.sampleRate * 2 * Math.PI * 1400) * Math.exp(-i / d.length * 7);
  const t0 = ctx.currentTime + .8; medicao = { t0, erros: [], fontes: Array.from({ length: 40 }, (_, i) => toca(b, t0 + i * .6, mesa)) };
  $('calibrar').hidden = true; $('bater').hidden = false; $('bater-n').textContent = 'Faltam 12';
};
$('bater').addEventListener('pointerdown', e => {
  e.preventDefault(); if (!medicao) return;
  const agora = performance.now(), atras = agora - e.timeStamp, t = ctx.currentTime - (atras > 0 && atras < 120 ? atras / 1000 : 0) - (ctx.outputLatency || ctx.baseLatency || 0) - medicao.t0;
  let erro = t - Math.round(t / .6) * .6; if (erro < -.15) erro += .6; // atraso de Bluetooth pode passar de 0,3 s
  medicao.erros.push(erro); const falta = 12 - medicao.erros.length; $('bater-n').textContent = `Faltam ${falta}`;
  if (falta <= 0) { const m = mediana(medicao.erros.slice(4)); fimMedicao(); muda(() => { dados.atraso = Math.round(m * 100) * 10; }); }
});
$('ajustes').addEventListener('close', fimMedicao);

// ---------- início ----------
menu();
banco.todas().then(l => { minhas = l.map(({ audio, ...m }) => m); if (minhas.length) menu(); }).catch(() => {});
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
