// Modo VR (WebXR) para óculos como o Quest: senta o operador na cadeira, deixa pegar as manetes com o controle ou com a mão
// e põe o instrutor e os botões numa prancheta à frente. Não depende da tela 2D: tudo o que se usa na manobra está aqui.
import * as T from './vendor/three.min.js';
import { placa } from './materiais.js';
const { min, max, abs, PI } = Math;
const FONTE = 'Barlow, "Arial Narrow", sans-serif', W = .46, H = .3, PX = 1300, ALCANCE = .1;
const BOTOES = [['pausa', 'Pausar'], ['ajuda', 'Instrutor'], ['vista', 'Vista'], ['frente', 'Proa/Popa'], ['zero', 'Zerar'], ['centro', 'Centrar'], ['sair', 'Sair do VR']], FIM = [['repetir', 'Repetir'], ['sair', 'Sair do VR']];
const DEDOS = ['thumb-tip', 'index-finger-tip', 'middle-finger-tip', 'ring-finger-tip', 'pinky-finger-tip', 'wrist'];
// retângulos dos botões na prancheta, em fração da largura e da altura (origem em cima, à esquerda)
const grade = L => L.map(([id, nome], i) => { const n = L.length > 4 ? 4 : L.length, lin = i / n | 0, col = i % n, k = lin ? L.length - n : n, w = 1 / k; return { id, nome, x: col * w + .012, y: L.length > 4 ? .56 + lin * .22 : .72, w: w - .024, h: L.length > 4 ? .19 : .24 }; });

