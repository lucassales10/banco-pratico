// Tela, comandos e ciclo do simulador. Regras em fisica.js, cenario.js e instrutor.js.
import { FICHA, MEIA_LOA, NO } from './navio.js';
import * as F from './fisica.js';
import * as C from './cenario.js';
import * as I from './instrutor.js';
import { desenharPlanta } from './planta.js';
const VERSAO = '1.0.0', $ = i => document.getElementById(i), PI = Math.PI, DT = 0.05, nf = I.nf;
const NOMES = { bb: 'azimutal de BB', be: 'azimutal de BE', tunel: 'bow thruster' };
const DIR = [['0', 'N'], ['45', 'NE'], ['90', 'E'], ['135', 'SE'], ['180', 'S'], ['225', 'SO'], ['270', 'O'], ['315', 'NO']];

// ---- preferências (só neste aparelho)
const PAD = { licao: 'comandos', slip: 3, calado: 5, ventoDe: 45, vento: 10, rajada: 14, corrente: 0.2, correntePara: 'L', modo: 'dia', aj: { ...C.AJUSTE_PADRAO }, notas: {}, comando: 'man' };
let O = structuredClone(PAD);
try { const g = JSON.parse(localStorage.getItem('at-opcoes') || '{}'); O = { ...O, ...g, aj: { ...PAD.aj, ...g.aj } }; } catch { /* sem armazenamento */ }
const salva = () => { try { localStorage.setItem('at-opcoes', JSON.stringify(O)); } catch { /* idem */ } };

let cen, P, s, cmd, m, amb, av, demo, licao, cena, prev = [], rodando = false, tVel = 1, acum = 0, frente = 'popa', vista = 'passadico', trocado = false, tRet = 0;
const joy = { x: 0, y: 0, n: 0 }, auto = { on: true, alvo: 0, mem: {} };

