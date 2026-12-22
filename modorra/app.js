// Quarto da Modorra — o jogo: controles, jogador, enredo, sustos e telas.
(function () {
'use strict';
const VERSAO = '1.0.0';
const $ = s => document.querySelector(s), corpo = document.body, T = window.THREE, R = Regras, H = Historia, { C, lim, dist } = R;
const TATIL = matchMedia('(pointer:coarse)').matches || /[?&]toque\b/.test(location.search), LEVE = TATIL || /[?&]leve\b/.test(location.search);
const calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
const guarda = { le(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, poe(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento, joga igual */ } } };
const aj = Object.assign({ vol: .9, bri: 1.2, sen: 1, tre: !calmo, leg: true, nivel: 'marinheiro' }, guarda.le('qm-ajustes'));
if (TATIL) corpo.classList.add('tatil');

// ------------------------------------------------------------ cena
let gl;
try { gl = new T.WebGLRenderer({ canvas: $('#mundo'), antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('#jogar').textContent = 'Este navegador não abre 3D (WebGL)'; return; }
gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.toneMapping = T.NoToneMapping;
const cena = new T.Scene(); cena.background = new T.Color(0x010202); cena.fog = new T.FogExp2(0x020404, .062);
const cam = new T.PerspectiveCamera(72, 1, .05, 60); cam.rotation.order = 'YXZ';
const u = Cena.FILTRO.u, quadro = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: u, vertexShader: Cena.FILTRO.v, fragmentShader: Cena.FILTRO.f, depthTest: false, depthWrite: false })), cenaF = new T.Scene(), camF = new T.Camera(); quadro.frustumCulled = false; cenaF.add(quadro);
const alvoR = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: LEVE ? 0 : 4 }); u.im.value = alvoR.texture;
let escala = 1, larg = 0, alt = 0;
function tamanho() { larg = innerWidth; alt = innerHeight; const pr = Math.min(devicePixelRatio || 1, TATIL ? 1.25 : 1.5) * escala; gl.setPixelRatio(pr); gl.setSize(larg, alt, false); const w = Math.max(2, larg * pr | 0), h = Math.max(2, alt * pr | 0); alvoR.setSize(w, h); u.res.value.set(larg, alt); cam.aspect = larg / alt; cam.fov = larg < alt ? 84 : 70; cam.updateProjectionMatrix(); }
addEventListener('resize', tamanho); tamanho();

const ceu = new T.HemisphereLight(0x7fa39a, 0x1c2420, .05); cena.add(ceu);
const lanterna = new T.SpotLight(0xfff0d2, 0, 28, .74, .8, 1.35); lanterna.castShadow = true; lanterna.shadow.mapSize.setScalar(LEVE ? 512 : 1024); lanterna.shadow.camera.near = .12; lanterna.shadow.bias = -.002; lanterna.shadow.normalBias = .03; lanterna.shadow.radius = 3;
lanterna.map = Cena.tex(Cena.tela(256, 256, g => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); const r = g.createRadialGradient(128, 128, 0, 128, 128, 126); [[0, '#fff'], [.2, '#fff'], [.3, '#cfcabc'], [.42, '#ded8c8'], [.55, '#8b867a'], [.72, '#57544c'], [1, '#1c1b18']].forEach(s => r.addColorStop(...s)); g.fillStyle = r; g.fillRect(0, 0, 256, 256); }), 0, false);
cena.add(lanterna, lanterna.target);
const halo = new T.PointLight(0xffe6c0, 0, 5, 1.6); cena.add(halo);
const focos = [0, 1, 2].map(() => { const l = new T.PointLight(0xff3a1c, 0, 9, 1.5); cena.add(l); return l; });

