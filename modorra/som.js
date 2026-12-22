// Quarto da Modorra — todo o som é sintetizado aqui, sem nenhum arquivo de áudio.
(function (raiz) {
'use strict';
let ac = null, geral, seco, eco, ruido, musica = {}, vigia = null, zumbido = null, volume = .9, leve = false;

const agora = () => ac.currentTime;
function bufRuido(seg, cor) { // cor 0 = branco, 1 = marrom
  const b = ac.createBuffer(1, ac.sampleRate * seg, ac.sampleRate), d = b.getChannelData(0); let u = 0;
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (cor) { u = (u + .02 * w) / 1.02; d[i] = u * 3.5; } else d[i] = w; }
  return b;
}
function bufEco(seg) { // resposta de corredor de aço: cauda longa e abafada
  const n = ac.sampleRate * seg | 0, b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / n, k = .75 - .6 * t; y += ((Math.random() * 2 - 1) - y) * k; d[i] = y * Math.pow(1 - t, 2.6); } for (const m of [.017, .031, .047, .071]) { const i = (m * (1 + c * .13)) * ac.sampleRate | 0; d[i] += .6; } }
  return b;
}
function ganho(v, para) { const g = ac.createGain(); g.gain.value = v; if (para) g.connect(para); return g; }
function filtro(tipo, f, q, para) { const n = ac.createBiquadFilter(); n.type = tipo; n.frequency.value = f; n.Q.value = q || .7; if (para) n.connect(para); return n; }
function osc(tipo, f, para) { const o = ac.createOscillator(); o.type = tipo; o.frequency.value = f; o.connect(para); return o; }
function fonte(b, para, laco) { const s = ac.createBufferSource(); s.buffer = b; s.loop = !!laco; s.connect(para); return s; }
function env(p, t, a, pico, d) { p.cancelScheduledValues(t); p.setValueAtTime(.0001, t); p.linearRampToValueAtTime(pico, t + a); p.exponentialRampToValueAtTime(.0001, t + a + d); }

function iniciar(op) {
  if (ac) { ac.resume(); return true; }
  const AC = raiz.AudioContext || raiz.webkitAudioContext; if (!AC) return false;
  leve = !!(op && op.leve);
  try { ac = new AC(); } catch (e) { return false; }
  ac.resume();
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.release.value = .2; comp.connect(ac.destination);
  geral = ganho(volume, comp); seco = ganho(1, geral);
  const conv = ac.createConvolver(); conv.buffer = bufEco(leve ? 1.4 : 2.4); conv.connect(ganho(.55, geral)); eco = ganho(1, conv);
  ruido = { br: bufRuido(2, 0), ma: bufRuido(4, 1) };

  // o navio: grave do casco, vento e mar do outro lado do aço
  const amb = ganho(.0001, geral); amb.gain.linearRampToValueAtTime(.8, agora() + 4);
  const f1 = filtro('lowpass', 95, 1, amb); for (const [f, v] of [[41.2, .26], [41.9, .22], [61.7, .08]]) osc('sawtooth', f, ganho(v, f1)).start();
  const mar = filtro('lowpass', 260, .5, ganho(.42, amb)); const gm = ganho(.6, mar); fonte(ruido.ma, gm, true).start(); osc('sine', .09, ganho(.4, gm.gain)).start();
  const sop = filtro('bandpass', 520, 9, ganho(.05, amb)); fonte(ruido.br, sop, true).start(); osc('sine', .053, ganho(170, sop.frequency)).start();

  // tensão: aglomerado dissonante que só aparece com o Vigia por perto
  const te = ganho(0, geral), tf = filtro('lowpass', 420, 2, te); [92.5, 98, 103.8, 146.8, 155.6].forEach((f, i) => { const o = osc('sawtooth', f, ganho(.05, tf)); osc('sine', .11 + i * .07, ganho(f * .012, o.frequency)).start(); o.start(); });
  // caçada: pulso grave e um agudo raspado
  const ca = ganho(0, geral), pu = ganho(.5, ca), lf = osc('square', 2.7, ganho(.5, pu.gain)); lf.start(); osc('sawtooth', 55, filtro('lowpass', 190, 4, pu)).start(); osc('square', 58.3, filtro('lowpass', 150, 4, pu)).start();
  const ag = ganho(.05, ca); for (const f of [1244, 1319, 1397]) { const o = osc('sawtooth', f, filtro('bandpass', 1500, 3, ag)); osc('sine', 6.3, ganho(18, o.frequency)).start(); o.start(); }
  musica = { te, tf, ca };

  // a voz do Vigia: respiração molhada + gemido, saindo de onde ele está
  const pan = panner(1.6), abafa = filtro('lowpass', 4000, .4, pan); pan.connect(seco); pan.connect(ganho(.7, eco));
  const vz = ganho(0, abafa), sop2 = ganho(.0, vz);
  const fr = ganho(1, sop2); fonte(ruido.br, filtro('bandpass', 620, 5, fr), true).start(); fonte(ruido.br, filtro('bandpass', 1450, 8, ganho(.5, fr)), true).start();
  const ge = ganho(0, vz), go = osc('sawtooth', 68, filtro('bandpass', 380, 4, ge)), go2 = osc('sawtooth', 71.5, filtro('bandpass', 690, 6, ge)); osc('sine', 5.1, ganho(4, go.frequency)).start(); go.start(); go2.start();
  vigia = { pan, abafa, vz, sop: sop2, ge, go, go2, prox: 0 };
  return true;
}
function panner(ref) { const p = ac.createPanner(); p.panningModel = leve ? 'equalpower' : 'HRTF'; p.distanceModel = 'exponential'; p.refDistance = ref || 1.5; p.rolloffFactor = 1.25; return p; }
function em(pos, ref) { // saída posicionada no espaço, com eco
  if (!pos) { const g = ganho(1, seco); g.connect(ganho(.35, eco)); return g; }
  const p = panner(ref); mover(p, pos); p.connect(seco); p.connect(ganho(.8, eco)); return p;
}
function mover(p, o) { if (p.positionX) { p.positionX.value = o.x; p.positionY.value = o.y || 1.4; p.positionZ.value = o.z; } else p.setPosition(o.x, o.y || 1.4, o.z); }
function ouvinte(x, y, z, fx, fz) {
  if (!ac) return; const l = ac.listener;
  if (l.positionX) { l.positionX.value = x; l.positionY.value = y; l.positionZ.value = z; l.forwardX.value = fx; l.forwardY.value = 0; l.forwardZ.value = fz; l.upY.value = 1; l.upX.value = 0; l.upZ.value = 0; }
  else { l.setPosition(x, y, z); l.setOrientation(fx, 0, fz, 0, 1, 0); }
}

