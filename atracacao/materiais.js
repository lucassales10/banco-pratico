// Materiais físicos e texturas. Nada é baixado: as texturas são calculadas ao abrir (cor, relevo e brilho), em metros reais.
import * as T from './vendor/three.min.js';
const N = 512, { floor, min, max, sin, PI, abs, hypot } = Math;
export const PERFIS = {
  alta: { nome: 'alta', sombra: 4096, reflexo: 1, aniso: 16, dpr: 2, interior: true, ceu: 2048, grama: 1 },
  media: { nome: 'media', sombra: 2048, reflexo: 0.5, aniso: 8, dpr: 1.5, interior: true, ceu: 2048, grama: 0.6 },
  quest: { nome: 'quest', sombra: 2048, reflexo: 0, aniso: 4, dpr: 1, interior: true, ceu: 1024, grama: 0.5 },
  leve: { nome: 'leve', sombra: 1024, reflexo: 0, aniso: 2, dpr: 2, interior: false, ceu: 1024, grama: 0.5 },
};
export const perfilDoAparelho = () => {
  const ua = navigator.userAgent; if (/OculusBrowser|Quest/i.test(ua)) return 'quest';
  return matchMedia('(pointer:coarse)').matches && min(screen.width, screen.height) < 900 ? 'leve' : 'alta';
};

