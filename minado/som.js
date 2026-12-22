/* Fundo Minado — som gerado na hora (Web Audio), sem arquivos. Só começa depois do primeiro toque. */
window.Som = (() => {
'use strict';
let ctx, saida, ruido, relogio = 0, prox = 0, nota = 0;
const liga = { som: true, musica: true };
function acorda() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ctx = new A(); saida = ctx.createDynamicsCompressor(); saida.connect(ctx.destination);
    ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
function tom(de, ate, dur, vol, tipo = 'triangle', atraso = 0) {
  const t = ctx.currentTime + atraso, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo; o.frequency.setValueAtTime(de, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, ate), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(saida); o.start(t); o.stop(t + dur + 0.02);
}
function sopro(freq, dur, vol) {
  const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = ruido; f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(60, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g).connect(saida); s.start(t); s.stop(t + dur);
}
const melodia = (ns, passo, vol = 0.16, tipo = 'triangle') => ns.forEach((n, i) => tom(n, n, passo * 1.7, vol, tipo, i * passo));
const EFEITO = {
  arma: () => tom(230, 120, 0.12, 0.25),
  explode: () => { sopro(1500, 0.55, 0.6); tom(130, 34, 0.45, 0.5, 'sine'); },
  item: () => melodia([523, 784, 1047], 0.06),
  chute: () => tom(160, 320, 0.1, 0.22, 'square'),
  escudo: () => { tom(900, 300, 0.25, 0.18); sopro(3000, 0.15, 0.2); },
  morre: () => melodia([440, 370, 311, 220], 0.12, 0.2),
  mata: () => tom(300, 900, 0.16, 0.16, 'square'),
  fere: () => tom(520, 140, 0.3, 0.2, 'sawtooth'),
  saida: () => melodia([392, 494], 0.09),
  abre: () => melodia([523, 659, 784, 1047], 0.09),
  rocha: () => sopro(420, 0.2, 0.4),
  aviso: () => melodia([660, 440, 660, 440], 0.16, 0.14, 'square'),
  passou: () => melodia([523, 659, 784, 659, 1047], 0.11, 0.2),
  toque: () => tom(420, 520, 0.05, 0.1)
};
function toca(nome) { if (ctx && ctx.state === 'running' && liga.som && EFEITO[nome]) EFEITO[nome](); }
// tema de fundo: baixo de dois compassos e uma linha que muda a cada volta
const BAIXO = [110, 0, 165, 110, 0, 131, 165, 0, 98, 0, 147, 98, 0, 123, 147, 0], LINHA = [440, 0, 523, 0, 659, 0, 523, 494, 0, 392, 0, 494, 587, 0, 494, 0], ALTA = [659, 0, 0, 587, 523, 0, 440, 0, 587, 0, 0, 494, 392, 0, 440, 494];
function compasso() {
  if (!ctx || ctx.state !== 'running' || !liga.musica) return;
  if (prox < ctx.currentTime) prox = ctx.currentTime + 0.05;
  while (prox < ctx.currentTime + 0.25) {
    const i = nota % 16, v = Math.floor(nota / 32) % 3, em = prox - ctx.currentTime;
    if (BAIXO[i]) tom(BAIXO[i], BAIXO[i], 0.2, 0.09, 'triangle', em);
    const m = v === 1 ? LINHA[i] : v === 2 ? ALTA[i] : 0; if (m) tom(m, m, 0.16, 0.035, 'square', em);
    prox += 0.165; nota++;
  }
}
const musica = on => { clearInterval(relogio); if (on) { nota = 0; relogio = setInterval(compasso, 90); } };
return { acorda, toca, musica, liga };
})();