// ---- comandos na tela. Tudo acompanha para onde se olha: o que é arrastado na tela é o que acontece na vista.
const vira = () => frente === 'popa' ? -1 : 1;
const NAV = 'M-13 48V-18Q-12-36 0-50Q12-36 13-18V48Z';
function disco(id, rotulo, peq) {
  const e = document.createElement('div'); e.style.cssText = 'display:grid;justify-items:center;width:100%;gap:2px';
  e.innerHTML = `<svg class="disco${peq ? ' p' : ''}" viewBox="-100 -100 200 200" role="slider" tabindex="0" aria-label="${rotulo}"><circle class="aro" r="96"/><path class="marca" d="M0-94V-80M0 94V80M-94 0H-80M94 0H80"/><g class="g"><path class="nav" d="${NAV}"/><text y="-60">proa</text></g><path class="real"/><path class="haste"/><circle class="bola" r="${peq ? 24 : 19}"/></svg><span class="leit"></span>`;
  const v = e.querySelector('svg'); let pid = null;
  const move = ev => {
    const r = v.getBoundingClientRect(), x = (ev.clientX - r.left - r.width / 2) / (r.width * 0.4), y = (ev.clientY - r.top - r.height / 2) / (r.height * 0.4), k = Math.hypot(x, y);
    let a = Math.atan2(x, -y); const q = Math.round(a / (PI / 2)) * PI / 2; if (Math.abs(a - q) < 0.1) a = q;
    e.def(k < 0.12 ? 0 : Math.min(1, (k - 0.12) / 0.88), F.norm(a + (frente === 'popa' ? PI : 0)));
  };
  v.addEventListener('pointerdown', ev => { pid = ev.pointerId; v.setPointerCapture(pid); move(ev); ev.preventDefault(); });
  v.addEventListener('pointermove', ev => ev.pointerId === pid && move(ev));
  for (const t of ['pointerup', 'pointercancel']) v.addEventListener(t, ev => { if (ev.pointerId === pid) { pid = null; e.solta?.(); } });
  v.addEventListener('keydown', ev => { const t = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[ev.key]; if (t && e.tecla) { e.tecla(...t); ev.preventDefault(); ev.stopPropagation(); } });
  const g = e.querySelector('.g'), real = e.querySelector('.real'), haste = e.querySelector('.haste'), bola = e.querySelector('.bola'), l = e.querySelector('.leit');
  e.mostra = (pot, ang, rPot, rAng, txt, falha) => {
    const f = frente === 'popa' ? PI : 0, p = (k, a) => [Math.sin(a - f) * k * 80, -Math.cos(a - f) * k * 80]; g.setAttribute('transform', f ? 'scale(1,-1)' : ''); g.lastChild.setAttribute('transform', f ? 'translate(0,-131) scale(1,-1)' : '');
    const [x, y] = p(pot, ang), [u, w] = p(rPot, rAng); bola.setAttribute('cx', x); bola.setAttribute('cy', y); haste.setAttribute('d', `M0 0L${x} ${y}`); real.setAttribute('d', rPot > 0.02 ? `M0 0L${u} ${w}` : ''); l.textContent = txt; l.classList.toggle('falha', !!falha);
    v.setAttribute('aria-valuenow', Math.round(pot * 100)); v.setAttribute('aria-valuetext', txt);
  };
  return e;
}
// Manete de azimutal: a coroa gira a cabeça (direção do empuxo); a alavanca, no trilho, dá de 0 a 100%. Um movimento não mexe no outro.
function manete(rotulo, cor, peq) {
  const e = document.createElement('div'); e.className = 'ctl'; const T0 = 34, TR = 84; // trilho: 0 em y=34, 100% em y=-50
  let esc = ''; for (let g = 0; g < 360; g += 10) esc += `<path class="tq" d="M0-97V${g % 30 ? -92 : -88}" transform="rotate(${g})"/>`;
  let reg = ''; for (let i = 0; i <= 10; i++) reg += `<path class="tq" d="M${i % 5 ? 12 : 9} ${T0 - i * TR / 10}H17M-${i % 5 ? 12 : 9} ${T0 - i * TR / 10}H-17"/>`;
  e.innerHTML = `<svg class="manete${peq ? ' p' : ''}" viewBox="-100 -100 200 200" role="slider" tabindex="0" aria-label="${rotulo}" aria-valuemin="0" aria-valuemax="100"><circle class="base" r="99"/><g class="esc">${esc}</g><path class="rAng" d="M-8-99L0-84L8-99Z"/><g class="cab"><circle class="disc" r="82"/><path class="ponta" d="M-11-66L0-81L11-66Z" fill="${cor}"/><rect class="fenda" x="-6" y="-56" width="12" height="96" rx="6"/>${reg}<text x="-40" y="-40">100</text><text x="-32" y="40">0</text><path class="rPot"/><g class="punho"><rect x="-27" y="-12" width="54" height="24" rx="11"/><rect x="-27" y="-4" width="54" height="8" fill="${cor}"/></g></g></svg><span class="leit"></span>`;
  const v = e.firstChild, q = c => e.querySelector(c), cab = q('.cab'), pun = q('.punho'), rA = q('.rAng'), rP = q('.rPot'), sc = q('.esc'), l = q('.leit'); let pid = null, modo, ini, pot = 0, ang = 0;
  const giro = () => frente === 'popa' ? PI : 0, pos = ev => { const r = v.getBoundingClientRect(), k = 200 / r.width; return [(ev.clientX - r.left) * k - 100, (ev.clientY - r.top) * k - 100]; };
  v.addEventListener('pointerdown', ev => {
    const [x, y] = pos(ev), a = ang - giro(), hx = x * Math.cos(a) + y * Math.sin(a), hy = -x * Math.sin(a) + y * Math.cos(a);
    modo = Math.abs(hx) < 32 && hy > -66 && hy < 56 ? 'alavanca' : 'coroa'; pid = ev.pointerId; v.setPointerCapture(pid); ini = { x, y, pot, ang, a: Math.atan2(x, -y), eixo: a, soma: 0 }; v.dataset.modo = modo; ev.preventDefault();
  });
  v.addEventListener('pointermove', ev => { if (ev.pointerId !== pid) return; const [x, y] = pos(ev);
    if (modo === 'alavanca') { let p = F.lim(ini.pot + ((x - ini.x) * Math.sin(ini.eixo) - (y - ini.y) * Math.cos(ini.eixo)) / TR, 0, 1); if (p < 0.04) p = 0; e.def(p, ang); }
    else { const a = Math.atan2(x, -y); ini.soma += F.norm(a - ini.a); ini.a = a; let n = F.norm(ini.ang + ini.soma); const c = Math.round(n / (PI / 2)) * PI / 2; if (Math.abs(n - c) < 0.05) n = F.norm(c); e.def(pot, n); } });
  for (const t of ['pointerup', 'pointercancel']) v.addEventListener(t, ev => { if (ev.pointerId === pid) { pid = null; delete v.dataset.modo; } });
  v.addEventListener('keydown', ev => { const t = { ArrowUp: [0.05, 0], ArrowDown: [-0.05, 0], ArrowLeft: [0, -PI / 36], ArrowRight: [0, PI / 36] }[ev.key]; if (t) { e.def(F.lim(pot + t[0], 0, 1), F.norm(ang + t[1])); ev.preventDefault(); ev.stopPropagation(); } });
  e.mostra = (p, a, rp, ra, txt, falha) => { pot = p; ang = a; const g = giro() * 180 / PI, d = x => x * 180 / PI - g; sc.setAttribute('transform', `rotate(${g})`); cab.setAttribute('transform', `rotate(${d(a)})`); pun.setAttribute('transform', `translate(0,${T0 - p * TR})`); rA.setAttribute('transform', `rotate(${d(ra)})`); rP.setAttribute('d', rp > 0.02 ? `M0 ${T0}V${T0 - rp * TR}` : '');
    l.textContent = txt; l.classList.toggle('falha', !!falha); v.setAttribute('aria-valuenow', Math.round(p * 100)); v.setAttribute('aria-valuetext', txt); };
  return e;
}
// Alavanca transversal do bow thruster: 100-0-100%, com encaixe no zero. Com mola, serve de giro no joystick.
function trilho(rotulo, mola) {
  const e = document.createElement('div'); e.style.cssText = 'display:grid;justify-items:center;width:100%;gap:2px'; e.innerHTML = `<div class="trilho${mola ? '' : ' alav'}" role="slider" tabindex="0" aria-label="${rotulo}" aria-valuemin="-100" aria-valuemax="100"><em></em><em></em><i></i><u></u></div><span class="leit"></span>`;
  const v = e.firstChild, [a, b] = v.querySelectorAll('em'), i = v.querySelector('i'), u = v.querySelector('u'), l = e.lastChild; let pid = null;
  const move = ev => { const r = v.getBoundingClientRect(); let x = F.lim((ev.clientX - r.left - r.width / 2) / (r.width / 2 - 22), -1, 1); if (Math.abs(x) < 0.08) x = 0; e.def(x); };
  v.addEventListener('pointerdown', ev => { pid = ev.pointerId; v.setPointerCapture(pid); move(ev); ev.preventDefault(); });
  v.addEventListener('pointermove', ev => ev.pointerId === pid && move(ev));
  for (const t of ['pointerup', 'pointercancel']) v.addEventListener(t, ev => { if (ev.pointerId === pid) { pid = null; if (mola) e.def(0); } });
  v.addEventListener('keydown', ev => { const k = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (k && e.tecla) { e.tecla(k); ev.preventDefault(); ev.stopPropagation(); } });
  e.mostra = (x, r, txt, ea, eb, falha) => { u.style.transform = `translateX(${x * (v.clientWidth / 2 - 22)}px)`; i.style.width = Math.abs(r) * 40 + '%'; i.style.left = r < 0 ? 50 - Math.abs(r) * 40 + '%' : '50%'; a.textContent = ea; b.textContent = eb; l.textContent = txt; l.classList.toggle('falha', !!falha); v.setAttribute('aria-valuenow', Math.round(x * 100)); };
  return e;
}
const botao = (cls, txt, f) => { const b = document.createElement('button'); b.className = cls; b.textContent = txt; b.addEventListener('click', f); return b; };
const ui = {};
function montaComandos() {
  ui.joy = disco('joy', 'Joystick: avanço e lateral'); ui.joy.def = (k, a) => { joy.x = k * Math.cos(a); joy.y = k * Math.sin(a); }; ui.joy.solta = () => { joy.x = joy.y = 0; };
  ui.giro = trilho('Giro da proa', true); ui.giro.def = x => { if (joy.n && !x) { auto.alvo = F.norm(s.psi + s.r * 9); auto.mem = {}; } joy.n = x; };
  for (const [k, c] of [['bb', '#c8322b'], ['be', '#1e8a4c']]) { const d = ui[k] = manete(NOMES[k], c); d.def = (p, a) => { if (!demo) Object.assign(cmd[k], { pot: p, ang: a }); }; }
  ui.tun = trilho('Bow thruster'); ui.tun.def = x => { cmd.tunel = x * vira(); }; ui.tun.tecla = k => { cmd.tunel = F.lim(cmd.tunel + k * vira() * 0.1, -1, 1); };
  ui.ret = manete('Bow azimutal', '#d9a514', true); ui.ret.def = (p, a) => { if (!demo) Object.assign(cmd.ret, { pot: p, ang: a }); };
  ui.bRet = botao('bt', '', () => { cmd.arriar = !cmd.arriar; if (!cmd.arriar) cmd.ret.pot = 0; });
  ui.ra = document.createElement('div'); ui.ra.className = 'ra'; const passo = g => () => { auto.on = true; auto.alvo = F.norm(auto.alvo + g * PI / 180); };
  ui.bAuto = botao('', '', () => { auto.on = !auto.on; auto.alvo = s.psi; auto.mem = {}; }); ui.ra.append(botao('', '−1°', passo(-1)), ui.bAuto, botao('', '+1°', passo(1))); ui.ra.children[0].setAttribute('aria-label', 'Rumo menos 1 grau'); ui.ra.children[2].setAttribute('aria-label', 'Rumo mais 1 grau');
  ui.bSlip = botao('bt', '', () => { auto.on = true; auto.alvo = 0; auto.mem = {}; });
}
function layout() {
  const A = $('ladoA'), B = $('ladoB'), man = O.comando === 'man' || !!demo; for (const x of [A, B]) x.classList.toggle('vira', man && frente === 'proa');
  if (man) { const [e, d] = frente === 'popa' ? ['be', 'bb'] : ['bb', 'be']; A.replaceChildren(ui[e], ui.tun, demo ? ui.bAssume : ui.bRet); B.replaceChildren(ui[d], ui.ret); }
  else { A.replaceChildren(ui.joy); B.replaceChildren(ui.giro, ui.ra, ui.bSlip, ui.bRet); }
  $('bModo').lastChild.textContent = demo ? 'Demo' : man ? 'Manetes' : 'Joystick'; $('bFrente').lastChild.textContent = frente === 'popa' ? 'Popa' : 'Proa'; $('bVista').lastChild.textContent = { passadico: 'Passadiço', asabb: 'Asa BB', asabe: 'Asa BE', drone: 'Drone' }[vista];
  document.body.toggleAttribute('data-demo', !!demo);
}
ui.bAssume = botao('bt', 'Assumir o comando', () => { demo = null; auto.on = true; auto.alvo = s.psi; auto.mem = {}; if (tVel > 2) velocidade(1); av.ajuda = true; layout(); });
const graus = r => { let g = Math.round((r * 180 / PI + O.aj.rumo) % 360); g = (g + 360) % 360; return String(g).padStart(3, '0') + '°'; };
function mostraComandos() {
  const j = joy, fal = k => s.falha === k && Math.abs(s[k].rot) < 0.02;
  ui.joy.mostra(Math.min(1, Math.hypot(j.x, j.y)), Math.atan2(j.y, j.x), 0, 0, 'Avanço e lateral'); ui.giro.mostra(F.lim(j.n, -1, 1), 0, 'Giro da proa', 'BB', 'BE');
  ui.bAuto.textContent = auto.on ? `Rumo ${graus(auto.alvo)}` : 'Rumo auto'; ui.bAuto.setAttribute('aria-pressed', auto.on); ui.bSlip.textContent = `Rumo do slip: ${graus(0)}`; ui.bRet.setAttribute('aria-pressed', cmd.arriar);
  ui.bRet.textContent = 'Bow azimutal: ' + (s.ret.arriado >= 1 ? 'arriado' : s.ret.arriado <= 0 && !cmd.arriar ? 'recolhido' : cmd.arriar ? 'arriando' : 'recolhendo');
  const pc = x => Math.round(Math.abs(x) * 100) + '%', kw = (P, r) => Math.round(P * Math.abs(r) ** 3) + ' kW'; // rotação ao cubo: 50% de alavanca = 12,5% da potência
  const az = a => String((Math.round(a * 180 / PI) + 360) % 360).padStart(3, '0') + '°';
  for (const k of ['bb', 'be']) ui[k].mostra(cmd[k].pot, cmd[k].ang, s[k].rot, s[k].ang, `${k.toUpperCase()} ${pc(cmd[k].pot)} ${az(cmd[k].ang)} ${kw(FICHA.azimutal, s[k].rot)}`, fal(k) && cmd[k].pot > .1);
  ui.ret.mostra(cmd.ret.pot, cmd.ret.ang, s.ret.rot, s.ret.ang, s.ret.arriado >= 1 ? `Bow ${pc(cmd.ret.pot)} ${az(cmd.ret.ang)} ${kw(FICHA.retratil, s.ret.rot)}` : cmd.arriar ? 'Arriando' : 'Bow azim. recolhido'); ui.ret.classList.toggle('fora', s.ret.arriado < 1);
  const v = vira(); ui.tun.mostra(cmd.tunel * v, s.tunel.rot * v, `Bow thruster ${pc(cmd.tunel)}${cmd.tunel ? (cmd.tunel > 0 ? ' BE' : ' BB') : ''} ${kw(FICHA.tunel, s.tunel.rot)}`, v < 0 ? 'BE' : 'BB', v < 0 ? 'BB' : 'BE', fal('tunel') && Math.abs(cmd.tunel) > .1);
}