let nav, N, V, vg, itens3 = [], pagAberta = -1, tudoPronto = false;
// poeira no facho da lanterna
const PO = TATIL ? 110 : 220, po = new Float32Array(PO * 3), pc = new Float32Array(PO * 3); for (let i = 0; i < PO * 3; i++) po[i] = Math.random() * 8;
const poG = new T.BufferGeometry(); poG.setAttribute('position', new T.BufferAttribute(new Float32Array(PO * 3), 3)); poG.setAttribute('color', new T.BufferAttribute(pc, 3));
const poeira = new T.Points(poG, new T.PointsMaterial({ size: .014, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); poeira.frustumCulled = false; cena.add(poeira);

// ------------------------------------------------------------ estado
let E = null, tela = 'titulo', J = null, relog = 0, t0 = 0;
const novoE = nivel => ({ v: 1, nivel, sem: (Math.random() * 1e9) | 0, min: 0, fase: 'fusiveis', fus: [0, 0, 0], pag: [0, 0, 0, 0, 0], vis: [], mortes: 0, feitos: {} });
const novoJ = () => ({ x: R.mundo(2) + .3, z: R.mundo(2) + .6, yaw: Math.PI, pitch: -.05, alt: .7, agachado: false, lanterna: false, carga: .55, folego: 1, cansado: false, ar: 1, escondido: null, prende: false, entregue: false, passo: 0, bal: 0, ruido: 0, vel: 0, recuo: 0 });
const nv = () => R.NIVEIS[E.nivel];
const salvar = () => { if (E && E.fase !== 'fim') guarda.poe('qm-salvo', E); };
function ir(t) { tela = t; corpo.dataset.tela = t; $('#titulo').hidden = t !== 'titulo'; $('#pausa').hidden = t !== 'pausa'; $('#pagina').hidden = t !== 'pagina'; $('#corte').hidden = t !== 'corte'; if (t !== 'jogo') { $('#mapa').hidden = true; soltaTudo(); if (document.pointerLockElement) document.exitPointerLock(); } }

// ------------------------------------------------------------ legendas
let legs = [];
function legenda(txt, seg, tipo) { if (tipo === 'som' && !aj.leg) return; legs = legs.filter(l => l.txt !== txt).slice(-1); legs.push({ txt, ate: relog + (seg || 3.5), tipo }); pintaLeg(); }
function pintaLeg() { $('#legenda').replaceChildren(...legs.map(l => { const p = document.createElement('p'); p.className = l.tipo || ''; p.textContent = l.tipo === 'voz' ? '— ' + l.txt : l.tipo === 'som' ? '[' + l.txt + ']' : l.txt; return p; })); }
const agenda = []; // [quando, função] no relógio do jogo
const depois = (s, f) => agenda.push([relog + s, f]);

// ------------------------------------------------------------ começo, morte e fim
function prepara() {
  N = new R.Navio(); if (nav) { for (const o of [...cena.children]) if (o.userData.navio) cena.remove(o); }
  const antes = new Set(cena.children); nav = Cena.montarNavio(cena, N); vg = Cena.montarVigia(); cena.add(vg.g); for (const o of cena.children) if (!antes.has(o)) o.userData.navio = true;
}
function monta(e) { // põe o navio no estado da partida `e`
  E = e; J = novoJ(); agenda.length = 0; legs = []; pintaLeg(); vulto = null; tranca = {};
  for (const p of N.portas) if (p.tranca) { p.fechada = true; nav.folhas[p.tranca].visible = true; nav.folhas[p.tranca].position.y = 0; }
  N.estanque.fechada = false; nav.folhas.estanque.visible = false;
  for (const l of nav.lamp) l.morta = false;
  V = new R.Vigia(N, nv(), E.sem + E.mortes); V.aviso = mudouVigia;
  for (const o of itens3) cena.remove(o.o); itens3 = [];
  const it = R.sortearItens(E.sem);
  it.fusiveis.forEach((p, i) => { if (E.fus[i]) return; const o = Cena.fusivel(); o.position.set(p.x, p.y + .06, p.z); o.rotation.set(0, i, Math.PI / 2); cena.add(o); itens3.push({ o, p, tipo: 'fus', i }); });
  it.paginas.forEach((p, i) => { if (E.pag[i]) return; const o = Cena.folhaPapel(); o.position.set(p.x, p.y + .012, p.z); cena.add(o); itens3.push({ o, p, tipo: 'pag', i }); });
  if (E.fase === 'radio' || E.fase === 'baleeira') abrePorta('radio', true);
  if (E.fase === 'baleeira') { abrePorta('baleeira', true); fechaEstanque(true); V.furia = 1.1; }
  if (E.feitos.acordou) { acordaVigia(); }
  t0 = relog; ultPonto = relog; proxRuido = relog + 30; proxFono = relog + 14; proxRaio = relog + 12;
  for (const k of ['fusiveis', 'painel']) if (E.fase === k) Som.desligaGerador(); if (E.fase === 'radio' || E.fase === 'baleeira') Som.gerador();
}
function comeca(e, continua) {
  Som.iniciar({ leve: TATIL }); Som.volume(aj.vol); Som.volta(); monta(e); ir('jogo'); prendeMouse(); apagado = 1;
  if (!continua && !e.mortes) { H.abertura.forEach((l, i) => depois(.8 + i * 3.4, () => legenda(l, 3.6))); depois(8, () => legenda(TATIL ? 'Toque em Luz para acender a lanterna. Segure Dínamo para dar carga.' : 'F acende a lanterna. Segure R para dar carga no dínamo.', 6)); depois(16, () => legenda(TATIL ? 'A Planta mostra o navio e as salas que você já revistou.' : 'M abre a planta do navio, com as salas que você já revistou.', 6)); }
  salvar();
}
function acordaVigia() { // sempre começa longe do jogador
  let m = null; for (const s of R.SALAS) { if (['radio', 'baleeira', 'camarote'].includes(s.id)) continue; const x = R.mundo((s.r[0] + s.r[2]) >> 1), z = R.mundo((s.r[1] + s.r[3]) >> 1), n = N.perto(x, z), d = dist(x, z, J.x, J.z) * (.8 + Math.random() * .3); if (n >= 0 && (!m || d > m.d)) m = { x: R.mundo(n % R.W), z: R.mundo(n / R.W | 0), d }; }
  vulto = null; V.acorda(m.x, m.z); E.feitos.acordou = 1;
}
let morrendo = null;
function morre() { morrendo = { t: 0, x: V.x, z: V.z }; if (J.escondido) saiArmario(true); corpo.classList.remove('escondido'); Som.grito(); vibra([60, 40, 300]); $('#mapa').hidden = true; soltaTudo(); corpo.dataset.tela = 'morte'; legs = []; pintaLeg(); }
function depoisDaMorte() {
  morrendo = null; const n = E.mortes++; E.min += nv().castigo; if (E.min >= R.FIM) return acaba('agua'); salvar();
  corte({ hora: R.relogio(E.min), txt: H.mortes[Math.min(n, H.mortes.length - 1)], num: `O Nestor levou ${nv().castigo} minutos para trazer você de volta. A água não esperou.`, bots: [['Levantar', () => { comeca(E, true); }]] });
}
function corte({ hora, txt, num, bots, vivo, voz }) {
  ir('corte'); $('#corte').className = vivo ? 'vivo' : ''; $('#c-hora').textContent = hora || ''; $('#c-num').textContent = num || '';
  $('#c-txt').replaceChildren(...txt.map(l => { const p = document.createElement('p'); p.textContent = l; if (voz) p.className = 'voz'; return p; }));
  $('#c-bots').replaceChildren(...bots.map(([t, f], i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; if (!i) b.className = 'forte'; b.onclick = f; return b; })); $('#c-bots button').focus({ preventScroll: true });
}
let encontro = null;
function chegouBaleeira() { if (E.pag.every(Boolean)) corte({ txt: [H.chegada], vivo: true, bots: [['Soltar os cabos', () => acaba('baleeira')], ['Esperar por ele', esperaNestor]] }); else acaba('baleeira'); }
function esperaNestor() {
  V.modo = 'parado'; J.lanterna = false; J.agachado = false; J.pitch = 0;
  // ele vem pela porta, até ficar a dois passos
  const px = R.mundo(25), pz = R.mundo(14); encontro = { t: 0 }; V.x = px + .35; V.z = Math.max(pz + .2, J.z - 2.4); V.ang = Math.atan2(J.x - V.x, J.z - V.z);
  corte({ txt: ['Passos. Ele para na porta e levanta o lampião.', 'Abílio Sena.'], vivo: true, voz: true, bots: [['Presente.', () => acaba('presente')]] }); Som.passoDele({ x: V.x, z: V.z });
}
function acaba(qual) {
  const e = E; encontro = null; E.fase = 'fim'; guarda.poe('qm-salvo', null); Som.desligaGerador(); V.modo = 'dorme'; const n = e.pag.reduce((a, b) => a + b, 0);
  if (qual === 'presente') { Som.gaivota(); } else if (qual === 'agua') Som.estatica(2); else Som.apito();
  const v = e.mortes === 0 ? 'Você não voltou ao beliche nenhuma vez.' : `Você voltou ao beliche ${e.mortes} ${e.mortes === 1 ? 'vez' : 'vezes'}.`;
  corte({ hora: qual === 'agua' ? '04:00' : R.relogio(e.min), txt: H[{ presente: 'finalPresente', agua: 'finalAgua', baleeira: 'finalBaleeira' }[qual]], num: `${v} ${n} de 5 páginas do diário.` + (qual === 'baleeira' && n < 5 ? ' Quem lê todas encontra outra saída.' : ''), bots: [['Jogar de novo', () => comeca(novoE(aj.nivel))], ['Tela inicial', inicio]] });
}

// ------------------------------------------------------------ enredo
function abrePorta(id, ja) { const p = N.portas.find(p => p.tranca === id); p.fechada = false; const f = nav.folhas[id]; if (ja) f.visible = false; else { abrindo.push(f); Som.porta({ x: f.position.x, z: f.position.z }); } }
function fechaEstanque(ja) { N.estanque.fechada = true; const f = nav.folhas.estanque; f.visible = true; f.position.y = ja ? 0 : 3; if (!ja) descendo = f; if (V && R.celula(V.x) === 25 && R.celula(V.z) === 9) { V.z = R.mundo(8); V.rota = []; } }
const abrindo = []; let descendo = null;
function religa() {
  E.fase = 'radio'; Som.gerador(); tremor = .6; legenda('O gerador pega', 3, 'som'); ultPonto = relog;
  depois(2.6, () => { abrePorta('radio'); legenda('A energia destrancou a estação rádio.', 4); }); proxFono = relog + 9;
  if (V.modo === 'dorme') acordaVigia(); V.furia = 1.05; V.ouve(J.x, J.z, 60); salvar();
}
function pediu() {
  E.fase = 'baleeira'; salvar(); V.furia = 1.1; ultPonto = relog; legenda('A trava da baleeira soltou, a boreste.', 5); abrePorta('baleeira', true);
  depois(1.2, () => { Som.estanque({ x: R.mundo(25), z: R.mundo(9) }); legenda('A porta estanque da travessa de ré está descendo', 5, 'som'); fechaEstanque(); }); V.ouve(J.x, J.z, 60);
}
function mudouVigia(m, antes) {
  if (morrendo) return; const pos = { x: V.x, z: V.z };
  if (m === 'caca') { Som.viu(pos); vibra(120); tremor = Math.max(tremor, .5); legenda(J.escondido ? 'Ele ouviu você respirar.' : 'Ele viu você. Corra.', 2.5); }
  else if (m === 'procura' && antes === 'caca') legenda('Ele perdeu você de vista. Está procurando.', 3.5);
  else if (m === 'investiga' && dist(V.x, V.z, J.x, J.z) < 16) legenda('Os passos pararam. Ele escutou alguma coisa', 3, 'som');
  else if (m === 'afasta' && dist(V.x, V.z, J.x, J.z) < 14) legenda('Os passos se afastam', 3, 'som');
}
const barulho = (raio, x, z) => { J.ruido = Math.max(J.ruido, raio / 14); V.ouve(x == null ? J.x : x, z == null ? J.z : z, raio); };

// o que dá para fazer olhando para onde
function alvos() {
  const r = [];
  if (J.escondido) return [{ txt: 'Sair do armário', acao: saiArmario, sempre: true }];
  for (const i of itens3) r.push(i.tipo === 'fus' ? { x: i.p.x, y: i.p.y + .05, z: i.p.z, txt: 'Pegar o fusível', acao: () => pegaFus(i) } : { x: i.p.x, y: i.p.y, z: i.p.z, txt: 'Ler a página', acao: () => lePagina(i) });
  for (const m of N.moveis) {
    const f = m.rot * Math.PI / 2, x = m.x + Math.sin(f) * m.d * .5, z = m.z + Math.cos(f) * m.d * .5;
    if (m.tipo === 'armario') r.push({ x, y: 1.3, z, txt: 'Entrar no armário', acao: () => entraArmario(m), peso: .1 });
    else if (m.tipo === 'painel' && (E.fase === 'fusiveis' || E.fase === 'painel')) { const n = E.fus.reduce((a, b) => a + b, 0); r.push(n < 3 ? { x, y: 1.3, z, txt: `Painel: ${n === 2 ? 'falta 1 fusível' : 'faltam ' + (3 - n) + ' fusíveis'}`, acao: () => Som.trancada() } : { x, y: 1.3, z, txt: 'Segure para religar', segura: 2.6, acao: religa, tique: () => { Som.trancada(); barulho(9); } }); }
    else if (m.tipo === 'console' && E.fase === 'radio') r.push({ x, y: 1.1, z, txt: 'Segure para pedir socorro', segura: 13, guarda: 'radio', acao: pediu, tique: p => { Som.estatica(.9); barulho(p > .5 ? 26 : 11); for (const [q, l, t] of H.radio) if (p >= q && !tranca['r' + q]) { tranca['r' + q] = 1; legenda(l, 4.5, t); if (t === 'voz' && q > .1) Som.fono(6); } } });
    else if (m.tipo === 'barco' && E.fase === 'baleeira') r.push({ x: m.x + .9, y: 1, z: lim(J.z, m.z - 2, m.z + 2), txt: 'Embarcar', raio: 3.2, acao: chegouBaleeira });
  }
  for (const p of N.portas) if (p.fechada) { const k = p.eixo === 'x' ? 0 : Math.sign(J.z - R.mundo(p.y)); r.push({ x: R.mundo(p.x), y: 1.2, z: R.mundo(p.y) + k * .1, txt: p.tranca === 'radio' ? 'Trancada: sem energia' : 'Trancada por fora do passadiço', acao: () => { Som.trancada(); barulho(6); legenda(p.tranca === 'radio' ? 'A tranca é elétrica. Precisa religar a energia.' : 'A baleeira só destrava depois do pedido de socorro.', 4); } }); }
  return r;
}
let tranca = {}, mira = null, segT = 0, segTique = 0;
function escolhe() {
  const dx = -Math.sin(J.yaw) * Math.cos(J.pitch), dy = Math.sin(J.pitch), dz = -Math.cos(J.yaw) * Math.cos(J.pitch); let m = null, mn = 0;
  for (const a of alvos()) { if (a.sempre) return a; const x = a.x - J.x, y = a.y - J.alt, z = a.z - J.z, d = Math.hypot(x, y, z); if (d > (a.raio || 2.1)) continue; const c = (x * dx + y * dy + z * dz) / d; if (c < .78 && !(d < .9 && c > .5)) continue; const n = c - d * .06 - (a.peso || 0); if (n > mn) { mn = n; m = a; } }
  return m;
}
function pegaFus(i) { E.fus[i.i] = 1; cena.remove(i.o); itens3.splice(itens3.indexOf(i), 1); Som.pega(); const n = E.fus.reduce((a, b) => a + b, 0); ultPonto = relog; if (n === 3) E.fase = 'painel'; legenda(n === 3 ? 'Três fusíveis. Falta o painel da praça de máquinas.' : n === 1 ? 'Um fusível. Tem mais dois a bordo.' : 'Dois fusíveis. Falta um.', 4); if (V.modo === 'dorme') depois(4, () => { if (V.modo === 'dorme') { acordaVigia(); legenda('Passos, longe. Alguém faz a ronda', 4, 'som'); Som.passoDele({ x: V.x, z: V.z }); } }); salvar(); }
function lePagina(i) { E.pag[i.i] = 1; cena.remove(i.o); itens3.splice(itens3.indexOf(i), 1); salvar(); mostraPagina(i.i, 'jogo'); }
let voltaPag = 'jogo';
function mostraPagina(i, volta) { voltaPag = volta; const p = H.paginas[i]; ir('pagina'); Som.papel(); $('#pagina h2').textContent = p.onde; $('#pagina p').textContent = p.txt; $('#pagina footer').textContent = p.quem; $('#p-fecha').textContent = volta === 'jogo' ? 'Guardar a página' : 'Fechar'; $('#p-fecha').focus({ preventScroll: true }); }
$('#p-fecha').onclick = () => { Som.papel(); if (voltaPag === 'jogo') retoma(); else { ir('pausa'); } };
function entraArmario(m) {
  const visto = V.modo === 'caca' && V.semVer < .9; J.escondido = m; J.sai = { x: m.x + Math.sin(m.rot * Math.PI / 2) * .75, z: m.z + Math.cos(m.rot * Math.PI / 2) * .75 }; J.yaw = m.rot * Math.PI / 2 + Math.PI; J.pitch = 0; J.agachado = false; J.lanterna = false; J.ar = Math.max(J.ar, .5); J.x = m.x; J.z = m.z; corpo.classList.add('escondido'); Som.armario(); barulho(4);
  if (visto) { J.entregue = true; } else if (!tranca.dicaAr) { tranca.dicaAr = 1; legenda(TATIL ? 'Quando ele chegar perto, segure Agir para prender a respiração.' : 'Quando ele chegar perto, segure Espaço para prender a respiração.', 6); }
}
function saiArmario(calado) { if (!J.escondido) return; J.x = J.sai.x; J.z = J.sai.z; J.escondido = null; J.prende = false; corpo.classList.remove('escondido'); if (calado !== true) { Som.armario(); barulho(4); } }

// ------------------------------------------------------------ sustos dirigidos
let vulto = null, proxRuido = 0, proxFono = 0, proxRaio = 0, ultPonto = 0, raio = 0, tremor = 0, pane = 0, apagado = 1, fonoI = 0;
function atras(d) { return { x: J.x + Math.sin(J.yaw) * d + (Math.random() - .5) * 2, z: J.z + Math.cos(J.yaw) * d + (Math.random() - .5) * 2 }; }
function poeVulto() { // o Vigia parado no fim do corredor, antes de a ronda começar
  const fx = -Math.sin(J.yaw), fz = -Math.cos(J.yaw); let m = null;
  for (let y = 0; y < R.H; y++) for (let x = 0; x < R.W; x++) { if (N.v(x, y) !== 1) continue; const a = R.mundo(x), b = R.mundo(y), d = dist(a, b, J.x, J.z); if (d < 8.5 || d > 14) continue; if (((a - J.x) * fx + (b - J.z) * fz) / d < .93 || !N.ve(J.x, J.z, a, b, .9)) continue; if (!m || d > m.d) m = { x: a, z: b, d }; }
  if (!m) return false; V.x = m.x; V.z = m.z; V.ang = Math.atan2(J.x - m.x, J.z - m.z); vulto = { t: 0, vi: 0 }; return true;
}
function diretor(dt) {
  const s = N.sala(J.x, J.z); if (s && !E.vis.includes(s.id)) { E.vis.push(s.id); }
  const f = E.feitos, dv = V.modo === 'dorme' ? 99 : dist(V.x, V.z, J.x, J.z), quieto = V.modo !== 'caca' && !J.escondido;
  if (!f.vulto && !vulto && relog - t0 > 22 && J.lanterna && s && /^(bombordo|boreste|tv)/.test(s.id) && V.modo === 'dorme') poeVulto();
  if (vulto) { vulto.t += dt; const a = Math.atan2(-(V.x - J.x), -(V.z - J.z)), da = Math.abs(((a - J.yaw + Math.PI * 9) % (Math.PI * 2)) - Math.PI); if (da < .4 && J.lanterna) vulto.vi += dt; if (vulto.vi > 1 && !vulto.som) { vulto.som = 1; Som.ferrao(.55); vibra(80); } if (vulto.vi > 1.7 || dist(V.x, V.z, J.x, J.z) < 6 || vulto.t > 14) { if (vulto.vi > .3) { f.vulto = 1; pane = 1.1; Som.lanterna(false); depois(11, () => { if (V.modo === 'dorme') { acordaVigia(); legenda('Passos, longe. Alguém faz a ronda', 4, 'som'); } }); } vulto = null; } }
  if (V.modo === 'dorme' && !vulto && relog - t0 > 110) { acordaVigia(); legenda('Passos, longe. Alguém faz a ronda', 4, 'som'); }
  if (!f.batida && quieto && relog - t0 > 60 && dv > 9) for (const m of N.armarios) if (dist(m.x, m.z, J.x, J.z) < 2) { f.batida = 1; Som.batida({ x: m.x, z: m.z }, 3); tremor = .4; legenda('Três batidas, de dentro do armário', 3, 'som'); break; }
  if (!f.louca && quieto && relog - t0 > 45) { const k = dist(J.x, J.z, 6.5 * C, 2.5 * C); if (k > 6 && k < 15) { f.louca = 1; Som.loucas({ x: 6.5 * C, z: 2.5 * C }); legenda('Louça caindo na cozinha', 3, 'som'); } }
  if (relog > proxRuido) { proxRuido = relog + 16 + Math.random() * 26; const k = Math.random(), p = atras(3 + Math.random() * 8); if (k < .45 || !quieto) Som.range(p); else if (k < .62) { Som.batida(p); } else if (k < .78 && dv > 12) { for (let i = 0; i < 3; i++) depois(i * .52, () => Som.passo(1.1, 0)); legenda('Passos logo atrás de você', 2.5, 'som'); } else if (k < .92) { Som.sussurro(atras(1.2), 7); legenda(['Alguém contando baixinho', 'Um sussurro: “…onze, doze…”'][Math.random() * 2 | 0], 3, 'som'); } else Som.pinga(p); }
  if (E.fase === 'radio' || E.fase === 'baleeira') { if (relog > proxFono) { proxFono = relog + 7.5 + Math.random() * 5; const l = H.chamada[fonoI++ % H.chamada.length]; Som.fono(l.length > 3 ? Math.ceil(l.length / 3) : 1); legenda(l, 3.2, 'voz'); } for (const l of nav.lamp) if (!l.morta && !f.estouro && dist(l.x, l.z, J.x, J.z) < 1.4 && relog - ultPonto > 6) { f.estouro = 1; l.morta = true; Som.loucas({ x: l.x, z: l.z }); Som.ferrao(.4); tremor = .5; } }
  if (relog > proxRaio) { proxRaio = relog + 18 + Math.random() * 30; if (s && s.r && (s.r[1] === 1 || s.r[3] === 17)) { raio = .55; Som.trovao(); } else Som.trovao(); }
  if (!tranca.dica1 && E.fase === 'fusiveis' && relog - ultPonto > 150) { tranca.dica1 = 1; const it = R.sortearItens(E.sem).fusiveis.find((_, i) => !E.fus[i]); if (it) legenda(`Você lembra de ter visto um fusível: ${R.SALAS.find(q => q.id === it.sala).nome}.`, 6); }
  for (const m of [60, 120, 180, 210]) if (E.min >= m && !f['h' + m]) { f['h' + m] = 1; legenda(m === 60 ? 'Tem água no piso. O navio está fazendo água.' : m === 210 ? 'Meia hora para o fim do quarto. O casco está cedendo.' : 'A água está subindo.', 4.5); Som.range(atras(4)); }
}

// ------------------------------------------------------------ controles
const tec = new Set(), jog = { x: 0, y: 0, corre: false }; let preso = false, semTrava = false, apertou = false, segurando = false, dinamoT = 0, arrasto = null;
function soltaTudo() { tec.clear(); jog.x = jog.y = 0; jog.corre = false; segurando = apertou = false; tDin = false; const a = $('#alav i'); if (a) a.style.transform = ''; }
function prendeMouse() { if (TATIL || semTrava) return; const m = $('#mundo'); if (!m.requestPointerLock) { semTrava = true; return; } try { const p = m.requestPointerLock(); if (p && p.catch) p.catch(e => { if (e.name !== 'AbortError' && e.name !== 'InvalidStateError') semMouse(); }); } catch (e) { semMouse(); } }
function semMouse() { if (semTrava) return; semTrava = true; legenda('Arraste com o mouse para olhar em volta.', 6); }
document.addEventListener('pointerlockerror', semMouse);
document.addEventListener('pointerlockchange', () => { const p = !!document.pointerLockElement; if (p && tela !== 'jogo') { document.exitPointerLock(); return; } // a trava chegou tarde, já num menu
  if (preso && !p && tela === 'jogo' && !morrendo) pausa(); preso = p; });
const gira = (dx, dy, k) => { if (morrendo) return; J.yaw -= dx * k * aj.sen; J.pitch = lim(J.pitch - dy * k * aj.sen, -1.35, 1.35); if (J.escondido) { const b = J.escondido.rot * Math.PI / 2 + Math.PI, d = ((J.yaw - b + Math.PI * 9) % (Math.PI * 2)) - Math.PI; J.yaw = b + lim(d, -.55, .55); J.pitch = lim(J.pitch, -.4, .3); } };
addEventListener('mousemove', e => { if (tela !== 'jogo' || !J) return; if (preso) gira(lim(e.movementX, -160, 160), lim(e.movementY, -160, 160), .0021); else if (arrasto && !TATIL) { gira(e.clientX - arrasto.x, e.clientY - arrasto.y, .005); arrasto = { x: e.clientX, y: e.clientY }; } });
$('#mundo').addEventListener('mousedown', e => { if (tela !== 'jogo' || TATIL) return; if (!preso && !semTrava) prendeMouse(); arrasto = { x: e.clientX, y: e.clientY }; }); addEventListener('mouseup', () => { arrasto = null; });
addEventListener('keydown', e => {
  if (e.target.matches && e.target.matches('input')) return; const k = e.code;
  if (tela === 'pagina' && (k === 'KeyE' || k === 'Escape')) { e.preventDefault(); if (!e.repeat) $('#p-fecha').click(); return; }
  if (tela === 'pausa' && (k === 'Escape' || k === 'KeyP') && !e.repeat) { $('#voltar').click(); return; }
  if (tela !== 'jogo') return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'KeyF', 'KeyR', 'KeyE'].includes(k) && !e.ctrlKey && !e.metaKey) e.preventDefault(); if (e.repeat) return; tec.add(k);
  if (k === 'KeyE' || k === 'Enter') { apertou = segurando = true; } else if (k === 'KeyF') luz(); else if (k === 'KeyC') agacha(); else if (k === 'KeyM' || k === 'Tab') mapa(); else if (k === 'Escape' || k === 'KeyP') pausa();
});
addEventListener('keyup', e => { tec.delete(e.code); if (e.code === 'KeyE' || e.code === 'Enter') segurando = false; });
addEventListener('blur', () => { if (tela === 'jogo' && !morrendo) pausa(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (tela === 'jogo' && !morrendo) pausa(); Som.pausa(); } else if (tela !== 'pausa') Som.volta(); });
function luz() { if (J.escondido || morrendo) return; if (!J.lanterna && J.carga <= .02) { Som.lanterna(false); legenda(TATIL ? 'Sem carga. Segure Dínamo.' : 'Sem carga. Segure R para girar o dínamo.', 2.5); return; } J.lanterna = !J.lanterna; Som.lanterna(J.lanterna); }
function agacha() { if (J.escondido || morrendo) return; J.agachado = !J.agachado; $('#t-agacha').classList.toggle('lig', J.agachado); }
function mapa() { const m = $('#mapa'); m.hidden = !m.hidden; $('#t-mapa').classList.toggle('lig', !m.hidden); if (!m.hidden) { Som.papel(); planta(); } }
const vibra = p => { try { if (TATIL && navigator.vibrate) navigator.vibrate(p); } catch (e) { /* sem vibração */ } };
// toque: metade esquerda anda, o resto olha
let tDin = false; { const dedos = new Map(), alav = $('#alav'), bola = $('#alav i'); let cx = 0, cy = 0;
  const mundo = $('#mundo');
  mundo.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || tela !== 'jogo') return; e.preventDefault(); const r = alav.getBoundingClientRect(), anda = e.clientX < innerWidth * .42 && e.clientY > innerHeight * .3 && ![...dedos.values()].some(d => d.anda); dedos.set(e.pointerId, { x: e.clientX, y: e.clientY, anda }); if (anda) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; if (Math.hypot(e.clientX - cx, e.clientY - cy) > 75) { cx = e.clientX; cy = e.clientY; } } });
  addEventListener('pointermove', e => { const d = dedos.get(e.pointerId); if (!d || !J || tela !== 'jogo') return; if (d.anda) { let x = (e.clientX - cx) / 52, y = (e.clientY - cy) / 52; const m = Math.hypot(x, y); jog.corre = m > 1.18; if (m > 1) { x /= m; y /= m; } jog.x = Math.abs(x) < .12 ? 0 : x; jog.y = Math.abs(y) < .12 ? 0 : y; bola.style.transform = `translate(${x * 46}px,${y * 46}px)`; bola.style.background = jog.corre ? 'rgba(224,51,29,.75)' : ''; } else { gira(e.clientX - d.x, e.clientY - d.y, .0062); d.x = e.clientX; d.y = e.clientY; } });
  const fim = e => { const d = dedos.get(e.pointerId); if (!d) return; dedos.delete(e.pointerId); if (d.anda) { jog.x = jog.y = 0; jog.corre = false; bola.style.transform = ''; bola.style.background = ''; } }; addEventListener('pointerup', fim); addEventListener('pointercancel', fim);
  const bot = (id, ini, sol) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } ini(); }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => sol && sol()); b.addEventListener('contextmenu', e => e.preventDefault()); };
  let tAgir = 0; // no armário, toque curto sai e toque longo prende o ar
  bot('#t-agir', () => { segurando = true; if (J && J.escondido) tAgir = performance.now(); else { tAgir = 0; apertou = true; } }, () => { segurando = false; if (tAgir && performance.now() - tAgir < 260) apertou = true; tAgir = 0; }); bot('#t-luz', luz); bot('#t-dinamo', () => { tDin = true; }, () => { tDin = false; }); bot('#t-agacha', agacha); bot('#t-mapa', mapa); bot('#t-pausa', pausa); }

