/* Fundo Minado — telas, controles e a partida na tela. As regras ficam em logica.js,
   as figuras em desenho.js e o som em som.js. O progresso é guardado só neste aparelho. */
'use strict';
(() => {
const VERSAO = '1.0.0';
const L = window.Logica, D = window.Desenho, Som = window.Som;
const $ = s => document.querySelector(s), corpo = document.body, folha = $('#folha'), quadro = $('#quadro'), tela = $('#arena'), c = tela.getContext('2d');
const DT = 1 / 60, VITORIAS = 3, VISTA = { l: 12, a: 10.1, topo: 0.1 }; // a borda de rocha aparece pela metade, para as casas ficarem maiores
const calmo = matchMedia('(prefers-reduced-motion:reduce)');
const num = n => n.toLocaleString('pt-BR');

/* ---------- progresso ---------- */
const dados = { recorde: 0, fase: 1, som: true, musica: true, humanos: 1, robos: 3, nivel: 'normal' };
try { const v = JSON.parse(localStorage.getItem('fm-dados') || '{}'); for (const k in dados) if (typeof v[k] === typeof dados[k]) dados[k] = v[k]; } catch (e) { /* sem armazenamento: joga sem guardar */ }
dados.fase = Math.min(L.ULTIMA, Math.max(1, dados.fase | 0));
const guarda = () => { try { localStorage.setItem('fm-dados', JSON.stringify(dados)); } catch (e) { /* idem */ } };

/* ---------- partida ---------- */
let P = null;       // { S, modo, zona, rodada, vitorias, demo, espera }
let rodando = false, bolhas = [], textos = [], tremor = 0, relogio = 0;
const semente = () => (Math.random() * 2 ** 31) | 0;

function poe(p) {
  P = p; bolhas = []; textos = []; tremor = 0; fundoDe = null; painelDe = '';
  const z = D.ZONAS[P.zona]; document.documentElement.style.setProperty('--agua', z.agua); $('meta[name=theme-color]').content = z.agua;
}
function demonstra() {
  poe({ demo: true, modo: 'batalha', zona: 0, S: L.cria({ modo: 'batalha', semente: semente(), jogadores: [{ tipo: 'robo' }, { tipo: 'robo' }, { tipo: 'robo' }, { tipo: 'robo' }] }), espera: 0 });
}
function inicio() {
  corpo.dataset.tela = 'inicio'; fecha(); faixa(); Som.musica(false); demonstra(); rodando = true; solta(); mede(); botoesSom();
  $('#s-aventura').textContent = dados.recorde ? `Fase ${dados.fase} de ${L.ULTIMA}, recorde ${num(dados.recorde)}` : `${L.ULTIMA} fases, sozinho`;
}
function abreJogo() { corpo.dataset.tela = 'jogo'; fecha(); solta(); rodando = true; Som.musica(dados.musica); mede(); }
function aventura(fase, leva) {
  const j = Object.assign({ vidas: 3 }, leva || L.kitDaFase(fase));
  poe({ modo: 'aventura', zona: L.zonaDaFase(fase), S: L.cria({ fase, semente: semente(), jogadores: [j] }), espera: 1.7, primeira: !leva });
  abreJogo();
  faixa(`Fase ${fase}`, fase === L.ULTIMA ? 'O polvo aguenta cinco explosões.' : fase === 1 ? 'Elimine os bichos e ache a escotilha escondida sob um coral.' : `${fase * 10} metros de profundidade`);
}
function batalha(anterior) {
  const { humanos, robos, nivel } = dados, jogadores = [];
  for (let i = 0; i < humanos; i++) jogadores.push({ tipo: 'humano' });
  for (let i = 0; i < robos; i++) jogadores.push({ tipo: 'robo', nivel });
  const rodada = anterior ? anterior.rodada + 1 : 1;
  poe({ modo: 'batalha', zona: (rodada - 1) % 3, rodada, vitorias: anterior ? anterior.vitorias : jogadores.map(() => 0), S: L.cria({ modo: 'batalha', semente: semente(), jogadores }), espera: 1.5 });
  abreJogo(); faixa(`Rodada ${rodada}`, rodada === 1 ? `Quem vencer ${VITORIAS} rodadas leva a batalha.` : 'O último de pé vence.');
}
const nomeDe = (S, i) => S.jogadores[i].tipo === 'robo' ? `Robô ${D.CORES[i].nome}` : S.jogadores.filter(j => j.tipo === 'humano').length > 1 ? `Jogador ${i + 1}` : 'Você';

function faixa(t, s) {
  const f = $('#faixa'); f.hidden = !t; f.replaceChildren(); if (!t) return;
  const b = document.createElement('b'), p = document.createElement('span'); b.textContent = t; p.textContent = s || ''; f.append(b, p);
}
let trava = 0; // quem ainda está apertando Espaço ou Enter não pula o resultado sem querer
function acabou() {
  const { S } = P, f = S.fim; rodando = false; trava = performance.now() + 600;
  if (P.demo) { demonstra(); rodando = true; return; }
  Som.musica(false);
  if (P.modo === 'aventura') {
    const j = S.jogadores[0], novo = j.pontos > dados.recorde; if (novo) dados.recorde = j.pontos;
    const venceu = f.res === 'venceu', fim = venceu && S.fase === L.ULTIMA;
    if (venceu && !fim) dados.fase = Math.max(dados.fase, S.fase + 1);
    guarda();
    const rec = novo ? 'Recorde novo.' : `Recorde: ${num(dados.recorde)}.`;
    if (fim) abre(`<h2>Você chegou ao fundo</h2><p>O polvo foi vencido e as dez fases estão limpas. ${rec}</p><p class="numero">${num(j.pontos)}</p><div class="acoes"><button class="forte" data-a="fase" data-v="1">Jogar de novo</button><button class="forte claro" data-a="inicio">Voltar ao início</button></div>`);
    else if (venceu) abre(`<h2>Fase ${S.fase} vencida</h2><p>O ar que sobrou valeu ${num(f.bonus)} pontos.</p><p class="numero">${num(j.pontos)}</p><div class="acoes"><button class="forte" data-a="proxima">Descer para a fase ${S.fase + 1}</button></div>`);
    else abre(`<h2>Fim do mergulho</h2><p>Você parou na fase ${S.fase}. ${rec}</p><p class="numero">${num(j.pontos)}</p><div class="acoes"><button class="forte" data-a="fase" data-v="${S.fase}">Tentar a fase ${S.fase} de novo</button><button class="forte claro" data-a="inicio">Voltar ao início</button></div>`);
  } else {
    if (f.quem != null) P.vitorias[f.quem]++;
    const campeao = P.vitorias.findIndex(v => v >= VITORIAS), q = f.quem != null && nomeDe(S, f.quem);
    const lista = `<ul class="placar">${P.vitorias.map((v, i) => `<li><img src="${CABECA[i]}" alt="">${nomeDe(S, i)}<b>${v} de ${VITORIAS}</b></li>`).join('')}</ul>`;
    abre(campeao >= 0
      ? `<h2>${q === 'Você' ? 'Você venceu a batalha' : q + ' venceu a batalha'}</h2>${lista}<div class="acoes"><button class="forte" data-a="lutar">Jogar outra</button><button class="forte claro" data-a="inicio">Voltar ao início</button></div>`
      : `<h2>${q ? `Rodada para ${q === 'Você' ? 'você' : q}` : 'Ninguém sobrou'}</h2>${lista}<div class="acoes"><button class="forte" data-a="rodada">Próxima rodada</button><button class="forte claro" data-a="inicio">Sair</button></div>`);
  }
  Som.toca('toque');
}

/* ---------- folhas ---------- */
const abre = (html, larga) => { folha.innerHTML = html; if (!folha.open) folha.showModal(); folha.scrollTop = 0; const b = folha.querySelector('.forte'); if (b && !larga) b.focus({ focusVisible: false }); };
function fecha() { if (folha.open) folha.close(); }
const somHtml = () => `<div class="par"><button data-a="som" aria-pressed="${dados.som}">Som</button><button data-a="musica" aria-pressed="${dados.musica}">Música</button></div>`;
function pausa() {
  if (corpo.dataset.tela !== 'jogo' || folha.open) return;
  rodando = false; solta(); Som.musica(false);
  abre(`<h2>Pausa</h2><div class="acoes"><button class="forte" data-a="continua">Continuar</button><button class="forte claro" data-a="recomeca">Recomeçar</button>${somHtml()}<div class="par"><button data-a="inicio">Sair para o início</button></div></div>`);
}
function continua() { fecha(); solta(); rodando = true; Som.musica(dados.musica); }
function escolheFase() {
  if (dados.fase === 1) return aventura(1);
  abre(`<h2>Aventura</h2><p>Escolha de onde mergulhar. Os pontos começam do zero.</p><div class="fases">${Array.from({ length: L.ULTIMA }, (_, i) => i + 1).map(f => `<button data-a="fase" data-v="${f}" style="background:${D.ZONAS[L.zonaDaFase(f)].agua}" ${f > dados.fase ? 'disabled' : ''}>${f}<small>${f * 10} m</small></button>`).join('')}</div><div class="acoes"><button class="forte" data-a="fase" data-v="${dados.fase}">Continuar na fase ${dados.fase}</button><div class="par"><button data-a="fecha">Voltar</button></div></div>`);
}
function preparaBatalha() {
  const op = (nome, vs, atual) => `<div class="escolha">${vs.map(([v, t, off]) => `<label><input type="radio" name="${nome}" id="${nome}-${v}" value="${v}" ${v === atual ? 'checked' : ''} ${off ? 'disabled' : ''}><span>${t}</span></label>`).join('')}</div>`;
  if (dados.humanos === 1 && dados.robos === 0) dados.robos = 1;
  if (dados.humanos === 2 && dados.robos > 2) dados.robos = 2;
  const dois = dados.humanos === 2;
  abre(`<h2>Batalha</h2><fieldset><legend>Quem joga</legend>${op('humanos', [[1, 'Só eu'], [2, 'Dois no mesmo teclado']], dados.humanos)}</fieldset>
  <fieldset><legend>Robôs</legend>${op('robos', [[0, 'Nenhum', !dois], [1, '1'], [2, '2'], [3, '3', dois]], dados.robos)}</fieldset>
  <fieldset><legend>Dificuldade dos robôs</legend>${op('nivel', [['facil', 'Fácil'], ['normal', 'Normal'], ['dificil', 'Difícil']], dados.nivel)}</fieldset>
  ${dois ? '<p>Jogador 1: <kbd>W A S D</kbd> e <kbd>Espaço</kbd>. Jogador 2: <kbd>setas</kbd> e <kbd>Enter</kbd>.</p>' : ''}
  <div class="acoes"><button class="forte" data-a="lutar">Começar</button><div class="par"><button data-a="fecha">Voltar</button></div></div>`);
}
folha.addEventListener('change', e => {
  const { name, value, id } = e.target; if (!(name in dados)) return;
  dados[name] = name === 'nivel' ? value : +value; guarda();
  if (name === 'humanos') { preparaBatalha(); $('#' + id).focus(); }
});
const PREMIOS = [['mina', 'Mais uma mina ao mesmo tempo'], ['alcance', 'A explosão vai uma casa mais longe'], ['rapidez', 'Você nada mais depressa'], ['chute', 'Ande contra uma mina para chutá-la'], ['escudo', 'Aguenta um golpe'], ['ar', 'Mais 40 segundos de ar (aventura)'], ['vida', 'Mais uma vida (aventura)']];
function ajuda() {
  const toque = corpo.classList.contains('toque');
  abre(`<h2>Como jogar</h2><p>${toque ? 'Mova o mergulhador pelo disco à esquerda e solte minas pelo botão à direita.' : 'Mova com as <kbd>setas</kbd> ou <kbd>W A S D</kbd>, solte minas com <kbd>Espaço</kbd> e pause com <kbd>P</kbd>.'}</p>
  <p>A mina explode em cruz depois de dois segundos e meio. O coral quebra, a rocha não. Uma mina atingida explode junto.</p>
  <h3>Aventura</h3><p>Elimine todos os bichos e entre na escotilha, escondida sob um coral, antes que o ar acabe.</p>
  <h3>Batalha</h3><p>O último de pé vence a rodada. Depois de ${L.QUEDA_EM} segundos, rochas fecham a arena e começam a cair minas no meio.</p>
  <h3>Prêmios</h3><ul class="lista">${PREMIOS.map(([t, s]) => `<li><img src="${ICONE[t]}" alt=""><span>${s}</span></li>`).join('')}</ul>
  <div class="acoes"><button class="forte" data-a="fecha">Entendi</button></div>`, true);
}
function botoesSom() { Som.liga.som = dados.som; Som.liga.musica = dados.musica; for (const k of ['som', 'musica']) document.querySelectorAll(`[data-a=${k}]`).forEach(b => b.setAttribute('aria-pressed', dados[k])); }
const ACAO = {
  aventura: escolheFase, batalha: preparaBatalha, ajuda, fecha, inicio, continua, pausa,
  fase: v => aventura(+v),
  proxima: () => aventura(P.S.fase + 1, L.leva(P.S.jogadores[0])),
  lutar: () => batalha(), rodada: () => batalha(P),
  recomeca: () => P.modo === 'aventura' ? aventura(P.S.fase) : batalha(),
  som: () => { dados.som = !dados.som; guarda(); botoesSom(); },
  musica: () => { dados.musica = !dados.musica; guarda(); botoesSom(); }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || performance.now() < trava) return; Som.acorda(); ACAO[b.dataset.a](b.dataset.v); Som.toca('toque'); });