// ---- instrumentos
const lado = (x, c = 2) => Math.abs(x) < 0.005 ? nf(0, c) : `${x > 0 ? 'BE' : 'BB'} ${nf(x, c)}`;
const tx = (id, t, ruim) => { const e = $(id); if (e.textContent !== t) e.textContent = t; e.classList.toggle('ruim', !!ruim); };
function hud() {
  tx('hRumo', graus(s.psi)); tx('hGiro', `${Math.abs(m.giro) < 0.5 ? '0' : (m.giro > 0 ? 'BE ' : 'BB ') + nf(m.giro, 0)}°/min`); tx('hVel', `${Math.abs(m.vel) < 0.05 ? '' : m.vel > 0 ? 'Vante ' : 'Ré '}${nf(m.vel)} nó`, m.dentro && Math.abs(m.vel) > 0.95);
  tx('hLP', lado(m.latProa) + ' m/s'); tx('hLR', lado(m.latPopa) + ' m/s'); const dentro = m.dentro; $('hDT').textContent = dentro ? 'Popa à cabeceira' : 'Popa à boca'; tx('hDist', `${nf(dentro ? Math.max(0, m.cabeceira) : m.boca, dentro ? 1 : 0)} m`);
  const p = F.paraMundo(s, 27, 0), w = C.ventoEm(cen, amb, s.t, p.n, p.e), v = Math.hypot(w.n, w.e) / NO, para = Math.atan2(w.e, w.n) - s.psi + (frente === 'popa' ? PI : 0);
  $('seta').style.transform = `rotate(${para}rad)`; $('seta').style.opacity = v < 0.5 ? 0.3 : 1; $('hVento').textContent = v < 0.5 ? 'Sem vento' : `${DIR.find(d => +d[0] === +O.ventoDe)[1]} ${Math.round(v)} nós`;
  $('carga').textContent = `${I.tempo(s.t)}, carga ${Math.round(F.potencia(s) / FICHA.geradores * 100)}%`;
}
function guia() {
  const g = I.orientar(m, s, av.seg); let t = g.texto, al = g.alerta, c = O.comando === 'man' || demo ? g.como : '';
  if (s.falha && s.t - s.tFalha < 12) { t = 'Alarme: um propulsor falhou. Veja qual não responde e segure o navio.'; al = true; }
  else if (cmd.arriar && !demo && m.boca < 15 && s.t - (tRet ||= s.t) < 15) { t = 'Bow azimutal arriado perto do slip. Confirme a profundidade ou recolha.'; al = true; }
  if (t !== g.texto) c = ''; const e = $('guia'), [p, q] = e.children; if (p.textContent !== t) p.textContent = t; if (q.textContent !== c) q.textContent = c; e.classList.toggle('alerta', !!al);
}