// ------------------------------------------------------------ planta do navio
let plantaT = 0;
function planta() {
  const c = $('#planta'), g = c.getContext('2d'), dp = Math.min(devicePixelRatio || 1, 2), pe = innerHeight > innerWidth, W = pe ? R.H : R.W, Hh = pe ? R.W : R.H, k = Math.min((innerWidth - 24) / W, (innerHeight - 24) / Hh, 34); c.width = W * k * dp; c.height = Hh * k * dp; c.style.width = W * k + 'px'; c.style.height = Hh * k + 'px'; g.scale(dp, dp);
  const P = (x, y) => pe ? [(R.H - y) * k, x * k] : [x * k, y * k], ret = (x0, y0, x1, y1) => { const [a, b] = P(x0, y0), [d, e] = P(x1, y1); return [Math.min(a, d), Math.min(b, e), Math.abs(d - a), Math.abs(e - b)]; };
  g.fillStyle = '#1b2a26'; g.fillRect(0, 0, W * k, Hh * k); g.fillStyle = '#b9b294'; for (const q of R.CORREDORES) g.fillRect(...ret(q.r[0], q.r[1], q.r[2] + 1, q.r[3] + 1));
  const alvo = { painel: 'maquinas', radio: 'radio', baleeira: 'baleeira' }[E.fase];
  for (const p of N.portas) { g.fillStyle = p.fechada ? '#e0331d' : '#b9b294'; g.fillRect(...(p.eixo === 'x' ? ret(p.x - .02, p.y + .25, p.x + 1.02, p.y + .75) : ret(p.x + .25, p.y - .02, p.x + .75, p.y + 1.02))); }
  if (N.estanque.fechada) { g.fillStyle = '#e0331d'; g.fillRect(...ret(25, 9.3, 26, 9.7)); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const s of R.SALAS) { const r = ret(s.r[0], s.r[1], s.r[2] + 1, s.r[3] + 1), v = E.vis.includes(s.id); g.fillStyle = s.id === alvo ? '#e0331d' : v ? '#8f8a72' : '#d9cfae'; g.fillRect(...r); g.fillStyle = s.id === alvo ? '#fff' : '#17201c'; const ps = s.nome.split(' '), ls = []; let fs = Math.max(10, Math.min(15, k * .5)); g.font = `600 ${fs}px Barlow,sans-serif`; for (const w of ps) { const u = ls.length - 1; if (u >= 0 && g.measureText(ls[u] + ' ' + w).width < r[2] - 6) ls[u] += ' ' + w; else ls.push(w); } const mx = Math.max(...ls.map(l => g.measureText(l).width)); if (mx > r[2] - 4) { fs *= (r[2] - 4) / mx; g.font = `600 ${fs}px Barlow,sans-serif`; } ls.forEach((l, i) => g.fillText(l, r[0] + r[2] / 2, r[1] + r[3] / 2 + (i - (ls.length - 1) / 2) * fs * 1.12)); }
  const [x, y] = P(J.x / C, J.z / C); g.save(); g.translate(x, y); g.rotate(-J.yaw + (pe ? Math.PI / 2 : 0)); g.fillStyle = '#e0331d'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.closePath(); g.stroke(); g.fill(); g.restore();
  g.fillStyle = '#d9cfae'; g.font = '600 13px Barlow,sans-serif'; g.textAlign = 'left'; g.fillText(E.vis.length > 3 ? 'Escurecidas: salas já visitadas' : 'O jogo não para enquanto você olha', 10, k * .55);
}

