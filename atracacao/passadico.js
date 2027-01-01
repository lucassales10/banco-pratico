// Console de manobra em 3D: duas manetes de azimutal em esfera, como as do navio (a esfera gira no pé para dar a direção e tomba
// para dar de 0 a 100%; a pega fica em cima), e a alavanca do bow thruster.
// Serve ao mouse no computador e às mãos no óculos. As manetes ficam do lado do navio em que o propulsor está.
import * as T from './vendor/three.min.js';
import { obra, placa } from './materiais.js';
import { lim, norm } from './fisica.js';
const { PI, sin, cos, atan2, asin, hypot, min, max, abs, round, sign } = Math, P2 = n => String(n).padStart(3, '0');
const LEN = 0.105, BR = '#e6e3da', CZ = '#7c878d', TMAX = 55 * PI / 180, TMAXT = 42 * PI / 180, COR = { bb: '#c8322b', be: '#1e8a4c' };
const NOME = { bb: 'AZ BB', be: 'AZ BE', tunel: 'BOW THR' }, HT = .88, GR = '#8d9398', ESC = '#1c1f22', FONTE = 'Barlow, "Arial Narrow", sans-serif';
const escreve = (t, cor = '#1d2124') => (q, a, b) => { q.clearRect(0, 0, a, b); q.fillStyle = cor; q.font = `700 ${b * .78}px ${FONTE}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(t, a / 2, b * .55); };
const deitar = (p, x, y, z) => { p.rotation.set(-PI / 2, 0, PI); p.position.set(x, y, z); return p; }; // texto de frente para o operador
const emPe = (p, x, y, z, inc) => { p.rotation.set(inc, PI, 0); p.position.set(x, y, z); return p; }; // tela virada para o operador, reclinada
const rr = (q, x, y, w, h, r, cor) => { q.fillStyle = cor; q.beginPath(); q.roundRect(x, y, w, h, r); q.fill(); };
const lcd = (q, x, y, w, h) => { rr(q, x - 8, y - 8, w + 16, h + 16, 6, '#3a3f43'); rr(q, x, y, w, h, 3, '#9fe0dc'); q.fillStyle = '#2d6f74'; for (let i = 0; i < 5; i++) q.fillRect(x + 8, y + 10 + i * (h - 20) / 5, w * (.5 + .4 * ((i * 37) % 10) / 10), 3); };
// painéis do meio do console: só cenário, desenhado como o operador vê (de cima = longe)
function paineisLonge(q, w, h) {
  q.clearRect(0, 0, w, h); rr(q, 20, 14, 200, 86, 6, '#24282b'); rr(q, 250, 14, 206, 86, 6, '#2d3235');
  lcd(q, 40, 140, 190, 130); rr(q, 262, 128, 180, 160, 6, '#24282b'); rr(q, 276, 140, 152, 40, 3, '#aab9b4'); q.fillStyle = '#d7dadb'; for (let i = 0; i < 12; i++) q.fillRect(282 + (i % 4) * 37, 192 + (i / 4 | 0) * 30, 28, 22);
  for (let i = 0; i < 3; i++) { rr(q, 30 + i * 146, 320, 120, 96, 5, '#1b1e20'); rr(q, 44 + i * 146, 334, 92, 50, 2, i === 1 ? '#11161a' : '#2a3338'); }
  for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) { const x = 58 + i * 72, y = 500 + j * 110; rr(q, x - 30, y - 42, 60, 84, 4, '#2a2e31'); q.fillStyle = '#0f1112'; q.beginPath(); q.arc(x, y, 20, 0, 7); q.fill(); q.strokeStyle = '#e9e4d8'; q.lineWidth = 4; q.beginPath(); q.moveTo(x, y); q.lineTo(x + 14 * sin(i + j), y - 14 * cos(i + j)); q.stroke(); }
}
function paineisPerto(q, w, h) {
  q.clearRect(0, 0, w, h); lcd(q, 60, 50, 230, 140); rr(q, 70, 240, 160, 110, 5, '#1b1e20'); rr(q, 82, 252, 136, 76, 2, '#10202a');
  rr(q, 330, 20, 110, 270, 8, '#1a1c1e'); rr(q, 330, 320, 210, 150, 6, '#24282b'); q.fillStyle = '#0d0f10'; q.beginPath(); q.arc(435, 395, 48, 0, 7); q.fill(); q.fillStyle = '#3b4146'; q.beginPath(); q.arc(435, 395, 22, 0, 7); q.fill();
  rr(q, 470, 50, 110, 90, 4, '#3f62a8'); rr(q, 610, 40, 90, 70, 4, '#c3271f'); rr(q, 610, 122, 90, 96, 4, '#c3271f'); rr(q, 626, 140, 58, 40, 2, '#f1efe6');
  rr(q, 715, 40, 84, 84, 3, '#efe2b4'); q.fillStyle = '#c3271f'; q.beginPath(); q.arc(757, 82, 28, 0, 7); q.fill(); rr(q, 715, 136, 84, 84, 3, '#c3271f'); rr(q, 742, 160, 30, 36, 3, '#f4f1ea');
  rr(q, 560, 330, 230, 112, 6, '#141618'); q.fillStyle = '#e9e4d8'; q.font = `700 22px ${FONTE}`; q.textAlign = 'center'; q.fillText('DEFROSTER', 675, 362); q.fillStyle = '#2c3135'; q.beginPath(); q.arc(625, 402, 24, 0, 7); q.fill(); q.fillStyle = '#25b889'; q.beginPath(); q.arc(725, 402, 18, 0, 7); q.fill();
  for (const [x, y, ww, hh] of [[250, 480, 230, 96], [60, 400, 170, 150]]) { rr(q, x, y, ww, hh, 2, '#eceae2'); q.fillStyle = '#9aa3a8'; for (let i = 0; i < 6; i++) q.fillRect(x + 10, y + 14 + i * (hh - 24) / 6, ww - 20 - (i % 3) * 30, 3); }
}
function radar(q, w, h) { q.fillStyle = '#080d12'; q.fillRect(0, 0, w, h); q.fillStyle = '#6d1f1f'; q.fillRect(0, 0, w, h * .1); q.fillRect(w * .78, 0, w * .22, h); const c = h * .52, x = w * .4; q.fillStyle = '#0d2b22'; q.beginPath(); q.arc(x, c, h * .4, 0, 7); q.fill(); q.strokeStyle = '#3f8f68'; q.lineWidth = 2; for (const r of [.14, .27, .4]) { q.beginPath(); q.arc(x, c, h * r, 0, 7); q.stroke(); } q.beginPath(); q.moveTo(x, c); q.lineTo(x - h * .16, c - h * .36); q.stroke(); q.fillStyle = '#e8e27a'; for (let i = 0; i < 26; i++) q.fillRect(x + sin(i * 2.4) * h * (.1 + i * .011), c + cos(i * 1.7) * h * (.08 + i * .012), 5, 4); }
function cftv(q, w, h) { q.fillStyle = '#9fb4cf'; q.fillRect(0, 0, w, h); q.fillStyle = '#c9d6e6'; q.fillRect(0, h * .45, w, h * .55); q.strokeStyle = '#e8eef5'; q.lineWidth = 3; q.strokeRect(w * .02, h * .03, w * .47, h * .45); q.strokeRect(w * .51, h * .03, w * .47, h * .45); q.strokeRect(w * .02, h * .52, w * .47, h * .45); q.strokeRect(w * .51, h * .52, w * .47, h * .45); q.fillStyle = '#5b6d85'; q.fillRect(w * .1, h * .62, w * .3, h * .2); q.fillRect(w * .6, h * .16, w * .22, h * .2); }

export class Console extends T.Group {
  constructor() {
    super(); const M = obra(.2), Y = HT;
    // como o console de ré do navio: pedestal cinza comprido, corrimão na ponta de cá, monitor grande e duas telas pequenas na ponta de lá
    M.liso.cr(GR, .02, -.5, .5, 0, Y, -.78, .78).cr('#80868b', .01, -.48, .48, Y, Y + .012, -.76, .76);
    M.liso.geo(new T.BoxGeometry(.47, .36, .05), ESC, 0, Y + .2, .69, 0, .22).cx('#6f757a', -.06, .06, Y, Y + .12, .71, .76);
    for (const x of [-.36, .36]) M.liso.geo(new T.BoxGeometry(.3, .23, .03), ESC, x, Y + .1, .6, 0, .75);
    M.metal.barra('#1a1c1e', [-.53, Y + .075, -.84], [.53, Y + .075, -.84], .017, 10); for (const x of [-.47, .47]) M.metal.barra('#1a1c1e', [x, Y + .075, -.84], [x, Y - .03, -.78], .012, 8);
    for (const x of [.06, .115, .17, .225]) M.liso.cil('#3a3d40', -x, Y + .02, .5, .02, .02, 14).cil('#c3271f', -x, Y + .04, .5, .016, .024, 14); // paradas de emergência
    M.liso.cil('#20272e', .1, Y + .06, .52, .035, .1, 14).cr('#141618', .012, -.045, .005, Y + .015, Y + .05, -.32, -.12); // porta-canetas e telefone
    M.metal.cil('#2b2f33', -.1, Y + .03, -.42, .014, .05, 10); M.liso.esf('#15171a', -.1, Y + .06, -.42, .022, 12); // joystick
    for (const l of [-1, 1]) M.liso.cr(GR, .02, l * 1.38 - .16, l * 1.38 + .16, 0, Y + .012, -.19, .17); // pedestal do azimutal de fora, ao lado da cadeira
    // cadeiras dos dois lados do console
    for (const l of [-1, 1]) { const x = l * .88, z = -.44; M.metal.cil('#9aa0a4', x, .26, z, .065, .48, 16).cil('#8b9195', x, .02, z, .32, .04, 24); M.liso.cr('#1b1c1e', .05, x - .27, x + .27, .5, .62, z - .26, z + .28).cr('#1b1c1e', .05, x - .26, x + .26, .58, 1.22, z - .36, z - .24).cr('#1b1c1e', .04, x - .15, x + .15, 1.2, 1.42, z - .37, z - .27); for (const k of [-1, 1]) M.liso.cr('#9da3a7', .02, x + k * .31 - .045, x + k * .31 + .045, .62, .8, z - .3, z - .2).cr('#232527', .02, x + k * .31 - .05, x + k * .31 + .05, .8, .85, z - .3, z + .24); }
    // console de teto: relógio, rádio, radar à esquerda e câmeras à direita de quem olha
    M.liso.cr('#7d8388', .02, -.42, .42, 2.03, 2.56, -.28, .5).cx('#6a7075', -.95, .95, 2.45, 2.56, -.1, .3);
    for (const x of [-.72, .72]) M.liso.geo(new T.BoxGeometry(.44, .37, .07), '#2a2d30', x, 2.16, 0, 0, -.3);
    for (const x of [-.47, .47]) { M.liso.cr('#111214', .01, x - .025, x + .025, 1.88, 2.06, .08, .12); M.liso.barra('#111214', [x, 1.88, .1], [x + .01, 1.66, .1], .005, 6); } // fones
    M.fechar(this);
    this.add(deitar(placa(.34, .5, 1400, paineisLonge, { alfa: true }), 0, Y + .0135, .22), deitar(placa(.9, .68, 900, paineisPerto, { alfa: true }), 0, Y + .0135, -.4));
    const grade = placa(.9, .5, 600, (q, w, h) => { q.clearRect(0, 0, w, h); for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) rr(q, 26 + i * 72, 120 + j * 56, 52, 20, 10, '#6d7378'); }, { alfa: true }); grade.rotation.y = PI; grade.position.set(0, .42, -.782); this.add(grade);
    this.radar = emPe(placa(.37, .3, 1500, radar, { luz: true, viva: true }), .72, 2.155, -.037, -.3); this.add(this.radar, emPe(placa(.37, .3, 700, cftv, { luz: true }), -.72, 2.155, -.037, -.3));
    this.relogio = emPe(placa(.36, .13, 900, null, { luz: true }), 0, 2.38, -.282, 0); this.add(this.relogio, emPe(placa(.22, .06, 900, (q, w, h) => { rr(q, 0, 0, w, h, 6, '#0c0d0f'); rr(q, 8, 8, 60, h - 16, 4, '#e23a5a'); rr(q, 80, 12, 90, h - 24, 3, '#2d5bd6'); }, { luz: true }), 0, 2.15, -.282, 0));
    // Duas estações, uma por cadeira. Sentado, cada mão tem o azimutal do seu bordo: o de fora num pedestal ao lado da cadeira,
    // o de dentro na coluna do console. Na coluna, o mais perto da cadeira é o bow thruster; o do fundo é o bow azimutal (sem uso no Açu). +x é a esquerda do operador.
    // fileiras, de quem senta para a janela: bow thruster (quase ao lado da cadeira), azimutais, bow azimutal (sem uso)
    const ZT = -.2, ZA = -.03, ZB = .14, vira = (x, z, j) => atan2(x - (j ? -.88 : .88), z + .45), U = (m, j, x, z, lx, lz) => ({ m, id: m + j, ...this.unidade(x, z, m, lx, lz, vira(x, z, j)) });
    this.us = [U('esq', 0, 1.38, ZA, 0, -.11), U('tunel', 0, .36, ZT, -.135, 0), U('dir', 0, .36, ZA, -.135, 0), U('dir', 1, -1.38, ZA, 0, -.11), U('tunel', 1, -.36, ZT, .135, 0), U('esq', 1, -.36, ZA, .135, 0)];
    this.unidade(.36, ZB, null, -.135, 0, vira(.36, ZB, 0)); this.unidade(-.36, ZB, null, .135, 0, vira(-.36, ZB, 1));
    // monitor central: manobra, com a rate of turn; telas pequenas: propulsores; radar no teto: imagem do porto, vante/ré e caimento
    this.telas = [emPe(placa(.41, .3, 1700, null, { luz: true, viva: true }), 0, Y + .206, .6635, .22), placa(.3, .3, 1500, null, { luz: true })]; // a segunda é a planta que o radar usa; não vai para a cena
    this.prop = emPe(placa(.26, .19, 2000, null, { luz: true, viva: true }), .36, Y + .1116, .5876, .75);
    const gemea = new T.Mesh(this.prop.geometry, this.prop.material); emPe(gemea, -.36, Y + .1116, .5876, .75); this.add(this.telas[0], this.prop, gemea);
    this.halo = new T.Mesh(new T.SphereGeometry(.05, 16, 10), new T.MeshBasicMaterial({ color: '#ffcf33', transparent: true, opacity: .35, depthWrite: false })); this.halo.visible = false; this.add(this.halo);
    this.luz = new T.PointLight('#ffd9a0', 0, 2.6, 1.5); this.luz.position.set(0, 1.7, .1); this.add(this.luz);
    this.colocar(0, 0, 0);
  }
  // manete em esfera: o pé fica no console, o garfo gira (direção) e a esfera tomba (0 a 100%)
  unidade(x, z, tipo, lx, lz, va = 0) {
    const u = new T.Group(), cab = new T.Group(), alav = new T.Group(), real = new T.Group(), punho = new T.Object3D(), B = obra(.2), C = obra(.2), A = obra(.2);
    u.position.set(x, HT + .012, z); this.add(u);
    B.liso.cil(BR, 0, .013, 0, .074, .026, 40, 0, 0, .064).cil(BR, 0, .034, 0, .048, .018, 32, 0, 0, .042); B.fechar(u);
    const visor = emPe(placa(.072, .04, 2200, (q, w, h) => { q.fillStyle = '#060807'; q.fillRect(0, 0, w, h); }, { luz: true }), 0, .04, -.074, 1), pe = new T.Group(); pe.rotation.y = va; pe.add(visor); u.add(pe); // visor do pé, virado para a cadeira: carga de 0 a 100
    if (tipo && tipo !== 'tunel') {
      u.add(deitar(placa(.172, .172, 2600, (q, w) => { q.clearRect(0, 0, w, w); q.translate(w / 2, w / 2); q.strokeStyle = '#23272a'; for (let g = 0; g < 360; g += 10) { q.save(); q.rotate(g * PI / 180); q.lineWidth = g % 90 ? 3 : 7; q.beginPath(); q.moveTo(0, -w * .485); q.lineTo(0, -w * (g % 30 ? .455 : .44)); q.stroke(); q.restore(); } }, { alfa: true }), 0, .0022, 0));
      const seta = new T.Mesh(new T.ConeGeometry(.009, .02, 3), new T.MeshBasicMaterial({ color: '#ff8a2b' })); seta.rotation.x = -PI / 2; seta.position.set(0, .005, -.09); real.add(seta);
    } else if (tipo) { const m = new T.Mesh(new T.BoxGeometry(.012, .006, .012), new T.MeshBasicMaterial({ color: '#ff8a2b' })); m.position.set(0, .004, -.09); real.add(m); cab.rotation.y = PI / 2; }
    u.add(real);
    for (const l of [-1, 1]) C.liso.cr(BR, .006, l * .063 - .007, l * .063 + .007, -.045, .012, -.024, .024); C.fechar(cab); // garfo que segura a esfera
    A.liso.esf(BR, 0, 0, 0, .055, 28).cil('#565c61', -.052, 0, 0, .033, .012, 24, 0, PI / 2).cil('#565c61', .052, 0, 0, .033, .012, 24, 0, PI / 2).cil(CZ, 0, .06, 0, .012, .02, 12).cr(CZ, .007, -.038, .038, .068, .118, -.009, .009).cx('#e0b21a', -.024, .024, -.004, .004, -.0562, -.0535);
    A.fechar(alav); punho.position.y = LEN; alav.add(punho); alav.position.y = .05; cab.add(alav); cab.position.y = .04; u.add(cab);
    const rot = placa(.1, .026, 2400, escreve(tipo === 'tunel' ? NOME.tunel : tipo ? '' : 'BOW AZ', tipo ? '#1d2124' : '#656b70'), { alfa: true }); u.add(deitar(rot, lx, .0022, lz));
    return { u, cab, alav, real, visor, punho, rot };
  }
  colocar(x, z, giro, y = 0) {
    this.position.set(x, y, z); this.rotation.y = giro; const re = cos(giro) > 0; // virado para a popa, a esquerda do operador é boreste
    for (const U of this.us) if (U.m !== 'tunel') { U.k = (U.m === 'esq') === re ? 'be' : 'bb'; U.rot.tela(escreve(NOME[U.k])); } else U.k = 'tunel'; for (const U of this.us) U.lido = null;
  }
  atualizar(cmd, s) {
    const c = this.rotation.y, k = cos(c);
    for (const U of this.us) {
      const tun = U.k === 'tunel', f = s.falha === U.k, val = round((tun ? abs(cmd.tunel) : cmd[U.k].pot) * 100), real = round(abs(tun ? s.tunel.rot : s[U.k].rot) * 100), lido = `${val} ${real} ${f} ${tun && sign(cmd.tunel)}`;
      if (lido !== U.lido) { U.lido = lido; U.visor.tela((q, w, h) => { // visor do pé: número = ordem da manete; barra = carga que o propulsor entrega, na escala de 0 a 100
        q.fillStyle = '#060807'; q.fillRect(0, 0, w, h); q.fillStyle = tun ? '#e0b21a' : COR[U.k]; q.fillRect(0, 0, w * .06, h); q.textBaseline = 'middle'; q.textAlign = 'right';
        q.fillStyle = f ? '#ff5a4d' : '#4dff7a'; q.font = `700 ${h * .62}px ui-monospace, Menlo, Consolas, monospace`; q.fillText(f ? '---' : val, w * .96, h * .36);
        if (tun && cmd.tunel) { q.font = `700 ${h * .34}px ${FONTE}`; q.textAlign = 'left'; q.fillText(cmd.tunel > 0 ? 'BE' : 'BB', w * .12, h * .36); }
        const x0 = w * .12, L = w * .84, y = h * .74, a = h * .14; q.fillStyle = '#1f2a24'; q.fillRect(x0, y, L, a); q.fillStyle = f ? '#ff5a4d' : '#4dff7a'; q.fillRect(x0, y, L * real / 100, a);
        q.fillStyle = '#c9d3cd'; for (let i = 0; i <= 10; i++) q.fillRect(x0 + L * i / 10 - 1, y - (i % 5 ? h * .04 : h * .1), 2, i % 5 ? h * .04 : h * .1); q.fillStyle = '#fff'; q.fillRect(x0 + L * val / 100 - 2, y - h * .03, 4, a + h * .06);
      }); }
      if (U.k === 'tunel') { U.alav.rotation.x = cmd.tunel * TMAXT * k; U.real.position.x = s.tunel.rot * k * sin(TMAXT) * LEN; }
      else { U.cab.rotation.y = -cmd[U.k].ang - c; U.alav.rotation.x = -cmd[U.k].pot * TMAX; U.real.rotation.y = -s[U.k].ang - c; U.real.visible = s[U.k].rot > .02; }
    }
    const h = new Date(), hora = `${h.getHours()}:${String(h.getMinutes()).padStart(2, '0')}`; // relógio do teto e painel de avisos: só redesenha quando muda
    if (hora !== this.hora) { this.hora = hora; this.relogio.tela((q, a, b) => { rr(q, 0, 0, a, b, 8, '#07090a'); q.fillStyle = '#4dff7a'; q.font = `700 ${b * .8}px ui-monospace, Menlo, Consolas, monospace`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(hora, a / 2, b * .54); }); }
  }
  // telas pequenas (propulsores) e radar do teto. D é o mesmo pacote da tela de manobra
  painel(D) {
    const ver = D.frente === 'popa' ? -1 : 1, { s, cmd } = D, n2 = v => abs(v).toFixed(2).replace('.', ','), bordo = v => abs(v) < .005 ? '' : v > 0 ? 'BE ' : 'BB ';
    this.prop.tela((q, w, h) => {
      const cx = w / 2, cy = h * .5, e = h * .0088, t = (x, y, px, tx, cor = '#e8ecf2', al = 'center') => { q.font = `700 ${h * px}px ${FONTE}`; q.fillStyle = cor; q.textAlign = al; q.fillText(tx, x, y); };
      q.fillStyle = '#0a1030'; q.fillRect(0, 0, w, h); q.textBaseline = 'middle'; q.save(); q.translate(cx, cy); q.scale(1, ver);
      q.beginPath(); q.moveTo(0, -44 * e); q.quadraticCurveTo(9.5 * e, -30 * e, 9.5 * e, -18 * e); q.lineTo(9.5 * e, 42 * e); q.lineTo(-9.5 * e, 42 * e); q.lineTo(-9.5 * e, -18 * e); q.quadraticCurveTo(-9.5 * e, -30 * e, 0, -44 * e); q.closePath(); q.fillStyle = '#dfe5ee'; q.fill(); q.restore();
      const seta = (x, y, dx, dy, cor) => { q.strokeStyle = q.fillStyle = cor; q.lineWidth = h * .022; q.beginPath(); q.moveTo(x, y); q.lineTo(x + dx, y + dy); q.stroke(); const a = atan2(dy, dx); q.beginPath(); q.moveTo(x + dx + cos(a) * h * .05, y + dy + sin(a) * h * .05); q.lineTo(x + dx + cos(a + 2.3) * h * .04, y + dy + sin(a + 2.3) * h * .04); q.lineTo(x + dx + cos(a - 2.3) * h * .04, y + dy + sin(a - 2.3) * h * .04); q.fill(); };
      for (const k of ['bb', 'be']) { // azimutais: seta para onde empurra o navio, do tamanho da carga
        const lx = (k === 'be' ? 1 : -1) * ver, x = cx + lx * 5.5 * e, y = cy + 36 * e * ver, f = s.falha === k, r = s[k].rot, L = h * .2 * r, a = s[k].ang, cor = f ? '#ff5a4d' : '#ff8a2b';
        q.fillStyle = '#0a1030'; q.beginPath(); q.arc(x, y, h * .035, 0, 7); q.fill(); if (r > .02) seta(x, y, sin(a) * L * ver, -cos(a) * L * ver, cor);
        const tx = cx + lx * w * .3; t(tx, h * .12, .075, 'AZ ' + k.toUpperCase(), '#9fb1d9'); t(tx, h * .27, .15, f ? 'FALHA' : round(r * 100) + '%', f ? '#ff5a4d' : '#fff'); t(tx, h * .41, .075, `${P2((round(a * 180 / PI) + 360) % 360)}°   ordem ${round(cmd[k].pot * 100)}%`, '#9fb1d9');
      }
      const r = s.tunel.rot, f = s.falha === 'tunel', y = cy - 33 * e * ver; if (abs(r) > .02) seta(cx, y, r * h * .2 * ver, 0, f ? '#ff5a4d' : '#ff8a2b');
      const ty = ver < 0 ? h * .9 : h * .1; t(cx, ty, .075, `BOW THR  ${f ? 'FALHA' : round(abs(r) * 100) + '%' + (abs(r) > .02 ? (r > 0 ? ' BE' : ' BB') : '')}`, f ? '#ff5a4d' : '#fff');
    });
    this.radar.tela((q, w, h) => {
      const R = h * .36, cx = R + h * .04, cy = h / 2, x0 = cx + R + w * .035, t = (y, px, tx, cor = '#e4eef0') => { q.font = `700 ${h * px}px ${FONTE}`; q.fillStyle = cor; q.textAlign = 'left'; q.fillText(tx, x0, h * y); };
      q.fillStyle = '#04080b'; q.fillRect(0, 0, w, h); q.textBaseline = 'middle'; q.save(); q.beginPath(); q.arc(cx, cy, R, 0, 7); q.clip(); q.drawImage(this.telas[1].canvas, cx - R, cy - R, 2 * R, 2 * R);
      q.globalCompositeOperation = 'multiply'; q.fillStyle = '#9dffb0'; q.fillRect(cx - R, cy - R, 2 * R, 2 * R); q.globalCompositeOperation = 'source-over'; q.strokeStyle = 'rgba(120,255,160,.35)'; q.lineWidth = 2; for (const k of [.33, .66, 1]) { q.beginPath(); q.arc(cx, cy, R * k - 1, 0, 7); q.stroke(); } q.beginPath(); q.moveTo(cx, cy); q.lineTo(cx, cy - R); q.stroke(); q.restore();
      t(.07, .05, 'RUMO', '#7d98a1'); t(.15, .1, D.rumo); t(.28, .05, D.vel > .05 ? 'VANTE' : D.vel < -.05 ? 'RÉ' : 'PARADO', '#7d98a1'); t(.37, .12, abs(D.vel).toFixed(1).replace('.', ',') + ' nó', '#7dff9b');
      t(.51, .05, 'CAIMENTO PROA', '#7d98a1'); t(.59, .085, bordo(D.latProa) + n2(D.latProa), '#5ad1ff'); t(.7, .05, 'CAIMENTO POPA', '#7d98a1'); t(.78, .085, bordo(D.latPopa) + n2(D.latPopa), '#5ad1ff'); t(.87, .04, 'm/s', '#7d98a1'); t(.95, .05, 'ROT ' + (D.giro || '0') + '°/min', '#ffd166');
    });
  }
  alvos() { return this.us; }
  // p = onde a mão quer o punho, no referencial do navio (x boreste, z ré). Devolve true se passou por um encaixe.
  arrastar(id, p, cmd, enc = .06) {
    const v = new T.Vector3(), U = this.us.find(u => u.id === id); U.alav.getWorldPosition(v); this.parent.worldToLocal(v); const dx = p.x - v.x, dz = p.z - v.z;
    if (U.k === 'tunel') { let t = lim(asin(lim(dx / LEN, -1, 1)) / TMAXT, -1, 1); if (abs(t) < .07) t = 0; const e = !t && !!cmd.tunel; cmd.tunel = t; return e; }
    const o = cmd[U.k], h = hypot(dx, dz), antes = o.pot; let pot = lim(asin(min(1, h / LEN)) / TMAX, 0, 1); if (pot < .05) pot = 0;
    if (h > .022) { let a = atan2(dx, -dz); const q = round(a / (PI / 2)) * PI / 2; if (abs(norm(a - q)) < enc) a = norm(q); o.ang = a; }
    o.pot = pot; return !pot && !!antes;
  }
}

// ---- tela de manobra (conning): o que um passadiço mostra, sem ajudas de instrutor
const F = '"Arial Narrow", Arial, sans-serif';
export function conning(q, w, h, D) {
  const u = w / 100, cx = w * .5, cy = h * .42, esc = h * .0056, ver = D.frente === 'popa' ? -1 : 1, rot = '#7d98a1', num = '#e4eef0';
  const t = (s, x, y, px, cor = num) => { q.font = `700 ${px * u}px Barlow, ${F}`; q.fillStyle = cor; q.textAlign = 'center'; q.fillText(s, x, y); };
  q.fillStyle = '#05090c'; q.fillRect(0, 0, w, h); q.textBaseline = 'middle';
  t('RUMO', 13 * u, 4.5 * u, 2.7, rot); t(D.rumo, 13 * u, 10.5 * u, 6.6); t('RATE OF TURN °/min', 13 * u, 19 * u, 2.2, rot); t(D.giro || '0', 13 * u, 24.5 * u, 5, '#ffd166');
  { // escala da rate of turn, em cima: ±30°/min, ponteiro do lado para onde a proa vai
    const L = 21 * u, y = 5.5 * u, g = lim((D.giroN || 0) / 30, -1, 1) * L * ver; q.fillStyle = '#1c2a31'; q.fillRect(cx - L, y - 1.1 * u, 2 * L, 2.2 * u); q.fillStyle = '#ffd166'; q.fillRect(min(cx, cx + g), y - 1.1 * u, abs(g), 2.2 * u);
    q.fillStyle = '#5d7b85'; for (let i = -3; i <= 3; i++) q.fillRect(cx + i * L / 3 - .15 * u, y - 1.8 * u, .3 * u, 3.6 * u); t(ver < 0 ? 'BE' : 'BB', cx - L - 2.5 * u, y, 2.4, rot); t(ver < 0 ? 'BB' : 'BE', cx + L + 2.5 * u, y, 2.4, rot); t('ROT', cx, y + 3.6 * u, 2.2, rot);
  } t('VENTO', 13 * u, 32.5 * u, 2.7, rot); t(D.vento, 13 * u, 37.5 * u, 3.6);
  t('AVANÇO nó', 87 * u, 4.5 * u, 2.7, rot); t(`${abs(D.vel) < .05 ? '' : D.vel > 0 ? 'V ' : 'R '}${abs(D.vel).toFixed(1).replace('.', ',')}`, 87 * u, 10.5 * u, 6.6, '#7dff9b'); t('CARGA', 87 * u, 19 * u, 2.7, rot); t(D.carga + '%', 87 * u, 24.5 * u, 5, D.carga > 85 ? '#ff6b5e' : num);
  // navio e vetores de velocidade, como se vê olhando para o lado em que o operador está virado
  q.save(); q.translate(cx, cy); q.scale(1, ver); q.beginPath(); q.moveTo(0, -44 * esc); q.quadraticCurveTo(9.5 * esc, -30 * esc, 9.5 * esc, -18 * esc); q.lineTo(9.5 * esc, 42 * esc); q.lineTo(-9.5 * esc, 42 * esc); q.lineTo(-9.5 * esc, -18 * esc); q.quadraticCurveTo(-9.5 * esc, -30 * esc, 0, -44 * esc); q.closePath(); q.strokeStyle = '#5d7b85'; q.lineWidth = .5 * u; q.stroke(); q.restore();
  const seta = (x, y, dx, dy, cor) => { const l = hypot(dx, dy); if (l < 2) return; q.strokeStyle = q.fillStyle = cor; q.lineWidth = .9 * u; q.beginPath(); q.moveTo(x, y); q.lineTo(x + dx, y + dy); q.stroke(); const a = atan2(dy, dx); q.beginPath(); q.moveTo(x + dx + cos(a) * 2.2 * u, y + dy + sin(a) * 2.2 * u); q.lineTo(x + dx + cos(a + 2.2) * 1.8 * u, y + dy + sin(a + 2.2) * 1.8 * u); q.lineTo(x + dx + cos(a - 2.2) * 1.8 * u, y + dy + sin(a - 2.2) * 1.8 * u); q.fill(); };
  const lat = v => lim(v * 60 * u, -15 * u, 15 * u) * ver, yp = cy - 34 * esc * ver, yr = cy + 34 * esc * ver, m = v => abs(v).toFixed(2).replace('.', ',');
  seta(cx, yp, lat(D.latProa), 0, '#5ad1ff'); seta(cx, yr, lat(D.latPopa), 0, '#5ad1ff'); seta(cx, cy, 0, -lim(D.vel * 12 * u, -12 * u, 12 * u) * ver, '#7dff9b');
  t(m(D.latProa), cx + 24 * u, yp, 4.4, '#5ad1ff'); t('PROA m/s', cx - 25 * u, yp, 2.7, rot); t(m(D.latPopa), cx + 24 * u, yr, 4.4, '#5ad1ff'); t('POPA m/s', cx - 25 * u, yr, 2.7, rot);
  // propulsores: ordem (traço branco) e resposta (laranja)
  const barra = (x, nome, ord, real, falha, ang) => { const y = h - 8.5 * u, L = 24 * u; t(nome, x, y - 5 * u, 2.7, falha ? '#ff6b5e' : rot); q.fillStyle = '#1c2a31'; q.fillRect(x - L / 2, y - 1.6 * u, L, 3.2 * u); q.fillStyle = falha ? '#ff6b5e' : '#ff8a2b'; q.fillRect(ang == null ? x : x - L / 2, y - 1.6 * u, (ang == null ? real * L / 2 : real * L), 3.2 * u); q.fillStyle = '#fff'; q.fillRect((ang == null ? x + ord * L / 2 : x - L / 2 + ord * L) - .3 * u, y - 2.4 * u, .6 * u, 4.8 * u); t(falha ? 'FALHA' : `${round(abs(real) * 100)}%${ang == null ? '' : '   ' + P2((round(ang * 180 / PI) + 360) % 360) + '°'}`, x, y + 5 * u, 3.2, falha ? '#ff6b5e' : num); };
  const E = D.frente === 'popa' ? ['be', 'bb'] : ['bb', 'be'], s = D.s, c = D.cmd;
  barra(17 * u, 'AZ ' + E[0].toUpperCase(), c[E[0]].pot, s[E[0]].rot, s.falha === E[0], s[E[0]].ang); barra(83 * u, 'AZ ' + E[1].toUpperCase(), c[E[1]].pot, s[E[1]].rot, s.falha === E[1], s[E[1]].ang);
  barra(50 * u, 'BOW THRUSTER', c.tunel * ver, s.tunel.rot * ver, s.falha === 'tunel');
}
