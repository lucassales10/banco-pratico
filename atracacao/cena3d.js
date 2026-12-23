// Cena 3D (three.js). Só desenha: recebe o estado da física e uma câmera. O mesmo módulo pode alimentar um óculos de VR.
import * as T from './vendor/three.min.js';
import { FICHA, MEIA_LOA, SUPER, meiaBoca, POS } from './navio.js';
import { empuxos } from './fisica.js';
import { OCUPADOS } from './cenario.js';
const { PI, sin, cos, max, min } = Math;

// junta tudo num só desenho com cor por vértice (celular agradece)
class Malha {
  constructor() { this.p = []; this.c = []; this.m = new T.Matrix4(); this.k = new T.Color(); }
  geo(g, cor, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    const q = g.index ? g.toNonIndexed() : g; this.m.makeRotationFromEuler(new T.Euler(rx, ry, rz)).setPosition(x, y, z);
    const a = q.attributes.position, v = new T.Vector3(); this.k.set(cor);
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(this.m); this.p.push(v.x, v.y, v.z); this.c.push(this.k.r, this.k.g, this.k.b); }
    return this;
  }
  cx(cor, x0, x1, y0, y1, z0, z1) { return this.geo(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), cor, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); }
  cil(cor, x, y, z, r, h, n = 10, rx = 0, rz = 0) { return this.geo(new T.CylinderGeometry(r, r, h, n), cor, x, y, z, 0, rx, rz); }
  tri(cor, ...pts) { this.k.set(cor); for (const p of pts) { this.p.push(...p); this.c.push(this.k.r, this.k.g, this.k.b); } return this; }
  quad(cor, a, b, c, d) { return this.tri(cor, a, b, c, a, c, d); }
  fim(mat) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); g.computeBoundingSphere(); const o = new T.Mesh(g, mat); o.castShadow = o.receiveShadow = true; return o; }
}
const fosco = () => new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });

// Navio no sistema: X = boreste, Y = altura sobre a quilha, Z = ré (proa em -Z)
function navio({ casco, faixa, casa, nome, detalhe }) {
  const g = new T.Group(), M = new Malha(), luz = new Malha();
  const topo = x => x < SUPER.re - 2 ? 10.4 : x < SUPER.re + 3 ? 10.4 + (x - SUPER.re + 2) / 5 * 3.6 : 14 + max(0, x - 30) * 0.09;
  const xs = [-MEIA_LOA, -MEIA_LOA + 1, -MEIA_LOA + 2, -30, -15, 0, 12, 17, 19, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 41.5, 43, MEIA_LOA];
  const sec = x => {
    const b = meiaBoca(x), fino = min(1, max(0, (x - 18) / 26)), re = max(0, (-28 - x) / 16), t = topo(x);
    return [[0, re * 4.2 + fino ** 6 * 3], [b * (0.8 - fino * 0.62), re * 4.2 + 0.05 + fino ** 6 * 3], [b * (1 - fino * 0.5), 1.6 + re * 3.2 + fino ** 6 * 2], [b * (1 - fino * 0.3), 5.6], [b, 8], [b, t]].map(([y, z]) => [y, z, -x]);
  };
  for (let i = 1; i < xs.length; i++) for (const l of [1, -1]) {
    const A = sec(xs[i - 1]), B = sec(xs[i]);
    for (let k = 1; k < A.length; k++) { const f = p => [p[0] * l, p[1], p[2]]; M.quad(k < 3 ? '#5a1d1c' : k === 5 && xs[i] < 18 ? faixa : casco, f(A[k - 1]), f(B[k - 1]), f(B[k]), f(A[k])); }
  }
  const S = sec(-MEIA_LOA); for (let k = 1; k < S.length - 1; k++) M.quad(casco, S[k - 1], S[k], [-S[k][0], S[k][1], S[k][2]], [-S[k - 1][0], S[k - 1][1], S[k - 1][2]]);
  const Q = sec(MEIA_LOA); for (let k = 1; k < Q.length; k++) M.quad(k < 3 ? '#5a1d1c' : casco, Q[k - 1], Q[k], [-Q[k][0], Q[k][1], Q[k][2]], [-Q[k - 1][0], Q[k - 1][1], Q[k - 1][2]]);
  // convés de carga de madeira, amurada e castelo
  for (let i = 0; i < 20; i++) M.cx(i % 2 ? '#7b5b41' : '#86654a', -7.9, 7.9, 7.8, 8.06, MEIA_LOA - 0.6 - (i + 1) * 3.08, MEIA_LOA - 0.6 - i * 3.08);
  for (const l of [-1, 1]) {
    M.cx('#5c6a64', l * 8.6 - 0.75, l * 8.6 + 0.75, 7.7, 8.05, -18, MEIA_LOA - 1);
    M.cx(faixa, l * 7.95 - 0.14, l * 7.95 + 0.14, 8, 10.9, -19, MEIA_LOA - 2);
    for (let z = -16; z < 42; z += 4.6) M.cx('#d9d4c8', l * 8.3 - 0.35, l * 8.3 + 0.2, 8, 10.6, z, z + 0.3);
    M.cx('#1a1c1d', l * 9.5 - 0.16, l * 9.5 + 0.16, 7.2, 7.9, -16, MEIA_LOA - 3);
  }
  for (let i = 9; i < xs.length; i++) { const a = xs[i - 1], b = xs[i]; M.quad('#4d6b5a', [-meiaBoca(a), 13.3, -a], [meiaBoca(a), 13.3, -a], [meiaBoca(b), 13.3, -b], [-meiaBoca(b), 13.3, -b]); }
  // casaria em degraus
  M.cx(casa, -8.6, 8.6, 8, 13.6, -32, -SUPER.re); M.cx(casa, -8.2, 8.2, 13.3, 16.4, -35, -SUPER.re - 0.6); M.cx(casa, -7.6, 7.6, 16.4, 19.3, -34, -SUPER.re - 1);
  M.cx(casa, -7, 7, 19.3, 21.9, -33.4, -SUPER.re - 1.4);
  for (const y of [14.6, 17.6, 20.4]) for (let x = -6; x <= 6; x += 2) { M.cx('#22323a', x - 0.4, x + 0.4, y, y + 0.9, -SUPER.re - 1.02 - 0.4 * (y > 20), -SUPER.re - 0.5); M.cx('#22323a', x - 0.4, x + 0.4, y, y + 0.9, -35.05 + (y > 16 ? 1 : 0) + (y > 20 ? 0.6 : 0), -34.5 + (y > 16 ? 1 : 0) + (y > 20 ? .6 : 0)); }
  // passadiço envidraçado, com asas
  M.cx(casa, -9.4, 9.4, 21.9, 22.9, -32.5, -SUPER.re - 1); M.cx('#1d2c33', -9.1, 9.1, 22.9, 24.5, -32.2, -SUPER.re - 1.3); M.cx(casa, -9.6, 9.6, 24.5, 25.1, -33, -SUPER.re - 0.6);
  for (let x = -9.1; x <= 9.11; x += 1.82) for (const z of [-32.25, -SUPER.re - 1.25]) M.cx(casa, x - 0.07, x + 0.07, 22.9, 24.5, z - 0.05, z + 0.05);
  // mastro, radares, domos e chaminés
  M.cil(casa, 0, 29, -27, 0.45, 8); M.cx(casa, -2.6, 2.6, 28, 28.3, -27.4, -26.6); M.cx(casa, -1.8, 1.8, 30.4, 30.7, -27.3, -26.7); M.cx('#f3f3ef', -1.9, 1.9, 28.7, 29, -28.4, -28.1); M.cx('#f3f3ef', -1.2, 1.2, 31, 31.25, -28.2, -28);
  for (const [x, z, r] of [[-5.5, -24, 1.1], [5.5, -24, 0.9], [-4.5, -30, 0.7]]) { M.geo(new T.SphereGeometry(r, 12, 8), '#f3f3ef', x, 25.8 + r, z); M.cil(casa, x, 25.6, z, 0.3, 1.2); }
  for (const l of [-1, 1]) { M.cx(casco, l * 7.6 - 0.9, l * 7.6 + 0.9, 13.3, 23, -23.4, -20.6); M.cil('#26292a', l * 7.6, 23.6, -22, 0.4, 1.6); M.cx('#e8661b', l * 8.7 - 0.9, l * 8.7 + 0.9, 16.6, 18, -31, -26); M.cx('#e8661b', l * 6.8 - .25, l * 6.8 + .25, 8, 10.4, 41, 41.6); }
  M.cil('#e8c21d', -6.6, 11, -17.6, 0.45, 6); M.cx('#e8c21d', -7, 4.6, 13.6, 14.1, -17.85, -17.35);
  M.cil('#3b4446', 0, 14.1, -37.5, 0.7, 3, 10, 0, PI / 2);
  if (detalhe) { const cores = ['#2b6a8f', '#c9772c', '#d8d5cc', '#4c7a55']; [[-4.6, 4], [-1.5, 4], [4.6, 2], [1.4, 11], [-4.6, 12]].forEach(([x, z], i) => M.cx(cores[i % 4], x - 1.25, x + 1.25, 8.06, 10.65, z - 3, z + 3)); }
  luz.cx('#fff2c4', -7, -6, 24.9, 25.3, -19.6, -19.3).cx('#fff2c4', 6, 7, 24.9, 25.3, -19.6, -19.3).cx('#ff3b30', -9.75, -9.6, 24, 24.4, -30, -29).cx('#2fd36b', 9.6, 9.75, 24, 24.4, -30, -29);
  g.add(M.fim(fosco())); const lu = luz.fim(new T.MeshBasicMaterial({ vertexColors: true })); lu.castShadow = false; g.add(lu);
  if (nome) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 96; const q = cv.getContext('2d'); q.fillStyle = '#fff'; q.font = '700 78px Barlow, Arial Narrow, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(nome, 512, 50);
    const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; const mt = new T.MeshBasicMaterial({ map: tx, transparent: true });
    for (const l of [-1, 1]) { const p = new T.Mesh(new T.PlaneGeometry(18, 1.7), mt); p.position.set(l * 9.6, 9.3, 4); p.rotation.y = l * PI / 2; g.add(p); }
  }
  return g;
}