// ------------------------------------------------------------ jogador
function jogador(dt) {
  const agua = Math.max(0, R.nivelAgua(E.min));
  J.ruido = Math.max(0, J.ruido - dt * 1.1); J.recuo = Math.max(0, J.recuo - dt);
  // dínamo
  const din = (tec.has('KeyR') || tDin) && !J.escondido; if (din) { J.carga = Math.min(1, J.carga + dt * .3); dinamoT -= dt; if (dinamoT <= 0) { dinamoT = .16; Som.dinamo(); barulho(7.5); } }
  if (J.lanterna) { J.carga = Math.max(0, J.carga - dt / 80); if (!J.carga) { J.lanterna = false; Som.lanterna(false); legenda('A lanterna apagou.', 2.5); } }
  let mx = jog.x, mz = jog.y, corre = jog.corre || tec.has('ShiftLeft') || tec.has('ShiftRight');
  if (tec.has('KeyW') || tec.has('ArrowUp')) mz -= 1; if (tec.has('KeyS') || tec.has('ArrowDown')) mz += 1; if (tec.has('KeyA')) mx -= 1; if (tec.has('KeyD')) mx += 1; if (tec.has('ArrowLeft')) gira(-dt * 900, 0, .0021); if (tec.has('ArrowRight')) gira(dt * 900, 0, .0021);
  if (J.escondido) {
    J.prende = (tec.has('Space') || TATIL && segurando) && !J.sufoco; if (J.prende) { J.ar = Math.max(0, J.ar - dt / 7.5); if (!J.ar) { J.sufoco = 1.6; Som.engasgo(); barulho(8); if (dist(V.x, V.z, J.x, J.z) < 3.6) V.escuta = 1; } } else J.ar = Math.min(1, J.ar + dt / 4.5); J.sufoco = Math.max(0, (J.sufoco || 0) - dt); J.vel = 0; J.alt += (1.5 - J.alt) * Math.min(1, dt * 8);
    return;
  }
  const m = Math.hypot(mx, mz); if (m > 1) { mx /= m; mz /= m; } const anda = m > .1;
  corre = corre && anda && mz < .3 && !J.cansado && !din; if (corre) { if (J.agachado) agacha(); J.folego = Math.max(0, J.folego - dt / 6.5); if (!J.folego) { J.cansado = true; Som.engasgo(); } } else { J.folego = Math.min(1, J.folego + dt / (anda ? 9 : 5.5)); if (J.folego > .35) J.cansado = false; }
  const v = (corre ? 4.25 : J.agachado ? 1.15 : din ? 1.3 : 2.35) * (1 - agua * .28), k = 1 - Math.exp(-dt * 11); J.vx = (J.vx || 0) + ((anda ? Math.cos(J.yaw) * mx + Math.sin(J.yaw) * mz : 0) * v - (J.vx || 0)) * k; J.vz = (J.vz || 0) + ((anda ? -Math.sin(J.yaw) * mx + Math.cos(J.yaw) * mz : 0) * v - (J.vz || 0)) * k;
  const ax = J.x, az = J.z; J.x += J.vx * dt; J.z += J.vz * dt; N.colide(J, .3); J.vel = dist(ax, az, J.x, J.z) / Math.max(dt, .001);
  const passada = corre ? 1.5 : J.agachado ? .8 : 1.15; J.passo += J.vel * dt; J.bal += J.vel * dt * Math.PI / passada; if (J.passo > passada) { J.passo = 0; Som.passo(corre ? 1.25 : J.agachado ? .22 : .7, agua); barulho((corre ? 12.5 : J.agachado ? 1.3 : 4.6) * (agua > .03 ? 1.3 : 1)); }
  J.alt += ((J.agachado ? .92 : 1.62) - J.alt) * Math.min(1, dt * (relog - t0 < 3 ? 1.6 : 9));
}
function acoes(dt) {
  mira = escolhe(); const a = mira, el = $('#acao'), tg = $('#t-agir'); el.classList.toggle('vis', !!a); tg.classList.toggle('vis', !!a);
  if (a) { const t = a.txt; if (el.dataset.t !== t) { el.dataset.t = t; el.children[1].textContent = t; } tg.firstElementChild.textContent = a.segura ? 'Segurar' : J.escondido ? 'Sair / ar' : 'Agir'; } else tg.firstElementChild.textContent = 'Agir';
  el.classList.toggle('seg', !!(a && a.segura));
  if (a && a.segura) { if (a.guarda && !segurando) segT = tranca.prog || 0; if (segurando) { segT += dt; segTique -= dt; if (segTique <= 0) { segTique = .9; a.tique(segT / a.segura); } if (a.guarda) tranca.prog = segT; if (segT >= a.segura) { segT = 0; segurando = false; a.acao(); } } else if (!a.guarda) segT = 0; el.lastElementChild.firstElementChild.style.width = lim(segT / a.segura, 0, 1) * 100 + '%'; }
  else { segT = 0; if (a && apertou) a.acao(); } apertou = false;
}