// ---- ciclo
function preparar() {
  licao = C.LICOES.find(l => l.id === O.licao) || C.LICOES[0]; cen = C.montar(O.aj, O.slip); P = F.parametros(O.calado, 10);
  amb = { vento: O.vento, rajada: Math.max(O.vento, O.rajada), corrente: O.corrente, ...licao.amb, ventoDe: +O.ventoDe, correntePara: O.correntePara, fase: Math.random() * 6 };
  s = F.novoEstado({ ...C.inicio(cen, licao), ret: { ang: PI / 2, rot: 0, arriado: 1 } }); cmd = { ...F.comandoZero(), arriar: true }; tRet = 0; av = new I.Avaliador(); m = I.medir(s, cen); prev = []; demo = null; acum = 0; joy.x = joy.y = joy.n = 0; Object.assign(auto, { on: true, alvo: s.psi, mem: {} }); cena?.porto(cen, amb.vento); cena?.luz(O.modo); document.body.dataset.modo = O.modo;
}
function iniciar(comDemo) {
  preparar(); if (comDemo) demo = new I.Demo(cen, P); velocidade(comDemo ? 4 : 1); document.body.dataset.tela = 'sim'; $('tit').textContent = licao.nome; frente = 'popa'; vista = 'passadico'; if (cena) cena.olhar = { y: 0, p: 0 }; pausa(false); rodando = true; layout(); mostraComandos(); navigator.wakeLock?.request('screen').catch(() => {});
}
function menu() { rodando = false; vista = 'drone'; frente = 'proa'; preparar(); if (trocado) trocar(); document.body.dataset.tela = 'menu'; desenhaMenu(); }
const velocidade = v => { tVel = v; $('bVel').textContent = v + '×'; };
const pausa = p => { $('bPausa').setAttribute('aria-pressed', p); $('bPausa').textContent = p ? 'Continuar' : 'Pausar'; }, pausado = () => $('bPausa').getAttribute('aria-pressed') === 'true';
function passo() {
  if (demo) demo.passo(s, m, cmd, DT);
  else if (O.comando === 'joy') {
    const c = x => Math.sign(x) * x * x, N = joy.n || !auto.on ? c(joy.n) * F.MAXJ.n : F.rumoAuto(s, P, auto.alvo, auto.mem, DT); F.alocar(s, cmd, c(joy.x) * F.MAXJ.x, c(joy.y) * F.MAXJ.y, N);
  }
  if (licao.falha && !s.falha && m.boca < 12) { s.falha = ['bb', 'be', 'tunel'][Math.floor(Math.random() * 3)]; s.tFalha = s.t; navigator.vibrate?.(200); }
  const antes = av.toques.length; F.passo(s, DT, cmd, P, cen, amb); m = I.medir(s, cen); av.passo(s, m, DT); if (av.toques.length > antes) navigator.vibrate?.(80);
  if (av.fim) terminar();
}
let ult = 0, tPrev = 0, tHud = 0;
function quadro(t) {
  requestAnimationFrame(quadro); const dt = Math.min(0.1, (t - ult) / 1000 || 0); if (ult && !document.hidden) cena?.ritmo(t - ult); ult = t; let vd = 0;
  if (rodando && !pausado()) { vd = dt * tVel; acum += vd; while (acum >= DT && rodando) { passo(); acum -= DT; } }
  const naTela = document.body.dataset.tela === 'sim';
  if (!naTela) { s.t += dt; if (cena) cena.olhar = { y: 0.75 + Math.sin(t / 22000) * 0.35, p: -0.38 }; }
  if (cena) { const c = $('c3'), w = c.clientWidth, h = c.clientHeight; if (w && h) { cena.tamanho(w, h); cena.desenhar(s, O.calado, vista, frente, vd || (naTela ? 0 : dt), cen); } }
  if (!naTela) return;
  if (t - tPrev > 300) { tPrev = t; if (rodando && !pausado()) prev = F.prever(s, cmd, P, cen, amb, [30, 60]); }
  if (t - tHud > 90) { tHud = t; hud(); guia(); mostraComandos(); desenharPlanta($('cp'), { s, cen, m, previsao: prev, frente, modo: O.modo, mini: !trocado }); }
}
function terminar() {
  rodando = false; const r = av.resultado(s, m), foiDemo = !!demo; if (!foiDemo && !av.ajuda && r.fim === 'atracado') { O.notas[licao.id] = Math.max(O.notas[licao.id] ?? 0, r.nota); salva(); }
  $('fTit').textContent = r.fim === 'avaria' ? 'Colisão: manobra encerrada' : foiDemo ? 'Demonstração concluída' : `Atracado: nota ${r.nota}`;
  $('fSub').textContent = `${licao.nome}, slip ${O.slip}, ${I.tempo(r.tempo)} de manobra${s.falha ? `. Falhou o ${NOMES[s.falha]}` : ''}`;
  $('fIt').replaceChildren(...r.itens.map(i => { const l = document.createElement('li'), a = document.createElement('span'), b = document.createElement('span'); a.textContent = i.txt; b.className = 'p'; b.textContent = i.p ? '−' + i.p : ''; l.append(a, b); return l; }));
  $('fDica').textContent = dica(r); $('fRep').textContent = foiDemo ? 'Manobrar' : 'Repetir'; $('fim').showModal(); $('fim').scrollTop = 0; desenharPlanta($('fPl'), { s, cen, m, modo: O.modo, rastro: av.rastro, fixa: true });
}
function dica(r) {
  const T = av.toques.filter(t => t.vel >= 0.1);
  if (T.some(t => t.x > 10)) return 'O toque foi na proa: a casaria fica toda a vante e pega o vento. Compense com o thruster de proa antes de a popa entrar, enquanto o vento ainda age no navio inteiro.';
  if (T.some(t => t.x < -MEIA_LOA + 1 && Math.abs(t.y) < 8)) return 'A popa chegou com seguimento. Os azimutais levam de 10 a 15 s para virar e dar força: comece a parar uns 15 m antes.';
  if (T.length) return 'Entre só com a popa no eixo e a deriva zerada. São 3,1 m de folga de cada lado: um grau de proa aberta já consome 0,8 m.';
  if (av.maxDentro > 0.95 || av.velBoca > 1) return 'Boa posição, mas rápido. Metade da velocidade é um quarto da energia na defensa.';
  return 'Manobra limpa. Aumente o vento ou tente com vento de sudeste, que pega o navio de través no slip.';
}