folha.addEventListener('cancel', e => { e.preventDefault(); if (corpo.dataset.tela === 'inicio') fecha(); else if (P && !P.S.fim) continua(); });

/* ---------- controles ---------- */
const apertadas = [[], []], querMina = [false, false]; // por jogador: direções, da mais recente para a mais antiga
const WASD = { KeyW: 0, KeyD: 1, KeyS: 2, KeyA: 3 }, SETAS = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 };
const doisHumanos = () => P && !P.demo && P.S.jogadores.filter(j => j.tipo === 'humano').length === 2;
function tecla(cod) { // [jogador, direção ou 'mina']
  const dois = doisHumanos();
  if (cod in WASD) return [0, WASD[cod]];
  if (cod in SETAS) return [dois ? 1 : 0, SETAS[cod]];
  if (cod === 'Space') return [0, 'mina'];
  if (cod === 'Enter' || cod === 'NumpadEnter') return [dois ? 1 : 0, 'mina'];
}
function solta() { apertadas[0].length = apertadas[1].length = 0; querMina[0] = querMina[1] = false; moveu(null); $('#gatilho').classList.remove('on'); }
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (corpo.dataset.tela !== 'jogo') return;
  if (e.code === 'KeyP' || (e.code === 'Escape' && !folha.open)) { e.preventDefault(); if (!folha.open) pausa(); else if (!P.S.fim) continua(); return; }
  if (folha.open) return;
  const t = tecla(e.code); if (!t) return;
  e.preventDefault(); if (e.repeat) return;
  const [j, a] = t; if (a === 'mina') querMina[j] = true; else { apertadas[j] = apertadas[j].filter(d => d !== a); apertadas[j].unshift(a); }
});
addEventListener('keyup', e => { for (const v of [tecla(e.code)]) if (v && v[1] !== 'mina') apertadas[v[0]] = apertadas[v[0]].filter(d => d !== v[1]); });
addEventListener('blur', solta);
document.addEventListener('visibilitychange', () => { if (document.hidden) pausa(); });

