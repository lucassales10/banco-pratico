// Palheta — repertório. Melodias em domínio público (e uma original), em arranjo próprio.
//
// Escrita: "E4/2" = nota/duração em semicolcheias; a duração vale até ser trocada.
//   "-" pausa · "+" no fim = power chord (fundamental, quinta e oitava) · "|" só organiza a leitura.
// Cada parte: { g: guitarra solo, h: acordes (só a fundamental), bat, base, baixo, bpm, fim (bpm no fim da parte) }
//   oitava: sobe/desce a guitarra · dobra: repete cada nota longa em colcheias
(function (raiz) {
'use strict';

const ODE = {
  a: 'F#4/4 F#4 G4 A4 | A4 G4 F#4 E4 | D4 D4 E4 F#4 | F#4/6 E4/2 E4/8',
  a2: 'F#4/4 F#4 G4 A4 | A4 G4 F#4 E4 | D4 D4 E4 F#4 | E4/6 D4/2 D4/8',
  b: 'E4/4 E4 F#4 D4 | E4 F#4/2 G4 F#4/4 D4 | E4 F#4/2 G4 F#4/4 E4 | D4 E4 A3/8',
  ha: 'D/16 A/16 B/16 D/8 A/8', ha2: 'D/16 A/16 B/16 A/8 D/8', hb: 'A/8 D/8 A/8 D/8 A/8 F#/8 B/4 E/4 A/8',
};
const SINO = {
  v: 'D4/4 B4 A4 G4 | D4/12 D4/2 D4 | D4/4 B4 A4 G4 | E4/16 | E4/4 C5 B4 A4 | F#4/16 | D5/4 D5 C5 A4 | B4/16',
  hv: 'G/16 G/16 G/16 C/16 C/16 D/16 D/16 G/16',
  c: 'B4/4 B4 B4/8 | B4/4 B4 B4/8 | B4/4 D5 G4/6 A4/2 | B4/16 | C5/4 C5 C5/6 C5/2 | C5/4 B4 B4 B4/2 B4 | B4/4 A4 A4 B4 | A4/8 D5/8',
  hc: 'G/16 G/16 G/16 G/16 C/16 G/16 A/16 D/16',
  c2: 'B4/4 B4 B4/8 | B4/4 B4 B4/8 | B4/4 D5 G4/6 A4/2 | B4/16 | C5/4 C5 C5/6 C5/2 | C5/4 B4 B4 B4/2 B4 | D5/4 D5 C5 A4 | G4/16',
  hc2: 'G/16 G/16 G/16 G/16 C/16 G/16 D/16 G/16',
};
const CANON = {
  h: 'D/8 A/8 B/8 F#/8 G/8 D/8 G/8 A/8',
  i: 'D4/2 F#4 A4 F#4 C#4 E4 A4 E4 | B3 D4 F#4 D4 A3 C#4 F#4 C#4 | B3 D4 G4 D4 A3 D4 F#4 D4 | B3 D4 G4 D4 C#4 E4 A4 E4',
  v1: 'F#5/8 E5 | D5 C#5 | B4 A4 | B4 C#5',
  v2: 'D5/2 C#5 D5 D4 C#4 A4 E4 F#4 | D4 D5 C#5 B4 C#5 F#5 A5 B5 | G5 F#5 E5 G5 F#5 E5 D5 C#5 | B4 A4 G4 F#4 E4 G4 F#4 E4',
  v3: 'A5/2 F#5/1 G5 A5/2 F#5/1 G5 A5 A4 B4 C#5 D5 E5 F#5 G5 | F#5/2 D5/1 E5 F#5/2 F#4/1 G4 A4 B4 A4 G4 A4 F#4 G4 A4 | G4/2 B4/1 A4 G4/2 F#4/1 E4 F#4 E4 D4 E4 F#4 G4 A4 B4 | G4/2 B4/1 A4 B4/2 C#5/1 D5 A4 B4 C#5 D5 E5 F#5 G5 A5',
};
const MARE = {
  r: 'E2+/2 E2/1 E2 G2+/2 E2/1 E2 A2+/2 E2/1 E2 A#2+/2 A2+ | E2+/2 E2/1 E2 G2+/2 E2/1 E2 D3+/4 B2+',
  hr: 'E/16 E/8 D/4 B/4',
  v: 'B4/6 A4/2 G4/4 E4 | G4/2 A4 B4/4 D5 B4 | A4/6 G4/2 E4/4 D4 | E4/12 -/4', hv: 'E/16 G/16 A/16 E/16',
  v2: 'B4/6 A4/2 G4/4 E4 | G4/2 A4 B4/4 D5 B4 | A4/2 B4 D5 E5 G5/4 F#5 | E5/12 -/4', hv2: 'E/16 G/16 D/16 E/16',
  c: 'E5/4 D5/2 B4 D5/4 E5 | G5/6 F#5/2 D5/8 | E5/4 D5/2 B4 C5/4 B4 | A4/6 B4/2 B4/8', hc: 'E/16 G/8 D/8 C/16 A/8 B/8',
  s: 'E5/1 G5 E5 D5 B4 D5 B4 A4 G4 A4 B4 D5 E5 D5 E5 G5 | A5/2 G5/1 E5 G5/2 E5/1 D5 E5/2 D5/1 B4 A4 B4 A4 G4 | E4 G4 A4 B4 D5 B4 A4 G4 A4 B4 D5 E5 G5 E5 D5 B4 | B5/4 A5 G5/2 F#5 E5/4', hs: 'E/16 G/16 A/16 C/8 D/8',
};
const ELISE = {
  a: 'E5/1 D#5 E5 B4 D5 C5 A4/2 -/1 C4 E4 A4 | B4/2 -/1 E4 G#4 B4 C5/2 -/1 E4 E5 D#5 | E5 D#5 E5 B4 D5 C5 A4/2 -/1 C4 E4 A4 | B4/2 -/1 E4 C5 B4 A4/4 E5/1 D#5',
  a2: 'E5/1 D#5 E5 B4 D5 C5 A4/2 -/1 C4 E4 A4 | B4/2 -/1 E4 G#4 B4 C5/2 -/1 E4 E5 D#5 | E5 D#5 E5 B4 D5 C5 A4/2 -/1 C4 E4 A4 | B4/2 -/1 E4 C5 B4 A4/2 -/1 B4 C5 D5',
  a3: 'E5/1 D#5 E5 B4 D5 C5 A4/2 -/1 C4 E4 A4 | B4/2 -/1 E4 G#4 B4 C5/2 -/1 E4 E5 D#5 | E5 D#5 E5 B4 D5 C5 A4/2 -/1 C4 E4 A4 | B4/2 -/1 E4 C5 B4 A4/6',
  ha: 'E/6 A/6 E/6 A/6 E/6 A/6 E/6 A/6',
  b: 'E5/3 G4/1 F5 E5 D5/3 F4/1 E5 D5 | C5/3 E4/1 D5 C5 B4/2 E4/1 E5 E4 E5 | E4/2 E5 E6 E5/1 D#5 E5 D#5 E5 D#5', hb: 'C/6 G/6 A/6 E/6 E/12',
  r: 'A2+/2 A2/1 A2 C3+/2 A2/1 A2 D3+/2 C3+ | A2+/2 A2/1 A2 C3+/2 E3+ D#3+ D3+', hr: 'A/24',
  p: 'E3+/6 -/4 E5/1 D#5', hp: 'E/12',
};
const GRUTA = {
  p: 'B3/2 C#4 D4 E4 F#4 D4 F#4/4 | F4/2 C#4 F4/4 E4/2 C4 E4/4 | B3/2 C#4 D4 E4 F#4 D4 F#4 B4 | A4 F#4 D4 F#4 A4/8', hp: 'B/16 C#/8 C/8 B/16 D/16',
  q: 'F#4/2 G#4 A#4 B4 C#5 A#4 C#5/4 | D5/2 A#4 D5/4 C#5/2 A#4 C#5/4 | F#4/2 G#4 A#4 B4 C#5 A#4 C#5/4 | D5/2 A#4 D5/4 C#5/8', hq: 'F#/16 A#/8 F#/8 F#/16 A#/8 F#/8',
};

// Dó frígio dominante (C C# E F G G# A#), afinação grave e trocas bruscas de andamento.
const MERCADO = {
  r: 'C2+/3 C2/1 F2+/2 E2+ C2/1 C2 C#2+/2 C2+ -/2 | C2+/3 C2/1 G#2+/2 G2+ C2/1 C2 E2+/2 C#2+/4', hr: 'C/32',
  v: 'G4/2 G#4/1 G4 F4/2 E4 F4 E4/1 C#4 C4/4 | E4/2 F4/1 G4 G#4/4 G4/2 F4/1 E4 F4/4 | A#4/2 G#4/1 G4 G#4/2 G4 F4 G4/1 F4 E4/4 | F4/2 E4/1 C#4 E4/2 C#4 C4/8', hv: 'C/16 C/8 F/8 C#/8 C/8 C#/8 C/8',
  p: 'C2+/2 C2 C2 C#2+ C2 C2 E2+ C#2+ | C2+/2 C2 C2 G2+ F2+ E2+ C#2+/4 | C2+/2 C2 C2 C#2+ C2 C2 E2+ C#2+ | G2+/4 F2+ E2+ C#2+', hp: 'C/64',
  c: 'C5/6 A#4/2 G#4/8 | G4/4 G#4 A#4/8 | C#5/6 C5/2 A#4/4 G#4 | G4/6 F4/2 E4/8', hc: 'F/16 D#/16 C#/8 A#/8 C/16',
};

const MUSICAS = [
  { id: 'sino', nome: 'Bate o Sino', autor: 'James Pierpont, 1857', nivel: 1, compasso: 16, bpm: 160, partes: [
    { g: 'G2+/4 G2/2 G2 D3+/4 C3+ | G2+/4 G2/2 G2 D3+/8', h: 'G/16 G/8 D/8', bat: 'rock', base: 'nada', baixo: 'riff' },
    { g: SINO.v, h: SINO.hv, bat: 'rock', base: 'abafa' },
    { g: SINO.c, h: SINO.hc, bat: 'punk', base: 'punk' },
    { g: SINO.c2, h: SINO.hc2, bat: 'punk', base: 'punk' },
    { g: SINO.v, h: SINO.hv, bat: 'rock', base: 'abafa', dobra: true },
    { g: SINO.c, h: SINO.hc, bat: 'punk', base: 'punk', dobra: true },
    { g: SINO.c2, h: SINO.hc2, bat: 'punk', base: 'punk', dobra: true },
    { g: 'G2+/4 D3+ G3+/8 | G2+/16', h: 'G/32', bat: 'fim', base: 'sustenta', baixo: 'longa' } ] },
  { id: 'ode', nome: 'Ode à Alegria', autor: 'Beethoven, 1824', nivel: 1, compasso: 16, bpm: 126, partes: [
    { g: 'D3+/6 D3+/2 A2+/4 B2+ | G2+/6 G2+/2 A2+/8', h: 'D/8 A/4 B/4 G/8 A/8', bat: 'rock', base: 'nada', baixo: 'riff' },
    { g: ODE.a, h: ODE.ha, bat: 'leve', base: 'sustenta', baixo: 'longa' },
    { g: ODE.a2, h: ODE.ha2, bat: 'rock', base: 'sustenta' },
    { g: ODE.b, h: ODE.hb, bat: 'rock', base: 'abafa' },
    { g: ODE.a2, h: ODE.ha2, bat: 'rock', base: 'punk' },
    { g: 'D3+/6 D3+/2 A2+/4 B2+ | G2+/6 G2+/2 A2+/8', h: 'D/8 A/4 B/4 G/8 A/8', bat: 'rock', base: 'nada', baixo: 'riff', fim: 156 },
    { g: ODE.a, h: ODE.ha, bat: 'punk', base: 'punk', dobra: true, oitava: 1, bpm: 156 },
    { g: ODE.a2, h: ODE.ha2, bat: 'punk', base: 'punk', dobra: true, oitava: 1, bpm: 156 },
    { g: ODE.b, h: ODE.hb, bat: 'punk', base: 'abafa', oitava: 1, bpm: 156 },
    { g: ODE.a2, h: ODE.ha2, bat: 'punk', base: 'punk', dobra: true, oitava: 1, bpm: 156 },
    { g: 'D3+/4 A2+ D3+/8 | D3+/16', h: 'D/32', bat: 'fim', base: 'sustenta', baixo: 'longa', bpm: 150, fim: 120 } ] },
  { id: 'canon', nome: 'Cânone em Ré', autor: 'Pachelbel, c. 1690', nivel: 2, compasso: 16, bpm: 100, partes: [
    { g: CANON.i, h: CANON.h, bat: 'nada', base: 'nada', baixo: 'longa' },
    { g: CANON.v1, h: CANON.h, bat: 'leve', base: 'sustenta', baixo: 'longa' },
    { g: CANON.v2, h: CANON.h, bat: 'rock', base: 'sustenta' },
    { g: CANON.v3, h: CANON.h, bat: 'rock', base: 'abafa' },
    { g: CANON.v1, h: CANON.h, bat: 'punk', base: 'punk', dobra: true },
    { g: CANON.v2, h: CANON.h, bat: 'rock', base: 'abafa' },
    { g: CANON.v3, h: CANON.h, bat: 'punk', base: 'punk' },
    { g: 'D4+/16', h: 'D/16', bat: 'fim', base: 'sustenta', baixo: 'longa', fim: 80 } ] },
  { id: 'mare', nome: 'Maré de Ferro', autor: 'Original do jogo', nivel: 3, compasso: 16, bpm: 138, partes: [
    { g: MARE.r, h: MARE.hr, bat: 'leve', base: 'nada', baixo: 'riff' },
    { g: MARE.r, h: MARE.hr, bat: 'rock', base: 'nada', baixo: 'riff' },
    { g: MARE.v, h: MARE.hv, bat: 'rock', base: 'abafa' },
    { g: MARE.v2, h: MARE.hv2, bat: 'rock', base: 'abafa' },
    { g: MARE.c, h: MARE.hc, bat: 'punk', base: 'punk' },
    { g: MARE.r, h: MARE.hr, bat: 'metal', base: 'nada', baixo: 'riff' },
    { g: MARE.v2, h: MARE.hv2, bat: 'rock', base: 'galope' },
    { g: MARE.c, h: MARE.hc, bat: 'punk', base: 'punk' },
    { g: MARE.s, h: MARE.hs, bat: 'metal', base: 'galope' },
    { g: MARE.s, h: MARE.hs, bat: 'metal', base: 'punk' },
    { g: MARE.c, h: MARE.hc, bat: 'punk', base: 'punk' },
    { g: MARE.r, h: MARE.hr, bat: 'metal', base: 'nada', baixo: 'riff' },
    { g: 'E2+/16', h: 'E/16', bat: 'fim', base: 'sustenta', baixo: 'longa' } ] },
  { id: 'elise', nome: 'Für Elise', autor: 'Beethoven, 1810', nivel: 4, compasso: 12, bpm: 90, partes: [
    { g: ELISE.r, h: ELISE.hr, bat: 'seis', base: 'nada', baixo: 'riff' },
    { g: ELISE.p, h: ELISE.hp, bat: 'nada', base: 'sustenta', baixo: 'longa' },
    { g: ELISE.a, h: ELISE.ha, bat: 'seisleve', base: 'nada', baixo: 'longa' },
    { g: ELISE.a2, h: ELISE.ha, bat: 'seis', base: 'sustenta', baixo: 'longa' },
    { g: ELISE.b, h: ELISE.hb, bat: 'seis', base: 'sustenta' },
    { g: ELISE.a3, h: ELISE.ha, bat: 'seis', base: 'abafa' },
    { g: ELISE.r, h: ELISE.hr, bat: 'seismetal', base: 'nada', baixo: 'riff' },
    { g: ELISE.r, h: ELISE.hr, bat: 'seismetal', base: 'nada', baixo: 'riff' },
    { g: ELISE.p, h: ELISE.hp, bat: 'nada', base: 'sustenta', baixo: 'longa' },
    { g: ELISE.a2, h: ELISE.ha, bat: 'seismetal', base: 'abafa' },
    { g: ELISE.b, h: ELISE.hb, bat: 'seismetal', base: 'punk' },
    { g: ELISE.a3, h: ELISE.ha, bat: 'seismetal', base: 'punk' },
    { g: 'A2+/2 C3+ E3+ A3+/6 | A2+/12', h: 'A/24', bat: 'fim', base: 'sustenta', baixo: 'longa' } ] },
  { id: 'mercado', nome: 'Mercado em Chamas', autor: 'Original do jogo', nivel: 5, compasso: 16, bpm: 108, piso: 36, partes: [
    { g: MERCADO.r, h: MERCADO.hr, bat: 'leve', base: 'nada', baixo: 'riff' },
    { g: MERCADO.r, h: MERCADO.hr, bat: 'rock', base: 'nada', baixo: 'riff' },
    { g: MERCADO.v, h: MERCADO.hv, bat: 'leve', base: 'nada', baixo: 'longa' },
    { g: MERCADO.r, h: MERCADO.hr, bat: 'rock', base: 'nada', baixo: 'riff' },
    { g: MERCADO.p, h: MERCADO.hp, bat: 'punk', base: 'nada', baixo: 'riff', bpm: 196 },
    { g: MERCADO.v, h: MERCADO.hv, bat: 'rock', base: 'abafa', oitava: 1 },
    { g: MERCADO.c, h: MERCADO.hc, bat: 'rock', base: 'sustenta', bpm: 98 },
    { g: MERCADO.r, h: MERCADO.hr, bat: 'metal', base: 'nada', baixo: 'riff' },
    { g: MERCADO.p, h: MERCADO.hp, bat: 'metal', base: 'nada', baixo: 'riff', bpm: 196 },
    { g: MERCADO.v, h: MERCADO.hv, bat: 'metal', base: 'galope', oitava: 1, bpm: 116 },
    { g: MERCADO.c, h: MERCADO.hc, bat: 'rock', base: 'sustenta', bpm: 98 },
    { g: MERCADO.c, h: MERCADO.hc, bat: 'punk', base: 'punk', dobra: true, bpm: 104 },
    { g: MERCADO.p, h: MERCADO.hp, bat: 'metal', base: 'nada', baixo: 'riff', bpm: 200 },
    { g: 'C2+/16', h: 'C/16', bat: 'fim', base: 'sustenta', baixo: 'longa', bpm: 108 } ] },
  { id: 'gruta', nome: 'Na Gruta do Rei da Montanha', autor: 'Grieg, 1875', nivel: 5, compasso: 16, bpm: 104, partes: [
    { g: GRUTA.p, h: GRUTA.hp, bat: 'nada', base: 'nada', baixo: 'longa', oitava: -1 },
    { g: GRUTA.p, h: GRUTA.hp, bat: 'leve', base: 'nada', oitava: -1, fim: 112 },
    { g: GRUTA.q, h: GRUTA.hq, bat: 'leve', base: 'sustenta', oitava: -1, bpm: 112, fim: 120 },
    { g: GRUTA.p, h: GRUTA.hp, bat: 'rock', base: 'abafa', bpm: 120, fim: 130 },
    { g: GRUTA.q, h: GRUTA.hq, bat: 'rock', base: 'abafa', bpm: 130, fim: 140 },
    { g: GRUTA.p, h: GRUTA.hp, bat: 'rock', base: 'galope', bpm: 140, fim: 150 },
    { g: GRUTA.q, h: GRUTA.hq, bat: 'punk', base: 'galope', bpm: 150, fim: 160 },
    { g: GRUTA.p, h: GRUTA.hp, bat: 'punk', base: 'punk', oitava: 1, bpm: 160, fim: 172 },
    { g: GRUTA.q, h: GRUTA.hq, bat: 'metal', base: 'punk', oitava: 1, bpm: 172, fim: 182 },
    { g: GRUTA.p, h: GRUTA.hp, bat: 'metal', base: 'punk', oitava: 1, bpm: 182, fim: 192 },
    { g: 'B2+/2 -/6 B2+/2 -/6 | B2+/2 -/6 B2+/2 -/2 B2+/2 B2+ | B2+/16', h: 'B/48', bat: 'fim', base: 'nada', baixo: 'riff', bpm: 192, fim: 170 } ] },
];

const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function midi(nome) {
  const m = /^([A-G])(#?)(\d)$/.exec(nome);
  if (!m) throw new Error('Nota inválida: ' + nome);
  return 12 * (+m[3] + 1) + SEMI[m[1]] + (m[2] ? 1 : 0);
}
/** Lê uma linha da escrita acima. Devolve [{ passo, dur, nome, acorde }] e o total de passos. */
function lerLinha(txt) {
  const itens = []; let passo = 0, dur = 4;
  for (const tok of txt.split(/\s+/)) {
    if (!tok || tok === '|') continue;
    const [corpo, d] = tok.split('/');
    if (d) dur = +d;
    if (!(dur > 0)) throw new Error('Duração inválida: ' + tok);
    if (corpo !== '-') itens.push({ passo, dur, nome: corpo.replace('+', ''), acorde: corpo.endsWith('+') });
    passo += dur;
  }
  return { itens, passos: passo };
}
/** Transforma a partitura em tempos: notas da guitarra, partes, tempos (pulsos) e função tempo(passo). */
function montar(m) {
  const INICIO = 2.4; // silêncio antes da primeira nota, para o jogador se preparar
  const t = [INICIO], partes = [], notas = [];
  let base = 0;
  for (const p of m.partes) {
    const g = lerLinha(p.g), h = lerLinha(p.h);
    const b0 = p.bpm || m.bpm, b1 = p.fim || b0;
    for (let i = 0; i < g.passos; i++) t.push(t[t.length - 1] + 15 / (b0 + (b1 - b0) * i / g.passos));
    partes.push({ ...p, base0: base, passos: g.passos, acordes: h.itens, passosH: h.passos });
    for (const n of g.itens) {
      const vezes = p.dobra && n.dur >= 4 ? n.dur >> 1 : 1, dur = n.dur / vezes;
      for (let k = 0; k < vezes; k++) {
        const passo = n.passo + k * dur, abs = base + passo;
        notas.push({ passo: abs, noCompasso: passo % m.compasso, dp: dur, midi: midi(n.nome) + 12 * (p.oitava || 0), acorde: n.acorde });
      }
    }
    base += g.passos;
  }
  const forte = m.compasso === 12 ? [6, 3, 2] : [8, 4, 2];
  for (const n of notas) {
    n.t = t[n.passo]; n.dur = t[n.passo + n.dp] - n.t;
    n.forca = (n.noCompasso === 0 ? 5 : n.noCompasso % forte[0] === 0 ? 4 : n.noCompasso % forte[1] === 0 ? 3 : n.noCompasso % forte[2] === 0 ? 2 : 1) + Math.min(n.dur, 1) * .5;
    n.altura = n.midi;
  }
  const pulsos = [], passoPulso = m.compasso === 12 ? 6 : 4;
  for (let s = 0; s < base; s += passoPulso) pulsos.push({ t: t[s], forte: s % m.compasso === 0 });
  return { notas, partes, pulsos, tempo: t, fim: t[base], duracao: t[base] + 1.2 };
}

const api = { MUSICAS, midi, lerLinha, montar };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Repertorio = api;
})(typeof self !== 'undefined' ? self : this);
