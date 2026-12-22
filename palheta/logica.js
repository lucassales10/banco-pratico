// Palheta — regras do jogo, sem tela: mapa de notas, julgamento, pontuação e leitura de músicas do aparelho.
(function (raiz) {
'use strict';

// espaco: menor intervalo entre notas (s) · janela: tolerância do toque (s) · erro: quanto a plateia esfria
const NIVEIS = {
  facil: { nome: 'Fácil', pistas: 3, espaco: .45, janela: .16, ganho: .03, erro: .03, vazio: false, dupla: 99 },
  medio: { nome: 'Médio', pistas: 4, espaco: .29, janela: .14, ganho: .022, erro: .035, vazio: false, dupla: 5 },
  dificil: { nome: 'Difícil', pistas: 5, espaco: .19, janela: .12, ganho: .018, erro: .04, vazio: true, dupla: 4 },
  expert: { nome: 'Expert', pistas: 5, espaco: .125, janela: .105, ganho: .015, erro: .045, vazio: true, dupla: 3 },
};
const PONTOS = { perfeito: 100, bom: 75, quase: 50 };

/** Mapa jogável a partir de notas { t, dur, altura, forca, acorde }. */
function mapear(notas, nivel) {
  const d = NIVEIS[nivel], N = d.pistas;
  // fica com as notas mais fortes, respeitando o intervalo mínimo
  const aceitas = [];
  const livre = t => { let a = 0, b = aceitas.length; while (a < b) { const m = (a + b) >> 1; if (aceitas[m].t < t) a = m + 1; else b = m; } return a; };
  for (const n of [...notas].sort((a, b) => b.forca - a.forca || a.t - b.t)) {
    const i = livre(n.t), e = d.espaco - .004;
    if ((i > 0 && n.t - aceitas[i - 1].t < e) || (i < aceitas.length && aceitas[i].t - n.t < e)) continue;
    aceitas.splice(i, 0, n);
  }
  const mapa = [], recentes = new Map();
  let pista = N >> 1, antes = null, ultimaDupla = -9;
  aceitas.forEach((n, i) => {
    if (antes) {
      const dif = n.altura - antes.altura, sinal = Math.sign(dif), lembrada = recentes.get(Math.round(n.altura));
      // mesma nota, mesma pista; se ela apareceu há pouco, volta para onde estava
      if (sinal) {
        if (lembrada && i - lembrada.i <= 8 && lembrada.pista !== pista && Math.sign(lembrada.pista - pista) === sinal) pista = lembrada.pista;
        else {
          let nova = pista + sinal * (Math.abs(dif) > 6 ? 2 : 1);
          if (nova < 0 || nova >= N) nova = pista + sinal;
          if (nova < 0) nova = Math.min(N - 1, pista + 2);        // passou da borda: recomeça a escada
          if (nova >= N) nova = Math.max(0, pista - 2);
          pista = nova;
        }
      }
    }
    recentes.set(Math.round(n.altura), { pista, i });
    const prox = aceitas[i + 1], espacoLivre = (prox ? prox.t : Infinity) - n.t;
    let seg = n.dur >= .5 ? Math.min(n.dur - .12, espacoLivre - .16) : 0;
    if (seg < .3) seg = 0;
    mapa.push({ t: n.t, seg, pista });
    if ((n.acorde ? n.forca + 1 : n.forca) >= d.dupla && n.dur >= .24 && espacoLivre >= .24 && n.t - ultimaDupla >= 1) {
      mapa.push({ t: n.t, seg, pista: pista + 2 < N ? pista + 2 : pista - 2 });
      ultimaDupla = n.t;
    }
    antes = n;
  });
  // frases de energia: a cada ~11 s, um trecho de 3 s vale carga
  let frase = -1, abre = (mapa[0] ? mapa[0].t : 0) + 5;
  const fim = mapa.length ? mapa[mapa.length - 1].t : 0;
  while (abre < fim) {
    const g = mapa.filter(n => n.t >= abre && n.t < abre + 3);
    if (g.length >= 3) { frase++; for (const n of g) n.frase = frase; }
    abre += 11;
  }
  mapa.forEach((n, i) => { n.i = i; n.estado = 0; });
  return mapa;
}

/** Uma partida. Os tempos são em segundos da música. Os acontecimentos saem em `eventos`. */
class Partida {
  constructor(mapa, nivel, semFalhar) {
    this.mapa = mapa; this.d = NIVEIS[nivel]; this.semFalhar = !!semFalhar;
    this.pistas = Array.from({ length: this.d.pistas }, (_, p) => mapa.filter(n => n.pista === p));
    this.prox = this.pistas.map(() => 0);
    this.segurando = this.pistas.map(() => null);
    this.pontos = 0; this.seq = 0; this.maiorSeq = 0; this.plateia = .6; this.energia = 0; this.ligada = false;
    this.cont = { perfeito: 0, bom: 0, quase: 0, errou: 0 };
    this.frases = {}; for (const n of mapa) if (n.frase !== undefined) { const f = this.frases[n.frase] ||= { falta: 0, ok: true }; f.falta++; }
    this.eventos = []; this.agora = -99; this.acabou = false;
  }
  get mult() { return Math.min(4, 1 + Math.floor(this.seq / 10)) * (this.ligada ? 2 : 1); }
  get precisao() { const c = this.cont, n = this.mapa.length; return n ? (c.perfeito * 100 + c.bom * 75 + c.quase * 50) / n : 0; }
  get estrelas() { const p = this.precisao; return p >= 95 ? 5 : p >= 85 ? 4 : p >= 70 ? 3 : p >= 50 ? 2 : 1; }
  tocar(pista, t) {
    if (this.acabou) return null;
    const l = this.pistas[pista];
    let i = this.prox[pista];
    while (i < l.length && l[i].estado) i++;
    const n = l[i];
    if (!n || Math.abs(n.t - t) > this.d.janela) {
      if (this.d.vazio) { this.seq = 0; this.esfria(this.d.erro / 2); }
      this.eventos.push({ tipo: 'vazio', pista, pune: this.d.vazio });
      return null;
    }
    const e = Math.abs(n.t - t), j = this.d.janela, nota = e <= j * .4 ? 'perfeito' : e <= j * .7 ? 'bom' : 'quase';
    n.estado = 1; this.prox[pista] = i + 1;
    this.cont[nota]++; this.seq++; this.maiorSeq = Math.max(this.maiorSeq, this.seq);
    this.pontos += PONTOS[nota] * this.mult;
    this.plateia = Math.min(1, this.plateia + this.d.ganho * (this.ligada ? 2 : 1));
    if (n.seg) { this.segurando[pista] = n; n.ate = Math.max(t, n.t); }
    this.eventos.push({ tipo: 'acerto', pista, nota, n, cedo: t < n.t });
    if (n.frase !== undefined) {
      const f = this.frases[n.frase];
      if (--f.falta === 0 && f.ok) { this.energia = Math.min(1, this.energia + .25); this.eventos.push({ tipo: 'carga' }); }
    }
    return nota;
  }
  soltar(pista, t) {
    const n = this.segurando[pista];
    if (!n) return;
    this.segura(n, t); this.segurando[pista] = null;
    if (t < n.t + n.seg - .12) { n.solta = true; this.eventos.push({ tipo: 'soltou', pista }); }
  }
  segura(n, t) { const ate = Math.min(t, n.t + n.seg); if (ate > n.ate) { this.pontos += (ate - n.ate) * 120 * this.mult; n.ate = ate; } }
  ligar() { if (this.ligada || this.energia < .5 || this.acabou) return false; this.ligada = true; this.eventos.push({ tipo: 'ligou' }); return true; }
  esfria(q) { this.plateia = Math.max(this.semFalhar ? .04 : 0, this.plateia - q); }
  avancar(t) {
    if (this.acabou) return;
    const dt = this.agora < -90 ? 0 : Math.max(0, t - this.agora); this.agora = t;
    if (this.ligada) { this.energia -= dt / 16; if (this.energia <= 0) { this.energia = 0; this.ligada = false; this.eventos.push({ tipo: 'desligou' }); } }
    this.segurando.forEach((n, p) => { if (n) { this.segura(n, t); if (t >= n.t + n.seg) { this.segurando[p] = null; this.eventos.push({ tipo: 'completou', pista: p }); } } });
    this.pistas.forEach((l, p) => {
      while (this.prox[p] < l.length && (l[this.prox[p]].estado || l[this.prox[p]].t < t - this.d.janela)) {
        const n = l[this.prox[p]++];
        if (n.estado) continue;
        n.estado = 2; this.cont.errou++; this.seq = 0; this.esfria(this.d.erro);
        if (n.frase !== undefined) { this.frases[n.frase].ok = false; this.frases[n.frase].falta--; }
        this.eventos.push({ tipo: 'errou', pista: p, n });
      }
    });
    if (this.plateia <= 0) { this.acabou = true; this.eventos.push({ tipo: 'vaia' }); }
  }
}

// ---------- músicas do aparelho ----------
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let x = re[i]; re[i] = re[j]; re[j] = x; x = im[i]; im[i] = im[j]; im[j] = x; } }
  for (let l = 2; l <= n; l <<= 1) {
    const a = -2 * Math.PI / l, wr = Math.cos(a), wi = Math.sin(a), m = l >> 1;
    for (let i = 0; i < n; i += l) {
      let cr = 1, ci = 0;
      for (let k = 0; k < m; k++) {
        const p = i + k, q = p + m, tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr;
        re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
        const x = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = x;
      }
    }
  }
}
/** Acha os ataques (batidas e notas) de uma gravação. canais: Float32Array[]; gerador com andamento. */
function* analisar(canais, sr) {
  const fator = Math.max(1, Math.round(sr / 22050)), r = sr / fator, n = Math.floor(canais[0].length / fator);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (const c of canais) for (let k = 0; k < fator; k++) s += c[i * fator + k]; x[i] = s / (fator * canais.length); }
  let pico = 0; for (let i = 0; i < n; i++) pico = Math.max(pico, Math.abs(x[i]));
  if (pico < .001) return { notas: [], pulsos: [], fim: n / r };
  for (let i = 0; i < n; i++) x[i] /= pico;
  yield .1;
  const W = 1024, H = 256, Q = Math.max(0, Math.floor((n - W) / H)), janela = new Float32Array(W);
  for (let i = 0; i < W; i++) janela[i] = .5 - .5 * Math.cos(2 * Math.PI * i / W);
  const fluxo = new Float32Array(Q), centro = new Float32Array(Q), vol = new Float32Array(Q);
  const re = new Float32Array(W), im = new Float32Array(W), K = Math.min(W / 2, Math.floor(8000 / r * W));
  let ant = new Float32Array(K), cur = new Float32Array(K);
  for (let q = 0; q < Q; q++) {
    let e = 0;
    for (let i = 0; i < W; i++) { const v = x[q * H + i]; re[i] = v * janela[i]; im[i] = 0; e += v * v; }
    fft(re, im);
    let f = 0, c = 0;
    for (let k = 2; k < K; k++) {
      cur[k] = Math.log(1 + 8 * Math.hypot(re[k], im[k]));
      const d = cur[k] - ant[k];
      if (q && d > 0) { f += d; c += d * Math.log2(k); }
    }
    fluxo[q] = f; centro[q] = f ? c / f : 0; vol[q] = Math.sqrt(e / W);
    [ant, cur] = [cur, ant];
    if (q % 400 === 0) yield .1 + .85 * q / Q;
  }
  const notas = [], V = 26;
  let geral = 0; for (const f of fluxo) geral += f; geral /= Q || 1;
  for (let q = 2; q < Q - 2; q++) {
    let max = true; for (let k = Math.max(0, q - 5); k <= Math.min(Q - 1, q + 5); k++) if (fluxo[k] > fluxo[q]) { max = false; break; }
    if (!max) continue;
    let m = 0, c = 0; for (let k = Math.max(0, q - V); k <= Math.min(Q - 1, q + V); k++) { m += fluxo[k]; c++; } m /= c;
    if (fluxo[q] < m * 1.45 + geral * .25) continue;
    let fimNota = q + 1; while (fimNota < Q && vol[fimNota] > vol[Math.min(Q - 1, q + 3)] * .45 && fimNota - q < 2.5 * r / H) fimNota++;
    // o fluxo tem o pico quando o ataque entra na parte sensível da janela, perto de 3/4 dela
    notas.push({ t: (q * H + W * .72) / r, dur: 0, sus: (fimNota - q) * H / r, forca: (fluxo[q] - m) / geral, altura: centro[q] * 12, acorde: false });
  }
  // andamento por autocorrelação, só para desenhar os trastes no pulso
  let melhor = 0, atraso = 0; const s = r / H;
  for (let l = Math.floor(s * 60 / 180); l <= s * 60 / 75; l++) { let a = 0; for (let q = l; q < Q; q++) a += fluxo[q] * fluxo[q - l]; a /= Q - l; a *= 1 - .25 * Math.abs(Math.log2(60 * s / l / 120)); if (a > melhor) { melhor = a; atraso = l; } }
  const pulsos = [];
  if (atraso) {
    let fase = 0, mf = -1; for (let f = 0; f < atraso; f++) { let a = 0; for (let q = f; q < Q; q += atraso) a += fluxo[q]; if (a > mf) { mf = a; fase = f; } }
    for (let q = fase, i = 0; q < Q; q += atraso, i++) pulsos.push({ t: (q * H + W * .72) / r, forte: i % 4 === 0 });
  }
  for (let i = 0; i < notas.length; i++) { const l = (notas[i + 1] ? notas[i + 1].t : n / r) - notas[i].t; notas[i].dur = Math.min(l, notas[i].sus); }
  // força na mesma escala do repertório (0 a 5,5), pela posição na lista das mais fortes
  [...notas].sort((a, b) => a.forca - b.forca).forEach((o, i, a) => { o.pos = i / a.length; });
  for (const o of notas) { o.forca = o.pos * 5.5; delete o.pos; delete o.sus; }
  yield 1;
  return { notas: notas.filter(o => o.t > .8), pulsos, fim: n / r };
}

const mediana = a => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length ? (b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2) : 0; };

const api = { NIVEIS, mapear, Partida, analisar, mediana };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Logica = api;
})(typeof self !== 'undefined' ? self : this);