const golpe = (sai, cor, tipo, f, q, a, v, d, t0) => { const t = agora() + (t0 || 0), g = ganho(0, filtro(tipo, f, q, sai)); env(g.gain, t, a, v, d); const s = fonte(ruido[cor], g, true); s.start(t, Math.random()); s.stop(t + a + d + .05); };
const tom = (sai, tipo, f0, f1, a, v, d, t0) => { const t = agora() + (t0 || 0), g = ganho(0, sai); env(g.gain, t, a, v, d); const o = osc(tipo, f0, g); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + a + d); o.start(t); o.stop(t + a + d + .05); };

const S = {
  passo(forca, agua) { const s = em(null); if (agua > .03) { golpe(s, 'br', 'bandpass', 700 + Math.random() * 500, 1, .02, .16 * forca + .05, .22); golpe(s, 'br', 'highpass', 2600, 1, .05, .04 * forca, .2, .06); } else { golpe(s, 'ma', 'lowpass', 240, 1, .004, .5 * forca, .1); tom(s, 'sine', 150 + Math.random() * 30, 70, .003, .16 * forca, .09); golpe(s, 'br', 'bandpass', 2100, 5, .002, .035 * forca, .07); } },
  passoDele(pos, corre) { const s = em(pos, 2); golpe(s, 'ma', 'lowpass', 190, 1, .006, corre ? 1.8 : 1.1, .2); tom(s, 'sine', 95, 42, .004, .7, .18); golpe(s, 'br', 'bandpass', 900, 1.4, .06, .22, .3, .08); },
  pinga(pos) { tom(em(pos), 'sine', 900 + Math.random() * 700, 2300, .002, .12, .05); },
  range(pos) { const s = em(pos, 3), t = agora(), g = ganho(0, s), f0 = 60 + Math.random() * 90, d = 1.2 + Math.random() * 2.2; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3, t + d * .4); g.gain.linearRampToValueAtTime(0, t + d); for (const [f, q] of [[310, 14], [740, 18], [1270, 22]]) { const o = osc('sawtooth', f0, filtro('bandpass', f * (.8 + Math.random() * .4), q, g)); for (let i = 1; i <= 8; i++) o.frequency.linearRampToValueAtTime(f0 * (.75 + Math.random() * .6), t + d * i / 8); o.start(t); o.stop(t + d); } },
  batida(pos, n) { for (let i = 0; i < (n || 1); i++) { const s = em(pos, 3), t = i * (.42 + Math.random() * .06); golpe(s, 'ma', 'lowpass', 320, 2, .002, 2.2, .25, t); for (const f of [187, 311, 497, 803]) tom(s, 'sine', f, f * .985, .002, .18, .9, t); } },
  loucas(pos) { for (let i = 0; i < 9; i++) { const s = em(pos, 3), t = i * .07 + Math.random() * .12, f = 1700 + Math.random() * 3200; tom(s, 'triangle', f, f * .97, .001, .22, .16 + Math.random() * .25, t); } },
  lanterna(liga) { const s = em(null); golpe(s, 'br', 'bandpass', liga ? 3400 : 2300, 4, .001, .4, .03); },
  dinamo() { const s = em(null); golpe(s, 'br', 'bandpass', 1500, 6, .002, .4, .05); tom(s, 'sawtooth', 210, 330, .02, .05, .09); },
  pega() { const s = em(null); for (const [f, t] of [[1130, 0], [1695, .05]]) tom(s, 'triangle', f, f, .002, .16, .5, t); golpe(s, 'br', 'bandpass', 3000, 3, .002, .2, .05); },
  papel() { const s = em(null); for (let i = 0; i < 5; i++) golpe(s, 'br', 'highpass', 2500 + Math.random() * 2000, .7, .02, .09, .07, i * .06); },
  armario() { const s = em(null); golpe(s, 'ma', 'lowpass', 500, 2, .003, 1.3, .16); for (const f of [260, 433, 690]) tom(s, 'sine', f, f * .97, .003, .1, .5); golpe(s, 'br', 'bandpass', 1800, 9, .08, .12, .2, .05); },
  trancada() { const s = em(null); for (let i = 0; i < 3; i++) { golpe(s, 'ma', 'lowpass', 600, 2, .002, .9, .08, i * .11); tom(s, 'sine', 210, 190, .002, .1, .2, i * .11); } },
  porta(pos) { const s = em(pos, 4); golpe(s, 'ma', 'lowpass', 180, 1, .5, 1.6, 1.4); for (const f of [83, 124, 251, 377]) tom(s, 'sawtooth', f, f * .8, .3, .06, 1.3); S.batida(pos); },
  estanque(pos) { const s = em(pos, 6); for (let i = 0; i < 6; i++) tom(s, 'square', 740, 740, .01, .12, .3, i * .5); S.batida(pos, 1); golpe(s, 'ma', 'lowpass', 120, 1, .02, 3, 2.2, 3); },
  gerador() { const s = em(null); for (let i = 0; i < 10; i++) tom(s, 'sawtooth', 28 + i * 2, 40 + i * 4, .05, .35, .3, i * .24 * (1 - i * .04)); if (!zumbido) { const g = ganho(0, geral); g.gain.linearRampToValueAtTime(.05, agora() + 5); const f = filtro('lowpass', 240, 1, g); osc('sawtooth', 60, f).start(); osc('square', 120.4, f).start(); zumbido = g; } },
  fono(silabas) { // fonoclama: voz sem palavras, engasgada
    const s = em(null), banda = filtro('bandpass', 1150, 1.6, ganho(.5, s)); let t = .1; golpe(s, 'br', 'bandpass', 2400, 1, .02, .1, silabas * .24 + .5);
    for (let i = 0; i < silabas; i++) { const d = .12 + Math.random() * .14, f = 96 + Math.random() * 22, g = ganho(0, banda), t0 = agora() + t; env(g.gain, t0, .03, .9, d); for (const fm of [420 + Math.random() * 380, 1100 + Math.random() * 900]) { const o = osc('sawtooth', f, filtro('bandpass', fm, 7, g)); o.frequency.linearRampToValueAtTime(f * .82, t0 + d); o.start(t0); o.stop(t0 + d + .2); } t += d + .06; } },
  estatica(d) { const s = em(null); golpe(s, 'br', 'bandpass', 1800, .8, .05, .16, d); for (let i = 0; i < 5; i++) tom(s, 'sine', 600 + Math.random() * 1500, 500 + Math.random() * 1900, .05, .03, .25, Math.random() * d); },
  sussurro(pos, n) { const s = em(pos, 1.2); let t = 0; for (let i = 0; i < (n || 5); i++) { golpe(s, 'br', 'bandpass', 1300 + Math.random() * 2600, 4, .05, .5, .1 + Math.random() * .1, t); t += .13 + Math.random() * .12; } },
  viu(pos) { const s = em(pos, 6); for (const f of [233, 247, 311, 466]) tom(s, 'sawtooth', f, f * 1.5, .04, .22, 1.3); golpe(s, 'br', 'bandpass', 900, 2, .03, 1.1, 1.2); S.ferrao(.7); },
  ferrao(v) { const s = em(null); for (const f of [880, 932, 987, 1397, 1480]) tom(s, 'sawtooth', f, f * 1.03, .006, .1 * v, 1.1); tom(s, 'sine', 60, 30, .004, .9 * v, 1.2); golpe(s, 'br', 'highpass', 1800, .7, .003, .3 * v, .5); },
  grito() { const s = em(null); for (const [f, g] of [[340, 1.9], [357, 2.1], [512, 1.6], [768, 1.7]]) tom(s, 'sawtooth', f, f * g, .02, .3, 1.5); golpe(s, 'br', 'bandpass', 1700, 1, .01, 1.5, 1.6); golpe(s, 'br', 'bandpass', 700, 2, .01, 1.2, 1.8); tom(s, 'square', 47, 29, .01, .8, 1.7); },
  engasgo() { const s = em(null); golpe(s, 'br', 'bandpass', 1500, 2, .08, .9, .35); golpe(s, 'br', 'bandpass', 900, 2, .05, .5, .4, .4); },
  coracao(v) { const s = ganho(1, seco); tom(s, 'sine', 62, 38, .008, .75 * v, .13); tom(s, 'sine', 54, 34, .008, .5 * v, .15, .19); },
  apito() { const s = em(null); for (const f of [87.3, 110, 130.8]) { const o = tom(s, 'sawtooth', f, f * .985, .5, .2, 3.6); } },
  trovao() { const s = em(null), a = Math.random() * .8; golpe(s, 'ma', 'lowpass', 130, 1, .15, 1.8, 2.6, a); golpe(s, 'ma', 'lowpass', 300, 1, .03, .6, .7, a); },
  gaivota() { const s = em(null); for (let i = 0; i < 4; i++) tom(s, 'triangle', 1500, 950, .05, .05, .22, i * .34); }
};
// ajustes contínuos, chamados a cada quadro
function vivo(e) {
  if (!ac) return; const t = agora(), k = (p, v, c) => p.setTargetAtTime(v, t, c || .25);
  k(musica.te.gain, e.tensao * .5, .6); k(musica.tf.frequency, 260 + e.tensao * 900, .6); k(musica.ca.gain, e.caca ? .34 : 0, e.caca ? .1 : 1.2);
  if (e.vigia) { mover(vigia.pan, e.vigia); k(vigia.abafa.frequency, e.vista ? 5200 : 620, .2); k(vigia.vz.gain, e.vigia.mudo ? 0 : 1.3, .3); const r = Math.sin(t * (e.caca ? 7 : 2.1)); k(vigia.sop.gain, .28 + .3 * Math.max(0, r), .08); k(vigia.ge.gain, e.caca ? .7 : Math.max(0, Math.sin(t * .37) - .55) * 1.2, .2); k(vigia.go.frequency, e.caca ? 118 : 66, .3); k(vigia.go2.frequency, e.caca ? 127 : 70, .3); }
  else k(vigia.vz.gain, 0, .1);
}
const pub = { iniciar, ouvinte, vivo, ligado: () => !!ac, volume(v) { volume = v; if (ac) geral.gain.setTargetAtTime(v, agora(), .05); }, pausa() { if (ac) ac.suspend(); }, volta() { if (ac) ac.resume(); }, desligaGerador() { if (zumbido) { zumbido.gain.setTargetAtTime(0, agora(), .3); zumbido = null; } } };
for (const k in S) pub[k] = (...a) => { if (ac && ac.state !== 'closed') try { return S[k](...a); } catch (e) { /* som nunca derruba o jogo */ } };
raiz.Som = pub;
})(self);