// ------------------------------------------------------------ quadro a quadro
const vA = new T.Vector3(), cA = new T.Color(), cB = new T.Color(); let coracao = 0, passoV = 0, giroL = { y: 0, p: 0 }, bri = 1;
function luzes(dt, modo) { // luminárias: bateria fraca antes, emergência vermelha depois
  const ligado = modo === 'titulo' || E && (E.fase === 'radio' || E.fase === 'baleeira' || E.fase === 'fim'), t = relog; let perto = [];
  nav.lamp.forEach((l, i) => { let v = 0; if (!l.morta) v = ligado ? .18 + .82 * Math.pow(.5 + .5 * Math.sin(t * 2.1 + (l.x + l.z) * .06), 2) : l.bateria ? (.55 + .3 * Math.sin(t * 31 + l.f) * Math.sin(t * 7.1 + l.f)) * (Math.sin(t * .83 + l.f * 3) > -.72 ? 1 : .08) : 0; l.v = v; cA.set(ligado ? 0xff2008 : 0xb9c48c).multiplyScalar(v * (ligado ? 2.2 : 1.1)).add(cB.set(0x040404)); nav.lm.setColorAt(i, cA); if (v || l.bateria && !ligado) perto.push([Math.hypot(l.x - cam.position.x, l.z - cam.position.z), l]); }); nav.lm.instanceColor.needsUpdate = true;
  perto.sort((a, b) => a[0] - b[0]); const lim4 = perto[3] ? perto[3][0] : 30; focos.forEach((f, i) => { const p = perto[i]; if (!p) { f.intensity = 0; return; } const w = 1 - lim((p[0] - lim4 * .75) / (lim4 * .25 + .01), 0, 1); f.position.set(p[1].x, 2.36, p[1].z); f.color.set(ligado ? 0xff2a10 : 0xc3cf96); f.intensity = p[1].v * w * (ligado ? 7.5 : 3.2); });
}
function quadroJogo(dt) {
  E.min = Math.min(R.FIM, E.min + dt * nv().min); if (E.min >= R.FIM) return acaba('agua');
  for (let i = 0; i < agenda.length; i++) if (relog >= agenda[i][0]) { const f = agenda.splice(i--, 1)[0][1]; f(); if (tela !== 'jogo') return; }
  if (!morrendo) { jogador(dt); acoes(dt); if (tela !== 'jogo') return; diretor(dt); if (V.passo(dt, J) === 'pegou') morre(); }
  else { morrendo.t += dt; if (morrendo.t > 1.75) return depoisDaMorte(); }
}
let foco = 4;
function distParede(dx, dz) { for (const d of [.5, .8, 1.2, 1.7, 2.3, 3, 4]) if (!N.ve(J.x, J.z, J.x + dx * d, J.z + dz * d, 1.2)) return d; return 5; }
function desenha(dt) {
  const agua = R.nivelAgua(E ? E.min : 0), tt = relog, tre = aj.tre ? 1 : 0; tremor = Math.max(0, tremor - dt * 1.3); pane = Math.max(0, pane - dt); raio = Math.max(0, raio - dt);
  const d = V && V.modo !== 'dorme' ? dist(V.x, V.z, J.x, J.z) : 99, caca = !!V && V.modo === 'caca', vista = !!V && V.modo !== 'dorme' && d < 26 && N.ve(V.x, V.z, J.x, J.z, 1.7);
  const tens = !V || tela !== 'jogo' ? 0 : morrendo ? 1 : caca ? 1 : lim(1 - (d - 2.5) / 13, 0, 1) * (vista ? 1 : .7);
  // câmera
  if (tela === 'titulo') { const pe = larg < alt; cam.position.set(R.mundo(9), 1.5, R.mundo(5) + .1 + Math.sin(tt * .3) * .03 * tre); cam.rotation.set(pe ? -.42 : .015, -Math.PI / 2 + (pe ? 0 : .3), Math.sin(tt * .45) * .018 * tre); }
  else if (J) {
    const b = Math.sin(J.bal) * .5, am = lim(J.vel / 4, 0, 1); let y = J.alt - Math.abs(Math.cos(J.bal)) * .055 * am * tre, rx = J.pitch, ry = J.yaw, rz = (Math.sin(tt * .52) * .014 + Math.sin(tt * .23) * .008) * tre + b * .012 * am * tre; let x = J.x, z = J.z;
    if (J.escondido) { const f = J.escondido.rot * Math.PI / 2; x += Math.sin(f) * .34; z += Math.cos(f) * .34; }
    if (relog - t0 < 2.5) rz += (1 - (relog - t0) / 2.5) * .5 * tre;
    const s = tremor * tre; x += (Math.random() - .5) * .05 * s; y += (Math.random() - .5) * .05 * s; rz += (Math.random() - .5) * .04 * s;
    if (morrendo) { // ele encosta o rosto no seu
      const k = lim(morrendo.t / .22, 0, 1), a = Math.atan2(V.x - J.x, V.z - J.z); ry = a + Math.PI; const dd = 1.16 - .2 * lim(morrendo.t / 1.4, 0, 1); V.ang = a + Math.PI; vg.g.position.set(J.x + Math.sin(a) * (dd + .1) * k + (V.x - J.x) * (1 - k), 0, J.z + Math.cos(a) * (dd + .1) * k + (V.z - J.z) * (1 - k)); y = 1.78; rx = .02; const q = morrendo.t < 1.2 ? .02 : .05; x += (Math.random() - .5) * q * tre; y += (Math.random() - .5) * q * tre; rz += Math.sin(morrendo.t * 40) * .03 * tre; }
    if (encontro) { encontro.t += dt; const a = Math.atan2(V.x - J.x, V.z - J.z); ry = a + Math.PI; rx = -.02; y = 1.62; }
    cam.position.set(x, y, z); cam.rotation.set(rx, ry, rz);
  }
  const fx = -Math.sin(cam.rotation.y), fz = -Math.cos(cam.rotation.y), dirX = fx * Math.cos(cam.rotation.x), dirY = Math.sin(cam.rotation.x), dirZ = fz * Math.cos(cam.rotation.x);
  // lanterna, com um atraso de braço
  const k = 1 - Math.exp(-dt * 13); let dy = cam.rotation.y - giroL.y; dy = ((dy + Math.PI * 9) % (Math.PI * 2)) - Math.PI; giroL.y += dy * k; giroL.p += (cam.rotation.x - giroL.p) * k;
  let li = 0; if (tela === 'titulo') li = 0; else if (J && J.lanterna) { li = .55 + .45 * lim(J.carga * 4, 0, 1); if (J.carga < .12) li *= Math.random() < .12 ? .3 : 1; if (d < 8 && !morrendo) li *= Math.random() < (1 - d / 8) * .28 ? .15 + Math.random() * .4 : 1; if (pane > 0) li *= pane > .55 ? 0 : Math.random() < .5 ? .1 : .8; } if (morrendo) li = morrendo.t < 1.5 ? .5 + Math.random() * .25 : .1;
  if (J && li) { foco += (distParede(dirX, dirZ) - foco) * Math.min(1, dt * 7); if (!morrendo) li *= lim(Math.pow(foco / 4.5, 1.2), .06, 1); } // de perto, menos luz: a vista se ajusta
  const bx = morrendo ? 0 : .2, by = morrendo ? -.42 : -.2; lanterna.position.set(cam.position.x - fz * bx - (morrendo ? fx * .25 : 0), cam.position.y + by + Math.sin(J ? J.bal : 0) * .012, cam.position.z + fx * bx - (morrendo ? fz * .25 : 0)); const cp = Math.cos(giroL.p); lanterna.target.position.set(lanterna.position.x - Math.sin(giroL.y) * cp * 5 - (-fz * bx), lanterna.position.y + Math.sin(giroL.p) * 5 - by + (morrendo ? .6 : 0), lanterna.position.z - Math.cos(giroL.y) * cp * 5 - fx * bx); lanterna.intensity = (morrendo ? 9 : 120) * li; lanterna.castShadow = !morrendo;
  halo.position.copy(cam.position); halo.intensity = morrendo ? 0 : li * 1.5;
  const r = raio > 0 && aj.tre ? (raio > .42 || raio < .3 && raio > .12 ? 1 : .1) : 0; ceu.intensity = (J && !J.lanterna && tela !== 'titulo' ? .62 : .3) + r * 2.4 + (encontro ? .1 : 0); nav.vidro.material.color.setRGB(.1 + r, .19 + r * 1.1, .23 + r * 1.2);
  luzes(dt, tela);
  // água
  nav.agua.position.y = tela === 'titulo' ? .06 : agua; nav.agua.visible = tela === 'titulo' || agua > -.02; nav.wt.offset.set(tt * .021, Math.sin(tt * .2) * .06 + tt * .009);
  // portas
  for (let i = 0; i < abrindo.length; i++) { const f = abrindo[i]; f.position.y += dt * 1.3; if (f.position.y > 2.3) { f.visible = false; abrindo.splice(i--, 1); } } if (descendo) { descendo.position.y = Math.max(0, descendo.position.y - dt * .95); if (!descendo.position.y) descendo = null; }
  // itens brilham de leve quando a luz passa
  for (const i of itens3) if (i.tipo === 'fus') i.o.children[0].material.emissiveIntensity = .3 + .25 * Math.sin(tt * 3 + i.i);
  // Vigia
  if (tela === 'titulo') { const pe = larg < alt; vg.g.visible = true; vg.g.position.set(R.mundo(9) + (pe ? 3.6 : 3.2), 0, R.mundo(5) + (pe ? .1 : .3)); vg.g.rotation.y = -Math.PI / 2 + (pe ? 0 : -.05); vg.anima({ vel: 0, modo: 'parado', dt, brilho: 1 }); }
  else if (V) { vg.g.visible = V.modo !== 'dorme' || !!vulto; if (!morrendo) vg.g.position.set(V.x, 0, V.z); vg.g.rotation.y = V.ang; const passos = V.modo === 'dorme' ? 99 : 0, luzV = vulto ? 0 : vista || passos ? 1 : d < 13 ? .8 : .35; bri += (luzV - bri) * Math.min(1, dt * 3); if (vulto) bri = 0; vg.anima({ vel: tela === 'jogo' && !morrendo ? V.vel : 0, modo: vulto || V.modo === 'parado' ? 'parado' : V.modo, dt, susto: !!morrendo, brilho: bri }); if (morrendo) vg.luz.intensity = 0;
    if (tela === 'jogo' && !morrendo && V.modo !== 'dorme') { passoV += V.vel * dt; if (passoV > (caca ? 1.45 : .92)) { passoV = 0; Som.passoDele({ x: V.x, y: .2, z: V.z }, caca); if (d < 5) tremor = Math.max(tremor, .22 * (1 - d / 5) + (caca ? .12 : 0)); } } }
  // poeira
  const pp = poG.attributes.position.array; for (let i = 0; i < PO; i++) { const a = i * 3; po[a + 1] = (po[a + 1] - dt * .035 + 8) % 8; po[a] += Math.sin(tt * .3 + i) * dt * .03; for (let q = 0; q < 3; q++) { const o = [cam.position.x, cam.position.y, cam.position.z][q]; pp[a + q] = o + ((((po[a + q] - o) % 8) + 12) % 8) - 4; } const x = pp[a] - cam.position.x, y = pp[a + 1] - cam.position.y, z = pp[a + 2] - cam.position.z, l = Math.hypot(x, y, z), c = (x * dirX + y * dirY + z * dirZ) / l, v = li * lim((c - .88) * 9, 0, 1) * lim(1.4 - l * .3, 0, 1) * lim(l - .5, 0, 1) * .5; pc[a] = v; pc[a + 1] = v * .95; pc[a + 2] = v * .82; } poG.attributes.position.needsUpdate = poG.attributes.color.needsUpdate = true;
  // filtro
  u.t.value = tt % 100; const alvoM = tela !== 'jogo' ? .08 : morrendo ? 1 : caca ? .8 : tens * .55; u.medo.value += (alvoM - u.medo.value) * Math.min(1, dt * 3); u.brilho.value = aj.bri; u.sangue.value = morrendo ? lim(morrendo.t - .5, 0, .8) : 0; apagado = Math.max(0, apagado - dt * .7); u.apaga.value = morrendo ? (morrendo.t > 1.55 ? 1 : 0) : apagado; u.clarao.value = r * .1;
  gl.setRenderTarget(alvoR); gl.render(cena, cam); gl.setRenderTarget(null); gl.render(cenaF, camF);
  // som
  Som.ouvinte(cam.position.x, cam.position.y, cam.position.z, fx, fz); Som.vivo({ tensao: tens, caca: caca && tela === 'jogo' && !morrendo, vigia: V && V.modo !== 'dorme' && tela === 'jogo' ? { x: V.x, y: 1.8, z: V.z, mudo: !!morrendo } : null, vista });
  if (tela === 'jogo' && tens > .3 && !morrendo) { coracao -= dt; if (coracao <= 0) { coracao = 1.15 - tens * .62; Som.coracao(tens); } }
}
let hudT = 0; const larguraB = (id, v, mal, some) => { const e = $(id); e.querySelector('u').style.width = lim(v, 0, 1) * 100 + '%'; e.classList.toggle('mal', !!mal); e.classList.toggle('some', !!some); };
function hud(dt) {
  hudT -= dt; if (hudT > 0) return; hudT = .08; if (legs.some(l => l.ate < relog)) { legs = legs.filter(l => l.ate >= relog); pintaLeg(); } if (tela !== 'jogo') return;
  $('#hora').textContent = R.relogio(E.min); $('#hora').classList.toggle('tarde', E.min > 190); const m = H.metas[E.fase]; if (m) { const t = m(E.fus.reduce((a, b) => a + b, 0)); if ($('#meta').textContent !== t) $('#meta').textContent = t; }
  larguraB('#b-carga', J.carga, J.carga < .2); if (J.escondido) larguraB('#b-folego', J.ar, J.prende); else larguraB('#b-folego', J.folego, J.cansado, J.folego === 1); larguraB('#b-ruido', J.ruido, J.ruido > .6, J.ruido < .03); $('#t-luz').classList.toggle('lig', J.lanterna);
  if (!$('#mapa').hidden && (plantaT -= .08) <= 0) { plantaT = .2; planta(); }
}
let ant = 0, conta = 0, soma = 0;
function laco(ms) {
  requestAnimationFrame(laco); const bruto = (ms - ant) / 1000; ant = ms; if (!tudoPronto || document.hidden) return; const dt = lim(bruto, 0, .05);
  // se o aparelho não acompanha, baixa a resolução antes de engasgar
  if (bruto < .25) { soma += bruto; if (++conta >= 80) { const m = soma / conta; conta = soma = 0; if (m > .027 && escala > .45) { escala = Math.max(.45, escala * .82); tamanho(); } } }
  if (tela === 'pausa' && E) return; relog += dt; if (tela === 'jogo') quadroJogo(dt); desenha(dt); hud(dt);
}