const pad = $('#pad'), disco = pad.firstElementChild, pino = $('#pino'), gatilho = $('#gatilho');
let dedo = null;
function moveu(e) {
  if (!e) { dedo = null; pino.style.transform = ''; return; }
  const r = disco.getBoundingClientRect(), raio = r.width / 2, x = e.clientX - r.left - raio, y = e.clientY - r.top - raio, h = Math.hypot(x, y);
  const k = Math.min(1, raio * 0.55 / (h || 1)); pino.style.transform = `translate(${x * k}px,${y * k}px)`;
  if (h < raio * 0.16) { apertadas[0] = []; return; }
  const dx = x > 0 ? 1 : 3, dy = y > 0 ? 2 : 0, ax = Math.abs(x), ay = Math.abs(y);
  // perto da diagonal guarda as duas direções: se uma estiver fechada, vale a outra
  const v = ax > ay ? [dx] : [dy]; if (Math.min(ax, ay) > Math.max(ax, ay) * 0.42) v.push(ax > ay ? dy : dx);
  apertadas[0] = v;
}
pad.addEventListener('pointerdown', e => { e.preventDefault(); if (dedo != null) return; try { pad.setPointerCapture(e.pointerId); } catch (x) { /* ponteiro já solto */ } dedo = e.pointerId; moveu(e); });
pad.addEventListener('pointermove', e => { if (e.pointerId === dedo) moveu(e); });
for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, e => { if (e.pointerId === dedo) { apertadas[0] = []; moveu(null); } });
gatilho.addEventListener('pointerdown', e => { e.preventDefault(); querMina[0] = true; gatilho.classList.add('on'); Som.acorda(); });
for (const t of ['pointerup', 'pointercancel', 'pointerleave']) gatilho.addEventListener(t, () => gatilho.classList.remove('on'));
const comToque = () => { if (!corpo.classList.contains('toque')) { corpo.classList.add('toque'); mede(); } };
if (matchMedia('(pointer:coarse)').matches) corpo.classList.add('toque');
addEventListener('touchstart', comToque, { passive: true, once: true });
document.addEventListener('contextmenu', e => { if (e.target.closest('.pad,.gatilho,.quadro')) e.preventDefault(); });

