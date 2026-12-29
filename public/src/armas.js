// Skins de arma: umas mudam só o material (ouro, gelo, lava), outras são modelos próprios (chinelo, coxinha, milho).
// Eixos da arma: +Z é a ponta do cano, +Y é para cima, a mão direita fica na origem.
import * as THREE from 'three';
import { Batch, propMaterial } from './assets.js';
import { WIND } from './environment.js';
import { SKINS_ARMA } from './passe.js';
import { FESTA_FAZ } from './armasfesta.js';

const PI = Math.PI;
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const mat4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
const acaso = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const G = {};
const geo = (k, f) => (G[k] ||= f());
const esfera = () => geo('esf', () => new THREE.SphereGeometry(1, 14, 10));
const gota = () => geo('ico', () => new THREE.IcosahedronGeometry(1, 0));
const cubo = () => geo('cub', () => new THREE.BoxGeometry(1, 1, 1));
const oct = () => geo('oct', () => new THREE.OctahedronGeometry(1, 0));
const cano = (n = 12) => geo('can' + n, () => new THREE.CylinderGeometry(1, 1, 1, n).rotateX(PI / 2)); // deitado em Z
const roda = (n = 18) => geo('rod' + n, () => new THREE.CylinderGeometry(1, 1, 1, n).rotateZ(PI / 2)); // deitado em X
const cone = (n = 8) => geo('con' + n, () => new THREE.ConeGeometry(1, 1, n)); // ponta para cima
const rosca = (r = 0.12) => geo('tor' + r, () => new THREE.TorusGeometry(1, r, 6, 20).rotateY(PI / 2)); // de lado

export class Peca {
  constructor() { this.b = new Batch(); }
  p(g, cor, ...m) { this.b.add(g, mat4(...m), cor); return this; }
  caixa(x0, y0, z0, x1, y1, z1, cor) { this.b.box(x0, y0, z0, x1, y1, z1, cor); return this; }
  tubo(y, z0, z1, r, cor, n = 12, x = 0) { return this.p(cano(n), cor, x, y, (z0 + z1) / 2, 0, 0, 0, r, r, z1 - z0); }
  geo(g) { this.b.add(g, mat4(0, 0, 0)); return this; }
  // punho e gatilho simples, onde a mão segura
  punho(cor, metal = '#3a3a44') {
    this.p(cubo(), cor, 0, -0.02, -0.022, 0.24, 0, 0, 0.042, 0.13, 0.055).p(rosca(0.14), metal, 0, 0.016, 0.075, 0, 0, 0, 0.045, 0.036, 0.045);
    return this.caixa(-0.006, 0.01, 0.062, 0.006, 0.045, 0.074, metal);
  }
  fim() { return this.b.build(); }
}