// ---- menu
function desenhaMenu() {
  $('licoes').replaceChildren(...C.LICOES.map(l => { const b = document.createElement('button'); b.className = 'lic'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', l.id === O.licao); b.innerHTML = '<i></i><b></b><span></span><em></em>'; b.children[1].textContent = l.nome; b.children[2].textContent = l.resumo; b.children[3].textContent = O.notas[l.id] ?? ''; if (O.notas[l.id] != null) b.children[3].setAttribute('aria-label', 'melhor nota ' + O.notas[l.id]); b.addEventListener('click', () => { O.licao = l.id; salva(); if (l.livre) $('dCond').open = true; desenhaMenu(); }); return b; }));
  const livre = O.licao === 'livre';
  campos($('cond'), [
    ['slip', 'Slip', Array.from({ length: 9 }, (_, i) => [i + 1, i + 1])], ['calado', 'Calado', [4.5, 6.3, 0.1, v => nf(v) + ' m']], ['ventoDe', 'Vento de', DIR], ['modo', 'Luz', [['dia', 'Dia'], ['noite', 'Noite']]],
    ...(livre ? [['vento', 'Vento', [0, 30, 1, v => v + ' nós']], ['rajada', 'Rajada', [0, 40, 1, v => v + ' nós']], ['corrente', 'Corrente na bacia', [0, 1.5, 0.1, v => nf(v) + ' nó']]] : []), ['correntePara', 'Corrente puxa para', [['L', 'Sul'], ['O', 'Norte']]],
  ], O);
  campos($('medidas'), [['rumo', 'Rumo da proa atracado', [0, 359, 1, v => String(v).padStart(3, '0') + '°']], ['largura', 'Largura livre', [21, 40, 0.1, v => nf(v) + ' m']], ['sentido', 'Slip 1 fica', [['N', 'No lado norte'], ['S', 'No lado sul']]], ['comprimento', 'Comprimento', [55, 110, 1, v => v + ' m']], ['pier', 'Largura do píer', [8, 30, 0.5, v => nf(v) + ' m']], ['bacia', 'Largura do canal', [160, 400, 10, v => v + ' m']]], O.aj);
  aviso();
}
function aviso() {
  const l = C.LIMITES, t = []; if (O.calado > l.calado(O.slip)) t.push('Calado acima do máximo do slip.'); else if (O.slip <= 4 && O.calado >= 6.2) t.push('Calado no máximo dos slips 1 a 4 (6,3 m): sem margem para trim ou banda.');
  if (O.licao === 'livre') { if (O.vento > l.vento || O.rajada > l.rajada) t.push('Vento acima do limite publicado (20 nós, rajada de 25).'); if (O.corrente > l.corrente) t.push('Corrente acima do limite publicado (0,8 nó).'); }
  $('avisoCal').textContent = t.join(' '); $('avisoCal').className = 'nota' + (t.length ? ' ruim' : '');
}
function campos(alvo, L, obj) {
  alvo.replaceChildren(...L.map(([k, nome, op]) => {
    const l = document.createElement('label'); l.className = 'campo'; const a = document.createElement('span'); a.textContent = nome; l.append(a); let e;
    if (typeof op[3] === 'function') { const o = document.createElement('output'); e = document.createElement('input'); e.type = 'range'; [e.min, e.max, e.step] = op; e.value = obj[k]; o.textContent = op[3](+e.value); e.addEventListener('input', () => { obj[k] = +e.value; o.textContent = op[3](+e.value); salva(); aviso(); }); l.append(o, e); }
    else { l.classList.add('s'); e = document.createElement('select'); for (const [v, t] of op) e.add(new Option(t, v)); e.value = obj[k]; e.addEventListener('change', () => { obj[k] = typeof (PAD[k] ?? PAD.aj[k]) === 'number' ? +e.value : e.value; salva(); aviso(); }); l.append(e); }
    e.addEventListener('change', () => preparar()); e.id = 'c-' + k; return l;
  }));
}

// ---- vistas
function trocar() { trocado = !trocado; const a = $('c3'), b = $('cp'); (trocado ? $('mini') : $('grande')).append(a); (trocado ? $('grande') : $('mini')).append(b); }
{ let id = null, x, y; const g = $('grande'); g.addEventListener('pointerdown', e => { id = e.pointerId; x = e.clientX; y = e.clientY; g.setPointerCapture(id); });
  g.addEventListener('pointermove', e => { if (e.pointerId !== id || !cena || trocado) return; const o = cena.olhar, k = vista === 'drone' ? -0.006 : 0.0045; o.y += (e.clientX - x) * k; o.p = F.lim(o.p + (e.clientY - y) * 0.004, -0.6, 0.6); x = e.clientX; y = e.clientY; });
  for (const t of ['pointerup', 'pointercancel']) g.addEventListener(t, () => { id = null; }); g.addEventListener('dblclick', () => { if (cena) cena.olhar = { y: 0, p: 0 }; }); }
$('mini').addEventListener('click', trocar);
$('bIr').addEventListener('click', () => iniciar(false)); $('bDemo').addEventListener('click', () => iniciar(true)); $('bMenu').addEventListener('click', menu);
$('bPausa').addEventListener('click', () => pausa(!pausado())); $('bVel').addEventListener('click', () => { const L = demo ? [1, 2, 4, 8] : [1, 2, 4]; velocidade(L[(L.indexOf(tVel) + 1) % L.length]); });
$('bModo').addEventListener('click', () => { if (demo) return; O.comando = O.comando === 'joy' ? 'man' : 'joy'; if (O.comando === 'joy') Object.assign(auto, { on: true, alvo: s.psi, mem: {} }); joy.x = joy.y = joy.n = 0; salva(); layout(); });
$('bFrente').addEventListener('click', () => { frente = frente === 'popa' ? 'proa' : 'popa'; if (cena) cena.olhar = { y: 0, p: 0 }; layout(); });
$('bVista').addEventListener('click', () => { const V = ['passadico', 'asabb', 'asabe', 'drone']; vista = V[(V.indexOf(vista) + 1) % 4]; if (cena) cena.olhar = { y: 0, p: 0 }; if (trocado) trocar(); layout(); });
$('bZero').addEventListener('click', () => { if (demo) return; const a = cmd.arriar; Object.assign(cmd, F.comandoZero(), { arriar: a }); for (const k of ['bb', 'be']) cmd[k].ang = s[k].ang; joy.x = joy.y = joy.n = 0; });
$('padrao').addEventListener('click', () => { O.aj = { ...C.AJUSTE_PADRAO }; salva(); preparar(); desenhaMenu(); });
$('fMenu').addEventListener('click', () => { $('fim').close(); menu(); }); $('fRep').addEventListener('click', () => { $('fim').close(); iniciar(false); }); $('fim').addEventListener('cancel', e => { e.preventDefault(); $('fim').close(); menu(); });
const tec = new Set(), le = () => { const h = k => tec.has(k) ? 1 : 0, v = vira(); joy.x = (h('arrowup') || h('w')) * v - (h('arrowdown') || h('s')) * v; joy.y = ((h('arrowright') || h('d')) - (h('arrowleft') || h('a'))) * v; const n = h('e') - h('q'); if (n !== joy.n) ui.giro.def(n); };
addEventListener('keydown', e => { if (!rodando || demo || O.comando !== 'joy' || e.repeat) return; const k = e.key.toLowerCase(); if ('wasdqe'.includes(k) || k.startsWith('arrow')) { tec.add(k); le(); e.preventDefault(); } }); addEventListener('keyup', e => { if (tec.delete(e.key.toLowerCase())) le(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && rodando) pausa(true); });

montaComandos(); preparar();
try { await document.fonts.load('700 78px Barlow'); } catch { /* segue com a fonte do aparelho */ }
try { const { Cena } = await import('./cena3d.js'); cena = new Cena($('c3')); cena.luz(O.modo); } catch (e) { console.warn('Sem 3D:', e); }
menu(); if (!cena) { $('bIr').addEventListener('click', () => !trocado && trocar()); $('bDemo').addEventListener('click', () => !trocado && trocar()); }
requestAnimationFrame(quadro);
self.sim = { get s() { return s; }, get m() { return m; }, get cmd() { return cmd; }, get av() { return av; }, get cena() { return cena; }, versao: VERSAO, avancar(t) { for (let i = 0; i < t / DT && rodando; i++) passo(); } };
try { navigator.serviceWorker?.register('sw.js').catch(() => {}); } catch { /* página sem permissão: roda só com internet */ }