/* ---------- tamanho ---------- */
let casa = 32, escala = 1; // casa em pixels do canvas
function mede() {
  const m = $('#mesa'), toque = corpo.classList.contains('toque') && corpo.dataset.tela === 'jogo', deitado = innerWidth > innerHeight, est = getComputedStyle(corpo);
  let l = m.clientWidth, a = m.clientHeight;
  if (toque) { // com os controles na tela, a arena decide o próprio tamanho
    const dentroL = corpo.clientWidth - parseFloat(est.paddingLeft) - parseFloat(est.paddingRight), dentroA = corpo.clientHeight - parseFloat(est.paddingTop) - parseFloat(est.paddingBottom) - $('#painel').offsetHeight - 12;
    if (deitado) { a = dentroA; l = dentroL - 2 * 122; } else { l = dentroL; a = dentroA - 170; }
  }
  const dpr = Math.min(3, devicePixelRatio || 1); escala = dpr;
  casa = Math.max(12, Math.floor(Math.min((l - 14) / VISTA.l, (a - 14 - 8) / VISTA.a, 78) * dpr));
  const w = Math.round(casa * VISTA.l), h = Math.round(casa * VISTA.a);
  if (tela.width !== w || tela.height !== h) { tela.width = w; tela.height = h; tela.style.width = w / dpr + 'px'; tela.style.height = h / dpr + 'px'; fundoDe = null; }
  corpo.style.setProperty('--mesa-l', w / dpr + 14 + 'px');
}
new ResizeObserver(mede).observe($('#mesa')); addEventListener('resize', mede);