// ------------------------------------------------------------ menus
function pausa() { if (tela !== 'jogo') return; menu(true); Som.pausa(); }
function menu(emJogo) {
  ir('pausa'); $('#p-tit').textContent = emJogo ? 'Pausa' : 'Controles e ajustes'; $('#voltar').textContent = emJogo ? 'Voltar ao jogo' : 'Fechar'; $('#sair').hidden = !emJogo;
  const pg = emJogo ? E.pag.map((v, i) => v ? i : -1).filter(i => i >= 0) : []; $('#d-tit').hidden = $('#diario').hidden = !emJogo; $('#diario').replaceChildren(...(pg.length ? pg.map(i => { const b = document.createElement('button'); b.type = 'button'; b.textContent = H.paginas[i].onde.split(',')[0]; b.onclick = () => mostraPagina(i, 'pausa'); return b; }) : [Object.assign(document.createElement('p'), { textContent: 'Nenhuma página ainda. São cinco.' })])); $('#voltar').focus({ preventScroll: true });
}
function retoma() { ir('jogo'); Som.volta(); prendeMouse(); }
function inicio() { V = null; E = null; J = null; vulto = null; Som.desligaGerador(); legs = []; pintaLeg(); corpo.classList.remove('escondido'); $('#continuar').hidden = !guarda.le('qm-salvo'); apagado = 1; for (const l of nav.lamp) l.morta = false; for (const o of itens3) cena.remove(o.o); itens3 = []; ir('titulo'); }
$('#voltar').onclick = () => { if (E && E.fase !== 'fim') retoma(); else ir('titulo'); }; $('#sair').onclick = () => { salvar(); Som.volta(); inicio(); }; $('#b-ajuda').onclick = () => menu(false);
$('#jogar').onclick = () => comeca(novoE(aj.nivel)); $('#continuar').onclick = () => { const e = guarda.le('qm-salvo'); if (e && e.v === 1 && R.NIVEIS[e.nivel]) comeca(e, true); };
const guardaAj = () => guarda.poe('qm-ajustes', aj);
for (const [id, k] of [['#a-vol', 'vol'], ['#a-bri', 'bri'], ['#a-sen', 'sen']]) { const i = $(id); i.value = aj[k]; i.oninput = () => { aj[k] = +i.value; if (k === 'vol') Som.volume(aj.vol); guardaAj(); }; } for (const [id, k] of [['#a-tre', 'tre'], ['#a-leg', 'leg']]) { const i = $(id); i.checked = aj[k]; i.onchange = () => { aj[k] = i.checked; guardaAj(); }; }
for (const [k, n] of Object.entries(R.NIVEIS)) { const l = document.createElement('label'), i = Object.assign(document.createElement('input'), { type: 'radio', name: 'nivel', value: k, id: 'n-' + k, checked: k === aj.nivel }), b = document.createElement('b'); b.textContent = n.nome; i.onchange = () => { aj.nivel = k; guardaAj(); }; l.append(i, b, n.dica); $('#niveis').append(l); }
$('#controles').replaceChildren(...(TATIL ? [['Andar', 'alavanca à esquerda; empurre além da borda para correr'], ['Olhar', 'arraste no lado direito'], ['Agir', 'pegar, ler, entrar no armário; segure quando pedir'], ['No armário', 'segure Agir para prender o ar, toque para sair'], ['Dínamo', 'segure para carregar a lanterna; faz barulho'], ['Agachar', 'quase não faz barulho'], ['Planta', 'mapa do navio; o jogo não para']] : [['W A S D', 'andar'], ['Mouse', 'olhar (as setas também giram)'], ['Shift', 'correr: rápido e barulhento'], ['C', 'agachar: lento e quase mudo'], ['E', 'pegar, ler, entrar e sair do armário'], ['F', 'lanterna'], ['R', 'segure para girar o dínamo; faz barulho'], ['Espaço', 'no armário, segure para prender o ar'], ['M', 'planta do navio; o jogo não para'], ['Esc', 'pausa']]).flatMap(([a, b]) => [Object.assign(document.createElement('dt'), { textContent: a }), Object.assign(document.createElement('dd'), { textContent: b })]));

