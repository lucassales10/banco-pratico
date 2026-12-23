// Movimento do navio em 3 graus de liberdade (avanço, deriva, guinada). Sem tela: serve ao celular e, depois, ao VR.
// Eixos: n/e = norte/leste do slip; u para vante, v para boreste, r horário. Ângulo de propulsor = para onde ele EMPURRA o navio.
import { FICHA as F, ESTIMADO as X, POS, SUPER, MEIA_LOA, CONTORNO, RHO, RHO_AR, NO } from './navio.js';
import { ventoEm, correnteEm, noSlip } from './cenario.js';
const { sin, cos, abs, sign, min, max, PI, hypot, atan2 } = Math;
export const lim = (x, a, b) => min(b, max(a, x));
export const norm = a => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };

export function parametros(calado, prof) {
  const T = calado, L = F.lpp, B = F.boca, cb = X.cb * (T / F.caladoMax) ** 0.1;
  const m = RHO * L * B * T * cb, k = -PI * (T / L) ** 2, raso = 1 + 1.5 * (T / prof) ** 3;
  // derivadas lineares de Clarke (1983)
  const Yv = k * (1 + 0.4 * cb * B / T), Yr = k * (-0.5 + 2.2 * B / L - 0.08 * B / T), Nv = k * (0.5 + 2.4 * T / L), Nr = k * (0.25 + 0.039 * B / T - 0.56 * B / L);
  const Yvd = k * (1 + 0.16 * cb * B / T - 5.1 * (B / L) ** 2), Nrd = k * (1 / 12 + 0.017 * cb * B / T - 0.33 * B / L);
  const q = 0.5 * RHO * L * L;
  return {
    T, prof, m, mx: m * 1.06, my: m - Yvd * q * L * raso, iz: m * (0.25 * F.loa) ** 2 - Nrd * q * L ** 3 * raso,
    Yv: Yv * q, Yr: Yr * q * L, Nv: Nv * q * L, Nr: Nr * q * L * L, cd: 0.9 * raso,
    rx: 342e3 / (F.velServico * NO) ** 2 * (0.7 + 0.3 * T / 5), // 15 nós com 100% no calado de 5,0 m
  };
}
export const novoEstado = o => ({
  n: 0, e: 0, psi: 0, u: 0, v: 0, r: 0, t: 0,
  bb: { ang: 0, rot: 0 }, be: { ang: 0, rot: 0 }, tunel: { rot: 0 }, ret: { ang: 0, rot: 0, arriado: 0 },
  falha: null, contato: null, ...o,
});
export const comandoZero = () => ({ bb: { ang: 0, pot: 0 }, be: { ang: 0, pot: 0 }, tunel: 0, ret: { ang: PI / 2, pot: 0 }, arriar: false });
export const paraMundo = (s, x, y) => { const c = cos(s.psi), d = sin(s.psi); return { n: s.n + x * c - y * d, e: s.e + x * d + y * c }; };

// faixas do casco para vento e corrente: a proa pode estar no vento e a popa já abrigada no slip
const FAIXAS = Array.from({ length: 11 }, (_, i) => ({ x: (i - 5) * F.loa / 11, dx: F.loa / 11 }));
const altura = (x, T) => (F.pontal - T) + (x > SUPER.re && x < SUPER.vante ? 17 : x >= SUPER.vante ? 6 : 2.2);

function propulsores(s, dt, cmd) {
  for (const k of ['bb', 'be', 'ret']) {
    const p = s[k], c = cmd[k]; let d = norm(c.ang - p.ang);
    if (k !== 'ret' && PI - abs(d) < 0.25) d = k === 'bb' ? -abs(d) : abs(d); // meia-volta: um por cada lado, para um anular o outro
    if (c.pot > 0.01) p.ang = norm(p.ang + lim(d, -X.giroAz * dt, X.giroAz * dt));
    const livre = s.falha !== k && (k !== 'ret' || s.ret.arriado >= 1);
    const alvo = livre ? lim(c.pot, 0, 1) : 0;
    p.rot += lim(alvo - p.rot, -X.rampaAz * dt, X.rampaAz * dt);
  }
  const alvoT = s.falha === 'tunel' ? 0 : lim(cmd.tunel, -1, 1);
  s.tunel.rot += lim(alvoT - s.tunel.rot, -X.rampaTunel * dt, X.rampaTunel * dt);
  // só arria ou recolhe com a rotação zerada
  if (s.ret.rot < 0.02) s.ret.arriado = lim(s.ret.arriado + (cmd.arriar ? 1 : -1) * dt / X.tempoRet, 0, 1);
}
export function empuxos(s) {
  const saida = {};
  for (const k of ['bb', 'be', 'ret']) {
    const p = s[k], o = POS[k], c = cos(p.ang), d = sin(p.ang);
    let t = (k === 'ret' ? X.tRet : X.tAz) * p.rot ** 2;
    t *= lim(1 - 0.065 * ((s.u) * c + (s.v + s.r * o.x) * d), 0.3, 1.2);
    if (k !== 'ret') { // descarga de um azimutal batendo no outro
      const outro = k === 'bb' ? 'be' : 'bb', a = s[outro];
      const linha = atan2(POS[k].y - POS[outro].y, 0);
      if (a.rot > 0.1 && abs(norm(a.ang + PI - linha)) < 0.35) t *= 0.8;
    }
    saida[k] = { fx: t * c, fy: t * d };
  }
  const w = s.tunel.rot;
  saida.tunel = { fx: 0, fy: X.tTunel * w * abs(w) * (1 - 0.5 * min(1, (s.u / 2.5) ** 2)) }; // perde força com seguimento
  return saida;
}
export const potencia = s => X.hotel + F.azimutal * (s.bb.rot ** 3 + s.be.rot ** 3) + F.tunel * abs(s.tunel.rot) ** 3 + F.retratil * s.ret.rot ** 3;