export class VR {
  // cena: a Cena 3D. G: o que a tela sabe — cmd(), pode(), acao(nome), painel()
  constructor(cena, G) {
    this.cena = cena; this.G = G; this.sessao = null; this.h0 = new T.Vector3(0, 1.2, 0); this.v = new T.Vector3(); this.u = new T.Vector3(); this.maos = []; this.tAnt = {}; this.med = []; this.tCentro = 0; this.tBot = 0;
    const r = cena.r, rig = cena.rig, pele = new T.MeshBasicMaterial({ color: '#f2efe6' }), ponta = new T.SphereGeometry(.009, 10, 8);
    for (let i = 0; i < 2; i++) {
      const c = r.xr.getController(i), g = r.xr.getControllerGrip(i), h = r.xr.getHand(i), m = { c, g, h, n: 0, pega: null, dentro: false, lado: '', dedos: DEDOS.map(() => new T.Mesh(ponta, pele)) };
      const corpo = new T.Mesh(new T.CylinderGeometry(.016, .02, .1, 12), new T.MeshStandardMaterial({ color: '#2b2f33', roughness: .6 })); corpo.rotation.x = -PI / 2.6; corpo.position.set(0, -.01, .03); g.add(corpo);
      m.bico = new T.Mesh(new T.SphereGeometry(.012, 12, 8), pele); c.add(m.bico); for (const d of m.dedos) { d.visible = false; rig.add(d); }
      const ap = d => () => { m.n = max(0, m.n + d); if (d < 0 && !m.n) m.pega = null; }; c.addEventListener('selectstart', ap(1)); c.addEventListener('selectend', ap(-1)); c.addEventListener('squeezestart', ap(1)); c.addEventListener('squeezeend', ap(-1));
      c.addEventListener('connected', e => { m.lado = e.data.handedness; m.fonte = e.data; }); c.addEventListener('disconnected', () => { m.n = 0; m.pega = null; m.fonte = null; });
      rig.add(c, g, h); this.maos.push(m);
    }
    this.tab = placa(W, H, PX, null, { luz: true, lados: T.DoubleSide }); this.tab.visible = false; this.tab.rotation.x = -.85; rig.add(this.tab);
    cena.vr = this;
  }
  static async suporta() { try { return !!(await navigator.xr?.isSessionSupported('immersive-vr')); } catch { return false; } }
  get ativo() { return !!this.sessao; }
  async entrar() {
    if (this.sessao) return; const r = this.cena.r, s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] });
    r.xr.setReferenceSpaceType('local-floor'); try { r.xr.setFoveation(1); } catch { /* o aparelho não tem */ } await r.xr.setSession(s);
    this.sessao = s; this.tab.visible = true; this.chave = ''; this.tCentro = .6; this.med = []; this.G.acao('entrou');
    s.addEventListener('end', () => { this.sessao = null; this.tab.visible = false; for (const m of this.maos) { m.n = 0; m.pega = null; for (const d of m.dedos) d.visible = false; } this.cena.console.halo.visible = false; this.cena.w = this.cena.h = 0; this.G.acao('saiu'); });
  }
  sair() { this.sessao?.end().catch(() => {}); }
  // a cabeça de quem entrou passa a ser o ponto do olho na cadeira; a prancheta fica à frente, abaixo do olhar
  centrar() { const p = this.cena.cam.position; if (p.y < .3) return; this.h0.copy(p); this.tab.position.set(p.x, p.y - .43, p.z - .47); }
  // chamado pela cena depois de pôr o rig na estação: leva a cabeça calibrada para o olho da estação
  assenta(R, e, vista) { const h = this.h0; R.translateX(-h.x); R.translateY(e.h - h.y); R.translateZ(-h.z - (vista.startsWith('cad') ? .3 : 0)); } // no óculos a cadeira chega mais perto: o bow thruster fica quase ao lado
  // ponta que pega e aperta, no referencial do rig: dedo indicador se a mão é rastreada, senão o bico do controle
  ponta(m, v) { const j = m.h.joints?.['index-finger-tip']; if (j && m.h.visible && j.visible) return v.copy(j.position); return m.c.visible ? v.copy(m.c.position) : null; }
  // ponto firme para arrastar: na mão, a base do indicador (a ponta se mexe ao fechar a pinça)
  firme(m, v) { const j = m.h.visible && m.h.joints?.['index-finger-phalanx-proximal']; return j && j.visible ? v.copy(j.position) : this.ponta(m, v); }
  quadro(cmd) {
    if (!this.sessao) return; const C = this.cena, K = C.console, rig = C.rig, G = this.G, v = this.v, u = this.u, t = performance.now(), dt = min(.1, (t - (this.tQ || t)) / 1000); this.tQ = t;
    if (this.tCentro > 0 && (this.tCentro -= dt) <= 0) this.centrar();
    const alvos = G.pode() ? K.alvos() : [], BT = this.botoes || []; let perto = null, dPerto = ALCANCE;
    for (const m of this.maos) {
      const mao = !!(m.h.visible && m.h.joints?.['index-finger-tip']); m.bico.visible = !mao; DEDOS.forEach((n, i) => { const j = mao && m.h.joints[n]; m.dedos[i].visible = !!j; if (j) m.dedos[i].position.copy(j.position); });
      const p = this.ponta(m, v); if (!p) { m.pega = null; continue; }
      // prancheta: encostar a ponta num botão aperta
      const q = this.tab.worldToLocal(rig.localToWorld(u.copy(p))), fx = q.x / W + .5, fy = .5 - q.y / H, b = abs(q.z) < .025 && BT.find(b => fx > b.x && fx < b.x + b.w && fy > b.y && fy < b.y + b.h);
      if (b && !m.dentro && t - this.tBot > 450) { this.tBot = t; this.vibra(m, .6, 40); this.aperta(b.id); } m.dentro = !!b;
      // manetes
      const f = rig.localToWorld(this.firme(m, this.w ||= new T.Vector3())); rig.localToWorld(u.copy(p));
      if (m.pega) {
        if (!alvos.length) { m.pega = null; continue; }
        if (K.arrastar(m.pega.id, C.nav.worldToLocal(f.add(m.pega.d)), cmd, .08)) this.vibra(m, .8, 35);
      } else for (const a of alvos) {
        const d = a.punho.getWorldPosition(v).distanceTo(u); if (d > ALCANCE) continue;
        if (m.n) { m.pega = { id: a.id, d: v.clone().sub(f) }; this.vibra(m, .4, 25); break; } if (d < dPerto) { dPerto = d; perto = v.clone(); }
      }
    }
    K.halo.visible = !!perto; if (perto) K.worldToLocal(K.halo.position.copy(perto));
    this.controles(dt); if (t - (this.tTab || 0) > 150) { this.tTab = t; this.desenha(G.painel()); }
    // sem folga no óculos: tira a sombra do sol, que é o que mais pesa
    this.med.push(dt); if (this.med.length >= 150) { const md = this.med.sort((a, b) => a - b)[75]; this.med = []; if (md > .0165 && C.sol.castShadow) { C.sol.castShadow = false; console.info('VR: sombras desligadas para manter o ritmo'); } }
  }
  vibra(m, f, ms) { try { m.fonte?.gamepad?.hapticActuators?.[0]?.pulse(f, ms); } catch { /* sem vibração */ } }
  aperta(id) { if (id === 'centro') this.centrar(); else if (id === 'sair') this.sair(); else this.G.acao(id); this.chave = ''; }
  // botões dos controles: A/X pausa, B/Y instrutor, apertar o direcional troca a vista; direcional direito vira, esquerdo ajusta a cadeira
  controles(dt) {
    const J = this.cena.ajuste;
    for (const f of this.sessao.inputSources) {
      const g = f.gamepad; if (!g || f.hand) continue; const k = f.handedness, ant = this.tAnt[k] ||= {}, bt = i => !!g.buttons[i]?.pressed, sobe = (n, a) => { const r = a && !ant[n]; ant[n] = a; return r; };
      if (sobe('a', bt(4))) this.aperta('pausa'); if (sobe('b', bt(5))) this.aperta('ajuda'); if (sobe('t', bt(3))) this.aperta('vista');
      const x = g.axes[2] || 0, y = g.axes[3] || 0;
      if (k === 'right') { if (sobe('e', x < -.7)) J.a += PI / 6; if (sobe('d', x > .7)) J.a -= PI / 6; }
      else { if (abs(x) > .2) J.x = min(.5, max(-.5, J.x + x * dt * .3)); if (abs(y) > .2) J.z = min(.5, max(-.5, J.z + y * dt * .3)); }
    }
  }
  desenha(P) {
    const L = grade(P.fim ? FIM : BOTOES), k = JSON.stringify(P); if (k === this.chave) return; this.chave = k; this.botoes = L;
    this.tab.tela((q, w, h) => {
      q.fillStyle = P.alerta ? '#3b1512' : '#0d161c'; q.fillRect(0, 0, w, h); q.textBaseline = 'middle';
      const quebra = (t, px, y, cor, maxL) => { q.font = `600 ${px}px ${FONTE}`; q.fillStyle = cor; q.textAlign = 'left'; const pal = String(t).split(' '); let l = '', n = 0; for (const p of pal) { if (q.measureText(l + p).width > w - 36 && l) { if (++n > maxL) break; q.fillText(l.trim(), 18, y); y += px * 1.18; l = ''; } l += p + ' '; } if (n < maxL && l.trim()) { q.fillText(l.trim(), 18, y); y += px * 1.18; } return y; };
      q.font = `700 ${h * .062}px ${FONTE}`; q.fillStyle = '#8fb0bb'; q.textAlign = 'left'; q.fillText(P.tit, 18, h * .055); q.textAlign = 'right'; q.fillText(P.dir || '', w - 18, h * .055);
      let y = h * .15; for (const [t, cor, px, n] of P.linhas) y = quebra(t, h * (px || .07), y, cor || '#fff', n || 2) + h * .012;
      for (const b of L) { const on = P.ligado?.[b.id]; q.fillStyle = b.id === 'sair' ? '#7a1f1b' : on ? '#ffd23d' : '#2a3c47'; q.beginPath(); q.roundRect(b.x * w, b.y * h, b.w * w, b.h * h, 10); q.fill(); q.fillStyle = on ? '#14222b' : '#fff'; q.font = `700 ${h * .058}px ${FONTE}`; q.textAlign = 'center'; q.fillText(P.nomes?.[b.id] || b.nome, (b.x + b.w / 2) * w, (b.y + b.h / 2) * h); }
    });
  }
}