/* ---------- desenhar ---------- */
const camada = document.createElement('canvas'), cf = camada.getContext('2d'), breu = document.createElement('canvas'), cb = breu.getContext('2d');
let fundoDe = null;
const naCasa = (g, x, y, f) => { g.save(); g.translate(x * 64, y * 64); f(g); g.restore(); };
function vista(g, k) { g.setTransform(k / 64, 0, 0, k / 64, 0, k * VISTA.topo); }
function pintaFundo(S, z) { // chão, rochas e corais só mudam quando o mapa muda
  const marca = S.versao + ':' + casa; if (fundoDe === marca) return; fundoDe = marca;
  camada.width = tela.width; camada.height = tela.height; vista(cf, casa);
  for (let y = 0; y < L.ALT; y++) for (let x = 0; x < L.LARG; x++) naCasa(cf, x, y, g => D.areia(g, z, x, y));
  for (let y = 0; y < L.ALT; y++) for (let x = 0; x < L.LARG; x++) if (S.mapa[L.idx(x, y)] === L.ROCHA) naCasa(cf, x, y, g => { g.fillStyle = 'rgba(20,24,50,.26)'; g.beginPath(); g.roundRect(-27, -20, 64, 60, 15); g.fill(); });
  for (let y = 0; y < L.ALT; y++) for (let x = 0; x < L.LARG; x++) {
    const i = L.idx(x, y), m = S.mapa[i];
    if (m === L.ROCHA) naCasa(cf, x, y, g => D.rocha(g, z, x, y)); else if (m === L.CORAL && !S.quebrando.has(i)) naCasa(cf, x, y, g => D.coral(g, z, x, y));
  }
}
function pinta() {
  const { S } = P, z = D.ZONAS[P.zona], t = relogio, xy = i => [i % L.LARG, Math.floor(i / L.LARG)];
  pintaFundo(S, z);
  c.setTransform(1, 0, 0, 1, 0, 0);
  const abalo = tremor > 0 && !calmo.matches ? tremor * casa * 0.14 : 0;
  if (abalo) c.translate(Math.sin(t * 91) * abalo, Math.cos(t * 77) * abalo);
  c.drawImage(camada, 0, 0);
  c.save(); c.transform(casa / 64, 0, 0, casa / 64, 0, casa * VISTA.topo);
  if (S.saida != null) naCasa(c, ...xy(S.saida), g => D.escotilha(g, S.aberta, t));
  if (S.queda && S.queda.length) S.queda.slice(0, 5).forEach((i, n) => naCasa(c, ...xy(i), g => { const k = 1 - (n + Math.max(0, S.proxQueda) / 0.45) / 5; D.elipse(g, 0, 4, 26 * Math.max(0.2, k), 22 * Math.max(0.2, k), 'rgba(12,10,36,.5)'); }));
  for (const [i, r] of S.quebrando) naCasa(c, ...xy(i), g => { const k = r / L.CHAMA; g.globalAlpha = k; g.translate(0, (1 - k) * 12); g.scale(1 + (1 - k) * 0.2, k * 0.85 + 0.15); D.coral(g, z, ...xy(i)); });
  for (const [i, tipo] of S.itens) naCasa(c, ...xy(i), g => D.premio(g, tipo, t + i));
  for (const m of S.minas) naCasa(c, m.x, m.y, g => D.mina(g, m.pavio, t));
  D.chamas(c, [...S.chamas].map(([i, f]) => [...xy(i), f.bits, f.t]), L.CHAMA, t);
  const vivos = [...S.inimigos.map(e => ({ y: e.y, f: () => naCasa(c, e.x, e.y, g => D.bicho(g, e, t + e.x)) })),
    ...S.jogadores.filter(j => !j.saiu).map(j => ({ y: j.y + 0.01, f: () => {
      const morto = j.vivo ? 0 : Math.min(1, P.modo === 'aventura' ? 1.5 - j.volta + S.acabando : (S.t - (j.caiu ?? S.t))); if (morto >= 1) return;
      if (j.vivo && j.inv > 0 && Math.floor(t * 12) % 2) return;
      naCasa(c, j.x, j.y - 0.06, g => D.mergulhador(g, D.CORES[j.id], j.dir, j.passo, j.anda, { escudo: j.escudo, t: t + j.id, morto }));
    } }))].sort((a, b) => a.y - b.y);
  vivos.forEach(v => v.f());
  for (const b of bolhas) { c.globalAlpha = Math.min(1, b.r * 3); if (b.cor) D.elipse(c, b.x * 64, b.y * 64, b.t, b.t, b.cor); else { c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2; c.beginPath(); c.arc(b.x * 64, b.y * 64, b.t, 0, 7); c.stroke(); } }
  c.globalAlpha = 1;
  if (z.escuro && !P.demo) pintaBreu(S, z);
  c.textAlign = 'center'; c.font = '700 25px Barlow,sans-serif'; c.lineJoin = 'round';
  for (const x of textos) { c.globalAlpha = Math.min(1, x.r * 2); c.lineWidth = 6; c.strokeStyle = '#1b1030'; c.strokeText(x.s, x.x * 64, x.y * 64); c.fillStyle = '#fff'; c.fillText(x.s, x.x * 64, x.y * 64); }
  c.globalAlpha = 1; c.restore();
}
// nas fases fundas só há luz perto do mergulhador, das explosões e das águas-vivas
function pintaBreu(S, z) {
  const k = 16, w = Math.round(VISTA.l * k), h = Math.round(VISTA.a * k); if (breu.width !== w) { breu.width = w; breu.height = h; }
  cb.setTransform(1, 0, 0, 1, 0, 0); cb.globalCompositeOperation = 'source-over'; cb.clearRect(0, 0, w, h); cb.fillStyle = `rgba(5,7,32,${z.escuro})`; cb.fillRect(0, 0, w, h); cb.globalCompositeOperation = 'destination-out';
  const luz = (x, y, r, f = 1) => { const X = x * k, Y = (y + VISTA.topo) * k, g = cb.createRadialGradient(X, Y, 0, X, Y, r * k); g.addColorStop(0, `rgba(0,0,0,${f})`); g.addColorStop(0.55, `rgba(0,0,0,${f * 0.8})`); g.addColorStop(1, 'rgba(0,0,0,0)'); cb.fillStyle = g; cb.fillRect(0, 0, w, h); };
  for (const j of S.jogadores) if (j.vivo || P.modo === 'aventura') luz(j.x, j.y, 4.2);
  for (const e of S.inimigos) luz(e.x, e.y, e.tipo === 'polvo' ? 2.4 : e.tipo === 'aguaviva' ? 1.8 : 0.95, 0.8);
  for (const m of S.minas) luz(m.x, m.y, 1.3, 0.8);
  for (const [i, f] of S.chamas) luz(i % L.LARG, Math.floor(i / L.LARG), 1.7, f.t / L.CHAMA);
  for (const i of S.itens.keys()) luz(i % L.LARG, Math.floor(i / L.LARG), 1, 0.8);
  if (S.aberta) luz(S.saida % L.LARG, Math.floor(S.saida / L.LARG), 2.6);
  c.imageSmoothingEnabled = true; c.drawImage(breu, 0, -VISTA.topo * 64, VISTA.l * 64, VISTA.a * 64);
}