export function passo(s, dt, cmd, P, cen, amb) {
  propulsores(s, dt, cmd);
  let X_ = 0, Y = 0, N = 0;
  const E = empuxos(s);
  for (const k in E) { X_ += E[k].fx; Y += E[k].fy; N += POS[k].x * E[k].fy - POS[k].y * E[k].fx; }
  const c = cos(s.psi), d = sin(s.psi), L = F.lpp;
  // água: arrasto transversal por faixas, com a corrente de cada ponto
  let ucm = 0, vcm = 0, dentro = 0;
  for (const f of FAIXAS) {
    const p = paraMundo(s, f.x, 0), w = correnteEm(cen, amb, p.n, p.e);
    const uc = w.n * c + w.e * d, vc = -w.n * d + w.e * c;
    ucm += uc / 11; vcm += vc / 11;
    const vr = s.v - vc + s.r * f.x, abrigo = noSlip(cen, p.n, p.e); dentro += abrigo / 11;
    const fy = -0.5 * RHO * P.cd * P.T * (L / 11) * (1 + 0.6 * abrigo) * vr * (abs(vr) + 0.03);
    Y += fy; N += fy * f.x;
    // ar
    const a = ventoEm(cen, amb, s.t, p.n, p.e), ua = a.n * c + a.e * d - s.u, va = -a.n * d + a.e * c - s.v - s.r * f.x, V = hypot(ua, va);
    const fw = 0.5 * RHO_AR * 0.95 * altura(f.x, P.T) * f.dx * V * va; Y += fw; N += fw * f.x;
    if (f.x > SUPER.re) X_ += 0.5 * RHO_AR * 0.8 * 340 / 3 * V * ua;
  }
  const u = s.u - ucm, v = s.v - vcm, r = s.r;
  Y += P.Yv * abs(u) * v + P.Yr * u * r;
  N += P.Nv * u * v + P.Nr * abs(u) * r - 6e7 * r;
  X_ -= P.rx * u * (abs(u) + 0.12) * (1 + 5 * dentro); // no slip a água precisa sair pelos lados: o casco segura mais
  const K = contatos(s, cen); X_ += K.x; Y += K.y; N += K.n; s.contato = K.pior;
  s.u += dt * (X_ + P.m * v * r) / P.mx; s.v += dt * (Y - P.m * u * r) / P.my; s.r += dt * N / P.iz;
  const c2 = cos(s.psi), d2 = sin(s.psi);
  s.n += dt * (s.u * c2 - s.v * d2); s.e += dt * (s.u * d2 + s.v * c2); s.psi = norm(s.psi + dt * s.r); s.t += dt;
}

