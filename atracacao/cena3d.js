// Cena 3D (three.js): céu, água, porto, navio e passadiço. Só desenha: recebe o estado da física.
// A mesma cena serve à tela do computador, ao celular e ao óculos (WebXR): a câmera mora num "rig" preso ao navio.
import * as T from './vendor/three.min.js';
import { MEIA_LOA, POS, meiaBoca } from './navio.js';
import { empuxos } from './fisica.js';
import { OCUPADOS } from './cenario.js';
import { obra, textura, placa, remendo, GL, PERFIS, ajustaAniso, Malha } from './materiais.js';
import { navio, PISO } from './modelo.js';
import { Console } from './passadico.js';
const { PI, sin, cos, max, min, abs, hypot, floor } = Math;
const AMAR = '#e3b71f', PRETO = '#15171a';

const CEU = {
  v: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  f: `varying vec3 d; uniform vec3 sol,zen,hor,corSol,agua; uniform float nuv;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+17.;a*=.5;}return s;}
  void main(){ vec3 q=normalize(d); float y=max(q.y,0.), s=max(dot(q,sol),0.);
    vec3 c=mix(hor,zen,pow(y,.42)); c+=corSol*(pow(s,6.)*.12+pow(s,90.)*.5+smoothstep(.9993,.9997,s)*30.);
    if(q.y>0.){ vec2 p=q.xz/(q.y+.1)*1.1; float m=smoothstep(1.-nuv,1.45-nuv,fbm(p+3.7))*smoothstep(0.,.1,q.y), lz=clamp(fbm(p*1.9+sol.xz*.5)*1.5-.25,0.,1.);
      c=mix(c,mix(hor*.75+zen*.15,corSol*.95+hor*.25,lz)*(.55+.45*length(hor)),m*.92); }
    else c=mix(hor,agua*1.6,clamp(-q.y*5.,0.,1.));
    gl_FragColor=vec4(c,1.); }`,
};
const LUZ = {
  dia: { zen: '#2566ad', hor: '#c4dcec', sol: [.45, .75, -.5], corSol: '#fff3df', fSol: 3.3, amb: 1, exp: .82, nuv: .45, agua: '#0f4240', dn: 700, df: 2800, esp: .5 },
  tarde: { zen: '#2f4f86', hor: '#f0c090', sol: [-.8, .19, -.56], corSol: '#ffac62', fSol: 2.9, amb: .95, exp: .95, nuv: .55, agua: '#0e3338', dn: 600, df: 2500, esp: .45 },
  noite: { zen: '#02040a', hor: '#0a111b', sol: [-.4, .7, .3], corSol: '#9fb6dc', fSol: .12, amb: 1.6, exp: 1.2, nuv: .3, agua: '#04100f', dn: 300, df: 1500, esp: .12 },
};
// estações do passadiço: onde fica o operador (x, z no navio), para onde olha (a) e, na tela, de onde se vê
function estacao(vista, frente, interior) {
  const re = frente === 'popa', lado = vista === 'asabb' ? -1 : vista === 'asabe' ? 1 : 0, a = re ? PI : 0, f = re ? 1 : -1;
  if (!interior) { const p = lado ? [lado * 9, re ? -21.75 : -24.95] : [0, re ? -21.75 : -30.8]; return { p, a, o: [lado ? -lado * f * 1.2 : 0, -1.3], h: 1.95, y0: 0, pit: lado ? -.3 : re ? -.27 : -.1, con: [p[0], p[1] + f * .75, re ? 0 : PI] }; }
  // o console vai de uma ponta a outra de 1,56 m; o operador senta numa das cadeiras ao lado dele, fica em pé atrás, ou vai para a asa
  const c = lado ? [lado * 8.75, re ? -21.5 : -25.2] : [0, re ? -21.3 : -30.75], cad = vista === 'cadbb' ? -1 : vista === 'cadbe' ? 1 : 0, con = [c[0], c[1], re ? 0 : PI];
  if (cad) return { p: [cad * .88, c[1] - f * .62], a, o: [0, 0], h: 1.36, y0: 0, pit: -.34, con };
  if (lado) return { p: [lado * 9.85, c[1] - f * .75], a, o: [0, 0], h: 1.7, y0: lado * f * .25, pit: -.3, con };
  return { p: [0, c[1] - f * 1.02], a, o: [0, 0], h: 1.7, y0: 0, pit: re ? -.3 : -.2, con };
}