/* ---------- o que acontece vira som, bolhas e textos ---------- */
const solta1 = (n, f) => { if (calmo.matches) n = Math.ceil(n / 4); for (let i = 0; i < n && bolhas.length < 220; i++) bolhas.push(f()); };
const ac = (a, b) => a + Math.random() * (b - a);
const NOME = { mina: '+1 mina', alcance: '+1 alcance', rapidez: '+ rapidez', chute: 'chute', escudo: 'escudo', vida: '+1 vida', ar: '+40 s de ar' };
function acontece(e) {
  const { S } = P, z = D.ZONAS[P.zona];
  if (!P.demo) Som.toca(e.tipo);
  if (e.tipo === 'explode') { tremor = Math.min(1, tremor + 0.55); solta1(9, () => ({ x: e.x + ac(-0.5, 0.5), y: e.y + ac(-0.4, 0.4), vx: ac(-0.4, 0.4), vy: ac(-2.2, -0.8), t: ac(3, 8), r: ac(0.6, 1.3) })); if (!P.demo && navigator.vibrate) navigator.vibrate(25); }
  else if (e.tipo === 'quebra') solta1(8, () => ({ x: e.x + ac(-0.3, 0.3), y: e.y + ac(-0.3, 0.3), vx: ac(-2, 2), vy: ac(-2.4, 0.4), g: 3, t: ac(3, 7), r: ac(0.4, 0.8), cor: z.coral[Math.floor(ac(0, 3))] }));
  else if (e.tipo === 'mata') { textos.push({ s: num(e.pontos), x: e.x, y: e.y, r: 1.1 }); solta1(12, () => ({ x: e.x, y: e.y, vx: ac(-1.4, 1.4), vy: ac(-2.4, 0.4), t: ac(3, 9), r: ac(0.5, 1.1) })); }
  else if (e.tipo === 'item') { if (!P.demo && S.jogadores[e.quem].tipo === 'humano') textos.push({ s: NOME[e.item], x: Math.min(10.4, Math.max(1.6, e.x)), y: Math.max(0.7, e.y - 0.5), r: 1.1 }); }
  else if (e.tipo === 'morre') { S.jogadores[e.quem].caiu = S.t; solta1(16, () => ({ x: e.x + ac(-0.2, 0.2), y: e.y - 0.2, vx: ac(-0.8, 0.8), vy: ac(-3, -1), t: ac(3, 9), r: ac(0.7, 1.5) })); }
  else if (e.tipo === 'rocha') { tremor = Math.min(1, tremor + 0.3); solta1(6, () => ({ x: e.x + ac(-0.5, 0.5), y: e.y + 0.4, vx: ac(-1.5, 1.5), vy: ac(-0.8, 0), t: ac(4, 9), r: 0.4, cor: z.sulco })); }
  else if (e.tipo === 'abre') textos.push({ s: 'A escotilha abriu', x: Math.min(9.6, Math.max(2.4, e.x)), y: Math.max(0.8, e.y - 0.7), r: 2 });
  else if (e.tipo === 'aviso' && !P.demo) textos.push({ s: 'As rochas estão caindo', x: 6, y: 5, r: 2.4 });
}