// ---- ruído que emenda nas bordas
function ruido(sem, base, oitavas) {
  const s = new Float32Array(N * N); let amp = 1, tot = 0, q = sem * 7919 + 1; const rd = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let o = 0, f = base; o < oitavas && f <= N; o++, f *= 2, amp *= 0.5) {
    const g = Float32Array.from({ length: f * f }, rd); tot += amp;
    for (let y = 0; y < N; y++) { const v = y * f / N, j = floor(v), b = v - j, sb = b * b * (3 - 2 * b), j1 = (j + 1) % f; for (let x = 0; x < N; x++) { const u = x * f / N, i = floor(u), a = u - i, sa = a * a * (3 - 2 * a), i1 = (i + 1) % f, p = g[j * f + i], r = g[j1 * f + i]; s[y * N + x] += amp * ((p + (g[j * f + i1] - p) * sa) * (1 - sb) + (r + (g[j1 * f + i1] - r) * sa) * sb); } }
  }
  for (let i = 0; i < s.length; i++) s[i] /= tot; return s;
}
let aniso = 4; export const ajustaAniso = a => { aniso = a; };
function tex(dados, srgb) {
  const t = new T.DataTexture(dados, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t;
}
// f(x, y, i) devolve [r, g, b, altura em m, aspereza]; lado = metros por repetição
function conjunto(lado, f) {
  const c = new Uint8Array(N * N * 4), n = new Uint8Array(N * N * 4), r = new Uint8Array(N * N * 4), h = new Float32Array(N * N), p = lado / N;
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const v = f(x / N, y / N, i); for (let k = 0; k < 3; k++) c[i * 4 + k] = max(0, min(255, v[k] * 255)); c[i * 4 + 3] = r[i * 4 + 3] = 255; h[i] = v[3]; r[i * 4] = 255; r[i * 4 + 1] = max(0, min(255, v[4] * 255)); }
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const dx = (h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N]) / (2 * p), dy = (h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]) / (2 * p), l = 1 / hypot(dx, dy, 1); n[i * 4] = 127.5 - dx * l * 127.5; n[i * 4 + 1] = 127.5 - dy * l * 127.5; n[i * 4 + 2] = l * 255; n[i * 4 + 3] = 255; }
  return { lado, map: tex(c, true), normalMap: tex(n), roughnessMap: tex(r) };
}
const R = {}; const rz = (k, ...a) => R[k] ??= ruido(...a);
const sulco = (x, w) => { const d = min(x, 1 - x); return d < w ? 1 - d / w : 0; };
const RECEITAS = {
  // chapa pintada: emendas a cada 2,5 m, leve empeno, escorridos e sujeira
  pintura: () => { const g = rz('a', 3, 4, 7), e = rz('b', 5, 32, 4); return conjunto(5, (x, y, i) => { const jx = sulco((x * 2) % 1, 0.006), jy = sulco((y * 2) % 1, 0.006), esc = max(0, e[floor(x * N) + 3 * N] - 0.6) * 1.2 * g[i], v = 0.93 + 0.09 * (g[i] - 0.5) - 0.18 * max(jx, jy) - esc * 0.35; return [v, v - esc * 0.06, v - esc * 0.1, 0.012 * g[i] - 0.004 * max(jx, jy) + 0.0006 * e[i], 0.5 + 0.28 * g[i]]; }); },
  concreto: () => { const g = rz('c', 11, 3, 8), e = rz('d', 13, 64, 3), m = rz('e', 17, 5, 4); return conjunto(6, (x, y, i) => { const poro = max(0, e[i] - 0.68) * 2, v = 0.8 + 0.28 * (g[i] - 0.5) + 0.14 * (m[i] - 0.5) + 0.06 * (e[i] - 0.5) - poro * 0.4, man = max(0, m[i] - 0.58) * 0.9; return [v - man * 0.5, v - man * 0.5, v - man * 0.52, 0.01 * g[i] + 0.003 * e[i] - 0.006 * poro, 0.96 - man * 0.5]; }); },
  ondulado: () => { const g = rz('a', 3, 4, 7); return conjunto(1.6, (x, y, i) => { const o = x * 8 % 1, h = o < 0.3 ? 0 : o < 0.42 ? (o - 0.3) / 0.12 : o < 0.8 ? 1 : o < 0.92 ? 1 - (o - 0.8) / 0.12 : 0, v = 0.86 + 0.1 * h + 0.1 * (g[i] - 0.5); return [v, v, v, 0.032 * h, 0.55 + 0.2 * g[i]]; }); },
  madeira: () => { const g = rz('f', 19, 8, 6), e = rz('b', 5, 32, 4); return conjunto(3, (x, y, i) => { const k = floor(x * 15), o = x * 15 % 1, s = sulco(o, 0.05), veio = e[(floor(x * N * 3) % N) + N * floor(y * 24 + k * 7) % (N * N)], topo = sulco((y + k * 0.37) % 1, 0.003), t = 0.72 + 0.2 * (((k * 2654435761) >>> 0) / 4294967296 - 0.5) + 0.25 * (veio - 0.5) + 0.3 * (g[i] - 0.5) - 0.5 * max(s, topo); return [t, t * 0.97, t * 0.92, -0.012 * s * s + 0.0025 * veio - 0.008 * topo, 0.72 + 0.3 * (1 - g[i])]; }); },
  areia: () => { const g = rz('c', 11, 3, 8), e = rz('d', 13, 64, 3); return conjunto(5, (x, y, i) => { const v = 0.85 + 0.2 * (g[i] - 0.5) + 0.12 * (e[i] - 0.5); return [v, v * 0.99, v * 0.97, 0.03 * g[i] + 0.004 * e[i], 1]; }); },
  mato: () => { const g = rz('f', 19, 8, 6), m = rz('e', 17, 5, 4); return conjunto(9, (x, y, i) => { const v = 0.72 + 0.7 * (g[i] - 0.5), s = max(0, m[i] - 0.55); return [v + s * 0.9, v + s * 0.55, v, 0.14 * g[i], 1]; }); },
  piso: () => { const g = rz('a', 3, 4, 7), e = rz('d', 13, 64, 3); return conjunto(2, (x, y, i) => { const gr = ((x * 64 % 1 - 0.5) ** 2 + (y * 64 % 1 - 0.5) ** 2) < 0.05 ? 1 : 0, v = 0.84 + 0.2 * (g[i] - 0.5) + 0.05 * gr; return [v, v, v, 0.0015 * gr + 0.0008 * e[i], 0.75 + 0.2 * g[i]]; }); },
  agua: () => { const g = rz('g', 23, 6, 6), e = rz('h', 29, 14, 5); return conjunto(1, (x, y, i) => [0.5, 0.5, 0.5, 0.05 * g[i] + 0.016 * e[i], 0.1]); },
  liso: () => { const e = rz('d', 13, 64, 3); return conjunto(0.4, (x, y, i) => { const v = 0.95 + 0.06 * (e[i] - 0.5); return [v, v, v, 0.00025 * e[i], 0.62 + 0.15 * e[i]]; }); },
};
const TX = {}, MT = {}; export const textura = k => TX[k] ??= RECEITAS[k]();

