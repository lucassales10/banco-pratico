// Planta do slip: gira com o navio para bater com os comandos. Mostra folgas, posição prevista e empuxo real.
import { CONTORNO, POS, MEIA_LOA, SUPER } from './navio.js';
import { empuxos } from './fisica.js';
import { posFinal, OCUPADOS } from './cenario.js';
export const CORES = {
  dia: { agua: '#c9dcdc', terra: '#e9e2d2', pier: '#a9a397', linha: '#5a5850', navio: '#b4232c', casa: '#fff', tinta: '#14222b', prev: '#14222b', alvo: '#0b6b4f', coberto: '#28536b', forca: '#c25400', papel: '#fffdf8' },
  noite: { agua: '#0b1719', terra: '#1f1d18', pier: '#3b3831', linha: '#7a766a', navio: '#b8433f', casa: '#d8cfc4', tinta: '#e8ded0', prev: '#e8ded0', alvo: '#4fbf95', coberto: '#5d92ad', forca: '#ff9a4a', papel: '#14181a' },
};
const casco = (g, k) => { g.beginPath(); CONTORNO.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](y * k, -x * k)); g.closePath(); };
// tam = [largura, altura] quando o canvas não está na página (tela do console 3D); semFolgas tira as ajudas de instrutor
export function desenharPlanta(cv, { s, cen, m, previsao = [], frente = 'popa', modo = 'dia', rastro, fixa, mini, tam, semFolgas }) {
  const d = tam ? cv.width / tam[0] : Math.min(devicePixelRatio || 1, 2), w = tam ? tam[0] : cv.clientWidth, h = tam ? tam[1] : cv.clientHeight; if (!w || !h) return; if (!tam && (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d))) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  const g = cv.getContext('2d'), C = CORES[modo]; g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = C.agua; g.fillRect(0, 0, w, h);
  let k, cx, cy, rot;
  if (fixa) { const alt = cen.L + 150, larg = 260; k = Math.min(w / larg, h / alt); cx = cen.alvo.eixo + (rastro?.[0]?.e < cen.alvo.eixo - 40 ? -50 : 0); cy = 75 - cen.L / 2; rot = Math.PI; }
  else { const perto = m.boca < 30; k = mini ? Math.min(w, h * 1.1) / (perto ? 95 : 190) : Math.min(w / (perto ? 70 : 150), h / (perto ? 125 : 210)); const f = perto ? -10 : 0; cx = s.e + f * Math.sin(s.psi); cy = s.n + f * Math.cos(s.psi); rot = -s.psi + (frente === 'popa' ? Math.PI : 0); }
  g.save(); g.translate(w / 2, h / 2); g.rotate(rot); g.translate(-cx * k, cy * k); // tela: x = leste, y = -norte
  const ret = (o, cor) => { g.fillStyle = cor; g.fillRect(o.e0 * k, -o.n1 * k, (o.e1 - o.e0) * k, (o.n1 - o.n0) * k); };
  for (const o of cen.obstaculos) if (o.tipo !== 'navio') ret(o, o.tipo === 'pier' ? C.pier : C.terra);
  const outro = (e, n, p) => { g.save(); g.translate(e * k, -n * k); g.rotate(p); casco(g, k); g.fillStyle = C.linha; g.globalAlpha = 0.55; g.fill(); g.restore(); };
  for (const c of cen.cais) outro(c.e, 10.4, c.psi * Math.PI / 2); for (const i of OCUPADOS) if (cen.slips[i] !== cen.alvo) outro(cen.slips[i].eixo, posFinal(cen).n, 0);
  const x = cen.alvo, cob = -cen.aj.recuo;
  g.lineWidth = 1.5; g.strokeStyle = C.linha; for (const q of cen.slips) { g.beginPath(); g.moveTo(q.e0 * k, 0); g.lineTo(q.e0 * k, cen.L * k); g.lineTo(q.e1 * k, cen.L * k); g.lineTo(q.e1 * k, 0); g.stroke(); }
  g.setLineDash([3, 4]); g.strokeStyle = C.coberto; g.beginPath(); g.moveTo(x.e0 * k, -cob * k); g.lineTo(x.e1 * k, -cob * k); g.stroke();
  g.setLineDash([8, 6]); g.strokeStyle = C.alvo; g.beginPath(); g.moveTo(x.eixo * k, cen.L * k); g.lineTo(x.eixo * k, -120 * k); g.stroke(); g.setLineDash([]);
  const f = posFinal(cen); g.save(); g.translate(f.e * k, -f.n * k); casco(g, k); g.globalAlpha = 0.16; g.fillStyle = C.alvo; g.fill(); g.globalAlpha = 1; g.restore();
  const fant = (p, a, l) => { g.save(); g.globalAlpha = a; g.translate(p.e * k, -p.n * k); g.rotate(p.psi); casco(g, k); g.strokeStyle = C.prev; g.lineWidth = l; g.stroke(); g.restore(); };
  if (rastro) rastro.forEach((p, i) => i % 5 === 0 && fant(p, 0.35, 1));
  previsao.forEach((p, i) => { g.setLineDash(i ? [2, 4] : [5, 3]); fant(p, 0.75, 1.3); }); g.setLineDash([]);
  g.save(); g.translate(s.e * k, -s.n * k); g.rotate(s.psi); casco(g, k); g.fillStyle = C.navio; g.fill(); g.fillStyle = C.casa; g.fillRect(-7.5 * k, -SUPER.vante * k, 15 * k, (SUPER.vante - SUPER.re) * k);
  g.strokeStyle = g.fillStyle = C.forca; g.lineCap = 'round';
  if (!fixa) { const E = empuxos(s); for (const q in E) { const l = Math.hypot(E[q].fx, E[q].fy) / 343e3; if (l < 0.01) continue; const a = Math.atan2(E[q].fy, E[q].fx), t = (5 + 26 * Math.sqrt(l)) * k, X = POS[q].y * k, Y = -POS[q].x * k, ux = Math.sin(a), uy = -Math.cos(a), z = Math.max(4, 2.6 * k); g.lineWidth = Math.max(2, 1.3 * k); g.beginPath(); g.moveTo(X, Y); g.lineTo(X + ux * t, Y + uy * t); g.stroke(); g.beginPath(); g.moveTo(X + ux * (t + z), Y + uy * (t + z)); g.lineTo(X + ux * t - uy * z * .7, Y + uy * t + ux * z * .7); g.lineTo(X + ux * t + uy * z * .7, Y + uy * t - ux * z * .7); g.fill(); } }
  g.restore();
  const tela = (n, e) => { const q = new DOMPoint(e * k, -n * k).matrixTransform(g.getTransform()); return [q.x / d, q.y / d]; };
  const rot2 = []; if (!fixa && !semFolgas) { for (const [q, v] of Object.entries(m.folgas)) if (v !== null) rot2.push([...tela(m.cantos[q].n, q.endsWith('BB') ? x.e0 : x.e1), v]); }
  const num = tela(-cen.L - 9, x.eixo); g.restore();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const rotulo = (X, Y, t, cor, fundo) => { g.font = `600 ${mini ? 13 : 16}px Barlow, "Arial Narrow", sans-serif`; const l = g.measureText(t).width + 8, a = mini ? 16 : 21; X = Math.min(w - l / 2 - 2, Math.max(l / 2 + 2, X)); g.fillStyle = fundo; g.fillRect(X - l / 2, Y - a / 2, l, a); g.fillStyle = cor; g.fillText(t, X, Y + 1); };
  for (const [X, Y, v] of rot2) rotulo(X, Y, `${Math.max(0, v).toFixed(1).replace('.', ',')}`, v < 1 ? '#fff' : C.tinta, v < 1 ? '#b4232c' : C.papel);
  if (!mini && num[1] > 10 && num[1] < h - 10) rotulo(num[0], num[1], `Slip ${x.num}`, C.papel, C.coberto);
}