/* ---------- painel ---------- */
let painelDe = '', CABECA = [], ICONE = {};
const PAUSA = '<button class="pausa" data-a="pausa" id="b-pausa" aria-label="Pausar"><svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg></button>';
function painel() {
  if (P.demo) return;
  const { S } = P, j = S.jogadores[0], bate = P.modo === 'batalha';
  const kit = `<span class="dado"><img src="${ICONE.mina}" alt="Minas"><b>${j.max}</b></span><span class="dado"><img src="${ICONE.alcance}" alt="Alcance"><b>${j.alcance}</b></span><span class="dado"><img src="${ICONE.rapidez}" alt="Rapidez"><b>${j.rapidez}</b></span>${j.chute ? `<img src="${ICONE.chute}" alt="Chute">` : ''}${j.escudo ? `<img src="${ICONE.escudo}" alt="Escudo">` : ''}`;
  const marca = bate ? [P.rodada, P.vitorias, S.jogadores.map(p => p.vivo), kit.length, j.max, j.alcance, j.rapidez].join() : [S.fase, j.vidas, j.pontos, j.max, j.alcance, j.rapidez, j.chute, j.escudo].join();
  if (marca !== painelDe) {
    painelDe = marca;
    $('#painel').innerHTML = bate
      ? `<div class="linha">${PAUSA}<div class="times">${S.jogadores.map((p, i) => `<div class="time${p.vivo ? '' : ' fora'}"><img src="${CABECA[i]}" alt=""><span>${nomeDe(S, i).replace('Robô ', '').replace('Jogador ', 'Jog. ')}</span><em aria-label="${P.vitorias[i]} vitórias">${Array.from({ length: VITORIAS }, (_, n) => `<i class="${n < P.vitorias[i] ? 'g' : ''}"></i>`).join('')}</em></div>`).join('')}</div></div>${S.jogadores[1] && S.jogadores[1].tipo === 'humano' ? '' : `<div class="linha">${kit}</div>`}`
      : `<div class="linha">${PAUSA}<b>Fase ${S.fase}</b><span class="dado"><img src="${CABECA[0]}" alt="Vidas"><b>${j.vidas}</b></span><b class="sobe">${num(j.pontos)}</b></div><div class="linha">${kit}<div class="ar" id="ar"><i></i><span></span></div></div>`;
  }
  if (!bate) { const a = $('#ar'), p = S.ar / L.AR_FASE; a.classList.toggle('pouco', S.ar < 30); a.classList.toggle('meio', p > 0.97); a.firstChild.style.width = p * 100 + '%'; a.lastChild.textContent = `Ar ${Math.floor(S.ar / 60)}:${String(Math.floor(S.ar % 60)).padStart(2, '0')}`; }
}

