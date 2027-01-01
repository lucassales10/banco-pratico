// Som de bordo, sintetizado (nada é baixado): geradores, azimutais, bow thruster, vento, toque na defensa e alarme.
export class Som {
  ligar() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    try {
      const A = this.ctx = new (self.AudioContext || self.webkitAudioContext)(), n = A.sampleRate * 2, buf = A.createBuffer(1, n, A.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.m = A.createGain(); this.m.gain.value = 0; this.m.connect(A.destination); this.buf = buf;
      const ruido = (tipo, f, q) => { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = buf; s.loop = true; b.type = tipo; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(this.m); s.start(); return { b, g }; };
      const tom = (tipo, f) => { const o = A.createOscillator(), g = A.createGain(); o.type = tipo; o.frequency.value = f; g.gain.value = 0; o.connect(g).connect(this.m); o.start(); return { o, g }; };
      this.ger = [tom('sawtooth', 48), tom('triangle', 96)]; this.casa = ruido('lowpass', 140, .5);
      this.az = { bb: [ruido('bandpass', 200, 1.1), tom('triangle', 60)], be: [ruido('bandpass', 200, 1.1), tom('triangle', 63)] };
      this.tun = ruido('bandpass', 260, .9); this.vento = ruido('bandpass', 520, .35);
    } catch { this.ctx = null; }
  }
  volume(v) { if (this.ctx) this.m.gain.setTargetAtTime(v, this.ctx.currentTime, .15); }
  quadro({ carga, bb, be, tunel, vento }) {
    if (!this.ctx) return; const t = this.ctx.currentTime, p = (a, v) => a.setTargetAtTime(v, t, .12);
    p(this.ger[0].g.gain, .018 + .03 * carga); p(this.ger[1].g.gain, .012 + .02 * carga); p(this.casa.g.gain, .05 + .05 * carga);
    for (const [k, r] of [['bb', bb], ['be', be]]) { const [n, o] = this.az[k]; p(n.b.frequency, 140 + 520 * r); p(n.g.gain, .3 * r * r); p(o.o.frequency, 38 + 150 * r); p(o.g.gain, .05 * r); }
    const a = Math.abs(tunel); p(this.tun.b.frequency, 180 + 300 * a); p(this.tun.g.gain, .42 * a * a); p(this.vento.g.gain, Math.min(.16, vento * vento / 5200)); p(this.vento.b.frequency, 380 + vento * 14);
  }
  toque(vel) {
    if (!this.ctx) return; const A = this.ctx, t = A.currentTime, s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = this.buf; b.type = 'lowpass'; b.frequency.value = 110 + 500 * Math.min(1, vel * 3);
    g.gain.setValueAtTime(Math.min(1, .25 + vel * 3.5), t); g.gain.exponentialRampToValueAtTime(.001, t + .9); s.connect(b).connect(g).connect(this.m); s.start(t, Math.random()); s.stop(t + 1);
  }
  alarme() {
    if (!this.ctx) return; const A = this.ctx, t = A.currentTime;
    for (let i = 0; i < 6; i++) { const o = A.createOscillator(), g = A.createGain(); o.type = 'square'; o.frequency.value = i % 2 ? 660 : 880; g.gain.setValueAtTime(.08, t + i * .28); g.gain.setValueAtTime(0, t + i * .28 + .2); o.connect(g).connect(this.m); o.start(t + i * .28); o.stop(t + i * .28 + .22); }
  }
}