const AGUA = {
  v: `varying vec3 w; void main(){ vec4 p = modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
  f: `varying vec3 w; uniform float t; uniform vec3 sol,ceu,hor,fundo,brilho,nev; uniform float dn,df,forca;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float o(vec2 p){return n(p*.16+t*.12)*1.1+n(p*.42-t*vec2(.25,.17))*.55+n(p*1.1+t*vec2(-.4,.5))*.22;}
  void main(){ float d=distance(cameraPosition,w), a=forca*exp(-d*.0045); vec2 p=w.xz; float e=.35, c=o(p);
  vec3 N=normalize(vec3((c-o(p+vec2(e,0)))*a,e,(c-o(p+vec2(0,e)))*a)), V=normalize(cameraPosition-w), R=reflect(-V,N);
  float F=.03+.75*pow(1.-max(dot(N,V),0.),4.); vec3 k=mix(hor,ceu,clamp(R.y*1.6,0.,1.)); vec3 cor=mix(fundo*(.85+.3*c*.5),k,F);
  cor+=brilho*pow(max(dot(R,sol),0.),180.); gl_FragColor=vec4(mix(cor,nev,smoothstep(dn,df,d)),1.);
  #include <colorspace_fragment>
  }`,
};
const LUZ = {
  dia: { ceu: '#3f86bd', hor: '#dfe9ea', fundo: '#2c5a56', sol: [0.55, 0.62, 0.42], corSol: '#fff1d8', fSol: 2.6, amb: 1.5, chao: '#8c8574', brilho: '#ffe9bd', dn: 500, df: 1700 },
  noite: { ceu: '#060a12', hor: '#1a2430', fundo: '#050c0f', sol: [-0.4, 0.7, 0.3], corSol: '#a9c0e0', fSol: 0.35, amb: 0.5, chao: '#2a261e', brilho: '#42536b', dn: 300, df: 1300 },
};

export class Cena {
  constructor(canvas) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFShadowMap;
    this.c = new T.Scene(); this.cam = new T.PerspectiveCamera(60, 1, 0.3, 4000); this.dpr = min(devicePixelRatio || 1, 2);
    this.hemi = new T.HemisphereLight('#fff', '#888', 1); this.sol = new T.DirectionalLight('#fff', 2); this.sol.castShadow = true; this.sol.shadow.mapSize.set(2048, 2048); this.sol.shadow.bias = -0.0006; this.sol.shadow.normalBias = 0.3;
    Object.assign(this.sol.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 10, far: 520 }); this.c.add(this.hemi, this.sol, this.sol.target);
    this.u = Object.fromEntries(['t', 'dn', 'df', 'forca'].map(k => [k, { value: 0 }])); for (const k of ['sol']) this.u[k] = { value: new T.Vector3() }; for (const k of ['ceu', 'hor', 'fundo', 'brilho', 'nev']) this.u[k] = { value: new T.Color() };
    const ag = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.ShaderMaterial({ uniforms: this.u, vertexShader: AGUA.v, fragmentShader: AGUA.f })); ag.rotation.x = -PI / 2; this.c.add(ag);
    this.ceu = new T.Mesh(new T.SphereGeometry(3000, 24, 12), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 ceu,hor,brilho,sol; void main(){ vec3 q=normalize(d); vec3 c=mix(hor,ceu,pow(clamp(q.y,0.,1.),.55)); c+=brilho*.25*pow(max(dot(q,sol),0.),24.); gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` })); this.c.add(this.ceu);
    this.nav = navio({ casco: '#b4232c', faixa: '#b4232c', casa: '#f1efe8', nome: FICHA.nome, detalhe: true }); this.c.add(this.nav);
    // esteira dos propulsores
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const q = cv.getContext('2d'), gr = q.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, '#fff'); gr.addColorStop(.5, '#777'); gr.addColorStop(1, '#000'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64);
    const pg = new T.PlaneGeometry(1, 1).rotateX(-PI / 2); this.esp = new T.InstancedMesh(pg, new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false }), 260); this.esp.frustumCulled = false; this.esp.renderOrder = 2; this.c.add(this.esp);
    this.pt = Array.from({ length: 260 }, () => ({ v: 0 })); this.ip = 0; this.ac = {}; this.nulo = new T.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < 260; i++) { this.esp.setMatrixAt(i, this.nulo); this.esp.setColorAt(i, new T.Color(0)); }
    this.olhar = { y: 0, p: 0 }; this.med = []; this.v = new T.Vector3();
  }
  luz(modo) {
    const L = LUZ[modo]; this.modo = modo; for (const k of ['ceu', 'hor', 'fundo', 'brilho']) this.u[k].value.set(L[k]); this.u.nev.value.set(L.hor); this.u.sol.value.set(...L.sol).normalize(); this.u.dn.value = L.dn; this.u.df.value = L.df;
    this.c.fog = new T.Fog(L.hor, L.dn, L.df); this.hemi.color.set(modo === 'dia' ? '#eaf3f8' : '#7d93b5'); this.hemi.groundColor.set(L.chao); this.hemi.intensity = L.amb; this.sol.color.set(L.corSol); this.sol.intensity = L.fSol;
    if (this.lamp) for (const l of this.lamp) l.visible = modo === 'noite';
  }
  porto(cen, vento) {
    this.u.forca.value = 0.25 + vento * 0.03; if (this.base) { this.c.remove(this.base); this.base.children.forEach(o => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); }
    const B = this.base = new T.Group(), M = new Malha(), R = new Malha(), Lz = new Malha(), L = cen.L, aj = cen.aj, H = 2.6, x0 = cen.oeste, x1 = cen.fim + 900;
    const con = '#b9b4a8', con2 = '#a39e92', areia = '#dcc9a0', mato = '#5f7a49', zc = aj.recuo, zf = 154, hh = 22, a = -aj.pier + 4, b = cen.fim + aj.pier - 4, az = '#d9cfbd';
    M.cx(con, x0, x1, -8, H, L, zf + 60); M.cx(areia, x0, x1, -8, H - 0.1, zf + 60, zf + 700); M.cx(con, x0, -aj.pier, -8, H, 0, L); M.cx(con, cen.fim + aj.pier, x1, -8, H, 0, L);
    // margem oposta: praia, restinga e estrada de terra
    M.quad(areia, [x0, -1, -aj.bacia + 4], [x1, -1, -aj.bacia + 4], [x1, 2.4, -aj.bacia - 12], [x0, 2.4, -aj.bacia - 12]); M.cx(mato, x0, x1, -8, 2.4, -aj.bacia - 34, -aj.bacia - 12); M.cx('#c08a66', x0, x1, -8, 2.45, -aj.bacia - 42, -aj.bacia - 34); M.cx('#8d9163', x0, x1, -8, 2.4, -aj.bacia - 700, -aj.bacia - 42);
    for (const p of cen.obstaculos.filter(o => o.tipo === 'pier')) {
      M.cx(con, p.e0, p.e1, -8, H, 0, L); M.cx('#e3b71f', p.e0, p.e1, H, H + 0.05, 0, 0.5);
      for (const [x, l] of [[p.e0, -1], [p.e1, 1]]) { if (x < 0 || x > cen.fim) continue; const f = (d0, d1, ...r) => M.cx(r[0], min(x - l * d0, x - l * d1), max(x - l * d0, x - l * d1), ...r.slice(1));
        f(0, 0.5, '#e3b71f', H, H + 0.05, 0, L); for (let z = 1.5; z < L; z += 8) f(0, 0.5, '#17191a', -0.8, H - 0.1, z - 0.7, z + 0.7); // face externa da defensa = linha do slip
        for (let z = 4; z < L; z += 12) { M.cil('#2d3336', x - l * 1.3, H + 0.35, z, 0.32, 0.7); M.cil('#2d3336', x - l * 1.3, H + 0.72, z, 0.5, 0.16); }
        for (let z = zc + 0.6; z < L; z += 13) M.cx('#8f979a', x - l * 2.6 - 0.35, x - l * 2.6 + 0.35, H, hh, z - 0.35, z + 0.35);
        M.cil('#17191a', x - l * 0.6, 0.9, 0.5, 0.75, 4.4, 12); }
    }
    // cobertura única: slips na frente, armazém atrás
    R.cx(az, a, b, hh, hh + 0.8, zc, zf); R.cx('#28536b', a, b, hh - 2.4, hh + 1.2, zc - 0.2, zc + 0.2); R.cx('#cfc6b5', a, b, H, hh, L + 18, L + 18.4); for (const x of [a, b]) R.cx('#cfc6b5', x - 0.15, x + 0.15, H, hh, zc + 8, zf);
    for (let i = 0; i < 3; i++) for (const z of [24, 90]) R.cx('#8d877b', cen.fim * (i + 0.5) / 3 - 1, cen.fim * (i + 0.5) / 3 + 1, hh + 0.8, hh + 2, z, z + 44);
    cen.slips.forEach(s => { const m = s.eixo; for (let x = s.e0 + 3; x < s.e1 - 1; x += 6) M.cx('#17191a', x - 0.9, x + 0.9, -0.8, H - 0.1, L - 0.05, L + 0.5);
      for (const z of [zc + 14, zc + 40]) { M.cx('#e3b71f', s.e0 - 2.6, s.e1 + 2.6, hh - 2.6, hh - 1.4, z - 0.5, z + 0.5); M.cx('#39434a', m + 3, m + 6, hh - 3.2, hh - 2.4, z - 1, z + 1); }
      for (const z of [zc + 4, zc + 24, zc + 46]) for (const l of [-1, 1]) Lz.cx('#fff0c0', m + l * 9 - 0.8, m + l * 9 + 0.8, hh - 0.4, hh - 0.1, z - 0.3, z + 0.3);
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; const q = cv.getContext('2d'); q.fillStyle = s === cen.alvo ? '#ffcf33' : '#28536b'; q.fillRect(0, 0, 256, 96); q.fillStyle = s === cen.alvo ? '#14222b' : '#fff'; q.font = '700 84px Barlow, Arial Narrow, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(`SLIP ${s.num}`, 128, 52);
      const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; const pl = new T.Mesh(new T.PlaneGeometry(9, 3.4), new T.MeshBasicMaterial({ map: tx })); pl.position.set(m, hh - 0.6, zc - 0.35); pl.rotation.y = PI; B.add(pl);
    });
    let sm = 7; const rd = () => (sm = (sm * 16807) % 2147483647) / 2147483647, cores = ['#2b6a8f', '#c9772c', '#a83232', '#d8d5cc', '#4c7a55'];
    // pátios dos cais retos e dique flutuante ao norte
    for (const [e0, e1] of [[-100, -20], [cen.fim + 24, cen.fim + 190]]) for (let x = e0; x < e1; x += 15) for (let k = 0; k < 5; k++) if (rd() > 0.45) { const h = 1 + Math.floor(rd() * 2.4), z = 34 + k * 12; for (let i = 0; i < h; i++) M.cx(cores[Math.floor(rd() * 5)], x, x + 6, H + i * 2.6, H + (i + 1) * 2.55, z, z + 2.5); }
    for (const z of [-26, 26]) M.cx('#b8433f', -190 + z - 2, -190 + z + 2, 0, 17, -14, 84); M.cx('#9c3531', -214, -166, -4, 3, -14, 84);
    for (const [x, w, z, d, h] of [[-330, 80, 60, 60, 12], [cen.fim + 210, 60, 70, 50, 13], [cen.fim + 330, 120, 60, 110, 16], [cen.fim + 520, 110, 70, 90, 15]]) { M.cx('#e4e3dc', x, x + w, H, H + h, z, z + d); M.cx('#b9beba', x - 0.5, x + w + 0.5, H + h, H + h + 0.6, z - 0.5, z + d + 0.5); }
    for (const e of [-30, cen.fim + 30, cen.fim + 118]) { M.cil('#d98a1e', e, H + 6, 9, 1.1, 12); M.geo(new T.BoxGeometry(1.2, 1.2, 26), '#d98a1e', e + 6, H + 20, 14, 0.5, 0.75); M.cx('#d98a1e', e - 2, e + 2, H + 11, H + 14, 7, 12); }
    for (let x = -300; x < 900; x += 60) if (x < -20 || x > cen.fim + 10) { M.cil('#8b9296', x, H + 12, 28, 0.3, 24, 6); Lz.cx('#fff0c0', x - 1.2, x + 1.2, H + 24, H + 24.5, 27.6, 28.4); }
    const moita = new T.IcosahedronGeometry(1, 0); for (let i = 0; i < 420; i++) { const perto = i % 2, z = -aj.bacia - (perto ? 14 + rd() * 18 : 44 + rd() * 350), r = perto ? 1.2 + rd() * 2.2 : 1.5 + rd() * 3; M.geo(moita, rd() > .5 ? '#4f6d3c' : '#6b8450', -500 + rd() * 1500, 2.3 + r * 0.3, z, rd() * 3); }
    B.add(M.fim(fosco())); const tel = R.fim(fosco()); tel.receiveShadow = false; B.add(tel); const lz = Lz.fim(new T.MeshBasicMaterial({ vertexColors: true })); lz.castShadow = lz.receiveShadow = false; B.add(lz);
    // navios nos slips e nos cais retos
    this.viz ??= navio({ casco: '#d96a1f', faixa: '#d96a1f', casa: '#efe6cf' }); this.viz2 ??= navio({ casco: '#2f7a5c', faixa: '#2f7a5c', casa: '#f1efe8' });
    for (const i of OCUPADOS) { const s = cen.slips[i]; if (s === cen.alvo) continue; const o = (i % 4 ? this.viz : this.viz2).clone(); o.position.set(s.eixo, -5.2, L - 3 - MEIA_LOA); B.add(o); }
    cen.cais.forEach((c, i) => { const o = (i === 1 ? this.viz2 : this.viz).clone(); o.position.set(c.e, -5.2, -10.4); o.rotation.y = -c.psi * PI / 2; B.add(o); });
    this.lamp = [[-14, 260], [-44, 260], [16, 120]].map(([n, f]) => { const l = new T.PointLight('#ffe2a8', f * 3, 90, 1.6); l.position.set(cen.alvo.eixo, 18, -n); B.add(l); return l; });
    this.c.add(B); this.luz(this.modo || 'dia');
  }
  tamanho(w, h) { if (w === this.w && h === this.h && this.dd === this.dpr) return; this.w = w; this.h = h; this.dd = this.dpr; this.r.setPixelRatio(this.dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  esteira(s, dt) {
    const F = empuxos(s), cs = cos(s.psi), sn = sin(s.psi);
    for (const k in F) {
      const f = Math.hypot(F[k].fx, F[k].fy) / 343e3; this.ac[k] = (this.ac[k] || 0) + dt * (f > 0.015 ? 2 + f * 9 : 0); if (this.ac[k] < 1) continue; this.ac[k] = 0;
      const dx = -F[k].fx, dy = -F[k].fy, l = Math.hypot(dx, dy), o = POS[k], sai = k === 'tunel' ? meiaBoca(o.x) + 1 : 5, x = o.x + dx / l * sai, y = o.y + dy / l * sai, v = 1.2 + 5 * Math.sqrt(f), a = (Math.random() - .5) * .35, vx = dx / l * v - dy / l * v * a, vy = dy / l * v + dx / l * v * a;
      this.pt[this.ip = (this.ip + 1) % 260] = { v: 1, f: min(1, 0.35 + f), x: s.e + x * sn + y * cs, z: -(s.n + x * cs - y * sn), vx: vx * sn + vy * cs, vz: -(vx * cs - vy * sn), r: 2.5 };
    }
    const m = new T.Matrix4(), c = new T.Color(), esc = this.modo === 'noite' ? 0.16 : 0.5;
    this.pt.forEach((p, i) => { if (p.v <= 0) { if (p.v > -1) { this.esp.setMatrixAt(i, this.nulo); p.v = -1; } return; } p.v -= dt / 9; const q = Math.exp(-dt * .35); p.vx *= q; p.vz *= q; p.x += p.vx * dt; p.z += p.vz * dt; p.r += dt * 1.1; m.makeScale(p.r * 2, 1, p.r * 2).setPosition(p.x, 0.12 + i * .0004, p.z); this.esp.setMatrixAt(i, m); this.esp.setColorAt(i, c.setScalar(max(0, p.v) * p.f * esc)); });
    this.esp.instanceMatrix.needsUpdate = this.esp.instanceColor.needsUpdate = true;
  }
  // vista: passadico | asabb | asabe | drone; frente: 'popa' | 'proa'
  desenhar(s, calado, vista, frente, dt, cen) {
    const N = this.nav; N.position.set(s.e, -calado + 0.05 * sin(s.t * 0.5), -s.n); N.rotation.set(0, -s.psi, 0.004 * sin(s.t * 0.42)); N.updateMatrixWorld();
    this.u.t.value = s.t % 1000; this.esteira(s, dt);
    const re = frente === 'popa', C = this.cam, v = this.v; let yaw = this.olhar.y, pit = this.olhar.p; C.rotation.order = 'YXZ';
    const retrato = this.h > this.w; C.fov = vista === 'drone' ? (retrato ? 62 : 48) : retrato ? 74 : 58; C.updateProjectionMatrix();
    if (vista === 'drone') { const a = -s.psi + (re ? PI : 0) + yaw, d = 105, h = 62 + pit * 90; v.set(s.e, 0, -s.n); C.position.set(v.x + sin(a) * d, max(8, h), v.z + cos(a) * d); C.lookAt(v.x, 4, v.z); }
    else {
      const lado = vista === 'asabb' ? -1 : vista === 'asabe' ? 1 : 0; // olho na altura do passadiço, colado à janela
      v.set(lado ? lado * 10.4 : 0, 24, lado ? -SUPER.re - 1 : re ? -SUPER.re - 0.2 : -33.2); C.position.copy(v.applyMatrix4(N.matrixWorld));
      C.rotation.set((lado ? -0.36 : re ? -0.27 : -0.16) + pit, -s.psi + (re ? PI : 0) + yaw + (lado ? (re ? 1 : -1) * lado * 0.02 : 0), 0);
    }
    this.sol.target.position.set(s.e, 0, -s.n); this.sol.position.copy(this.sol.target.position).addScaledVector(this.u.sol.value, 260); this.ceu.position.copy(C.position);
    this.r.render(this.c, C);
  }
  // baixa a resolução se o aparelho não acompanhar
  ritmo(ms) { this.med.push(ms); if (this.med.length < 90) return; const m = this.med.sort((a, b) => a - b)[60]; this.med = []; if (m > 30 && this.dpr > 0.9) this.dpr = max(0.85, this.dpr - 0.3); }
}
