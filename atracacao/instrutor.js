// Medidas para os instrumentos, orientação passo a passo, avaliação e demonstração.
import { MEIA_LOA, NO } from './navio.js';
import { paraMundo, norm, lim, MAXJ, alocar, rumoAuto } from './fisica.js';
import { posFinal, PARADA } from './cenario.js';
const { abs, hypot, cos, sin, PI, max } = Math, gr = a => a * 180 / PI;
export const nf = (x, c = 1) => abs(x).toFixed(c).replace('.', ',');
// Critérios didáticos do simulador; não são norma do porto.
export const CRITERIO = { velBoca: 1.0, velDentro: 0.6, leve: 0.10, forte: 0.25, eixo: 1.0, rumo: 1.5, parada: 1.5, segurar: 10 };

export function medir(s, cen) {
  const popa = paraMundo(s, -MEIA_LOA, 0), proa = paraMundo(s, MEIA_LOA - 12, 0), x = cen.alvo;
  const canto = (px, py) => { const p = paraMundo(s, px, py); return { ...p, dentro: p.n < 0 && p.n > -cen.L }; };
  const q = { popaBB: canto(-MEIA_LOA + 2, -9.5), popaBE: canto(-MEIA_LOA + 2, 9.5), proaBB: canto(10, -9.5), proaBE: canto(10, 9.5) };
  return {
    popa, proa, cantos: q, foraEixoPopa: popa.e - x.eixo, foraEixoProa: proa.e - x.eixo, erroRumo: gr(norm(s.psi)),
    boca: popa.n, cabeceira: popa.n + cen.L, vel: s.u / NO, giro: gr(s.r) * 60,
    latProa: s.v + s.r * MEIA_LOA * 0.9, latPopa: s.v - s.r * MEIA_LOA,
    folgas: Object.fromEntries(Object.entries(q).map(([k, p]) => [k, p.dentro ? (k.endsWith('BB') ? p.e - x.e0 : x.e1 - p.e) : null])),
    dentro: popa.n < 0 && popa.e > x.e0 && popa.e < x.e1,
  };
}
const bordo = x => x > 0 ? 'BE' : 'BB';
export function orientar(m, s, segurando = 0, sair = false) {
  // como: o que fazer com cada propulsor
  const um = s.falha === 'bb' || s.falha === 'be', R = (fase, texto, alerta, como = '') => ({ fase, texto, alerta, como: um ? como.replace(/Os dois azimutais|Azimutais|azimutais/, 'azimutal que restou') : como });
  const lateral = b => `Azimutais e bow thruster para ${b}, juntos.`, girar = b => `Bow thruster para ${b}, azimutais para ${b === 'BE' ? 'BB' : 'BE'}.`;
  if (sair) { // desatracação: sair de vante, no eixo, e parar na bacia
    if (s.contato) return R('sair', `Encostado na defensa por ${bordo(s.contato.y)}. Alivie para ${bordo(-s.contato.y)}, devagar.`, true, lateral(bordo(-s.contato.y)));
    if (m.boca >= ABORTO) return abs(m.vel) < 0.3 ? R('parar', 'Parado na bacia. Manobra concluída.') : R('parar', 'Na bacia. Pare o navio.', false, 'Azimutais para ré até perder o seguimento.');
    if (m.vel < -0.15) return R('sair', 'O navio está indo para ré. Dê vante.', true, 'Os dois azimutais para vante.');
    if (m.boca < 0) {
      if (m.vel > CRITERIO.velDentro + 0.3) return R('sair', `Rápido demais: ${nf(m.vel)} nó. Saia a cerca de 0,5 nó.`, true, 'Reduza os azimutais.');
      if (abs(m.erroRumo) > 2) return R('sair', `Proa ${nf(m.erroRumo)}° para ${bordo(m.erroRumo)}. Corrija para ${bordo(-m.erroRumo)}: a proa já pega vento e a popa ainda está abrigada.`, false, `Bow thruster para ${bordo(-m.erroRumo)}; a popa fica no eixo.`);
      if (abs(m.foraEixoPopa) > 1.2) return R('sair', `Popa ${nf(m.foraEixoPopa)} m a ${bordo(m.foraEixoPopa)} do eixo. Leve para ${bordo(-m.foraEixoPopa)}.`, false, lateral(bordo(-m.foraEixoPopa)));
      return R('sair', abs(m.vel) < 0.15 ? `Largue e saia de vante, devagar: ${nf(-m.boca, 0)} m até a popa livrar a boca.` : `Saindo. Faltam ${nf(-m.boca, 0)} m para a popa livrar a boca; mantenha cerca de 0,5 nó.`, false, 'Os dois azimutais para vante, 20 a 30%; proa no bow thruster.');
    }
    return R('sair', `Popa livre. Siga de vante até ${ABORTO} m da boca: faltam ${nf(ABORTO - m.boca, 0)} m.`, false, abs(m.erroRumo) > 3 ? `Segure a proa: bow thruster para ${bordo(-m.erroRumo)}.` : 'Azimutais para vante; já prepare a parada.');
  }
  if (s.falha === 'tunel') return m.boca < ABORTO ? R('abortar', `Sem bow thruster. Aborte: saia para vante até ${ABORTO} m da boca.`, true, `Azimutais para vante; governe com um pouco de través.`) : R('abortar', 'Fora do slip. Pare o navio na bacia.', false, 'Azimutais para ré até perder o seguimento.');
  if (m.dentro) {
    const falta = m.cabeceira - PARADA;
    if (s.contato) return R('entrar', `Encostado na defensa por ${bordo(s.contato.y)}. Alivie para ${bordo(-s.contato.y)}, devagar.`, true, lateral(bordo(-s.contato.y)));
    if (abs(m.vel) > CRITERIO.velDentro + (falta > 25 ? 0.3 : 0)) return R('entrar', `Rápido demais: ${nf(m.vel)} nó. Reduza para ${falta < 15 ? '0,3' : '0,5'} nó.`, true, 'Os dois azimutais para vante.');
    if (abs(falta) <= CRITERIO.parada) return R('parar', abs(m.vel) < 0.1 && hypot(m.latProa, m.latPopa) < 0.12 ? `Mantenha a posição: ${max(0, Math.ceil(CRITERIO.segurar - segurando))} s para passar os cabos.` : 'Na posição. Tire todo o seguimento.', false, 'Toques curtos, contra o movimento.');
    if (falta < -CRITERIO.parada) return R('parar', 'Passou do ponto. Um toque de vante.', true, 'Os dois azimutais para vante, 20 a 30%.');
    if (abs(m.erroRumo) > 2) return R('entrar', `Proa ${nf(m.erroRumo)}° para ${bordo(m.erroRumo)}. Corrija para ${bordo(-m.erroRumo)}.`, false, `Bow thruster para ${bordo(-m.erroRumo)}; a popa fica no eixo.`);
    if (abs(m.foraEixoPopa) > 1.2) return R('entrar', `Popa ${nf(m.foraEixoPopa)} m a ${bordo(m.foraEixoPopa)} do eixo. Leve para ${bordo(-m.foraEixoPopa)}.`, false, lateral(bordo(-m.foraEixoPopa)));
    if (falta < 15) return R('parar', `Faltam ${nf(falta, 0)} m. Venha quebrando o seguimento até parar.`, false, 'Azimutais para vante, dosando.');
    return R('entrar', `Entrando. Faltam ${nf(falta, 0)} m; mantenha cerca de 0,5 nó.`, false, 'Azimutais para ré, bem fracos; proa no bow thruster.');
  }
  if (abs(m.erroRumo) > 4) {
    const de = -(m.foraEixoPopa + MEIA_LOA * sin(s.psi)), longe = abs(de); // do meio do navio ao eixo do slip
    if (longe > 35) { // desloca antes de girar
      const ax = de * sin(s.psi);
      return R('aproximar', `Leve o meio do navio até a frente do slip: faltam ${nf(longe, 0)} m para ${abs(ax) > abs(de) * 0.7 ? (ax > 0 ? 'vante' : 'ré') : bordo(de * cos(s.psi))}.`);
    }
    if (m.boca < 6 && abs(m.erroRumo) < 60) return R('girar', 'Popa perto demais do cais para girar. Ganhe água para vante.', true);
    return R('girar', `Gire para ${bordo(-m.erroRumo)}: faltam ${nf(m.erroRumo, 0)}°. ${abs(m.erroRumo) < 20 ? 'Já comece a quebrar o giro.' : 'Pare o avanço enquanto gira.'}`, false, abs(m.erroRumo) < 20 ? girar(bordo(m.erroRumo)) : girar(bordo(-m.erroRumo)));
  }
  if (m.boca < 0) return R('alinhar', 'Popa fora da boca do slip. Dê vante e alinhe de novo.', true);
  if (abs(m.foraEixoPopa) > CRITERIO.eixo) return R('alinhar', `Popa ${nf(m.foraEixoPopa)} m a ${bordo(m.foraEixoPopa)} do eixo. Leve o navio para ${bordo(-m.foraEixoPopa)}${m.boca < 25 ? ' antes de dar ré' : ''}.`, false, lateral(bordo(-m.foraEixoPopa)));
  if (abs(m.erroRumo) > CRITERIO.rumo) return R('alinhar', `Ajuste a proa ${nf(m.erroRumo)}° para ${bordo(-m.erroRumo)}.`, false, `Bow thruster para ${bordo(-m.erroRumo)}.`);
  if (m.vel < -CRITERIO.velBoca) return R('entrar', `Ré de ${nf(m.vel)} nós. Chegue à boca do slip com no máximo 1 nó.`, m.boca < 25, 'Azimutais para vante para quebrar.');
  return R('entrar', `Alinhado. Dê ré devagar: ${nf(m.boca, 0)} m até a boca do slip.`, false, 'Os dois azimutais para ré, 30 a 40%.');
}