export class Cena {
  constructor(canvas, perfil) {
    const Q = this.q = PERFIS[perfil] || PERFIS.alta; ajustaAniso(Q.aniso);
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.xr.enabled = true;
    this.c = new T.Scene(); this.rig = new T.Group(); this.cam = new T.PerspectiveCamera(60, 1, .1, 5000); this.cam.rotation.order = 'YXZ'; this.rig.add(this.cam); this.c.add(this.rig); this.dpr = min(devicePixelRatio || 1, Q.dpr); this.zoom = 1;
    const sol = this.sol = new T.DirectionalLight('#fff', 2); sol.castShadow = true; sol.shadow.mapSize.set(Q.sombra, Q.sombra); sol.shadow.bias = -.0004; sol.shadow.normalBias = .05;
    Object.assign(sol.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 10, far: 620 }); this.c.add(sol, sol.target);
    // céu: desenhado uma vez num cubo, que vira fundo e luz ambiente
    const cor = () => ({ value: new T.Color() }); this.uc = { sol: { value: new T.Vector3() }, zen: cor(), hor: cor(), corSol: cor(), agua: cor(), nuv: { value: .4 } };
    this.ceu = new T.Scene(); this.ceu.add(new T.Mesh(new T.SphereGeometry(50, 48, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: this.uc, vertexShader: CEU.v, fragmentShader: CEU.f })));
    this.cubo = new T.WebGLCubeRenderTarget(Q.ceu, { type: Q.nome === 'leve' ? T.UnsignedByteType : T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); this.cubeCam = new T.CubeCamera(.1, 100, this.cubo); this.pmrem = new T.PMREMGenerator(r);
    // água: material físico (recebe sombra e reflete o céu), com ondas por mapa de normais e espelho do porto
    const tn = textura('agua').normalMap; this.ua = { tOnda: { value: tn }, tRefl: { value: null }, uT: { value: 0 }, uForca: { value: .6 }, uRefl: { value: 0 }, uRes: { value: new T.Vector2(1, 1) } };
    this.matAgua = remendo(new T.MeshStandardMaterial({ color: '#0f4240', roughness: .07, metalness: 0 }), false, s => {
      Object.assign(s.uniforms, this.ua);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tOnda,tRefl; uniform float uT,uForca,uRefl; uniform vec2 uRes; vec3 nOnda;')
        .replace('#include <normal_fragment_maps>', `{ vec2 p=vWp.xz; float dd=distance(cameraPosition,vWp);
          vec2 a=texture2D(tOnda,p/17.+uT*vec2(.017,.011)).xy+texture2D(tOnda,p/5.3-uT*vec2(.031,-.024)).xy*.6+texture2D(tOnda,p/71.+uT*vec2(.004,.007)).xy*1.1-1.35;
          nOnda=normalize(vec3(a*uForca/(1.+dd*.003),1.)); normal=normalize((viewMatrix*vec4(nOnda.x,nOnda.z,-nOnda.y,0.)).xyz); }`)
        .replace('#include <opaque_fragment>', `if(uRefl>.5){ vec2 q=gl_FragCoord.xy/uRes; vec4 pr=texture2D(tRefl,vec2(1.-q.x,q.y)+nOnda.xy*vec2(.05,.09)); float F=.02+.98*pow(1.-max(dot(normal,normalize(vViewPosition)),0.),5.); outgoingLight=mix(outgoingLight,pr.rgb,pr.a*min(1.,F*1.2+.05)); }\n#include <opaque_fragment>`);
    });
    this.agua = new T.Mesh(new T.PlaneGeometry(9000, 9000).rotateX(-PI / 2), this.matAgua); this.agua.receiveShadow = true; this.c.add(this.agua);
    if (Q.reflexo) { this.rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType }); this.cam2 = new T.PerspectiveCamera(); this.corte = [new T.Plane(new T.Vector3(0, 1, 0), -.03)]; this.ua.tRefl.value = this.rt.texture; }
    // navio, console e luzes de bordo
    this.nav = navio({ casco: '#b4232c', casa: '#f1efe8', nome: 'POSIDONIA PANTHER', detalhe: true }); this.c.add(this.nav);
    this.console = new Console(); this.console.visible = Q.interior; this.nav.add(this.console);
    this.holofote = new T.SpotLight('#ffe9c4', 0, 130, .95, .7, 1.4); this.holofote.position.set(0, 21.3, -19.3); this.holofote.target.position.set(0, 8, 18); this.nav.add(this.holofote, this.holofote.target);
    // espuma dos propulsores
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const q = cv.getContext('2d'), gr = q.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, '#fff'); gr.addColorStop(.5, '#777'); gr.addColorStop(1, '#000'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64);
    this.esp = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false }), 320); this.esp.frustumCulled = false; this.esp.renderOrder = 2; this.c.add(this.esp);
    this.pt = Array.from({ length: 320 }, () => ({ v: 0 })); this.ip = 0; this.ac = {}; this.nulo = new T.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < 320; i++) { this.esp.setMatrixAt(i, this.nulo); this.esp.setColorAt(i, new T.Color(0)); }
    this.olhar = { y: 0, p: 0 }; this.ajuste = { x: 0, z: 0, a: 0 }; this.med = []; this.v = new T.Vector3(); this.w = new T.Vector3(); this.bal = { a: 0, v: 0 }; this.raio = new T.Raycaster(); this.chave = '';
  }
  luz(modo) {
    const L = LUZ[modo] || LUZ.dia, U = this.uc, noite = modo === 'noite'; this.modo = modo; this.L = L;
    for (const k of ['zen', 'hor', 'corSol', 'agua']) U[k].value.set(L[k]); U.sol.value.set(...L.sol).normalize(); U.nuv.value = L.nuv;
    this.cubeCam.update(this.r, this.ceu); this.env?.dispose(); this.env = this.pmrem.fromCubemap(this.cubo.texture);
    Object.assign(this.c, { background: this.cubo.texture, environment: this.env.texture, environmentIntensity: L.amb, fog: new T.Fog(L.hor, L.dn, L.df) }); this.r.toneMappingExposure = L.exp;
    this.matAgua.color.set(L.agua); this.sol.color.set(L.corSol); this.sol.intensity = L.fSol; this.holofote.intensity = noite ? 9000 : 0; this.console.luz.intensity = noite ? .7 : modo === 'tarde' ? 1.6 : 2.4; this.console.luz.color.set(noite ? '#ffd9a0' : '#fff3e2'); // de dia, a claridade que entra pelas janelas
    this.c.traverse(o => { if (o.name === 'luzes') o.visible = noite; }); if (this.lamp) for (const l of this.lamp) l.visible = noite;
  }
  porto(cen, vento) {
    this.ua.uForca.value = .45 + vento * .045;
    if (this.base) { this.c.remove(this.base); this.base.children.forEach(o => { if (o.isMesh) { o.geometry.dispose(); if (o.tela) { o.material.map.dispose(); o.material.dispose(); } } }); }
    const B = this.base = new T.Group(), M = obra(0), Lz = new Malha(), L = cen.L, aj = cen.aj, H = 2.6, x0 = cen.oeste, x1 = cen.fim + 900, C = M.concreto, P = M.pintura;
    const con = '#b9b4a8', areia = '#dcc9a0', zc = aj.recuo, zf = 154, hh = 22, a = -aj.pier + 4, b = cen.fim + aj.pier - 4, aco = '#7d868a';
    GL.teto.value.set(a, b, zc, zf); GL.tetoH.value = hh + 1.3;
    C.cx(con, x0, x1, -8, H, L, zf + 60).cx(con, x0, -aj.pier, -8, H, 0, L).cx(con, cen.fim + aj.pier, x1, -8, H, 0, L); M.areia.cx(areia, x0, x1, -8, H - .1, zf + 60, zf + 700);
    // margem oposta: praia, restinga e estrada de terra
    M.areia.quad(areia, [x0, -1, -aj.bacia + 4], [x1, -1, -aj.bacia + 4], [x1, 2.4, -aj.bacia - 12], [x0, 2.4, -aj.bacia - 12]).cx('#c08a66', x0, x1, -8, 2.45, -aj.bacia - 42, -aj.bacia - 34);
    M.mato.cx('#5f7a49', x0, x1, -8, 2.4, -aj.bacia - 34, -aj.bacia - 12).cx('#8d9163', x0, x1, -8, 2.4, -aj.bacia - 700, -aj.bacia - 42);
    for (const p of cen.obstaculos.filter(o => o.tipo === 'pier')) {
      const d0 = p.e0 >= 0 ? .45 : 0, d1 = p.e1 <= cen.fim ? .45 : 0; C.cx(con, p.e0 + d0, p.e1 - d1, -8, H, 0, L); P.cx(AMAR, p.e0 + d0, p.e1 - d1, H, H + .02, 0, .5);
      for (const [x, l] of [[p.e0, -1], [p.e1, 1]]) {
        if (x < 0 || x > cen.fim) continue; const f = (m, d0, d1, ...r) => m.cx(r[0], min(x - l * d0, x - l * d1), max(x - l * d0, x - l * d1), ...r.slice(1));
        f(P, .45, 1, AMAR, H, H + .02, 0, L); f(C, .3, .5, '#8e897e', H - .5, H - .02, 0, L); // face da defensa = linha do slip
        for (let z = 1.6; z < L; z += 4) M.borracha.cr(PRETO, .14, min(x, x - l * .5), max(x, x - l * .5), -.7, H - .12, z - .55, z + .55);
        for (let z = 4; z < L; z += 12) { M.metal.cil('#2d3336', x - l * 1.5, H + .35, z, .3, .7, 14, 0, 0, .24); M.metal.cil('#2d3336', x - l * 1.5, H + .74, z, .44, .14, 14); }
        for (let z = zc + .6; z < L + 18; z += 13) { f(P, 2.7, 3.15, aco, H, hh, z - .22, z + .22); f(C, 2.5, 3.35, '#9a958a', H, H + .5, z - .42, z + .42); }
        M.borracha.cil(PRETO, x - l * .62, .9, .55, .72, 4.4, 16);
      }
    }
    // cobertura: telha ondulada, tesouras, terças, fechamento e armazém atrás
    M.ondulado.cx('#d9cfbd', a, b, hh + .52, hh + .8, zc, zf).cx('#cfc6b5', a, b, H, hh, L + 18, L + 18.4); for (const x of [a, b]) M.ondulado.cx('#cfc6b5', x - .15, x + .15, H, hh, zc + 8, zf);
    P.cx('#28536b', a, b, hh - 2.4, hh + 1.2, zc - .2, zc + .2);
    for (let z = zc + .6; z < L + 18; z += 13) { P.cx(aco, a, b, hh - .9, hh - .55, z - .16, z + .16).cx(aco, a, b, hh + .2, hh + .5, z - .16, z + .16); for (let x = a + 2; x < b; x += 6.3) P.barra(aco, [x, hh - .72, z], [x + 3.15, hh + .35, z], .09, 4).barra(aco, [x + 3.15, hh + .35, z], [x + 6.3, hh - .72, z], .09, 4); }
    for (let x = a + 3; x < b; x += 6.3) P.cx(aco, x - .09, x + .09, hh + .3, hh + .52, zc, L + 18);
    for (let i = 0; i < 3; i++) for (const z of [24, 90]) M.ondulado.cx('#8d877b', cen.fim * (i + .5) / 3 - 1, cen.fim * (i + .5) / 3 + 1, hh + .8, hh + 2, z, z + 44);
    cen.slips.forEach(s => {
      const m = s.eixo; for (let x = s.e0 + 3; x < s.e1 - 1; x += 5) M.borracha.cr(PRETO, .14, x - .8, x + .8, -.7, H - .12, L - .5, L + .02);
      C.cx('#8e897e', s.e0, s.e1, H - .5, H, L - .2, L + .3); P.cx(AMAR, s.e0, s.e1, H, H + .02, L + .3, L + .8);
      for (const z of [zc + 14, zc + 40]) { P.cx(AMAR, s.e0 - 2.6, s.e1 + 2.6, hh - 2.9, hh - 1.8, z - .45, z + .45).cx('#39434a', m + 3, m + 6, hh - 3.6, hh - 2.9, z - 1, z + 1); }
      for (const z of [zc + 4, zc + 24, zc + 46]) for (const l of [-1, 1]) { Lz.cx('#fff0c0', m + l * 9 - .8, m + l * 9 + .8, hh - 1.25, hh - 1.2, z - .3, z + .3); P.cx('#3a3f42', m + l * 9 - .9, m + l * 9 + .9, hh - 1.2, hh - .95, z - .4, z + .4); }
      const pl = placa(9, 3.4, 28, (q, w, h) => { q.fillStyle = s === cen.alvo ? '#ffcf33' : '#28536b'; q.fillRect(0, 0, w, h); q.fillStyle = s === cen.alvo ? '#14222b' : '#fff'; q.font = `700 ${h * .86}px Barlow, "Arial Narrow", sans-serif`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(`SLIP ${s.num}`, w / 2, h * .55); });
      pl.position.set(m, hh - .6, zc - .22); pl.rotation.y = PI; B.add(pl);
    });
    let sm = 7; const rd = () => (sm = (sm * 16807) % 2147483647) / 2147483647, cores = ['#2b6a8f', '#c9772c', '#a83232', '#d8d5cc', '#4c7a55'];
    // pátios dos cais retos, silos, armazéns, guindastes, postes e dique flutuante ao norte
    for (const [e0, e1] of [[-100, -20], [cen.fim + 24, cen.fim + 190]]) for (let x = e0; x < e1; x += 15) for (let k = 0; k < 5; k++) if (rd() > .45) { const h = 1 + floor(rd() * 2.4), z = 34 + k * 12; for (let i = 0; i < h; i++) M.ondulado.cx(cores[floor(rd() * 5)], x, x + 6.06, H + i * 2.6, H + (i + 1) * 2.59, z, z + 2.44); }
    for (const z of [-26, 26]) P.cx('#b8433f', -190 + z - 2, -190 + z + 2, 0, 17, -14, 84); P.cx('#9c3531', -214, -166, -4, 3, -14, 84);
    for (const [x, w, z, d, h] of [[-330, 80, 60, 60, 12], [cen.fim + 210, 60, 70, 50, 13], [cen.fim + 330, 120, 60, 110, 16], [cen.fim + 520, 110, 70, 90, 15]]) { M.ondulado.cx('#e4e3dc', x, x + w, H, H + h, z, z + d).cx('#b9beba', x - .5, x + w + .5, H + h, H + h + .6, z - .5, z + d + .5); }
    for (const e of [-60, -48, -36, cen.fim + 70, cen.fim + 82]) { P.cil('#e9e7df', e, H + 10, 100, 4.6, 16, 24).cil('#e9e7df', e, H + 19.5, 100, 4.6, 3, 24, 0, 0, .8).cil(aco, e, H + 1, 100, 4.8, 2, 24); }
    for (const e of [-30, cen.fim + 30, cen.fim + 118]) { P.cil('#d98a1e', e, H + 6, 9, 1.1, 12, 16).cx('#d98a1e', e - 2, e + 2, H + 11, H + 14, 7, 12).barra('#d98a1e', [e, H + 13, 10], [e + 13, H + 27, 22], .6, 8); }
    for (let x = -300; x < 900; x += 60) if (x < -20 || x > cen.fim + 10) { M.metal.cil('#8b9296', x, H + 12, 28, .3, 24, 8); Lz.cx('#fff0c0', x - 1.2, x + 1.2, H + 24, H + 24.5, 27.6, 28.4); }
    const moita = new T.IcosahedronGeometry(1, 1), n = floor(420 * this.q.grama); for (let i = 0; i < n; i++) { const perto = i % 2, z = -aj.bacia - (perto ? 14 + rd() * 18 : 44 + rd() * 350), r = perto ? 1.2 + rd() * 2.2 : 1.5 + rd() * 3; M.mato.geo(moita, rd() > .5 ? '#4f6d3c' : '#6b8450', -500 + rd() * 1500, 2.3 + r * .3, z, rd() * 3); }
    M.fechar(B, ['areia', 'mato']); const lz = Lz.fim(new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); lz.castShadow = lz.receiveShadow = false; lz.name = 'luzes'; B.add(lz);
    // navios nos slips e nos cais retos
    this.viz ??= navio({ casco: '#d96a1f', casa: '#efe6cf' }); this.viz2 ??= navio({ casco: '#2f7a5c', casa: '#f1efe8' });
    for (const i of OCUPADOS) { const s = cen.slips[i]; if (s === cen.alvo) continue; const o = (i % 4 ? this.viz : this.viz2).clone(); o.position.set(s.eixo, -5.2, L - 3 - MEIA_LOA); B.add(o); }
    cen.cais.forEach((c, i) => { const o = (i === 1 ? this.viz2 : this.viz).clone(); o.position.set(c.e, -5.2, -10.4); o.rotation.y = -c.psi * PI / 2; B.add(o); });
    this.lamp = [[-14, 900], [-44, 900], [16, 420]].map(([n, f]) => { const l = new T.PointLight('#ffe2a8', f, 95, 1.6); l.position.set(cen.alvo.eixo, 18, -n); B.add(l); return l; });
    this.c.add(B); this.luz(this.modo || 'dia');
  }
  tamanho(w, h) {
    if (this.r.xr.isPresenting || (w === this.w && h === this.h && this.dd === this.dpr)) return; this.w = w; this.h = h; this.dd = this.dpr; this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h;
    this.r.getDrawingBufferSize(this.ua.uRes.value); if (this.rt) this.rt.setSize(max(2, round2(this.ua.uRes.value.x * this.q.reflexo)), max(2, round2(this.ua.uRes.value.y * this.q.reflexo)));
  }
  esteira(s, dt) {
    const F = empuxos(s), cs = cos(s.psi), sn = sin(s.psi);
    for (const k in F) {
      const f = hypot(F[k].fx, F[k].fy) / 343e3; this.ac[k] = (this.ac[k] || 0) + dt * (f > .015 ? 2 + f * 9 : 0); if (this.ac[k] < 1) continue; this.ac[k] = 0;
      const dx = -F[k].fx, dy = -F[k].fy, l = hypot(dx, dy), o = POS[k], sai = k === 'tunel' ? meiaBoca(o.x) + 1 : 5, x = o.x + dx / l * sai, y = o.y + dy / l * sai, v = 1.2 + 5 * Math.sqrt(f), a = (Math.random() - .5) * .35, vx = dx / l * v - dy / l * v * a, vy = dy / l * v + dx / l * v * a;
      this.pt[this.ip = (this.ip + 1) % 320] = { v: 1, f: min(1, .35 + f), x: s.e + x * sn + y * cs, z: -(s.n + x * cs - y * sn), vx: vx * sn + vy * cs, vz: -(vx * cs - vy * sn), r: 2.5 };
    }
    const m = new T.Matrix4(), c = new T.Color(), esc = this.L.esp;
    this.pt.forEach((p, i) => { if (p.v <= 0) { if (p.v > -1) { this.esp.setMatrixAt(i, this.nulo); p.v = -1; } return; } p.v -= dt / 9; const q = Math.exp(-dt * .35); p.vx *= q; p.vz *= q; p.x += p.vx * dt; p.z += p.vz * dt; p.r += dt * 1.1; m.makeScale(p.r * 2, 1, p.r * 2).setPosition(p.x, .06 + i * .0004, p.z); this.esp.setMatrixAt(i, m); this.esp.setColorAt(i, c.setScalar(max(0, p.v) * p.f * esc)); });
    this.esp.instanceMatrix.needsUpdate = this.esp.instanceColor.needsUpdate = true;
  }
  // vista: passadico | asabb | asabe | drone; frente: 'popa' | 'proa'. No óculos não há drone: fica-se no passadiço.
  desenhar(s, calado, vista, frente, dt, cmd) {
    const N = this.nav, xr = this.r.xr.isPresenting, C = this.cam, R = this.rig, v = this.v; if (xr && vista === 'drone') vista = 'passadico';
    // banda: o empuxo lateral e o toque na defensa inclinam um pouco o navio
    const E = empuxos(s), alvo = -(E.bb.fy + E.be.fy + E.tunel.fy) * 2.2e-8, B = this.bal; B.v += dt * ((alvo - B.a) * .5 - B.v * .35) + (s.contato ? dt * .004 * Math.sign(s.contato.y) * min(1, s.contato.vel * 8) : 0); B.a += dt * B.v;
    N.position.set(s.e, -calado + .04 * sin(s.t * .5), -s.n); N.rotation.set(0, -s.psi, B.a + .003 * sin(s.t * .42)); N.updateMatrixWorld();
    this.ua.uT.value = s.t % 3000; this.esteira(s, dt);
    const e = estacao(vista, frente, this.q.interior), ch = vista + frente; if (ch !== this.chave) { this.chave = ch; this.console.colocar(e.con[0], e.con[1], e.con[2], PISO); this.ajuste = { x: 0, z: 0, a: 0 }; }
    if (cmd) this.console.atualizar(cmd, s);
    if (vista === 'drone') {
      const a = -s.psi + (frente === 'popa' ? PI : 0) + this.olhar.y, d = 105, h = 62 + this.olhar.p * 90; R.position.set(0, 0, 0); R.rotation.set(0, 0, 0); C.position.set(s.e + sin(a) * d, max(8, h), -s.n + cos(a) * d); C.lookAt(s.e, 4, -s.n); C.near = 1;
    } else {
      const J = this.ajuste, a = e.a + J.a, c = cos(e.a), d = sin(e.a); v.set(e.p[0] + J.x * c + J.z * d, PISO, e.p[1] - J.x * d + J.z * c).applyMatrix4(N.matrixWorld); R.position.copy(v); R.rotation.set(0, -s.psi + a, 0); C.near = .08;
      if (!xr) { C.position.set(e.o[0], e.h, e.o[1]); C.rotation.set(e.pit + this.olhar.p, e.y0 + this.olhar.y, 0); } else this.vr?.assenta(R, e, vista);
    }
    if (!xr) { const ret = this.h > this.w, f = (vista === 'drone' ? (ret ? 62 : 48) : ret ? 78 : vista.startsWith('cad') ? 68 : 62) / this.zoom; if (C.fov !== f || C.ultimoNear !== C.near) { C.fov = f; C.ultimoNear = C.near; C.updateProjectionMatrix(); } }
    R.updateMatrixWorld(true); if (xr) this.vr?.quadro(cmd);
    const t = this.sol.target.position.set(floor(s.e / 4) * 4, 0, floor(-s.n / 4) * 4); this.sol.position.copy(t).addScaledVector(this.uc.sol.value, 300);
    this.ua.uRefl.value = 0; if (this.rt && !xr && this.sol.shadow.map) this.espelho(); // só depois que a sombra do sol existe
    this.r.render(this.c, C);
  }
  // reflexo do porto e do casco na água: a cena vista de uma câmera espelhada no plano d'água
  espelho() {
    const r = this.r, C = this.cam, K = this.cam2, v = this.v, w = this.w3 ??= new T.Vector3(), u = this.u3 ??= new T.Vector3(); C.updateMatrixWorld(); C.getWorldPosition(v); C.getWorldDirection(w); u.set(0, 1, 0).transformDirection(C.matrixWorld);
    Object.assign(K, { fov: C.fov, aspect: C.aspect, near: C.near, far: C.far }); K.updateProjectionMatrix(); K.position.set(v.x, -v.y, v.z); K.up.set(u.x, -u.y, u.z); K.lookAt(v.x + w.x, -v.y - w.y, v.z + w.z);
    const fundo = this.c.background; this.c.background = null; this.agua.visible = this.esp.visible = false; r.clippingPlanes = this.corte; r.shadowMap.autoUpdate = false; r.setClearAlpha(0); r.setRenderTarget(this.rt); r.clear(); r.render(this.c, K);
    r.setRenderTarget(null); r.setClearAlpha(1); r.shadowMap.autoUpdate = true; r.clippingPlanes = []; this.agua.visible = this.esp.visible = true; this.c.background = fundo; this.ua.uRefl.value = 1;
  }
  // mouse ou toque nas manetes 3D: x, y em coordenadas de -1 a 1 da tela
  mira(x, y) { this.raio.setFromCamera(new T.Vector2(x, y), this.cam); return this.raio.ray; }
  pegar(x, y) {
    if (!this.console.visible || this.chave.startsWith('drone')) return null; const r = this.mira(x, y), p = new T.Vector3(); let m = null;
    for (const a of this.console.alvos()) { a.punho.getWorldPosition(p); const d = r.distanceToPoint(p), l = p.distanceTo(r.origin); if (d < .055 && (!m || l < m.l)) m = { id: a.id, l, h: p.y, k0: this.nav.worldToLocal(p.clone()) }; }
    if (m) { m.p0 = this.noPlano(r, m.h); m.x0 = x; m.y0 = y; } return m && m.p0 ? m : null;
  }
  noPlano(r, h) { if (abs(r.direction.y) < .05) return null; const t = (h - r.origin.y) / r.direction.y; return t < 0 || t > 4 ? null : this.nav.worldToLocal(r.at(t, new T.Vector3())); }
  // A direção é a do mouse sobre o console (encaixa a 7° de vante, ré e través). O curso vem do caminho na tela:
  // um quinto da altura leva de 0 a 100%, porque a manete é vista quase de lado e a profundidade enganaria.
  arrastar(g, x, y, cmd) {
    const p = this.noPlano(this.mira(x, y), g.h); if (!p) return false; const d = p.sub(g.p0), l = hypot(d.x, d.z), f = min(1, hypot((x - g.x0) * this.cam.aspect, y - g.y0) / .4);
    return this.console.arrastar(g.id, l > 1e-4 ? d.multiplyScalar(.105 * sin(f * .96) / l).add(g.k0) : g.k0.clone(), cmd, .12);
  }
  // baixa a resolução se o aparelho não acompanhar
  ritmo(ms) { if (this.r.xr.isPresenting) return; this.med.push(ms); if (this.med.length < 90) return; const m = this.med.sort((a, b) => a - b)[60]; this.med = []; if (m > 30 && this.dpr > .9) this.dpr = max(.85, this.dpr - .3); else if (m > 36 && this.rt) { this.rt.dispose(); this.rt = null; } } // sem folga: desliga o espelho d'água
}
const round2 = x => Math.round(x / 2) * 2;