// corpo que segue uma curva no plano do lado da arma: caminho(t) -> [y, z], raio(t, a) e cor(t, a)
export function fuso(caminho, raio, cor, n = 16, m = 12, x = 0, kx = 1) {
  const pos = [], nrm = [], col = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, [y, z] = caminho(t), [y0, z0] = caminho(Math.max(0, t - 0.01)), [y1, z1] = caminho(Math.min(1, t + 0.01));
    const l = Math.hypot(y1 - y0, z1 - z0) || 1, ty = (y1 - y0) / l, tz = (z1 - z0) / l;
    const dr = (raio(Math.min(1, t + 0.01), 0) - raio(Math.max(0, t - 0.01), 0)) / l;
    for (let j = 0; j <= m; j++) {
      const a = (j / m) * PI * 2, ca = Math.cos(a), sa = Math.sin(a), r = raio(t, a);
      pos.push(x + ca * r * kx, y + sa * r * tz, z - sa * r * ty);
      const nx = ca, ny = sa * tz - dr * ty, nz = -sa * ty - dr * tz, k = Math.hypot(nx, ny, nz);
      nrm.push(nx / k, ny / k, nz / k);
      _c.set(cor(t, a, i, j)); col.push(_c.r, _c.g, _c.b);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
const curva = (...p) => (t) => { // Bézier de 3 pontos [y, z]
  const u = 1 - t;
  return [0, 1].map((k) => u * u * p[0][k] + 2 * u * t * p[1][k] + t * t * p[2][k]);
};
// arma original com outras cores: claro, escuro e madeira viram as três cores dadas
export function pinta(models, tipo, claro, escuro, madeira, extra) {
  const g = models.geometry(tipo).clone(), c = g.attributes.color, p = g.attributes.position, A = [claro, escuro, madeira].map((x) => new THREE.Color(x));
  const novo = new Float32Array(c.count * 3);
  for (let i = 0; i < c.count; i++) {
    const r = c.getX(i), gg = c.getY(i), b = c.getZ(i), l = r * 0.3 + gg * 0.6 + b * 0.1, k = r > b * 2.2 ? 2 : l > 0.12 ? 0 : 1;
    _c.copy(A[k]).multiplyScalar(k === 0 ? 0.72 + Math.min(0.5, l) * 0.9 : k === 1 ? 0.75 + l * 4 : 0.8 + l);
    if (extra) extra(_c, p.getX(i), p.getY(i), p.getZ(i), k, i);
    novo.set([_c.r, _c.g, _c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(novo, 3));
  return g;
}
export function chapa(shape, esp, cor, bis = 0.006) { // contorno no lado da arma (u = z, v = y), com espessura em X
  const g = new THREE.ExtrudeGeometry(shape, { depth: esp - bis * 2, bevelEnabled: bis > 0, bevelSize: bis, bevelThickness: bis, bevelSegments: 2, curveSegments: 14 });
  g.translate(0, 0, -(esp - bis * 2) / 2);
  g.applyMatrix4(_m.set(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1)); // (u, v, w) -> (w, v, u)
  const i = g.index || null; // espelhou: vira as faces
  if (!i) { const p = g.attributes.position.array, n = g.attributes.normal.array; for (let k = 0; k < p.length; k += 9) for (let q = 0; q < 3; q++) { [p[k + 3 + q], p[k + 6 + q]] = [p[k + 6 + q], p[k + 3 + q]]; [n[k + 3 + q], n[k + 6 + q]] = [n[k + 6 + q], n[k + 3 + q]]; } }
  const c = new THREE.Color(cor), a = new Float32Array(g.attributes.position.count * 3);
  for (let k = 0; k < a.length; k += 3) a.set([c.r, c.g, c.b], k);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

// ------------------------------------------------------------------ materiais
export const BRILHOS = []; // de noite o clima escurece estes
const caps = {};
export function brilho(nome) {
  if (caps[nome]) return caps[nome];
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d', { willReadFrequently: true }), im = g.createImageData(S, S), D = im.data;
  const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * Math.max(0, Math.min(1, t))), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const P = {
    ouro: { ceu: [255, 226, 122], topo: [236, 168, 34], linha: [128, 74, 8], chao: [236, 172, 48], borda: [255, 214, 110], luz: [255, 250, 214] },
    prata: { ceu: [246, 249, 255], topo: [150, 160, 178], linha: [52, 56, 68], chao: [176, 182, 194], borda: [226, 232, 242], luz: [255, 255, 255] },
    gelo: { ceu: [226, 250, 255], topo: [112, 196, 240], linha: [40, 118, 190], chao: [130, 214, 246], borda: [240, 255, 255], luz: [255, 255, 255] },
    cristal: { ceu: [255, 200, 250], topo: [198, 104, 240], linha: [92, 34, 170], chao: [104, 128, 255], borda: [255, 226, 255], luz: [255, 255, 255] },
  }[nome];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const nx = (x / (S - 1)) * 2 - 1, ny = 1 - (y / (S - 1)) * 2, r2 = Math.min(1, nx * nx + ny * ny), nz = Math.sqrt(1 - r2);
    const h = ny + nx * 0.22; // reflexo do horizonte levemente inclinado
    let c = h > -0.42 ? mix(P.linha, P.topo, sm(-0.42, -0.2, h)) : mix(P.linha, P.chao, sm(-0.42, -0.72, h));
    c = mix(c, P.ceu, sm(-0.12, 0.62, h));
    c = mix(c, P.borda, sm(0.78, 1, r2) * 0.75);
    const s = Math.max(0, nx * -0.42 + ny * 0.62 + nz * 0.66), s2 = Math.max(0, nx * 0.7 + ny * 0.2 + nz * 0.68);
    c = mix(c, P.luz, Math.pow(s, 26) + Math.pow(s2, 60) * 0.6);
    D.set([c[0], c[1], c[2], 255], (y * S + x) * 4);
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshMatcapMaterial({ matcap: t, vertexColors: true, ...(nome === 'gelo' ? { transparent: true, opacity: 0.86 } : {}) });
  BRILHOS.push(m);
  return (caps[nome] = m);
}
const LUZ = { value: 1 }; // claridade do dia, dividida com o clima
export const claridade = (v) => { LUZ.value = v; for (const m of BRILHOS) m.color.setScalar(v); };

const vivos = {};
// materiais que se mexem: a cor é calculada na placa de vídeo, com o relógio do vento
export function vivo(modo) {
  if (vivos[modo]) return vivos[modo];
  const corpo = {
    galaxia: `
      vec3 q = p * 9.0; float n1 = f3(q + vec3(0.0, time * 0.12, time * 0.2)), n2 = f3(q * 2.3 - vec3(time * 0.1));
      vec3 col = mix(vec3(0.03, 0.01, 0.12), vec3(0.42, 0.08, 0.72), smoothstep(0.35, 0.75, n1));
      col = mix(col, vec3(0.05, 0.55, 0.95), smoothstep(0.55, 0.8, n2) * 0.7);
      vec3 g = floor(p * 95.0); float h = h31(g); float s = step(0.965, h) * (0.45 + 0.55 * sin(time * 3.0 + h * 90.0));
      col += s * vec3(1.0, 0.95, 0.85) * 1.6; float luz = 0.75 + 0.5 * dif;`,
    lava: `
      vec3 q = p * 15.0; float a = f3(q + vec3(0.0, time * 0.22, 0.0)), b = f3(q * 1.9 + 7.0 - vec3(0.0, time * 0.15, 0.0));
      float r = 1.0 - smoothstep(0.0, 0.11, abs(a - 0.5) + b * 0.05), quente = r * (0.8 + 0.2 * sin(time * 2.0 + q.z));
      vec3 col = mix(vec3(0.05, 0.035, 0.035) * (0.7 + b), vec3(1.0, 0.24, 0.02), quente); col += vec3(1.0, 0.75, 0.2) * pow(quente, 4.0); float luz = mix(0.6 + dif, 1.0, quente);`,
    trovao: `
      vec3 col = mix(vec3(0.02, 0.05, 0.2), vec3(0.06, 0.16, 0.5), p.y * 3.0 + 0.5); float t = floor(time * 9.0);
      float y = p.y * 13.0 + (vn3(vec3(p.z * 22.0, t, 1.0)) - 0.5) * 2.4, y2 = p.y * 13.0 - 1.5 + (vn3(vec3(p.z * 26.0, t * 1.7, 5.0)) - 0.5) * 2.2;
      float r = 0.035 / (abs(y - 1.1) + 0.03) + 0.028 / (abs(y2) + 0.03);
      col += vec3(0.35, 0.75, 1.0) * min(r, 1.7) + vec3(1.0, 0.95, 0.5) * smoothstep(1.0, 1.6, r) * 0.8; float luz = 0.7 + 0.5 * dif;`,
    neon: `
      vec3 g = abs(fract(p * vec3(1.0, 13.0, 9.0) + vec3(0.0, 0.0, -time * 0.5)) - 0.5); float l = smoothstep(0.44, 0.495, max(g.y, g.z));
      vec3 cor = mix(vec3(0.0, 0.95, 1.0), vec3(1.0, 0.1, 0.75), 0.5 + 0.5 * sin(p.z * 11.0 - time * 2.5));
      vec3 col = vec3(0.02, 0.015, 0.06) + cor * l * 1.25 + cor * pow(fr, 2.0) * 0.8; float luz = 1.0;`,
    lenda: `
      float h = p.z * 1.25 - time * 0.28 + p.y * 0.7; vec3 cor = 0.55 + 0.45 * cos(6.2831 * (h + vec3(0.0, 0.33, 0.67)));
      float f = smoothstep(0.86, 1.0, sin((p.z + p.y * 0.5) * 9.0 - time * 3.2)); vec3 g = floor(p * 80.0); float s = step(0.975, h31(g)) * max(0.0, sin(time * 5.0 + h31(g + 3.0) * 40.0));
      vec3 col = cor * 0.95 + vec3(1.0) * (f * 0.55 + s * 1.2) + pow(fr, 3.0) * 0.6; float luz = 0.72 + 0.5 * dif;`,
    faisca: `
      float nn = vn3(p * 60.0 + time * 9.0), pi = step(0.35, fract(nn * 7.0 + time * 6.0)); vec3 col = mix(vec3(1.0, 0.55, 0.1), vec3(1.0, 0.97, 0.8), nn) * (0.75 + 0.6 * pi); float luz = 1.0;`,
    fogos: `
      vec3 col = mix(vec3(0.012, 0.02, 0.09), vec3(0.05, 0.04, 0.2), p.y * 3.0 + 0.4);
      for (int i = 0; i < 6; i++) { float fi = float(i), ta = time * 0.55 + fi * 0.37, k = floor(ta), u = fract(ta); vec2 c = vec2(-0.35 + 1.05 * h31(vec3(k, fi, 1.0)), -0.02 + 0.2 * h31(vec3(k, fi, 7.0))), dq = p.zy - c; float r = length(dq), R = 0.1 * (1.0 - exp(-4.0 * u)), an = atan(dq.y, dq.x), raio = 0.5 + 0.5 * cos(an * 12.0);
        vec3 cc = 0.55 + 0.45 * cos(6.2831 * (h31(vec3(k, fi, 3.0)) + vec3(0.0, 0.33, 0.67))); col += cc * (1.0 - u) * raio * smoothstep(0.03, 0.0, abs(r - R)) * 1.6 + cc * smoothstep(0.02, 0.0, r) * (1.0 - smoothstep(0.0, 0.2, u)) * 2.0; }
      vec3 g = floor(p * 90.0); col += step(0.982, h31(g)) * (0.4 + 0.6 * sin(time * 4.0 + h31(g) * 60.0)) * 0.8; float luz = 0.85 + 0.3 * dif;`,
    virada: `
      vec3 col = mix(vec3(0.93, 0.62, 0.18), vec3(1.0, 0.93, 0.72), smoothstep(-0.05, 0.2, p.y + 0.05 * sin(p.z * 9.0 + time)));
      for (int i = 0; i < 2; i++) { float e = 34.0 + float(i) * 22.0; vec3 q = vec3(p.x, p.y - time * (0.05 + 0.03 * float(i)), p.z) * e, c = floor(q); float h = h31(c + float(i) * 9.0), r = length(fract(q).yz - 0.5 - 0.22 * vec2(sin(h * 40.0), cos(h * 50.0))); col += step(0.6, h) * smoothstep(0.28, 0.1, r) * smoothstep(0.0, 0.16, r) * vec3(1.0, 0.95, 0.8) * 0.75; }
      col += smoothstep(0.9, 1.0, sin((p.z + p.y * 0.4) * 7.0 - time * 2.4)) * 0.4; float luz = 0.7 + 0.5 * dif;`,
    som: `
      float c = floor(p.z * 48.0), alt = 0.25 + 0.75 * vn3(vec3(c * 3.1, floor(time * 7.0), 0.0)), u = fract(p.z * 48.0), v = (p.y - 0.01) / 0.055;
      float barra = step(0.18, u) * step(v, alt) * step(0.2, fract(v * 7.0)); vec3 col = vec3(0.03, 0.02, 0.05) + mix(vec3(0.0, 0.5, 0.08), vec3(0.9, 0.05, 0.12), v) * barra; float luz = 1.0;`,
  }[modo];
  return (vivos[modo] = new THREE.ShaderMaterial({
    uniforms: { time: WIND, dia: LUZ },
    vertexShader: 'varying vec3 p, vN, vV; void main(){ p = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float time, dia; varying vec3 p, vN, vV;
      float h31(vec3 q){ q = fract(q * vec3(123.34, 456.21, 271.7)); q += dot(q, q.yzx + 45.32); return fract((q.x + q.y) * q.z); }
      float vn3(vec3 q){ vec3 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float f3(vec3 q){ return vn3(q) * 0.58 + vn3(q * 2.1 + 3.7) * 0.28 + vn3(q * 4.3 + 9.1) * 0.14; }
      void main(){ vec3 n = normalize(vN); float dif = max(0.0, dot(n, normalize(vec3(0.48, 0.72, 0.38)))) * dia, fr = 1.0 - max(0.0, dot(n, normalize(vV)));
        ${corpo}
        gl_FragColor = vec4(col * luz, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
}

// ------------------------------------------------------------------ as skins
const AMAR = '#ffd92e', CREME = '#fff1c2';
const FAZ = {
  banana() {
    const cam = curva([-0.088, -0.048], [0.135, -0.012], [0.106, 0.355]), corpo = (t) => 0.037 * Math.pow(Math.sin(PI * (0.1 + 0.8 * Math.min(t, 0.74))), 0.45);
    const k = new Peca();
    k.geo(fuso((t) => cam(t * 0.76), (t, a) => corpo(t * 0.76) * (1 + 0.07 * Math.cos(5 * a)), (t, a, i, j) => (t < 0.06 ? '#5b3d18' : t < 0.12 ? '#b9a02a' : acaso(i * 31 + j * 7) > 0.93 ? '#a87416' : Math.cos(5 * a) > 0.85 ? '#eabb1c' : AMAR), 18, 15));
    k.geo(fuso((t) => cam(0.7 + t * 0.29), (t) => 0.029 * (1 - 0.35 * t), (t, a, i, j) => (acaso(i * 5 + j) > 0.8 ? '#f3dc9a' : CREME), 8, 12));
    for (let i = 0; i < 4; i++) { // casca aberta
      const a = i * PI / 2 + 0.6, f = fuso((t) => [Math.sin(t * 2.1) * 0.062, t * 0.03 + Math.sin(t * 1.5) * 0.055], (t) => 0.021 * (1 - t * 0.85) + 0.002, (t, w) => (Math.sin(w) > 0 ? '#ffe46b' : '#e8b91a'), 7, 6, 0, 1);
      f.applyMatrix4(mat4(Math.cos(a) * 0.026, 0.116 + Math.sin(a) * 0.026, 0.225, 0, 0, a - PI / 2)); k.geo(f);
    }
    k.tubo(0.104, 0.33, 0.369, 0.013, '#2c2c34').p(rosca(0.16), '#c98f12', 0, 0.022, 0.075, 0, 0, 0, 0.045, 0.034, 0.042).caixa(-0.005, 0.01, 0.062, 0.005, 0.045, 0.073, '#7a5514');
    return [[k.fim()]];
  },
  pirulito(M) {
    const k = new Peca(), R = 0.088, n = 56, m = 9;
    k.geo(pinta(M, 'pistol', '#ff8cc4', '#ffffff', '#7ee0ff'));
    for (const lado of [-1, 1]) { // bala com espiral dos dois lados
      const pos = [], nrm = [], col = [], idx = [];
      for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) {
        const r = i / m, a = (j / n) * PI * 2, h = Math.sqrt(Math.max(0, 1 - r * r)) * 0.012 + 0.034;
        pos.push(lado * h, 0.125 + Math.sin(a) * r * R, 0.235 + Math.cos(a) * r * R * lado); nrm.push(lado * Math.sqrt(1 - r * r * 0.6), Math.sin(a) * r * 0.77, Math.cos(a) * r * 0.77 * lado);
        const s = ((a / (PI * 2)) * 3 + r * 2.1) % 1; _c.set(s < 0.34 ? '#ff2f86' : s < 0.67 ? '#fff6fb' : '#ffd23f'); col.push(_c.r, _c.g, _c.b);
      }
      for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); k.geo(g);
    }
    k.p(roda(40), '#ff2f86', 0, 0.125, 0.235, 0, 0, 0, 0.066, R, R).tubo(0.135, 0.3, 0.37, 0.013, '#ffffff');
    return [[k.fim()]];
  },
  pao(M) {
    const k = new Peca();
    k.geo(pinta(M, 'pistol', '#fff1cf', '#7a4a22', '#d9a14a'));
    [[0.03, 0.05], [0.125, 0.056], [0.225, 0.052], [0.31, 0.04]].forEach(([z, r], i) => {
      const g = new THREE.SphereGeometry(1, 16, 12), p = g.attributes.position, c = new Float32Array(p.count * 3);
      for (let v = 0; v < p.count; v++) { const x = p.getX(v), y = p.getY(v), w = p.getZ(v), a = acaso(Math.round(x * 9) + Math.round(w * 9) * 13 + Math.round(y * 9) * 57 + i), f = 1 + (a - 0.5) * 0.1; p.setXYZ(v, x * f, y * f, w * f); _c.set(y > 0.35 && a > 0.35 ? (a > 0.75 ? '#c9822c' : '#e3a545') : a > 0.8 ? '#fbdc92' : '#f3c66c'); c.set([_c.r, _c.g, _c.b], v * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.applyMatrix4(mat4(0, 0.158, z, 0, i, 0, r, r * 0.82, r)); k.geo(g);
    });
    k.tubo(0.135, 0.33, 0.369, 0.012, '#5a3a1a');
    return [[k.fim()]];
  },
  milho() {
    const k = new Peca(), R = 0.05, y = 0.122;
    k.tubo(y, -0.05, 0.42, R * 0.86, '#e9b52a', 14);
    for (let i = 0; i < 17; i++) for (let j = 0; j < 12; j++) { // grãos
      const a = ((j + (i % 2) * 0.5) / 12) * PI * 2, t = i / 16, r = R * (i > 13 ? 1 - (i - 13) * 0.11 : 1);
      k.p(gota(), ['#ffd437', '#ffc51f', '#ffe06a'][(acaso(i * 17 + j) * 3) | 0], Math.cos(a) * r, y + Math.sin(a) * r, -0.035 + t * 0.44, 0, 0, a, 0.0125, 0.0145, 0.0165);
    }
    for (let i = 0; i < 6; i++) { // palha verde vira coronha
      const a = (i / 6) * PI * 2, g = fuso((t) => [0.03 + Math.sin(t * 2.4) * 0.045, -t * 0.2 + 0.05], (t) => 0.03 * Math.sin(PI * (0.12 + 0.84 * t)) + 0.002, (t, w) => (Math.sin(w) > 0 ? '#8fcf4e' : i % 2 ? '#5aa335' : '#4a8f2c'), 9, 6, 0, 1);
      g.applyMatrix4(mat4(0, y, -0.02, 0, 0, a)); k.geo(g);
    }
    k.geo(fuso(curva([0.06, 0.18], [-0.05, 0.19], [-0.135, 0.255]), (t) => 0.024 * (1 - t * 0.35), (t, a, i, j) => ((i + j) % 2 ? '#ffc51f' : '#ffd94a'), 12, 10));
    k.tubo(y, 0.41, 0.597, 0.02, '#4b4e58').tubo(y, 0.53, 0.598, 0.026, '#2f3138').punho('#6da83c');
    return [[k.fim()]];
  },
  som() {
    const k = new Peca();
    k.caixa(-0.042, 0.0, -0.065, 0.042, 0.215, 0.4, '#2b1b57').caixa(-0.046, 0.205, -0.07, 0.046, 0.222, 0.405, '#ff3d73').caixa(-0.046, -0.006, -0.07, 0.046, 0.008, 0.405, '#ff3d73');
    for (const s of [-1, 1]) {
      for (const [z, r] of [[0.045, 0.066], [0.285, 0.066]]) k.p(roda(24), '#e8ecf5', s * 0.044, 0.142, z, 0, 0, 0, 0.012, r, r).p(roda(24), '#15131f', s * 0.048, 0.142, z, 0, 0, 0, 0.012, r * 0.88, r * 0.88).p(rosca(0.1), '#37d6ff', s * 0.054, 0.142, z, 0, 0, 0, 0.05, r * 0.62, r * 0.62).p(esfera(), '#c9ced9', s * 0.05, 0.142, z, 0, 0, 0, 0.016, r * 0.32, r * 0.32);
      for (const y of [0.175, 0.115]) k.p(roda(14), '#ffd23f', s * 0.044, y, 0.165, 0, 0, 0, 0.012, 0.024, 0.024).p(roda(14), '#15131f', s * 0.048, y, 0.165, 0, 0, 0, 0.01, 0.017, 0.017);
    }
    k.tubo(0.235, 0.04, 0.3, 0.011, '#d9dee8').caixa(-0.01, 0.215, 0.035, 0.01, 0.24, 0.055, '#d9dee8').caixa(-0.01, 0.215, 0.285, 0.01, 0.24, 0.305, '#d9dee8'); // alça
    k.tubo(0.122, 0.4, 0.598, 0.024, '#3a3a48').tubo(0.122, 0.55, 0.6, 0.032, '#ff3d73').p(cubo(), '#15131f', 0, -0.065, 0.2, -0.2, 0, 0, 0.034, 0.14, 0.06).punho('#15131f');
    const eq = new Peca().caixa(-0.0445, 0.012, -0.04, 0.0445, 0.066, 0.375, '#fff').fim();
    return [[k.fim()], [eq, vivo('som')]];
  },
  panela() {
    const k = new Peca(), a = new Peca();
    a.p(geo('pan', () => new THREE.CylinderGeometry(1, 0.94, 1, 26)), '#ffffff', 0, 0.045, 0.1, 0, 0, 0, 0.088, 0.15, 0.088).p(esfera(), '#ffffff', 0, 0.122, 0.1, 0, 0, 0, 0.09, 0.034, 0.09).p(geo('aro', () => new THREE.TorusGeometry(1, 0.07, 6, 28).rotateX(PI / 2)), '#dfe5ef', 0, 0.12, 0.1, 0, 0, 0, 0.091, 0.12, 0.091);
    a.tubo(0.05, 0.17, 0.595, 0.021, '#e4e9f2', 14).tubo(0.004, 0.17, 0.56, 0.018, '#c9cfdb', 14).tubo(0.05, 0.575, 0.6, 0.028, '#ffffff', 14);
    k.p(cubo(), '#1c1c22', 0, 0.052, -0.09, -0.12, 0, 0, 0.04, 0.05, 0.25).p(cubo(), '#1c1c22', 0, 0.02, -0.19, -0.12, 0, 0, 0.044, 0.1, 0.05); // cabo comprido
    k.p(cubo(), '#1c1c22', 0, 0.168, 0.1, 0, 0, 0, 0.03, 0.024, 0.1).p(geo('val', () => new THREE.CylinderGeometry(1, 1, 1, 10)), '#d9dee8', 0, 0.165, 0.155, 0, 0, 0, 0.008, 0.03, 0.008).p(geo('val2', () => new THREE.CylinderGeometry(0.7, 1, 1, 10)), '#e0322a', 0, 0.187, 0.155, 0, 0, 0, 0.017, 0.022, 0.017);
    k.tubo(0.006, 0.24, 0.35, 0.034, '#1c1c22', 10).punho('#1c1c22');
    for (let i = 0; i < 4; i++) k.p(geo('va' + i, () => new THREE.TorusGeometry(1, 0.2, 5, 12).rotateY(PI)), '#e0322a', 0, 0.006, 0.255 + i * 0.027, 0, 0, 0, 0.035, 0.035, 0.02);
    return [[a.fim(), brilho('prata')], [k.fim()]];
  },
  coxinhona() {
    const k = new Peca(), perfil = (t) => (t < 0.42 ? 0.098 * Math.sqrt(Math.max(0, 1 - ((0.42 - t) / 0.42) ** 2)) : 0.098 * Math.pow(Math.max(0, 1 - (t - 0.42) / 0.6), 0.85) + 0.006);
    k.geo(fuso((t) => [0.052 + t * 0.012, -0.045 + t * 0.42], (t, a) => perfil(t) * (1 + (acaso(Math.round(t * 26) * 13 + Math.round(a * 3.2) * 7) - 0.5) * 0.13), (t, a, i, j) => { const q = acaso(i * 23 + (j % 20) * 11); return q > 0.86 ? '#f2b14e' : q > 0.55 ? '#d98624' : q > 0.2 ? '#c9741c' : '#a85a12'; }, 26, 20));
    // mordida: massa e frango desfiado aparecendo
    k.p(esfera(), '#f8e6b8', 0, 0.118, 0.028, 0, 0, 0, 0.062, 0.036, 0.062);
    for (let i = 0; i < 16; i++) k.p(cubo(), i % 3 ? '#e9a861' : '#f6cf9a', (acaso(i) - 0.5) * 0.08, 0.15 + acaso(i + 40) * 0.006, 0.028 + (acaso(i + 9) - 0.5) * 0.08, acaso(i + 3), acaso(i + 5) * 6, 0.3, 0.007, 0.007, 0.028);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; k.p(cone(3), '#ffffff', Math.cos(a) * 0.082, 0.05 + Math.sin(a) * 0.082, -0.028, -PI / 2 + 0.25, 0, a + PI / 2, 0.03, 0.055, 0.012); } // guardanapo
    k.tubo(0.052, -0.055, -0.02, 0.07, '#f2f4f8', 16);
    k.p(cubo(), '#8a5a2e', 0, 0.03, -0.12, 0.16, 0, 0, 0.044, 0.065, 0.15).p(cubo(), '#6e4520', 0, 0.012, -0.2, 0.16, 0, 0, 0.05, 0.11, 0.03);
    k.tubo(0.064, 0.26, 0.596, 0.02, '#4a4c56').tubo(0.024, 0.24, 0.57, 0.018, '#33353d').tubo(0.02, 0.27, 0.37, 0.033, '#8a5a2e', 10).tubo(0.064, 0.575, 0.6, 0.026, '#2c2e36').punho('#8a5a2e');
    return [[k.fim()]];
  },
  lava(M) {
    const k = new Peca(), P = [[0.04, 0.09, 0.03], [0.05, 0.03, 0.08], [0.03, 0.1, 0.14], [0.045, 0.02, 0.2], [0.03, 0.09, 0.24], [0.04, -0.01, 0.32], [0.03, 0.08, 0.42], [0.03, 0.02, -0.12], [0.035, 0.06, -0.17]];
    P.forEach(([x, y, z], i) => { for (const s of [-1, 1]) k.p(gota(), '#fff', s * x * 0.8, y, z + s * 0.012, i, s, i * 2, 0.03 + acaso(i + s) * 0.014); });
    return [[M.geometry('shotgun'), vivo('lava')], [k.fim(), vivo('lava')]];
  },
  cristal(M) {
    const k = new Peca();
    [[0.09, 0.02, 0.5, 0.15], [0.1, 0.08, 0.15, 0.19], [0.095, 0.14, -0.2, 0.16], [0.09, 0.19, 0.35, 0.12], [0.06, -0.14, -0.5, 0.16], [0.03, -0.18, -0.9, 0.13], [0.08, 0.42, 0.6, 0.08], [0.08, 0.5, 0.3, 0.07]].forEach(([y, z, rx, h], i) => { for (const s of i < 4 ? [0, -1, 1] : [0]) k.p(oct(), ['#ffffff', '#e6c8ff', '#c8e4ff'][(i + s + 3) % 3], s * 0.03, y + (s ? -0.012 : 0.01), z + s * 0.018, rx, 0, -s * 0.55, 0.021, h * (s ? 0.42 : 0.55), 0.021); });
    return [[pinta(M, 'shotgun', '#ffffff', '#8f7bd0', '#ffd9ff'), brilho('cristal')], [k.fim(), brilho('cristal')]];
  },
  chinelo() {
    const k = new Peca(), solado = (e) => { // contorno da sola, visto de lado
      const s = new THREE.Shape(), P = [[-0.245, 0.055], [-0.225, 0.118], [-0.15, 0.136], [-0.02, 0.127], [0.13, 0.142], [0.28, 0.166], [0.375, 0.146], [0.412, 0.075], [0.372, 0.002], [0.26, -0.022], [0.12, 0.004], [-0.03, 0.013], [-0.15, -0.018], [-0.222, -0.006]];
      s.setFromPoints(new THREE.CatmullRomCurve3(P.map(([z, y]) => new THREE.Vector3(0.085 + (z - 0.085) * e, 0.066 + (y - 0.066) * e, 0)), true, 'centripetal').getPoints(60).map((p) => new THREE.Vector2(p.x, p.y)));
      return s;
    };
    k.geo(chapa(solado(1), 0.062, '#ffb9d2', 0.007)).geo(chapa(solado(1.012), 0.022, '#ffffff', 0.002));
    for (const s of [-1, 1]) {
      for (const y1 of [0.142, -0.008]) { // tira em Y, saindo do pino do dedo
        const c = new THREE.CatmullRomCurve3([[s * 0.026, 0.074, 0.285], [s * 0.066, 0.074 + (y1 - 0.074) * 0.3, 0.215], [s * 0.074, 0.074 + (y1 - 0.074) * 0.72, 0.11], [s * 0.03, y1, 0.0]].map((v) => new THREE.Vector3(...v)));
        k.b.add(new THREE.TubeGeometry(c, 16, 0.0125, 7), mat4(0, 0, 0), '#ff4f8b');
      }
      k.p(esfera(), '#ff4f8b', s * 0.034, 0.074, 0.286, 0, 0, 0, 0.012, 0.019, 0.019);
      for (let i = 0; i < 26; i++) { const z = -0.2 + (i % 13) * 0.046, y = i < 13 ? 0.1 : 0.036; if (Math.abs(z - 0.1) > 0.12 || i % 2) k.p(roda(6), '#f79bbd', s * 0.0315, y + Math.sin(z * 8) * 0.008, z, 0, 0, 0, 0.002, 0.0065, 0.0065); }
    }
    k.tubo(0.132, 0.38, 0.72, 0.0145, '#ff8db4').tubo(0.132, 0.6, 0.722, 0.023, '#ff4f8b').tubo(0.132, 0.36, 0.42, 0.026, '#ffffff');
    k.tubo(0.222, 0.0, 0.21, 0.026, '#ff4f8b', 16).tubo(0.222, 0.15, 0.215, 0.034, '#ff4f8b', 16).tubo(0.222, 0.216, 0.219, 0.029, '#7fe6ff', 16).tubo(0.222, -0.004, 0.002, 0.021, '#7fe6ff', 16).caixa(-0.008, 0.13, 0.04, 0.008, 0.2, 0.06, '#ffffff').caixa(-0.008, 0.13, 0.13, 0.008, 0.2, 0.15, '#ffffff');
    k.p(cubo(), '#ffffff', 0, -0.07, 0.16, -0.12, 0, 0, 0.034, 0.12, 0.062).punho('#ff4f8b');
    return [[k.fim()]];
  },
  berimbau() {
    const k = new Peca(), arco = curva([0.03, -0.27], [0.33, 0.24], [0.132, 0.715]);
    k.geo(fuso(arco, (t) => 0.0135 * (1 - 0.25 * t), (t) => { const q = (t * 11) % 1, f = t > 0.52 && t < 0.92; return f && q < 0.34 ? '#e23b2e' : f && q < 0.6 ? '#ffd23f' : f && q < 0.86 ? '#2f9e4f' : '#8b5a2c'; }, 60, 10));
    k.b.beam([0, 0.032, -0.262], [0, 0.126, 0.7], 0.0045, '#d7dbe4'); // arame
    // cabaça com a boca aberta
    k.geo(fuso((t) => [-0.005 + t * 0.02, -0.225 + t * 0.19], (t) => 0.094 * Math.pow(Math.sin(PI * Math.min(1, 0.2 + t * 0.78)), 0.6), (t, a, i, j) => (acaso(i * 3 + j) > 0.85 ? '#a8661f' : t > 0.8 ? '#b9742a' : '#d08a3a'), 16, 18));
    k.tubo(0.0, -0.236, -0.224, 0.083, '#8a4f18', 18).tubo(0.0, -0.239, -0.232, 0.07, '#2a1608', 18);
    k.tubo(0.062, -0.12, -0.108, 0.036, '#ffd23f', 14).tubo(0.132, 0.62, 0.722, 0.021, '#5b3616');
    // caxixi faz a mira
    k.p(geo('cax', () => new THREE.CylinderGeometry(0.55, 1, 1, 12)), '#e3b368', 0, 0.236, 0.16, PI / 2, 0, 0, 0.034, 0.1, 0.034); for (let i = 0; i < 3; i++) k.tubo(0.236, 0.125 + i * 0.03, 0.131 + i * 0.03, 0.035 - i * 0.005, ['#e23b2e', '#2f9e4f', '#e23b2e'][i], 12); k.p(rosca(0.14), '#8b5a2c', 0, 0.236, 0.222, 0, 0, 0, 0.03, 0.017, 0.022);
    k.caixa(-0.012, 0.04, -0.03, 0.012, 0.215, 0.012, '#6e4520').caixa(-0.016, 0.05, 0.0, 0.016, 0.085, 0.34, '#8b5a2c').p(cubo(), '#6e4520', 0, -0.01, 0.17, -0.12, 0, 0, 0.03, 0.12, 0.055).punho('#6e4520');
    return [[k.fim()]];
  },
  gelo(M) {
    const k = new Peca(), n = new Peca();
    [[0.09, 0.62, 0.07], [0.1, 0.5, 0.1], [0.1, 0.44, 0.06], [0.03, 0.33, 0.1], [0.03, 0.27, 0.06], [0.0, -0.15, 0.11], [0.02, -0.21, 0.07], [0.03, -0.1, 0.06], [0.1, 0.56, 0.05]].forEach(([y, z, h], i) => k.p(cone(6), '#ffffff', (i % 3 - 1) * 0.013, y - h / 2, z, PI, 0, 0, 0.013, h, 0.013));
    [[0.182, 0.03, 0.05], [0.184, 0.12, 0.06], [0.158, 0.3, 0.06], [0.18, -0.1, 0.07], [0.178, -0.2, 0.05], [0.278, 0.12, 0.05], [0.274, 0.03, 0.04]].forEach(([y, z, r]) => n.p(esfera(), '#ffffff', 0, y, z, 0, 0, 0, 0.034, 0.013, r));
    return [[pinta(M, 'sniper', '#ffffff', '#9fd4f2', '#d8f6ff'), brilho('gelo')], [k.fim(), brilho('gelo')], [n.fim()]];
  },
  churrasco() {
    const k = new Peca(), y = 0.105, frita = (cor, q) => (acaso(q) > 0.72 ? '#3b1b0d' : cor);
    k.tubo(y, -0.12, 0.56, 0.0085, '#d5dae4', 6).p(cone(6), '#d5dae4', 0, y, 0.575, PI / 2, 0, 0, 0.0085, 0.035, 0.0085);
    const naco = (z, cor, r, l, s) => { const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let v = 0; v < p.count; v++) { const x = p.getX(v), w = p.getY(v), u = p.getZ(v), f = 1 - 0.16 * (x * x + w * w + u * u) + (acaso(Math.round(x * 6) + Math.round(w * 6) * 9 + Math.round(u * 6) * 81 + s) - 0.5) * 0.09; p.setXYZ(v, x * f, w * f, u * f); _c.set(frita(cor, v + s * 7)); c.set([_c.r, _c.g, _c.b], v * 3); } g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.applyMatrix4(mat4(0, y, z, 0, 0, s * 0.7, r * 2, r * 2, l)); k.geo(g); };
    naco(0.0, '#8a4420', 0.05, 0.075, 1);
    k.p(cano(14), '#b95ac0', 0, y, 0.052, 0, 0, 0, 0.052, 0.052, 0.012).p(cano(14), '#f3dcf2', 0, y, 0.066, 0, 0, 0, 0.048, 0.048, 0.014);
    naco(0.115, '#93481f', 0.053, 0.072, 2);
    k.p(cubo(), '#3fae3c', 0, y, 0.168, 0, 0, 0.5, 0.088, 0.088, 0.018).p(cubo(), '#ffcf2e', 0, y, 0.19, 0, 0, 0.1, 0.086, 0.086, 0.016);
    k.p(esfera(), '#c23a22', 0, y, 0.25, 0, 0, 0, 0.04, 0.04, 0.056).p(rosca(0.1), '#5a1a0c', 0, y, 0.25, 0, PI / 2, 0, 0.041, 0.041, 0.041);
    naco(0.335, '#8a4420', 0.05, 0.07, 3);
    k.p(cano(14), '#e8432e', 0, y, 0.388, 0, 0, 0, 0.044, 0.044, 0.02);
    k.p(geo('cab', () => new THREE.CylinderGeometry(1, 0.8, 1, 10).rotateX(PI / 2)), '#a86a32', 0, y - 0.006, -0.135, -0.06, 0, 0, 0.026, 0.026, 0.15).p(esfera(), '#7d4a1e', 0, y - 0.012, -0.21, 0, 0, 0, 0.034, 0.045, 0.02).punho('#a86a32').tubo(y, 0.44, 0.53, 0.02, '#4a4c56');
    // pente é um carvão em brasa
    const br = new Peca().p(gota(), '#fff', 0, -0.03, 0.19, 0.3, 1, 0, 0.034, 0.06, 0.036).p(gota(), '#fff', 0.004, -0.1, 0.215, 1, 0.4, 0, 0.03, 0.05, 0.034).fim();
    return [[k.fim()], [br, vivo('lava')]];
  },
  ouro: (M) => dourada(M, 'rifle'), ourop: (M) => dourada(M, 'pistol'), ouros: (M) => dourada(M, 'sniper'),
  trovao(M) {
    const raio = new THREE.Shape(); raio.setFromPoints([[-0.09, 0.1], [0.03, 0.19], [0.0, 0.115], [0.1, 0.125], [-0.05, 0.0], [-0.01, 0.075]].map(([x, y]) => new THREE.Vector2(x, y)));
    const k = new Peca();
    for (const s of [-1, 1]) { const g = chapa(raio, 0.014, '#ffe04a', 0.003); g.applyMatrix4(mat4(s * 0.05, 0.02, 0.14)); k.geo(g); const h = chapa(raio, 0.012, '#fff6c2', 0.002); h.applyMatrix4(mat4(s * 0.04, 0.045, -0.13, 0, 0, 0, 1, 0.6, 0.6)); k.geo(h); }
    return [[M.geometry('rifle'), vivo('trovao')], [k.fim()]];
  },
  neon: (M) => [[M.geometry('pistol'), vivo('neon')]],
  galaxia(M) {
    const k = new Peca().p(geo('sat', () => new THREE.TorusGeometry(1, 0.05, 6, 40)), '#ffe2a8', 0, 0.153, 0.47, 0.35, 0.25, 0, 0.075, 0.075, 0.075).p(geo('sat2', () => new THREE.TorusGeometry(1, 0.03, 6, 40)), '#d79bff', 0, 0.153, 0.47, 0.35, 0.25, 0, 0.093, 0.093, 0.093).p(oct(), '#ffffff', 0, 0.245, 0.02, 0, 0.7, 0, 0.012, 0.03, 0.012).p(oct(), '#ffe2a8', 0, 0.235, 0.14, 0, 0.7, 0, 0.009, 0.02, 0.009);
    return [[M.geometry('smg'), vivo('galaxia')], [k.fim()]];
  },
  dragao(M) {
    const k = new Peca(), osso = '#ffe9c0';
    k.geo(pinta(M, 'rifle', '#d8232a', '#5a0d14', '#8a1218', (c, x, y, z) => { const i = Math.floor(z * 34), j = Math.floor(y * 40 + (i % 2) * 0.5); c.multiplyScalar(0.72 + acaso(i * 7 + j * 13) * 0.55); if (y < 0.0) c.lerp(_x.set('#ffb224'), 0.5); }));
    for (let i = 0; i < 9; i++) k.p(cone(4), i % 2 ? '#ffb224' : '#ffcf4a', 0, 0.185 - Math.abs(i - 4) * 0.004 + (i > 7 ? -0.02 : 0), -0.1 + i * 0.052, -0.55, PI / 4, 0, 0.012, 0.062 - Math.abs(i - 4) * 0.005, 0.02);
    for (const s of [-1, 1]) {
      const c = fuso(curva([0.13, 0.36], [0.21, 0.34], [0.25, 0.23]), (t) => 0.0145 * (1 - t) + 0.001, (t) => (((t * 7) | 0) % 2 ? osso : '#e9c98a'), 12, 8, s * 0.034); k.geo(c);
      k.p(esfera(), '#fff27a', s * 0.041, 0.142, 0.345, 0, 0, 0, 0.008, 0.016, 0.02).p(esfera(), '#1a0505', s * 0.047, 0.142, 0.349, 0, 0, 0, 0.004, 0.014, 0.006);
      for (let i = 0; i < 4; i++) k.p(cone(4), osso, s * 0.026, 0.092 - 0.006, 0.4 + i * 0.03, PI, 0, 0, 0.007, 0.026, 0.007).p(cone(4), osso, s * 0.024, 0.062 - i * 0.006, 0.41 + i * 0.03, 0, 0, 0, 0.006, 0.022, 0.006);
    }
    k.p(cubo(), '#c21d24', 0, 0.128, 0.445, 0.06, 0, 0, 0.066, 0.05, 0.16).p(cubo(), '#a3151c', 0, 0.052, 0.425, 0.2, 0, 0, 0.058, 0.026, 0.17).p(esfera(), '#c21d24', 0, 0.15, 0.52, 0, 0, 0, 0.03, 0.02, 0.022);
    k.geo(fuso(curva([0.07, -0.18], [0.09, -0.27], [0.0, -0.3]), (t) => 0.02 * (1 - t * 0.7), (t) => (((t * 8) | 0) % 2 ? '#d8232a' : '#a3151c'), 10, 8)).p(cone(4), '#ffb224', 0, -0.022, -0.302, PI, 0, 0, 0.012, 0.06, 0.035);
    const fogo = new Peca().tubo(0.092, 0.36, 0.52, 0.022, '#fff', 10).fim();
    return [[k.fim()], [fogo, vivo('lava')]];
  },
  lenda(M) {
    const k = new Peca(), a = new Peca();
    k.p(geo('cor', () => new THREE.CylinderGeometry(1, 0.86, 1, 18, 1, true)), '#ffffff', 0, 0.2, 0.03, 0, 0, 0, 0.034, 0.024, 0.034);
    for (let i = 0; i < 6; i++) { const w = (i / 6) * PI * 2; k.p(cone(4), '#ffffff', Math.cos(w) * 0.031, 0.226, 0.03 + Math.sin(w) * 0.031, 0, 0, 0, 0.012, 0.036, 0.012).p(esfera(), ['#ff9db6', '#9fe8ff'][i % 2], Math.cos(w) * 0.032, 0.248, 0.03 + Math.sin(w) * 0.032, 0, 0, 0, 0.0065); }
    k.tubo(0.133, 0.5, 0.582, 0.024, '#ffffff', 14).tubo(0.133, 0.372, 0.387, 0.034, '#ffffff', 16).caixa(-0.045, 0.03, -0.205, 0.045, 0.16, -0.19, '#ffffff');
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const g = fuso(curva([0.1 - i * 0.006, -0.02], [0.2 - i * 0.014, -0.08 - i * 0.012], [0.235 - i * 0.034, -0.2 - i * 0.006]), (t) => 0.021 * Math.sin(PI * (0.14 + 0.82 * t)) + 0.001, (t) => (t > 0.8 ? '#ffe08a' : '#ffffff'), 9, 6, s * (0.05 + i * 0.004), 0.35); a.geo(g); }
    return [[M.geometry('rifle'), vivo('lenda')], [k.fim(), brilho('ouro')], [a.fim()]];
  },
};
const _x = new THREE.Color();
function dourada(M, tipo) {
  const g = pinta(M, tipo, '#ffffff', '#b98a34', '#fff2c8'), k = new Peca(), y = { rifle: 0.135, pistol: 0.13, sniper: 0.13 }[tipo], z = { rifle: 0.13, pistol: 0.18, sniper: 0.2 }[tipo], x = { rifle: 0.042, pistol: 0.031, sniper: 0.054 }[tipo];
  const p = new Peca();
  for (const s of [-1, 1]) { // coroinha gravada e rubi
    k.caixa(s * x - 0.004, y - 0.016, z - 0.03, s * x + 0.004, y - 0.004, z + 0.03, '#ffffff');
    for (const d of [-0.024, 0, 0.024]) k.p(cone(4), '#ffffff', s * x, y + 0.008, z + d, 0, 0, 0, 0.005, d ? 0.024 : 0.034, 0.011);
    p.p(oct(), '#ff2f57', s * (x + 0.004), y - 0.01, z, 0, 0, 0, 0.005, 0.009, 0.009);
  }
  return [[g, brilho('ouro')], [k.fim(), brilho('ouro')], [p.fim()]];
}

const prontas = new Map();
export function skinMesh(models, id) {
  let l = prontas.get(id);
  if (!l) prontas.set(id, (l = (FAZ[id] || FESTA_FAZ[id])(models)));
  const [a, ...r] = l.map(([g, m]) => { const o = new THREE.Mesh(g, m || propMaterial()); o.castShadow = true; return o; });
  if (r.length) a.add(...r);
  a.userData.type = SKINS_ARMA[id].arma;
  return a;
}