export const ABORTO = 35; // sem reserva na proa, a saída segura é voltar para a bacia
export class Avaliador {
  constructor(sair = false) { this.sair = sair; this.toques = []; this.maxDentro = 0; this.velBoca = null; this.seg = 0; this.rastro = []; this.semToque = 9; this.fim = null; this.antes = null; }
  passo(s, m, dt) {
    const k = s.contato; this.semToque = k ? 0 : this.semToque + dt;
    if (k) {
      let t = this.toques.at(-1);
      if (!t || t.fechado) this.toques.push(t = { t: s.t, vel: 0, x: k.x, y: k.y });
      if (k.vel > t.vel) Object.assign(t, { vel: k.vel, x: k.x, y: k.y });
    } else if (this.semToque > 3 && this.toques.length) this.toques.at(-1).fechado = true;
    if (this.sair && this.antes === true && !m.dentro && this.velBoca === null) this.velBoca = abs(m.vel);
    if (m.dentro) { if (!this.sair && this.antes === false && this.velBoca === null) this.velBoca = abs(m.vel); if (m.cabeceira < cenL(m) - 5) this.maxDentro = max(this.maxDentro, abs(m.vel)); }
    this.antes = m.dentro;
    if (!this.rastro.length || s.t - this.rastro.at(-1).t >= 4) this.rastro.push({ t: s.t, n: s.n, e: s.e, psi: s.psi });
    const ok = m.dentro && abs(m.cabeceira - PARADA) <= CRITERIO.parada && abs(m.vel) < 0.1 && abs(m.latProa) < 0.08 && abs(m.latPopa) < 0.08;
    this.seg = ok ? this.seg + dt : 0;
    if (this.toques.some(t => grau(t.vel) === 'avaria')) this.fim = 'avaria';
    else if (this.sair) { if (m.boca >= ABORTO && abs(m.vel) < 0.3 && abs(m.giro) < 6) this.fim = 'saiu'; }
    else if (this.seg >= CRITERIO.segurar) this.fim = 'atracado';
    else if (s.falha === 'tunel' && m.boca >= ABORTO && abs(m.vel) < 0.3 && abs(m.giro) < 6) this.fim = 'abortado';
    return this.fim;
  }
  resultado(s, m) {
    const d = []; let nota = 100;
    const tira = (p, ok, txt) => { nota -= p; d.push({ ok, txt, p }); };
    const T = this.toques.filter(t => t.vel >= 0.02);
    if (!T.length) tira(0, true, 'Nenhum toque nas defensas');
    for (const t of T) { const g = grau(t.vel); tira({ leve: 3, forte: 20, avaria: 60 }[g], g === 'leve', `${{ leve: 'Toque leve', forte: 'Batida forte', avaria: 'Colisão' }[g]} ${onde(t)}: ${nf(t.vel, 2)} m/s aos ${tempo(t.t)}`); }
    if (this.velBoca !== null) { const x = this.velBoca > CRITERIO.velBoca; tira(x ? 10 : 0, !x, `Cruzou a boca do slip a ${nf(this.velBoca)} nó${x ? ' (alvo: até 1,0)' : ''}`); }
    if (this.maxDentro) { const x = this.maxDentro > CRITERIO.velDentro + 0.35; tira(x ? 10 : 0, !x, `Máxima dentro do slip: ${nf(this.maxDentro)} nó${x ? ' (alvo: perto de 0,5)' : ''}`); }
    if (this.fim === 'atracado') tira(0, true, `Parou a ${nf(m.cabeceira)} m da cabeceira, rumo ${nf(m.erroRumo)}° fora do eixo`);
    if (this.fim === 'saiu') tira(0, true, `Saiu e parou a ${nf(m.boca, 0)} m da boca do slip, rumo ${nf(m.erroRumo)}° fora do eixo`);
    if (this.fim === 'abortado') tira(0, true, `Abortou e parou a ${nf(m.boca, 0)} m da boca do slip`);
    return { nota: this.fim === 'avaria' ? 0 : max(0, nota), itens: d, tempo: s.t, fim: this.fim };
  }
}
const cenL = m => m.cabeceira - m.boca;
export const grau = v => v < CRITERIO.leve ? 'leve' : v < CRITERIO.forte ? 'forte' : 'avaria';
export const onde = t => t.x < -MEIA_LOA + 1 && abs(t.y) < 8 ? 'na popa' : `por ${bordo(t.y)}, ${t.x > 15 ? 'na proa' : t.x < -15 ? 'na popa' : 'a meia-nau'}`;
export const tempo = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