// defensas: mola + amortecedor + atrito. Vale ponto do casco contra o cais e quina do cais contra o costado.
const dentroCasco = (x, y) => { let d = false; for (let i = 0, j = CONTORNO.length - 1; i < CONTORNO.length; j = i++) { const [a, b] = CONTORNO[i], [p, q] = CONTORNO[j]; if ((b > y) !== (q > y) && x < (p - a) * (y - b) / (q - b) + a) d = !d; } return d; };
function contatos(s, cen) {
  const c = cos(s.psi), d = sin(s.psi), R = { x: 0, y: 0, n: 0, pior: null };
  const aplica = (x, y, nx, ny, pen, k) => { // (nx, ny) = normal, no navio, que afasta do cais
    const vx = s.u - s.r * y, vy = s.v + s.r * x, vn = vx * nx + vy * ny, vt = -vx * ny + vy * nx;
    const f = max(0, k * pen - k * 0.5 * vn), a = -0.2 * f * lim(vt / 0.05, -1, 1);
    const fx = f * nx - a * ny, fy = f * ny + a * nx;
    R.x += fx; R.y += fy; R.n += x * fy - y * fx;
    if (!R.pior || -vn > R.pior.vel) R.pior = { x, y, vel: max(0, -vn) };
  };
  for (const [x, y] of CONTORNO) {
    const n = s.n + x * c - y * d, e = s.e + x * d + y * c;
    for (const o of cen.obstaculos) {
      if (n <= o.n0 || n >= o.n1 || e <= o.e0 || e >= o.e1) continue;
      const q = [[n - o.n0, -1, 0], [o.n1 - n, 1, 0], [e - o.e0, 0, -1], [o.e1 - e, 0, 1]].sort((a, b) => a[0] - b[0])[0];
      aplica(x, y, q[1] * c + q[2] * d, -q[1] * d + q[2] * c, q[0], 5e5);
    }
  }
  for (const [n, e] of cen.quinas) {
    const dn = n - s.n, de = e - s.e; if (abs(dn) + abs(de) > 75) continue;
    const x = dn * c + de * d, y = -dn * d + de * c; if (!dentroCasco(x, y)) continue;
    let m = null;
    for (let i = 0, j = CONTORNO.length - 1; i < CONTORNO.length; j = i++) {
      const [a, b] = CONTORNO[j], [p, q] = CONTORNO[i], l = hypot(p - a, q - b), nx = (q - b) / l, ny = -(p - a) / l; // normal para fora
      const h = abs((x - a) * nx + (y - b) * ny), w = ((x - a) * (p - a) + (y - b) * (q - b)) / l / l;
      if (w > -0.05 && w < 1.05 && (!m || h < m.h)) m = { h, nx, ny };
    }
    if (m) { const fora = (x + m.nx * (m.h + 0.05)), fy = (y + m.ny * (m.h + 0.05)), g = dentroCasco(fora, fy) ? 1 : -1; aplica(x, y, g * m.nx, g * m.ny, m.h, 2e6); }
  }
  return R;
}

// ---- joystick: transforma o pedido (vante, boreste, giro) em ordens para cada propulsor
export const MAXJ = { x: 420e3, y: 260e3, n: 5.5e6 };
export function alocar(s, cmd, Fx, Fy, Mz) {
  const temRet = s.ret.arriado >= 1 && s.falha !== 'ret', temT = s.falha !== 'tunel', xa = POS.bb.x, xf = POS.tunel.x;
  const capF = (temT ? X.tTunel : 0) + (temRet ? X.tRet : 0);
  let yf = (Mz - xa * Fy) / (xf - xa); yf = lim(yf, -capF, capF);
  let ya = (yf * xf - Mz) / -xa; // dá prioridade ao giro: a popa fecha o momento pedido
  if (!capF) ya = Mz / xa;
  const rz = f => sign(f) * Math.sqrt(min(1, abs(f)));
  cmd.tunel = temT && capF ? rz(yf / capF) : 0;
  if (temRet) { cmd.ret.ang = yf >= 0 ? PI / 2 : -PI / 2; cmd.ret.pot = abs(rz(yf / capF)); } else cmd.ret.pot = 0;
  const vivos = ['bb', 'be'].filter(k => s.falha !== k);
  for (const k of ['bb', 'be']) {
    const fx = Fx / vivos.length, fy = ya / vivos.length, t = hypot(fx, fy), p = cmd[k];
    if (!vivos.includes(k)) { p.pot = 0; continue; }
    if (t > 3e3) p.ang = atan2(fy, fx);
    p.pot = Math.sqrt(min(1, t / X.tAz)) * max(0, cos(norm(p.ang - s[k].ang))); // espera o azimutal chegar na marcação
    if (t > 3e3 && p.pot <= 0.011) p.pot = 0.011;
  }
}
export function rumoAuto(s, P, alvo, mem, dt) {
  const er = norm(alvo - s.psi), kp = P.iz * 0.0036, kd = P.iz * 0.11, rd = lim(er * kp / kd, -0.0087, 0.0087); // até 30°/min
  if (abs(er) < 0.12) mem.i = lim((mem.i || 0) + er * kp * 0.03 * dt, -2.5e6, 2.5e6);
  return lim(kd * (rd - s.r) + (mem.i || 0), -MAXJ.n * 1.2, MAXJ.n * 1.2);
}

// posição prevista mantendo as ordens atuais
export function prever(s, cmd, P, cen, amb, tempos) {
  const q = structuredClone(s), saida = []; let t = 0;
  for (const T of tempos) { while (t < T) { passo(q, 0.25, cmd, P, cen, amb); t += 0.25; } saida.push({ n: q.n, e: q.e, psi: q.psi }); }
  return saida;
}