// ------------------------------------------------------------ abertura
const fontes = document.fonts ? Promise.race([Promise.all(['800 40px "Big Shoulders Stencil Display"', '20px "Special Elite"', '600 14px Barlow'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]).catch(() => 0) : Promise.resolve();
fontes.then(() => new Promise(r => setTimeout(r, 30))).then(() => { prepara(); gl.compile(cena, cam); tudoPronto = true; $('#jogar').disabled = false; $('#jogar').textContent = 'Começar o quarto'; $('#continuar').hidden = !guarda.le('qm-salvo'); }).catch(e => { $('#jogar').textContent = 'Não deu para montar o navio: ' + e.message; });
requestAnimationFrame(laco);
if (window.claude && claude.hot && claude.hot.snapshot) claude.hot.snapshot(() => ({ salvo: E && E.fase !== 'fim' ? E : null }));
if (window.claude && claude.hot && claude.hot.ready) claude.hot.ready(d => { if (d && d.salvo) { guarda.poe('qm-salvo', d.salvo); $('#continuar').hidden = false; } });
if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.claude) navigator.serviceWorker.register('sw.js').catch(() => {});
window.Modorra = { VERSAO, get e() { return E; }, get j() { return J; }, get v() { return V; }, get n() { return N; }, get tela() { return tela; }, get esc() { return escala; }, tec, religa, pediu, morre, acaba, chegouBaleeira, poeVulto, acordaVigia, gl, cam, avanca(s) { for (let t = 0; t < s && tela === 'jogo'; t += .05) { relog += .05; quadroJogo(.05); } } };
})();