// cobertura do slip: em qualquer material, a luz do céu cai para quem está debaixo do telhado
export const GL = { teto: { value: new T.Vector4(0, 0, 1e6, 1e6) }, tetoH: { value: 22 } };
export const GLSL_TETO = `uniform vec4 uTeto; uniform float uTetoH; float teto(vec3 p){ float d=p.z-uTeto.z; return 1.-.84*smoothstep(-5.,20.,d)*smoothstep(-6.,3.,p.x-uTeto.x)*smoothstep(-6.,3.,uTeto.y-p.x)*(1.-smoothstep(uTetoH-.4,uTetoH+.3,p.y))*(1.-smoothstep(uTeto.w-2.,uTeto.w+2.,p.z)); }`;
export function remendo(m, macro, mais) {
  m.onBeforeCompile = s => {
    s.uniforms.uTeto = GL.teto; s.uniforms.uTetoH = GL.tetoH;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float oc; varying float vOc; varying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wp_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp_=instanceMatrix*wp_;\n#endif\nvWp=(modelMatrix*wp_).xyz; vOc=1.-oc;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOc; varying vec3 vWp;\n' + GLSL_TETO).replace('#include <aomap_fragment>', 'float oc_=vOc*teto(vWp); reflectedLight.indirectDiffuse*=oc_; reflectedLight.indirectSpecular*=oc_*oc_;');
    if (macro) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=.55+.55*texture2D(map,vMapUv*.073).g*1.15;');
    mais?.(s);
  };
  m.customProgramCacheKey = () => 'at' + (macro ? 1 : 0) + (mais ? 'x' : ''); return m;
}
const AJ = { pintura: { k: 0.9 }, concreto: { k: 1, macro: true }, ondulado: { k: 1.1, metalness: 0.15 }, madeira: { k: 1 }, areia: { k: 1, macro: true }, mato: { k: 1.4, macro: true }, piso: { k: 1 }, liso: { k: 1 }, metal: { t: 'liso', k: 0.6, metalness: 0.9, roughness: 0.55 }, borracha: { t: 'liso', k: 1, roughness: 1.25 }, vidro: { t: 'liso', k: 0.15, roughness: 0.16 } };
export function material(k) {
  if (MT[k]) return MT[k]; const a = AJ[k], t = textura(a.t || k);
  const m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, metalness: a.metalness || 0, roughness: a.roughness || 1 }); m.normalScale.set(a.k, a.k); m.userData.lado = t.lado;
  return MT[k] = remendo(m, a.macro);
}

