// Maré de Luz — trilha e efeitos gerados na hora com Web Audio (nenhum arquivo de som).
(raiz => {
'use strict';
let c = null, saida, musica, efeitos, agua, eco, ruido, vento, ventoG, marG, relogio = 0, passo = 0, prox = 0, ligaSom = true, ligaMus = true;
const E = { etapa: 0, forca: 0, febre: false, tocando: false };
// acordes por etapa, em semitons sobre a tônica
const TOM = [
  { t: 50, a: [[0, 7, 10, 14, 17], [-4, 3, 8, 12, 15], [-7, 5, 8, 12, 17], [-5, 2, 7, 10, 17]] },   // poente: ré menor
  { t: 45, a: [[0, 7, 12, 14, 19], [-4, 8, 12, 15, 19], [3, 7, 10, 14, 19], [-2, 5, 10, 14, 17]] },  // noite: lá menor
  { t: 43, a: [[0, 7, 12, 13, 19], [1, 8, 13, 17, 20], [0, 7, 12, 15, 18], [-2, 5, 10, 13, 17]] },   // tempestade: sol frígio
  { t: 52, a: [[0, 7, 12, 18, 19], [2, 9, 14, 18, 21], [-3, 4, 9, 16, 19], [-5, 7, 11, 14, 18]] },   // boreal: mi lídio
  { t: 50, a: [[0, 7, 12, 16, 19], [-3, 9, 12, 16, 19], [5, 9, 12, 16, 19], [-5, 7, 11, 14, 21]] },  // amanhecer: ré maior
  { t: 48, a: [[0, 7, 12, 16, 21], [5, 9, 12, 16, 19], [-3, 7, 12, 16, 19], [-5, 5, 11, 14, 17]] },  // mar aberto: dó maior
];
const hz = m => 440 * 2 ** ((m - 69) / 12);
const BPM = 96, S16 = 60 / BPM / 4;

function liga() {
  if (c) { if (c.state !== 'running') c.resume().catch(() => {}); return; }
  const AC = raiz.AudioContext || raiz.webkitAudioContext; if (!AC) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* sem controle de sessão */ }
  c = new AC({ latencyHint: 'interactive' }); c.resume().catch(() => {});
  const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.release.value = .2;
  saida = c.createGain(); saida.gain.value = ligaSom ? .9 : 0; saida.connect(comp).connect(c.destination);
  agua = c.createBiquadFilter(); agua.type = 'lowpass'; agua.frequency.value = 16000; agua.Q.value = .4; agua.connect(saida);
  musica = c.createGain(); musica.gain.value = ligaMus ? .8 : 0; musica.connect(agua);
  efeitos = c.createGain(); efeitos.gain.value = .9; efeitos.connect(agua);
  // sala: reverberação feita de ruído que se apaga
  const n = c.sampleRate * 2.6, ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
  const rev = c.createConvolver(); rev.buffer = ir; eco = c.createGain(); eco.gain.value = .5; eco.connect(rev).connect(agua);
  const m = c.sampleRate * 3; ruido = c.createBuffer(1, m, c.sampleRate); { const d = ruido.getChannelData(0); let b = 0; for (let i = 0; i < m; i++) { b = b * .97 + (Math.random() * 2 - 1) * .03; d[i] = b * 7; } }
  const faixa = (tipo, f, q) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = ruido; s.loop = true; fl.type = tipo; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl).connect(g).connect(saida); s.start(0, Math.random() * 2); return [fl, g]; };
  [, marG] = faixa('lowpass', 520, .3); [vento, ventoG] = faixa('bandpass', 900, .7);
  prox = c.currentTime + .1; clearInterval(relogio); relogio = setInterval(agenda, 45);
}
function voz(tipo, f, t, dur, vol, o = {}) {
  const os = c.createOscillator(), g = c.createGain(); os.type = tipo; os.frequency.setValueAtTime(f, t); if (o.ate) os.frequency.exponentialRampToValueAtTime(o.ate, t + (o.em || dur)); if (o.des) os.detune.value = o.des;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (o.atq || .005)); if (o.sus) g.gain.setValueAtTime(vol, t + dur * o.sus); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  let s = os; if (o.lp) { const f2 = c.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.setValueAtTime(o.lp, t); if (o.lp2) f2.frequency.linearRampToValueAtTime(o.lp2, t + dur * .5); os.connect(f2); s = f2; }
  s.connect(g); g.connect(o.para || musica); if (o.eco) { const e = c.createGain(); e.gain.value = o.eco; g.connect(e).connect(eco); }
  os.start(t); os.stop(t + dur + .05);
}
function sopro(t, dur, vol, f1, f2, q = .8, para = efeitos, tipo = 'bandpass') {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = ruido; f.type = tipo; f.Q.value = q; f.frequency.setValueAtTime(f1, t); f.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.02, dur * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g).connect(para); s.start(t, Math.random() * 2); s.stop(t + dur + .05);
}
const acorde = () => { const k = TOM[E.etapa]; return { t: k.t, a: k.a[(passo >> 5) % 4] }; };
function agenda() {
  if (!c || c.state !== 'running') return;
  if (prox < c.currentTime - .3) prox = c.currentTime + .05;
  while (prox < c.currentTime + .16) { toca(prox); prox += S16; passo = (passo + 1) % 128; }
}
function toca(t) {
  const { t: tom, a } = acorde(), p = passo % 32, i = E.forca, fe = E.febre;
  if (p === 0) for (const [k, n] of a.entries()) { const f = hz(tom + 12 + n), d = S16 * 36; for (const de of [-7, 7]) voz('sawtooth', f, t, d, .021 - k * .002, { atq: .9, sus: .6, lp: 380 + i * 500, lp2: 900 + i * 1700, des: de, eco: .5 }); }
  if (p % 16 === 0 || (p % 16 === 10 && i > .2) || (fe && p % 4 === 2)) voz('triangle', hz(tom - 12 + a[0]), t, S16 * 5, .24, { lp: 420, sus: .2 });
  // arpejo: a densidade acompanha a velocidade
  const pad = i > .6 || fe ? [1, 1, 1, 1] : i > .25 ? [1, 0, 1, 1] : [1, 0, 1, 0];
  if (pad[p % 4]) { const n = a[[0, 2, 4, 3, 1, 3, 2, 4][(p >> (fe ? 0 : 1)) % 8]] + (p % 16 > 11 ? 24 : 12), v = .042 + .03 * (p % 8 === 0) + i * .015; voz('triangle', hz(tom + 12 + n), t, .42, v, { eco: .55, atq: .004 }); voz('sine', hz(tom + 24 + n), t, .18, v * .35, { eco: .4 }); }
  if (i > .15 || fe) { if (p % 8 === 0) voz('sine', 118, t, .26, .42, { ate: 44, em: .11 }); if (p % 8 === 4 && (i > .4 || fe)) sopro(t, .13, .16, 1900, 1200, .7, musica); if (p % 2 === (fe ? 0 : 1) || i > .7) sopro(t, .035, .055, 7800, 8800, 1.2, musica, 'highpass'); }
  if (fe && p % 8 === 6) voz('square', hz(tom + 36 + a[(p >> 3) % 5]), t, .2, .018, { eco: .8, lp: 3000 });
}
let escada = 0, ultima = 0;
const F = {
  luz() { const t = c.currentTime; if (t - ultima > 1.1) escada = 0; ultima = t; const { t: tom, a } = acorde(), n = a[escada % 5] + 12 * Math.min(2, Math.floor(escada / 5)); escada++; voz('sine', hz(tom + 24 + n), t, .34, .13, { para: efeitos, eco: .5 }); voz('triangle', hz(tom + 36 + n), t, .12, .05, { para: efeitos, eco: .4 }); },
  anel() { const t = c.currentTime, { t: tom, a } = acorde(); a.forEach((n, i) => voz('sine', hz(tom + 24 + n), t + i * .045, .7, .11, { para: efeitos, eco: .9 })); sopro(t, .5, .18, 500, 4200); },
  canal() { const t = c.currentTime; [[880, .16], [1318, .1], [2217, .05]].forEach(([f, v]) => { voz('sine', f, t, 1.5, v, { para: efeitos, eco: .7 }); voz('sine', f * 1.003, t + .16, 1.6, v * .7, { para: efeitos, eco: .7 }); }); },
  perfeito() { const t = c.currentTime, { t: tom, a } = acorde(); voz('triangle', hz(tom + 24 + a[2]), t, .3, .14, { para: efeitos, eco: .6 }); voz('triangle', hz(tom + 31 + a[2]), t + .07, .45, .13, { para: efeitos, eco: .8 }); },
  salto() { const t = c.currentTime; sopro(t, .28, .3, 400, 2400); voz('sine', 180, t, .18, .14, { ate: 420, para: efeitos }); },
  asas() { sopro(c.currentTime, .22, .26, 1500, 500); },
  pouso(f) { const t = c.currentTime, v = Math.min(1, f / 26); sopro(t, .35 + v * .4, .16 + v * .5, 1800, 260, .4); voz('sine', 90, t, .3, .34 * v, { ate: 36, para: efeitos }); },
  medusa() { const t = c.currentTime; voz('sine', 160, t, .5, .35, { ate: 760, em: .22, para: efeitos, eco: .4 }); voz('triangle', 320, t + .03, .4, .1, { ate: 1500, em: .25, para: efeitos, eco: .5 }); },
  batida() { const t = c.currentTime; voz('square', 130, t, .4, .26, { ate: 38, lp: 700, para: efeitos }); sopro(t, .5, .8, 900, 120, .3); escada = 0; },
  quebra() { const t = c.currentTime; sopro(t, .5, .8, 2600, 200, .3); const { t: tom, a } = acorde(); for (let i = 0; i < 4; i++) voz('sine', hz(tom + 36 + a[i]), t + i * .03, .5, .08, { para: efeitos, eco: .8 }); },
  raspao() { sopro(c.currentTime, .22, .5, 3200, 900, 1.6); },
  mare() { const t = c.currentTime, { t: tom, a } = acorde(); sopro(t, 1.1, .6, 200, 6000, .5); a.forEach((n, i) => voz('sawtooth', hz(tom + 12 + n), t + i * .03, 1.5, .06, { lp: 600, lp2: 5000, para: efeitos, eco: .8 })); voz('sine', 50, t, 1, .5, { ate: 100, para: efeitos }); },
  vazante() { sopro(c.currentTime, .9, .35, 3500, 200, .5); },
  apaga() { const t = c.currentTime; voz('triangle', 420, t, 2, .2, { ate: 60, para: efeitos, eco: .8 }); },
  reacende() { F.anel(); },
  baleia() { const t = c.currentTime; [[92, 210, 0, 1.5], [210, 130, 1.2, 1.7], [140, 330, 2.3, 1.2]].forEach(([a, b, d, l]) => { voz('sine', a, t + d, l, .3, { ate: b, atq: .3, sus: .5, para: efeitos, eco: 1 }); voz('triangle', a * 2.01, t + d, l, .06, { ate: b * 2, atq: .3, sus: .5, para: efeitos, eco: 1 }); }); },
  porcima() { const t = c.currentTime; for (const f of [87, 110]) voz('sawtooth', f, t, 1.5, .13, { atq: .08, sus: .8, lp: 480, para: efeitos, eco: .7 }); F.anel(); },
  trovao() { const t = c.currentTime + .25 + Math.random() * .5; sopro(t, 2.8, 1.1, 420, 50, .3, efeitos, 'lowpass'); },
  botao() { voz('sine', 660, c.currentTime, .1, .1, { ate: 880, para: efeitos }); },
  premio() { const t = c.currentTime; [72, 76, 79, 84].forEach((n, i) => voz('triangle', hz(n), t + i * .08, .6, .13, { para: efeitos, eco: .7 })); },
};
raiz.Som = {
  liga, E,
  toca(n, v) { if (c && c.state === 'running' && ligaSom && F[n]) F[n](v); },
  ambiente(o) { if (!c) return; const t = c.currentTime; agua.frequency.setTargetAtTime(o.fundo > .3 ? 750 : 16000, t, .09); ventoG.gain.setTargetAtTime(o.ar ? Math.min(.34, o.v * .0042) : .02 + o.v * .0004, t, .14); vento.frequency.setTargetAtTime(500 + o.v * 14, t, .2); marG.gain.setTargetAtTime(o.ar ? .1 : .2 + o.v * .001, t, .12); E.forca = o.forca; E.febre = o.febre; E.etapa = o.etapa; },
  som(v) { ligaSom = v; if (c) saida.gain.setTargetAtTime(v ? .9 : 0, c.currentTime, .05); },
  musica(v) { ligaMus = v; if (c) musica.gain.setTargetAtTime(v ? .8 : 0, c.currentTime, .1); },
  dorme(v) { if (c) (v ? c.suspend() : c.resume()).catch(() => {}); },
};
})(self);