/* ---------- laço ---------- */
let antes = 0, sobra = 0;
function avanca(dt) {
  if (P.espera > 0) { P.espera -= dt; if (P.espera <= 0) faixa(); return; }
  L.passo(P.S, [0, 1].map(i => ({ dirs: apertadas[i], mina: querMina[i] })), dt); querMina[0] = querMina[1] = false;
  const ev = P.S.eventos; P.S.eventos = []; ev.forEach(acontece);
}
function efeitos(dt) {
  tremor = Math.max(0, tremor - dt * 2.6);
  for (const b of bolhas) { b.r -= dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.g) b.vy += b.g * dt; }
  for (const x of textos) { x.r -= dt; x.y -= dt * 0.5; }
  bolhas = bolhas.filter(b => b.r > 0); textos = textos.filter(x => x.r > 0);
}
function quadroNovo(agora) {
  const dt = Math.min(0.1, (agora - antes) / 1000 || 0); antes = agora;
  if (rodando) {
    relogio += dt; sobra += dt;
    while (sobra >= DT && !P.S.fim) { avanca(DT); sobra -= DT; }
    efeitos(dt); painel();
    if (P.S.fim) { sobra = 0; P.depois = (P.depois ?? (P.demo ? 1.2 : 0.7)) - dt; if (P.depois <= 0) acabou(); }
    pinta();
  }
  requestAnimationFrame(quadroNovo);
}

/* ---------- começo ---------- */
CABECA = D.CORES.map(k => D.icone(g => { g.translate(0, 6); D.mergulhadorCabeca(g, k); }, 128, 1.6));
for (const [t] of PREMIOS) ICONE[t] = D.icone(g => D.premio(g, t, 0));
$('#g-mina').src = D.icone(g => D.mina(g, 1.75, 0), 256);
inicio();
requestAnimationFrame(quadroNovo);
window.FundoMinado = { VERSAO, get partida() { return P; } }; // para testes no navegador
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