// ---- junta muitas peças num só desenho. A textura é projetada pelos eixos, em metros: nada estica.
const v = new T.Vector3(), w = new T.Vector3(), A = new T.Vector3(), B = new T.Vector3();
export class Malha {
  constructor(oc = 0) { this.p = []; this.n = []; this.c = []; this.o = []; this.oc = oc; this.m = new T.Matrix4(); this.nm = new T.Matrix3(); this.k = new T.Color(); this.base = null; }
  geo(g, cor, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    const q = g.index ? g.toNonIndexed() : g; this.m.makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z); if (this.base) this.m.premultiply(this.base); this.nm.getNormalMatrix(this.m);
    const a = q.attributes.position, b = q.attributes.normal; this.k.set(cor);
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(this.m); w.fromBufferAttribute(b, i).applyMatrix3(this.nm).normalize(); this.p.push(v.x, v.y, v.z); this.n.push(w.x, w.y, w.z); this.c.push(this.k.r, this.k.g, this.k.b); this.o.push(this.oc); }
    return this;
  }
  cx(cor, x0, x1, y0, y1, z0, z1) { return this.geo(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), cor, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); }
  cr(cor, r, x0, x1, y0, y1, z0, z1) { return this.geo(caixaR(x1 - x0, y1 - y0, z1 - z0, r), cor, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); }
  cil(cor, x, y, z, r, h, n = 14, rx = 0, rz = 0, r2 = r) { return this.geo(new T.CylinderGeometry(r2, r, h, n), cor, x, y, z, 0, rx, rz); }
  esf(cor, x, y, z, r, n = 14) { return this.geo(new T.SphereGeometry(r, n, n >> 1), cor, x, y, z); }
  barra(cor, a, b, r = 0.03, n = 6) { A.set(...a); B.set(...b); const l = A.distanceTo(B), g = new T.CylinderGeometry(r, r, l, n), d = B.clone().sub(A).normalize(); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d)); return this.geo(g, cor, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); }
  tri(cor, ...pts) { this.k.set(cor); A.set(...pts[1]).sub(v.set(...pts[0])); B.set(...pts[2]).sub(v); w.crossVectors(A, B).normalize(); for (const p of pts) { v.set(...p); this.p.push(...p); this.n.push(w.x, w.y, w.z); this.c.push(this.k.r, this.k.g, this.k.b); this.o.push(this.oc); } return this; }
  quad(cor, a, b, c, d) { return this.tri(cor, a, b, c).tri(cor, a, c, d); }
  // superfície lisa: pts[i][j] = [x, y, z]; cor(i, j)
  lisa(pts, cor) { const g = new T.BufferGeometry(), I = pts.length, J = pts[0].length, ix = []; g.setAttribute('position', new T.Float32BufferAttribute(pts.flat(2), 3)); for (let i = 0; i < I - 1; i++) for (let j = 0; j < J - 1; j++) { const a = i * J + j, b = a + J; ix.push(a, b, b + 1, a, b + 1, a + 1); } g.setIndex(ix); g.computeVertexNormals(); const q = g.toNonIndexed(), n0 = this.c.length; this.geo(q, '#fff'); let t = n0; for (let i = 0; i < I - 1; i++) for (let j = 0; j < J - 1; j++) { this.k.set(cor(i, j)); for (let z = 0; z < 6; z++) { this.c[t++] = this.k.r; this.c[t++] = this.k.g; this.c[t++] = this.k.b; } } return this; }
  fim(mat) {
    const g = new T.BufferGeometry(), P = this.p, L = mat.userData.lado || 1, uv = new Float32Array(P.length / 3 * 2);
    for (let i = 0; i < P.length; i += 9) { A.set(P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]); B.set(P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2]); A.cross(B); const ax = abs(A.x), ay = abs(A.y), az = abs(A.z); for (let k = 0; k < 3; k++) { const j = i + k * 3, u = (j / 3) * 2; if (ay >= ax && ay >= az) { uv[u] = P[j] / L; uv[u + 1] = P[j + 2] / L; } else if (ax > az) { uv[u] = P[j + 2] / L; uv[u + 1] = P[j + 1] / L; } else { uv[u] = P[j] / L; uv[u + 1] = P[j + 1] / L; } } }
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('oc', new T.Float32BufferAttribute(this.o, 1)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.computeBoundingSphere();
    this.p = this.n = this.c = this.o = null; const o = new T.Mesh(g, mat); o.castShadow = o.receiveShadow = true; return o;
  }
}
// caixa de cantos arredondados
export function caixaR(x, y, z, r, s = 4) {
  const g = new T.BoxGeometry(x, y, z, s, s, s).toNonIndexed(), p = g.attributes.position, n = g.attributes.normal, H = [x / 2, y / 2, z / 2]; r = min(r, ...H.map(a => a * 0.98));
  for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)], c = q.map((a, k) => { const l = H[k] - r, e = abs(a) >= H[k] - 1e-6 ? l + r : min(abs(a) * 1, l); return [Math.sign(a) * min(e, l), Math.sign(a) * e]; }), d = c.map(a => a[1] - a[0]), l = hypot(...d) || 1; p.setXYZ(i, ...c.map((a, k) => a[0] + d[k] / l * r)); n.setXYZ(i, ...d.map(a => a / l)); }
  return g;
}
// grupo de malhas por material: M.pintura, M.concreto... oc = quanto da luz do céu a peça NÃO recebe (interiores)
export function obra(oc = 0) {
  const o = {}; let base = null;
  return new Proxy(o, { get(_, k) {
    if (k === 'fechar') return (g, semSombra = []) => { for (const q in o) { if (!o[q].p.length) continue; const m = o[q].fim(material(q)); if (semSombra.includes(q)) m.castShadow = false; g.add(m); } return g; };
    if (k === 'base') return b => { base = b; for (const q in o) o[q].base = b; };
    if (typeof k !== 'string') return undefined;
    if (!o[k]) { o[k] = new Malha(oc); o[k].base = base; } return o[k];
  } });
}
// placa desenhada em canvas
export function placa(w, h, px, desenhar, opt = {}) {
  const c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px); const q = c.getContext('2d'), tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = aniso; if (opt.viva) { tx.generateMipmaps = opt.mip ?? true; }
  const m = new T.Mesh(new T.PlaneGeometry(w, h), opt.luz ? new T.MeshBasicMaterial({ map: tx, transparent: !!opt.alfa, toneMapped: false, side: opt.lados || T.FrontSide }) : new T.MeshStandardMaterial({ map: tx, transparent: !!opt.alfa, roughness: 0.6, side: opt.lados || T.FrontSide, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.tela = f => { f(q, c.width, c.height); tx.needsUpdate = true; }; m.canvas = c; if (desenhar) m.tela(desenhar); return m;
}