// Demonstração: o mesmo que se pede ao aluno, no joystick com rumo automático. Também prova, nos testes, que cada lição tem solução.
export class Demo {
  constructor(cen, P, sair = false) { this.sair = sair; this.c = cen; this.P = P; this.i = [0, 0]; this.mem = {}; this.fase = 'aproximar'; this.jog = { x: 0, y: 0, n: 0 }; }
  passo(s, m, cmd, dt) {
    if (this.sair) { // sai de vante, no eixo, e para a 35 m da boca
      this.fase = 'sair'; const v = Math.min(lim((ABORTO + 6 - m.boca) * 0.03, -0.3, 0.5), m.boca < 0 ? 0.27 : 0.5), c = cos(s.psi), d = sin(s.psi), ve = s.u * d + s.v * c, alvo = lim((this.c.alvo.eixo - s.e) * 0.05, -0.2, 0.2);
      alocar(s, cmd, lim((v - s.u) * 6e5, -MAXJ.x, MAXJ.x), lim((alvo - ve) * 7e5, -MAXJ.y, MAXJ.y), rumoAuto(s, this.P, 0, this.mem, dt)); return;
    }
    if (s.falha === 'tunel') { // aborta para vante, governando só com os azimutais
      this.fase = 'abortar'; const v = lim((ABORTO + 8 - m.boca) * 0.03, -0.4, 0.6); alocar(s, cmd, lim((v - s.u) * 6e5, -MAXJ.x, MAXJ.x), 0, rumoAuto(s, this.P, 0, this.mem, dt)); return;
    }
    const f = posFinal(this.c), espera = 22 + MEIA_LOA; let alvo, vmax = 0.7, giro = this.g0 ??= s.psi;
    const dm = s.e - this.c.alvo.eixo;
    if (this.fase === 'aproximar' && abs(dm) < 6 && abs(s.u) < 0.35) this.fase = 'girar';
    if (this.fase === 'girar' && abs(m.erroRumo) < 1 && abs(s.r) < 0.0012 && abs(m.foraEixoPopa) < 0.5 && abs(m.latPopa) < 0.06 && abs(s.n - espera) < 5) this.fase = 'entrar';
    if (this.fase === 'aproximar') alvo = [max(s.n0 ?? (s.n0 = s.n), 0), f.e]; else { giro = 0; alvo = [this.fase === 'girar' ? espera : f.n, f.e]; }
    if (this.fase === 'entrar') vmax = m.dentro ? 0.27 : 0.36;
    const lento = this.fase === 'entrar' ? 0.03 : 0.022, dn = alvo[0] - s.n, de = alvo[1] - s.e;
    const vn = lim(dn * lento, -vmax, vmax), ve = lim(de * (this.fase === 'entrar' ? 0.05 : lento), -vmax, vmax);
    const c = cos(s.psi), d = sin(s.psi), en = vn - (s.u * c - s.v * d), ee = ve - (s.u * d + s.v * c);
    this.i[0] = lim(this.i[0] + en * 9e3 * dt, -9e4, 9e4); this.i[1] = lim(this.i[1] + ee * 9e3 * dt, -9e4, 9e4);
    const Fn = en * 6e5 + this.i[0], Fe = ee * 7e5 + this.i[1];
    const Fx = lim(Fn * c + Fe * d, -MAXJ.x, MAXJ.x), Fy = lim(-Fn * d + Fe * c, -MAXJ.y, MAXJ.y);
    const N = rumoAuto(s, this.P, giro, this.mem, dt);
    alocar(s, cmd, Fx, Fy, N); this.jog = { x: Fx / MAXJ.x, y: Fy / MAXJ.y, n: N / MAXJ.n }; this.giro = giro;
  }
}
