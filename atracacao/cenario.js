// B-Port, canal norte-sul do Terminal 2 do Porto do Açu. "Norte" do cenário = do fundo do slip para o canal (rumo 061° no mundo).
// DOCUMENTO DO PORTO (Parâmetros Operacionais, ago/2026): limites de vento, rajada, corrente e navio-tipo das dársenas.
// MEDIDO em imagem de satélite (Esri World Imagery, zoom 18, ±1 m): rumo, 9 slips, píer, recuo da cobertura, largura do canal, navios no cais.
// ESTIMADO: comprimento do slip (pela proa dos barcos atracados, supondo ~88 m), altura da cobertura, ordem da numeração.
import { MEIA_LOA, NO, CONTORNO } from './navio.js';
export const LIMITES = { vento: 20, rajada: 25, corrente: 0.8, loa: 100, boca: 20, onda: 1.6, calado: s => s <= 4 ? 6.3 : s === 5 ? 7.2 : 7.6 };
export const AJUSTE_PADRAO = { rumo: 61, largura: 25.2, comprimento: 65, pier: 12.5, bacia: 265, recuo: 8, sentido: 'N' };
export const PARADA = 3; // m entre popa e defensa da cabeceira
const rad = g => g * Math.PI / 180, suave = (x, a, b) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

export const OCUPADOS = [1, 5, 6, 7, 8]; // na imagem, contando do norte
export function montar(aj, slip) {
  const slips = Array.from({ length: 9 }, (_, i) => { const e0 = i * (aj.largura + aj.pier); return { num: aj.sentido === 'S' ? 9 - i : i + 1, i, e0, e1: e0 + aj.largura, eixo: e0 + aj.largura / 2 }; });
  const L = aj.comprimento, fim = slips[8].e1, O = 700, FAR = 900;
  const obstaculos = [{ n0: -L - 400, n1: -L, e0: -O, e1: fim + FAR, tipo: 'terra' }, { n0: aj.bacia, n1: aj.bacia + 400, e0: -O, e1: fim + FAR, tipo: 'terra' }];
  for (let i = 0; i <= 9; i++) { const e0 = i * (aj.largura + aj.pier) - aj.pier; obstaculos.push({ n0: -L - 1, n1: 0, e0, e1: e0 + aj.pier, tipo: 'pier' }); }
  obstaculos.push({ n0: -L - 1, n1: 0, e0: -O, e1: -aj.pier + 0.01, tipo: 'cais' }, { n0: -L - 1, n1: 0, e0: fim + aj.pier - 0.01, e1: fim + FAR, tipo: 'cais' });
  // navios nos cais retos norte e sul (psi = para onde aponta a proa)
  const cais = [{ e: -56, psi: -1 }, { e: fim + 62, psi: -1 }, { e: fim + 160, psi: 1 }];
  for (const c of cais) obstaculos.push({ n0: -1, n1: 20, e0: c.e - MEIA_LOA, e1: c.e + MEIA_LOA, tipo: 'navio' });
  const quinas = slips.flatMap(s => [[0, s.e0], [0, s.e1]]);
  return { aj, slips, alvo: slips.find(s => s.num === +slip) || slips[2], L, fim, cais, oeste: -O, obstaculos, quinas };
}
// 0 = fora, 1 = dentro do slip
export const noSlip = (c, n, e) => e > -1 && e < c.fim ? 1 - suave(n, -10, 4) : 0;
const vetor = (graus, v) => ({ n: -Math.cos(graus) * v, e: -Math.sin(graus) * v }); // direção DE ONDE vem
export function ventoEm(c, amb, t, n, e) {
  const k = noSlip(c, n, e), coberto = 1 - suave(n, -c.aj.recuo - 6, -c.aj.recuo + 6);
  const raj = 0.5 + 0.5 * Math.sin(t * 0.21 + 1.3 * Math.sin(t * 0.047) + amb.fase) * Math.sin(t * 0.083 + 2 * amb.fase);
  const v = (amb.vento + (amb.rajada - amb.vento) * raj ** 2) * NO * (1 - k * (0.3 + 0.4 * coberto));
  return vetor(rad(amb.ventoDe - c.aj.rumo) + 0.09 * Math.sin(t * 0.06 + amb.fase), v);
}
export function correnteEm(c, amb, n, e) { // no slip a água é parada
  const v = amb.corrente * NO * (1 - noSlip(c, n, e)); const s = amb.correntePara === 'O' ? -1 : 1; return { n: 0, e: s * v };
}
export const posFinal = c => ({ n: -c.L + PARADA + MEIA_LOA, e: c.alvo.eixo, psi: 0 });

export const LICOES = [
  { id: 'comandos', nome: 'Entrada alinhada', resumo: 'Navio já alinhado, popa a 25 m da boca do slip. Sem vento nem corrente.', ini: { dn: 25, de: 0, psi: 0 }, amb: { vento: 0, rajada: 0, corrente: 0 } },
  { id: 'desvio', nome: 'Corrigir o alinhamento', resumo: 'Popa 12 m fora do eixo e proa 8° aberta. Vento fraco.', ini: { dn: 45, de: -12, psi: 8 }, amb: { vento: 6, rajada: 8, corrente: 0 } },
  { id: 'giro', nome: 'Giro na bacia e entrada', resumo: 'Vem do norte pelo canal, gira 90° por BB e entra de popa. Vento moderado.', ini: { dn: 66, de: -130, psi: 90, u: 0.8 }, amb: { vento: 12, rajada: 16, corrente: 0.3 } },
  { id: 'limite', nome: 'No limite do porto', resumo: 'Vento de 20 nós com rajada de 25 e corrente de 0,8 nó.', ini: { dn: 66, de: -130, psi: 90, u: 0.6 }, amb: { vento: 20, rajada: 25, corrente: 0.8 } },
  { id: 'sair', nome: 'Desatracação', resumo: 'Começa atracado no fundo do slip. Sai de vante e para na bacia, a 35 m da boca. Vento moderado.', sair: true, amb: { vento: 10, rajada: 14, corrente: 0.2 } },
  { id: 'falha', nome: 'Falha de propulsor', resumo: 'Um propulsor cai durante a entrada. Você descobre qual.', ini: { dn: 45, de: 6, psi: -5 }, amb: { vento: 12, rajada: 16, corrente: 0.2 }, falha: true },
  { id: 'livre', nome: 'Manobra livre', resumo: 'Com o vento, a corrente, o slip e o calado que você escolher.', ini: { dn: 66, de: -130, psi: 90, u: 0.6 }, livre: true },
];
// dn = distância da popa (ou do costado, se atravessado) à boca do slip
export function inicio(cen, licao) {
  if (licao.sair) return posFinal(cen);
  const { dn, de, psi, u = 0 } = licao.ini, p = rad(psi);
  const re = Math.min(...CONTORNO.map(([x, y]) => x * Math.cos(p) - y * Math.sin(p)));
  return { n: dn - re, e: cen.alvo.eixo + de, psi: p, u };
}
