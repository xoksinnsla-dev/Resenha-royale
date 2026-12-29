// Os cachorros da resenha: corpo e cabeça esculpidos numa superfície só (sem emenda de bolinhas), pelagem pintada ponto a ponto e tufos de pelo.
import { FESTA } from './temporada.js';
import { chapeu } from './enfeites.js';
import * as THREE from 'three';

const clamp = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp, liso = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- escultura: funções de distância e malha
const elip = (x, y, z, c, r) => { const X = (x - c[0]) / r[0], Y = (y - c[1]) / r[1], Z = (z - c[2]) / r[2], k = Math.sqrt(X * X + Y * Y + Z * Z), q = Math.sqrt((X / r[0]) ** 2 + (Y / r[1]) ** 2 + (Z / r[2]) ** 2); return q < 1e-6 ? -Math.min(...r) : (k * (k - 1)) / q; };
const capa = (x, y, z, a, b, ra, rb) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], t = clamp(((x - a[0]) * bx + (y - a[1]) * by + (z - a[2]) * bz) / (bx * bx + by * by + bz * bz), 0, 1); return Math.hypot(x - a[0] - bx * t, y - a[1] - by * t, z - a[2] - bz * t) - mix(ra, rb, t); };
const une = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

// superfície por "surface nets": um vértice por célula que o contorno corta
function esculpe(f, lo, hi, s, cor, fio = null) {
  const nx = Math.ceil((hi[0] - lo[0]) / s) + 1, ny = Math.ceil((hi[1] - lo[1]) / s) + 1, nz = Math.ceil((hi[2] - lo[2]) / s) + 1, D = new Float32Array(nx * ny * nz), I = new Int32Array(nx * ny * nz).fill(-1), P = [], N = [], K = [], L = [], ix = [];
  const at = (i, j, k) => i + nx * (j + ny * k), c = new THREE.Color();
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[at(i, j, k)] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  const A = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const d = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => D[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]);
    let m = 0; for (let q = 0; q < 8; q++) if (d[q] < 0) m |= 1 << q;
    if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of A) if (((m >> a) & 1) !== ((m >> b) & 1)) { const t = d[a] / (d[a] - d[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    x = lo[0] + (i + x / n) * s; y = lo[1] + (j + y / n) * s; z = lo[2] + (k + z / n) * s;
    I[at(i, j, k)] = P.length / 3; P.push(x, y, z);
    const e = s * 0.6, gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1;
    N.push(gx / l, gy / l, gz / l);
    cor(x, y, z, gy / l, c); K.push(c.r, c.g, c.b); L.push(fio ? fio(x, y, z, gy / l, gz / l) : 0);
  }
  const quad = (a, b, d, e, v) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; if (v) ix.push(a, b, d, a, d, e); else ix.push(a, d, b, a, e, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = D[at(i, j, k)] < 0;
    if (o !== D[at(i + 1, j, k)] < 0) quad(I[at(i, j - 1, k - 1)], I[at(i, j, k - 1)], I[at(i, j, k)], I[at(i, j - 1, k)], o);
    if (o !== D[at(i, j + 1, k)] < 0) quad(I[at(i - 1, j, k - 1)], I[at(i - 1, j, k)], I[at(i, j, k)], I[at(i, j, k - 1)], o);
    if (o !== D[at(i, j, k + 1)] < 0) quad(I[at(i - 1, j - 1, k)], I[at(i, j - 1, k)], I[at(i, j, k)], I[at(i - 1, j, k)], o);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('fio', new THREE.Float32BufferAttribute(L, 1)); g.setIndex(ix);
  return g;
}
// camadas finas de pelo por cima da pele: uma chamada só, com as camadas em instâncias
function pelagem(pele, n) {
  const g = new THREE.InstancedBufferGeometry(); g.index = pele.index; for (const k of ['position', 'normal', 'color', 'fio']) g.setAttribute(k, pele.attributes[k].clone());
  g.setAttribute('camada', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => (i + 1) / n), 1)); g.instanceCount = n; g.computeBoundingSphere(); return g;
}
// junta peças já pintadas na mesma malha
function junta(l) {
  const P = [], N = [], K = [], ix = [];
  for (const g of l) { const b = P.length / 3, p = g.attributes.position.array, n = g.attributes.normal.array, k = g.attributes.color.array; for (let i = 0; i < p.length; i++) { P.push(p[i]); N.push(n[i]); K.push(k[i]); } if (g.index) for (const i of g.index.array) ix.push(b + i); else for (let i = 0; i < p.length / 3; i++) ix.push(b + i); g.dispose(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(ix); g.computeBoundingSphere();
  return g;
}
const pinta = (g, cor) => { const n = g.attributes.position.count, k = new Float32Array(n * 3), c = new THREE.Color(), p = g.attributes.position; for (let i = 0; i < n; i++) { if (typeof cor === 'function') cor(p.getX(i), p.getY(i), p.getZ(i), c); else c.set(cor); k.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(k, 3)); return g; };
const bola = (r, cor, x, y, z, sx = 1, sy = 1, sz = 1, n = 12) => pinta(new THREE.SphereGeometry(r, n, Math.max(6, n - 3)).scale(sx, sy, sz).translate(x, y, z), cor);

// ruídos baratos para a pelagem
const ale = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const rui = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), h = (a, b, c) => ale(X + a + (Y + b) * 57 + (Z + c) * 113); return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), u), mix(h(0, 1, 0), h(1, 1, 0), u), v), mix(mix(h(0, 0, 1), h(1, 0, 1), u), mix(h(0, 1, 1), h(1, 1, 1), u), v), w); };
const C = (h) => new THREE.Color(h);

// tufo: mecha afinada que nasce em a, aponta para d e cai um pouco
function mecha(a, d, comp, larg, cor, queda = 0.35) {
  const n = 4, m = 5, P = [], N = [], K = [], ix = [], dir = V(...d).normalize(), lado = V(0, 1, 0).cross(dir); if (lado.lengthSq() < 0.01) lado.set(1, 0, 0); lado.normalize(); const cima = dir.clone().cross(lado).normalize(), c = C(cor), claro = c.clone().lerp(C('#fff1d6'), 0.18), k = new THREE.Color();
  for (let i = 0; i <= n; i++) { const t = i / n, r = larg * Math.pow(1 - t, 0.65) * (0.75 + 0.6 * Math.sin(t * Math.PI)), o = V(...a).addScaledVector(dir, comp * t).add(V(0, -queda * comp * t * t, 0)); k.copy(c).lerp(claro, t); for (let j = 0; j < m; j++) { const q = (j / m) * 6.283, x = Math.cos(q), y = Math.sin(q) * 0.55, e = lado.clone().multiplyScalar(x).addScaledVector(cima, y); P.push(o.x + e.x * r, o.y + e.y * r, o.z + e.z * r); e.normalize(); N.push(e.x, e.y, e.z); K.push(k.r, k.g, k.b); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const A = i * m + j, B = i * m + ((j + 1) % m), D = A + m, E = B + m; ix.push(A, B, D, B, E, D); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(ix); return g;
}
// orelha: folha com espessura, por dentro rosada; dobra = onde a ponta cai (1 = em pé)
function orelha({ l, w, fora, dentro, dobra = 1, cai = 1.9, cava = 0.35, ponta = 0.5 }) {
  const n = 9, m = 6, P = [], K = [], ix = [], a = C(fora), b = C(dentro), k = new THREE.Color();
  const linha = []; let y = 0, z = 0, ang = 0; for (let i = 0; i <= n; i++) { linha.push([y, z, ang]); const t = i / n; if (t >= dobra) ang += (cai / Math.max(1, (1 - dobra) * n)); y += Math.cos(ang) * (l / n); z += Math.sin(ang) * (l / n); }
  for (let f = 0; f < 2; f++) for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const t = i / n, u = (j / m) * 2 - 1, lar = w * Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)), ponta) * (1 - 0.25 * t), [Y, Z, G] = linha[i], fundo = (u * u - 0.55) * w * cava * (1 - t * 0.4), esp = f ? 0.004 : -0.004;
    P.push(u * lar, Y - Math.sin(G) * (fundo + esp), Z + Math.cos(G) * (fundo + esp));
    k.copy(f ? b : a); if (f) k.lerp(a, liso(Math.abs(u), 0.62, 0.92) * 0.9 + liso(t, 0.82, 1) * 0.6); else k.multiplyScalar(0.92 + 0.12 * ale(i * 7 + j)); K.push(k.r, k.g, k.b);
  }
  const M = (n + 1) * (m + 1);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const A = i * (m + 1) + j, B = A + 1, D = A + m + 1, E = D + 1; ix.push(A, B, D, B, E, D, A + M, D + M, B + M, B + M, D + M, E + M); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

// ---------------------------------------------------------------- as raças
// pelo(x, y, z, ny, c): cor do corpo; cara(x, y, z, ny, c): cor da cabeça (medidas a partir do meio do crânio)
const base = { esc: 1, comp: 1, peito: 1, barriga: 1, perna: 0.3, grosso: 1, pesc: 1, cran: 1, foc: 1, focL: 1, olho: 1, iris: '#4a2a16', nariz: '#17120f', boca: '#2a1613' };
export const CAES = {
  caramelo: { ...base, fio: 0.01,
    orelha: { l: 0.11, w: 0.045, fora: '#a9692a', dentro: '#d99a7a', dobra: 0.4, cai: 2.6 }, orAng: [0.5, 0.4], rabo: ['foice', '#c98238', '#f0cf9a'], pernas: ['#cf8a40', '#e3ae6c', '#f3dfbf'],
    pelo: (x, y, z, ny, c) => c.set('#cf883c').lerp(C('#a9692a'), liso(y, 0.38, 0.5) * 0.5).lerp(C('#f2ddb8'), liso(-ny, 0.1, 0.8) * 0.9).lerp(C('#f4e4c6'), liso(z, 0.17, 0.26) * liso(y, 0.44, 0.3)),
    cara: (x, y, z, ny, c) => c.set('#d08a3e').lerp(C('#8a5524'), liso(z, 0.09, 0.17) * 0.55).lerp(C('#f2dcb6'), liso(-y, 0.0, 0.06) * 0.75) },
  salsicha: { ...base, esc: 0.86, comp: 1.55, perna: 0.15, focL: 1.3, cran: 0.94,
    orelha: { l: 0.15, w: 0.055, fora: '#5a2612', dentro: '#a8664c', dobra: 0.5, cai: 0.5, ponta: 0.42 }, pende: 2.7, orAng: [0.75, 0.2], rabo: ['reto', '#7a3519', '#9a4f2a'], pernas: ['#7d381b', '#a85a2c', '#c07a42'],
    pelo: (x, y, z, ny, c) => c.set('#7f391b').lerp(C('#4f210f'), liso(y, 0.2, 0.36) * 0.6).lerp(C('#b5662f'), liso(-ny, 0.2, 0.9) * 0.8),
    cara: (x, y, z, ny, c) => c.set('#7c381b').lerp(C('#b9682f'), liso(-y, -0.005, 0.05) * liso(z, 0.02, 0.1) * 0.8).lerp(C('#b9682f'), Math.exp(-(((Math.abs(x) - 0.042) / 0.014) ** 2) - ((y - 0.052) / 0.012) ** 2) * liso(z, 0.04, 0.07)) },
  dalmata: { ...base, esc: 1.12, perna: 0.36, acc: 'capacete',
    orelha: { l: 0.12, w: 0.05, fora: '#1b191b', dentro: '#c98f86', dobra: 0.5, cai: 0.5 }, pende: 2.5, orAng: [0.6, 0.35], rabo: ['foice', '#efece6', '#efece6'], pernas: ['#f1eee9', '#f1eee9', '#ffffff'], pinta: 1,
    pelo: (x, y, z, ny, c) => manchas(x, y, z, 15, 0.655, c.set('#f3f0ea')), cara: (x, y, z, ny, c) => manchas(x + 3, y, z, 21, 0.7, c.set('#f5f2ed')) },
  husky: { ...base, fio: 0.026, esc: 1.15, peito: 1.1, perna: 0.33, grosso: 1.12, iris: '#5db4f0', pesc: 1.2,
    orelha: { l: 0.095, w: 0.042, fora: '#4b535f', dentro: '#e6d9d3', ponta: 0.75 }, orAng: [0.22, 0], rabo: ['caracol', '#59626f', '#f4f5f6'], pernas: ['#aab2bc', '#f0f2f3', '#ffffff'], peludo: ['#e9ecef', '#f7f8f8', 1], bochecha: '#f1f3f4',
    pelo: (x, y, z, ny, c) => c.set('#5b6470').lerp(C('#3d444e'), liso(y, 0.4, 0.5) * 0.7).lerp(C('#f2f4f5'), liso(-ny, -0.25, 0.35)).lerp(C('#f6f7f7'), liso(z, 0.15, 0.24) * liso(y, 0.5, 0.36)),
    cara: (x, y, z, ny, c) => c.set('#4a525e').lerp(C('#f6f7f8'), Math.max(liso(-y, -0.03, 0.02) * liso(z, -0.02, 0.05), liso(z, 0.075, 0.1), Math.exp(-(((Math.abs(x) - 0.042) / 0.018) ** 2) - ((y - 0.055) / 0.014) ** 2))).lerp(C('#3b424d'), Math.exp(-((x / 0.012) ** 2)) * liso(y, 0.0, 0.05) * 0.8) },
  pastor: { ...base, fio: 0.016, esc: 1.2, comp: 1.08, perna: 0.35, focL: 1.18, acc: 'coleira',
    orelha: { l: 0.125, w: 0.047, fora: '#3a2a1e', dentro: '#c69a80', ponta: 0.7 }, orAng: [0.2, 0], rabo: ['pluma', '#4a3524', '#7a532c'], pernas: ['#a56f38', '#c08a4d', '#b98247'], peludo: ['#9c6a35', '#7a5229', 0.5], bochecha: '#7a5229',
    pelo: (x, y, z, ny, c) => c.set('#a8733a').lerp(C('#1f1815'), liso(y + 0.02 * Math.sin(z * 40), 0.36, 0.42) * liso(z, 0.24, 0.12) * 0.96).lerp(C('#d2a468'), liso(-ny, 0.2, 0.9) * 0.6),
    cara: (x, y, z, ny, c) => c.set('#a06c36').lerp(C('#1d1613'), Math.max(liso(z, 0.075, 0.115), liso(y, 0.045, 0.085) * 0.75, Math.exp(-(((Math.abs(x) - 0.045) / 0.02) ** 2) - ((y - 0.018) / 0.016) ** 2) * liso(z, 0.04, 0.07) * 0.8)).lerp(C('#c99a5c'), liso(-y, 0.02, 0.07) * liso(0.09 - z, 0, 0.05) * 0.6) },
  golden: { ...base, fio: 0.026, esc: 1.18, peito: 1.08, perna: 0.32, grosso: 1.1, pesc: 1.15, acc: 'bandana',
    orelha: { l: 0.125, w: 0.052, fora: '#c4873a', dentro: '#dfa88c', dobra: 0.5, cai: 0.5 }, pende: 2.55, orAng: [0.62, 0.3], rabo: ['pluma', '#dba452', '#f0cd8b'], pernas: ['#dca655', '#e8bd77', '#f1d09a'], peludo: ['#e9bf78', '#f3d8a2', 1.1], bochecha: '#e6b768',
    pelo: (x, y, z, ny, c) => c.set('#dca552').lerp(C('#c4883a'), liso(y, 0.4, 0.5) * 0.6).lerp(C('#f3dcae'), liso(-ny, 0, 0.8) * 0.8).lerp(C('#f0d39c'), liso(z, 0.16, 0.25) * 0.7),
    cara: (x, y, z, ny, c) => c.set('#e0ac5c').lerp(C('#f4dcb0'), liso(z, 0.07, 0.13) * 0.6).lerp(C('#c98d40'), liso(y, 0.05, 0.09) * 0.4) },
  pug: { ...base, fio: 0.0045, esc: 0.86, comp: 0.86, peito: 1.12, barriga: 1.25, perna: 0.2, grosso: 1.1, cran: 1.16, foc: 1.12, focL: 0.4, olho: 1.42, pesc: 1.25,
    orelha: { l: 0.075, w: 0.038, fora: '#2a211e', dentro: '#5a4038', dobra: 0.35, cai: 2.1 }, orAng: [0.55, 0.45], rabo: ['caracol', '#d2b180', '#c09c69'], pernas: ['#d8b888', '#dcc092', '#e0c79c'],
    pelo: (x, y, z, ny, c) => c.set('#dabb8c').lerp(C('#b8925f'), liso(y, 0.36, 0.44) * Math.exp(-((x / 0.03) ** 2)) * 0.7).lerp(C('#eddcbb'), liso(-ny, 0.1, 0.9) * 0.6),
    cara: (x, y, z, ny, c) => { const ruga = Math.exp(-(((y - 0.062 - Math.abs(x) * 0.25) / 0.006) ** 2)) + Math.exp(-(((y - 0.083 - Math.abs(x) * 0.2) / 0.006) ** 2)); return c.set('#d9ba8b').lerp(C('#1e1816'), Math.max(liso(z, 0.07, 0.092) * liso(0.045 - y, 0, 0.03), Math.exp(-(((Math.abs(x) - 0.052) / 0.026) ** 2) - ((y - 0.018) / 0.024) ** 2) * liso(z, 0.02, 0.06) * 0.85)).lerp(C('#6b4a34'), clamp(ruga, 0, 1) * liso(z, 0.05, 0.08) * (Math.abs(x) < 0.055 ? 0.75 : 0)); } },
  pitbull: { ...base, fio: 0.004, esc: 1.14, comp: 1.02, peito: 1.3, perna: 0.29, grosso: 1.35, cran: 1.14, foc: 1.25, focL: 0.86, pesc: 1.4, acc: 'espinhos', iris: '#b9902f',
    orelha: { l: 0.06, w: 0.034, fora: '#5c646f', dentro: '#c79a94', dobra: 0.55, cai: 1.7 }, orAng: [0.42, 0.2], rabo: ['reto', '#69717c', '#7b838e'], pernas: ['#6a727d', '#737b86', '#f3f3f1'],
    pelo: (x, y, z, ny, c) => c.set('#6a727d').lerp(C('#505761'), liso(y, 0.36, 0.48) * 0.6).lerp(C('#f4f3f0'), liso(z, 0.17, 0.235) * liso(0.09 - Math.abs(x) + 0.02 * Math.sin(y * 60), 0, 0.03) * liso(y, 0.47, 0.38)),
    cara: (x, y, z, ny, c) => c.set('#6b737e').lerp(C('#f4f3f0'), Math.max(Math.exp(-((x / 0.013) ** 2)) * liso(z, 0.03, 0.08), liso(-y, 0.015, 0.045) * liso(z, 0.05, 0.1) * 0.95)) },
  adm: { ...base, fio: 0.03, esc: 0.84, comp: 0.88, perna: 0.24, grosso: 0.95, cran: 1.14, foc: 0.86, focL: 0.68, olho: 1.24, pesc: 1.12, iris: '#2a1a12', acc: 'gravata',
    orelha: { l: 0.185, w: 0.078, fora: '#b5702f', dentro: '#7d5047', cava: 0.42, ponta: 0.62 }, orAng: [1.02, 0], rabo: ['pluma', '#c78a40', '#e2b573'], pernas: ['#c88c44', '#c68a45', '#a9743c'], peludo: ['#d39a50', '#e8c083', 1.15], bochecha: '#d6a05a', topete: '#d8a765', lingua: 1,
    pelo: (x, y, z, ny, c) => c.set('#c58439').lerp(C('#a4652a'), liso(y, 0.36, 0.46) * 0.55).lerp(C('#e6bd80'), liso(z, 0.13, 0.23) * 0.8).lerp(C('#dfb272'), liso(-ny, 0.1, 0.8) * 0.6),
    cara: (x, y, z, ny, c) => c.set('#cb8b40').lerp(C('#e3b877'), liso(Math.abs(x), 0.05, 0.1) * liso(-y, -0.04, 0.04) * 0.7).lerp(C('#a86427'), Math.exp(-((x / 0.014) ** 2)) * liso(y, 0.02, 0.07) * 0.55).lerp(C('#3a2419'), Math.max(liso(z, 0.092, 0.118) * liso(0.012 - y, 0, 0.03) * 0.95, liso(z, 0.1, 0.125) * 0.6)) },
  orelha: { ...base, fio: 0.019, esc: 1.24, comp: 1.06, peito: 1.12, barriga: 1.08, perna: 0.32, grosso: 1.14, cran: 1.04, foc: 1.06, focL: 1.08, iris: '#5b3419',
    orelha: { l: 0.105, w: 0.05, fora: '#191413', dentro: '#5c4238', dobra: 0.55, cai: 0.5 }, pende: 2.05, orAng: [0.7, 0.3], rabo: ['pluma', '#6b4322', '#1c1512'], pernas: ['#40301f', '#b98146', '#d3a064'], peludo: ['#6f4522', '#85552a', 0.7], lingua: 1,
    pelo: (x, y, z, ny, c) => { const t = rui(x * 34, y * 60, z * 26), u = rui(x * 90 + 7, y * 90, z * 70); return c.set('#4c3826').lerp(C('#1e1815'), liso(t, 0.45, 0.68) * 0.75).lerp(C('#94602f'), liso(u, 0.55, 0.8) * 0.6).lerp(C('#8e5526'), liso(z, 0.12, 0.23) * liso(y, 0.3, 0.42) * 0.75).lerp(C('#d6a468'), liso(z, 0.1, 0.2) * liso(y, 0.33, 0.25)).lerp(C('#c4935a'), liso(-ny, 0.35, 1) * 0.6); },
    cara: (x, y, z, ny, c) => { const s = Math.abs(x), g = rui(x * 120, y * 120, z * 120); return c.set('#1a1514').lerp(C('#b27a3f'), Math.exp(-(((s - 0.043) / 0.012) ** 2) - ((y - 0.056) / 0.01) ** 2) * liso(z, 0.03, 0.07) * 0.9).lerp(C('#a87238'), liso(s, 0.052, 0.082) * liso(-y, -0.01, 0.035) * liso(z, 0.0, 0.05) * 0.95).lerp(C('#8f8a88'), liso(z, 0.085, 0.125) * liso(0.012 - y, -0.012, 0.03) * (0.45 + 0.55 * g)); } },
};
function manchas(x, y, z, f, corte, c) { const n = rui(x * f + 3, y * f + 9, z * f + 5) * 0.7 + rui(x * f * 2.1, y * f * 2.1 + 4, z * f * 2.1) * 0.3; return c.lerp(C('#19171a'), liso(n, corte - 0.035, corte + 0.01)); }

const pronto = new Map();
const RUIDO = `float ph3(vec3 p){ p = fract(p * vec3(0.1031, 0.11369, 0.13787)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
float pn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0, 1); return mix(mix(mix(ph3(i), ph3(i + e.yxx), f.x), mix(ph3(i + e.xyx), ph3(i + e.yyx), f.x), f.y), mix(mix(ph3(i + e.xxy), ph3(i + e.yxy), f.x), mix(ph3(i + e.xyy), ph3(i + e.yyy), f.x), f.y), f.z); }`;
const matPelo = () => (matPelo.m ||= (() => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
  m.onBeforeCompile = (s) => { // pelo contra a luz na silhueta e variação de fio
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPelo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPelo = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPelo; ${RUIDO}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 0.84 + 0.2 * pn3(vPelo * vec3(230.0, 110.0, 70.0)) + 0.12 * pn3(vPelo * 38.0);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.4); totalEmissiveRadiance += diffuseColor.rgb * (0.04 + rim * 0.26); }');
  };
  return m;
})());
const matFios = () => (matFios.m ||= (() => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float fio, camada; varying vec3 vPelo; varying float vCam, vFio;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPelo = position; vCam = camada; vFio = fio; { vec3 cai = vec3(0.0, -0.75, -0.55); cai -= normal * dot(cai, normal); transformed += (normal * camada * 0.72 + cai * camada * camada * 0.85) * fio; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPelo; varying float vCam, vFio; ${RUIDO}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { if (vFio < 0.0012) discard; float dens = mix(230.0, 150.0, clamp(vFio * 26.0, 0.0, 1.0)); vec3 q = vPelo * dens, c = floor(q), d = fract(q) - 0.5; float h = ph3(c), mecha = pn3(vPelo * 46.0);
          float alto = (0.35 + 0.65 * h) * (0.6 + 0.6 * mecha); if (vCam > alto || length(d) > 0.78 * (1.0 - vCam / alto) + 0.12) discard;
          diffuseColor.rgb *= (0.68 + 0.42 * vCam) * (0.86 + 0.26 * ph3(c + 7.0)); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.0); totalEmissiveRadiance += diffuseColor.rgb * (0.05 + rim * 0.34); }');
  };
  return m;
})());
const matLiso = () => (matLiso.m ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0 }));
const matFosco = () => (matFosco.m ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05 }));

function modela(id, leve) {
  const k = id + (leve ? 'l' : '');
  if (pronto.has(k)) return pronto.get(k);
  const D = CAES[id], H = D.perna, L = D.comp, P = D.peito, W = D.grosso, dy = H - 0.3, cell = leve ? 0.0175 : 0.0125; // dy: altura das pernas desta raça
  const zf = 0.12 * L, zt = -0.17 * L, y0 = 0.34 + dy, pz = zf + 0.16, py = y0 + 0.155 * (0.7 + 0.3 * D.pesc), fb = D.fio || 0.007;
  const corpo = (x, y, z) => {
    let d = elip(x, y, z, [0, y0, zf], [0.116 * W * (0.6 + 0.4 * P), 0.135 * P, 0.16]);
    d = une(d, capa(x, y, z, [0, y0 + 0.012, zf - 0.04], [0, y0 + 0.018, zt + 0.02], 0.1 * W * D.barriga, 0.088 * W * D.barriga), 0.07);
    d = une(d, elip(x, y, z, [0, y0 + 0.004, zt], [0.1 * W, 0.115, 0.115]), 0.06);
    d = une(d, capa(x, y, z, [0, y0 + 0.045, zf + 0.05], [0, py + 0.02, pz], 0.088 * W * D.pesc, 0.066 * D.pesc), 0.07);
    const X = Math.abs(x);
    d = une(d, capa(X, y, z, [0.066 * W, y0 - 0.01, zf + 0.02], [0.071 * W, H - 0.05, zf + 0.034], 0.058 * W, 0.04 * W), 0.05);
    d = une(d, capa(X, y, z, [0.062 * W, y0 - 0.015, zt - 0.01], [0.069 * W, H - 0.045, zt - 0.022], 0.071 * W, 0.045 * W), 0.05);
    return d;
  };
  const pb = [esculpe(corpo, [-0.24 * W - 0.02, Math.min(0.14, H - 0.13), zt - 0.2], [0.24 * W + 0.02, 0.68 + dy, zf + 0.27], cell, (x, y, z, ny, c) => D.pelo(x, y - dy, z / (L > 1.2 ? 1.2 : 1), ny, c), (x, y, z, ny, nz) => fb * (0.75 + (D.peludo ? 1.1 : 0.4) * liso(z, zf + 0.02, zf + 0.12) * liso(y, y0 - 0.12, y0) + 0.6 * liso(-ny, 0.3, 0.9) + 0.7 * liso(-nz, 0.35, 0.95) * (D.peludo ? 1 : 0.2)))];
  // franja de fios soltos no peito, na barriga e atrás das coxas
  if (D.peludo) {
    const [, , q] = D.peludo, tom = (x, y, z, ny) => { const c = new THREE.Color(); D.pelo(x, y - dy, z, ny, c); return c.multiplyScalar(1.05).getStyle(); };
    for (let i = 0; i < (leve ? 8 : 26); i++) { const s = i % 2 ? 1 : -1, z = mix(zt - 0.03, zf - 0.02, ale(i * 13)); pb.push(mecha([s * 0.055 * W, y0 - 0.088, z], [s * 0.2, -1, -0.45], 0.042 * q, 0.0075, tom(s * 0.055, y0 - 0.088, z, -0.9), 0)); }
    for (let i = 0; i < (leve ? 8 : 24); i++) { const s = i % 2 ? 1 : -1; pb.push(mecha([s * 0.075 * W, y0 - 0.04 - 0.1 * ale(i), zt - 0.082], [s * 0.25, -0.85, -0.6], 0.045 * q, 0.0075, tom(s * 0.075, y0 - 0.09, zt - 0.08, -0.2), 0.1)); }
  }
  // ---- cabeça (origem no meio do crânio)
  const F = D.foc, M = 0.125 * D.focL, mz = 0.07 + M;
  const cab = (x, y, z) => {
    let d = elip(x, y, z, [0, 0.008, -0.002], [0.093 * D.cran, 0.085 * D.cran, 0.092 * D.cran]);
    d = une(d, capa(x, y, z, [0, -0.022, 0.05], [0, -0.03, mz], 0.054 * F, 0.036 * F), 0.045);
    const X = Math.abs(x);
    d = une(d, elip(X, y, z, [0.052 * D.cran, -0.03, 0.03], [0.042 * F, 0.042, 0.052]), 0.035);
    d = une(d, elip(X, y, z, [0.022 * F, -0.042, mz - 0.012], [0.026 * F, 0.024 * F, 0.034]), 0.02); // beiços
    d = une(d, elip(X, y, z, [0.04 * D.cran, 0.05, 0.06], [0.026, 0.015, 0.02]), 0.025); // sobrancelhas
    const o = elip(X, y, z, [0.043 * D.cran, 0.018, 0.088 * D.cran], [0.021 * D.olho, 0.019 * D.olho, 0.024]); // órbita
    d = Math.max(d, -o + 0.002);
    d = Math.max(d, -capa(x, y, z, [0, -0.074 * (0.75 + 0.25 * F), 0.05], [0, -0.07 * (0.75 + 0.25 * F), mz + 0.03], 0.016, 0.013)); // boca
    return d;
  };
  const cc = leve ? 0.0125 : 0.0092, B = 0.125 * D.cran + 0.02;
  const pc = [esculpe(cab, [-B, -0.13, -0.12 * D.cran - 0.01], [B, 0.125 * D.cran, mz + 0.06], cc, (x, y, z, ny, c) => D.cara(x, y, D.focL < 0.6 ? z + 0.012 : z, ny, c), (x, y, z) => { const o = Math.hypot(Math.abs(x) - 0.043 * D.cran, y - 0.018, z - 0.085 * D.cran); return Math.min(fb, 0.016) * liso(o, 0.02 * D.olho, 0.05 * D.olho) * mix(1, 0.22, liso(z, 0.05, 0.1)) * liso(y, -0.075, -0.05); })];
  if (D.bochecha) for (let i = 0; i < (leve ? 14 : 44); i++) { const s = i % 2 ? 1 : -1, t = ale(i * 3); pc.push(mecha([s * 0.076 * D.cran, mix(-0.055, 0.02, t), mix(-0.035, 0.03, ale(i * 7))], [s * 0.6, -0.75, -0.55], 0.04, 0.0075, D.bochecha, 0.2)); }
  if (D.topete) for (let i = 0; i < (leve ? 8 : 20); i++) { const a = ale(i) * 6.28, r = ale(i * 9) * 0.045; pc.push(mecha([Math.cos(a) * r, 0.082 * D.cran, Math.sin(a) * r - 0.01], [Math.cos(a) * 0.6, 0.75, Math.sin(a) * 0.6 - 0.35], 0.036, 0.0062, D.topete, 0.6)); }
  // olhos com íris, pupila e brilho; pálpebra escura em volta
  const br = [], ex = 0.043 * D.cran, ez = 0.078 * D.cran + (D.cran - 1) * 0.02, er = 0.0195 * D.olho;
  for (const s of [-1, 1]) {
    pc.push(pinta(new THREE.TorusGeometry(er * 0.98, er * 0.2, 6, 18).rotateY(s * 0.32).translate(s * ex, 0.018, ez + er * 0.25), '#1a100d'));
    br.push(pinta(new THREE.SphereGeometry(er, 18, 14), (x, y, z, c) => { const r = Math.hypot(x, y) / er; c.set(z < 0 ? '#e9dfd6' : r < 0.42 ? '#060404' : r < 0.86 ? D.iris : '#120b09'); }).rotateY(s * 0.26).translate(s * ex, 0.018, ez));
    br.push(bola(er * 0.23, '#ffffff', s * ex - 0.004, 0.018 + er * 0.42, ez + er * 0.86), bola(er * 0.11, '#dfe9ff', s * ex + 0.006, 0.018 - er * 0.3, ez + er * 0.9));
  }
  // nariz molhado com narinas
  const nz = mz + 0.03 * F, ny = -0.012;
  br.push(bola(0.021 * F, D.nariz, 0, ny, nz, 1.18, 0.82, 0.72, 16)); for (const s of [-1, 1]) br.push(bola(0.0062 * F, '#000000', s * 0.0115 * F, ny - 0.002, nz + 0.0125 * F, 1, 0.8, 0.6, 8));
  pc.push(pinta(new THREE.CylinderGeometry(0.0022, 0.0022, 0.026, 5).translate(0, ny - 0.024, nz + 0.002), '#160f0d'));
  // mandíbula com língua, dentes e gengiva (abre e fecha)
  const jl = M + 0.04, J = [pinta(new THREE.CapsuleGeometry(0.023 * F, jl * 0.72, 5, 12).rotateX(Math.PI / 2).scale(1.12, 0.62, 1).translate(0, -0.008, jl * 0.5), (x, y, z, c) => (y > 0 ? c.set(D.boca) : D.cara(x, -0.075, z + 0.045, -1, c)))];
  const lin = []; for (let i = 0; i <= 10; i++) { const t = i / 10, z = jl * 0.28 + t * (jl * 0.78 + (D.lingua ? 0.03 : 0.008)), y = 0.008 - Math.pow(Math.max(0, t - 0.6) / 0.4, 2) * (D.lingua ? 0.036 : 0.01); lin.push([z, y, 0.0165 * F * (1 - Math.pow(t, 7) * 0.75) * (0.8 + 0.35 * t)]); }
  { const Q = [], K = [], ix = [], m = 6; for (const [z, y, w] of lin) for (let j = 0; j <= m; j++) { const u = (j / m) * 2 - 1; Q.push(u * w, y + 0.0045 * (1 - u * u) - (Math.abs(u) < 0.1 ? 0.0022 : 0), z); const c = C('#e4808f').lerp(C('#c85a70'), Math.abs(u) < 0.2 ? 0.55 : 0); K.push(c.r, c.g, c.b); } const T = Q.length / 3; for (let i = 0; i < T; i++) { Q.push(Q[i * 3], Q[i * 3 + 1] - 0.006, Q[i * 3 + 2]); K.push(0.62, 0.2, 0.26); } for (let i = 0; i < 10; i++) for (let j = 0; j < m; j++) { const A = i * (m + 1) + j, E = A + m + 1; ix.push(A, E, A + 1, A + 1, E, E + 1, A + T, A + 1 + T, E + T, A + 1 + T, E + 1 + T, E + T); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(ix); g.computeVertexNormals(); J.push(g); }
  for (const s of [-1, 1]) { J.push(pinta(new THREE.ConeGeometry(0.0042, 0.015, 6).translate(s * 0.016 * F, 0.012, jl * 0.86), '#fffaf0')); pc.push(pinta(new THREE.ConeGeometry(0.0044, 0.016, 6).rotateX(Math.PI).translate(s * 0.02 * F, -0.062 * (0.75 + 0.25 * F), mz + 0.002), '#fffaf0')); }
  // pernas: de cima e de baixo, com pata de quatro dedos e unhas
  const [c1, c2, c3] = D.pernas, up = H * 0.52, lo = H * 0.5, R = 0.04 * W;
  const tubo = (r0, r1, h, a, b) => pinta(new THREE.CylinderGeometry(r0, r1, h, 12, 3).translate(0, -h / 2, 0), (x, y, z, c) => { c.set(a).lerp(C(b), clamp(-y / h, 0, 1)); if (D.pinta) manchas(x + 1, y, z, 34, 0.7, c); });
  const perna = (tras) => {
    const cima = [tubo(R * (tras ? 1.25 : 1.12), R * 0.86, up, c1, tras ? c1 : c2), bola(R * 0.88, tras ? c1 : c2, 0, -up, 0)], baixo = [tubo(R * 0.86, R * 0.72, lo - 0.018, tras ? c1 : c2, c2)];
    const pr = 0.034 * W * (0.85 + 0.15 * D.esc); baixo.push(bola(pr, c3, 0, -lo + pr * 0.52, 0.012, 1.08, 0.72, 1.25));
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * pr * 0.52, z = 0.012 + pr * (1.12 + (i === 1 || i === 2 ? 0.18 : 0)); baixo.push(bola(pr * 0.36, c3, x, -lo + pr * 0.34, z, 1, 0.9, 1.15, 9)); baixo.push(pinta(new THREE.ConeGeometry(pr * 0.1, pr * 0.34, 5).rotateX(1.75).translate(x, -lo + pr * 0.24, z + pr * 0.42), '#231a17')); }
    return [junta(cima), junta(baixo)];
  };
  // rabo em elos, cada raça com a sua curva
  const [tipo, r1, r2] = D.rabo, elos = [], n = 7, tl = { foice: 0.044, reto: 0.042, caracol: 0.036, pluma: 0.046 }[tipo], tr = { foice: 0.02, reto: 0.02, caracol: 0.028, pluma: 0.021 }[tipo] * (0.8 + 0.2 * W);
  for (let i = 0; i < n; i++) { const a = tr * (1 - i / (n + (tipo === 'caracol' ? 5 : 1))), b = tr * (1 - (i + 1) / (n + (tipo === 'caracol' ? 5 : 1))), co = C(r1).lerp(C(r2), i / (n - 1)).getStyle(), l = [pinta(new THREE.CylinderGeometry(b, a, tl, 10).translate(0, tl / 2, 0), co), bola(a, co, 0, 0, 0, 1, 1, 1, 10)]; if (i === n - 1) l.push(bola(b, co, 0, tl, 0, 1, 1.4, 1, 9)); if (D.pinta && i % 2) l.forEach((g) => pinta(g, '#1b191b')); if (tipo === 'pluma' || (tipo === 'caracol' && D.peludo)) for (let j = 0; j < (leve ? 4 : 13); j++) { const q = ale(i * 9 + j) * 6.28; l.push(mecha([0, tl * ale(j + i), 0], [Math.cos(q) * 0.75, 0.75, -0.5 + Math.sin(q) * 0.5], 0.042 + 0.03 * Math.sin((i / n) * 3), 0.0085, ale(i + j * 3) > 0.5 ? co : r2, 0)); } elos.push(junta(l)); }
  const nc = leve ? 0 : 7, pele = [pb[0], pc[0]].map((g) => (nc ? pelagem(g, nc) : null));
  const out = { D, dy, pele, corpo: junta(pb), cabeca: junta(pc), brilho: junta(br), queixo: junta(J), orelha: orelha(D.orelha), fr: perna(false), tr: perna(true), elos, tl, y0, zf, zt, pz, py, up, lo, W, jl };
  pronto.set(k, out);
  return out;
}

// acessórios de cada um
function enfeita(D, corpo, cab, q) {
  const M = (geo, cor, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(pinta(geo, cor), matFosco()); m.position.set(x, y, z); return m; }, na = [q.y0 + 0.045, q.zf + 0.05], nb = [q.py + 0.02, q.pz], r = 0.076 * D.pesc * (0.5 + 0.5 * q.W) + 0.008 + Math.min(D.fio || 0.007, 0.012), volta = (cor, g = 0.013) => { const t = M(new THREE.TorusGeometry(r, g, 8, 30), cor, 0, mix(na[0], nb[0], 0.52), mix(na[1], nb[1], 0.52)); t.rotation.x = -Math.atan2(nb[0] - na[0], nb[1] - na[1]); corpo.add(t); return t; };
  if (D.acc === 'gravata') { // laço e gravata vermelha de bolinhas
    const pts = (g, s) => pinta(g, (x, y, z, c) => { const u = (x * s) % 1, v = (y * s + (Math.floor(x * s) % 2) * 0.5) % 1; c.set(Math.hypot(Math.abs(u) - 0.5, Math.abs(v) - 0.5) < 0.27 ? '#fff6ef' : '#d8202b'); });
    const g = new THREE.Group(), forma = (p) => { const f = new THREE.Shape(p.map(([a, b]) => new THREE.Vector2(a, b))), e = new THREE.ExtrudeGeometry(f, { depth: 0.008, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 6 }); return pts(subdiv(e, 0.012), 34); };
    g.add(new THREE.Mesh(forma([[-0.045, 0.03], [0.045, 0.03], [0.014, -0.012], [-0.014, -0.012]]), matFosco()), new THREE.Mesh(forma([[-0.012, -0.012], [0.012, -0.012], [0.036, -0.06], [0.03, -0.135], [0, -0.18], [-0.03, -0.135], [-0.036, -0.06]]), matFosco()));
    const no = M(new THREE.CapsuleGeometry(0.0135, 0.012, 4, 10).rotateZ(Math.PI / 2), '#a8141f', 0, -0.012, 0.008); g.add(no); g.position.set(0, q.py - 0.055, q.pz + 0.052); g.rotation.x = 0.16; corpo.add(g);
  } else if (D.acc === 'capacete') { const g = new THREE.Group(); g.add(M(new THREE.SphereGeometry(0.098, 22, 12, 0, 6.3, 0, 1.45).scale(1, 0.95, 1.05), '#d8202b'), M(new THREE.CylinderGeometry(0.128, 0.135, 0.012, 26).scale(1, 1, 1.18), '#b81823', 0, 0.012, -0.012), M(new THREE.TorusGeometry(0.09, 0.012, 6, 20, 3.14).rotateY(Math.PI / 2), '#ffd23f', 0, 0.004, 0), M(new THREE.CylinderGeometry(0.028, 0.034, 0.012, 6).rotateX(1.25), '#ffd23f', 0, 0.05, 0.095)); g.position.set(0, 0.062, -0.01); g.rotation.x = -0.12; g.scale.setScalar(0.94); cab.add(g); volta('#1d1b22'); }
  else if (D.acc === 'coleira') { volta('#1c2740', 0.017).add(M(new THREE.CylinderGeometry(0.023, 0.023, 0.007, 6).rotateX(Math.PI / 2), '#e6b93a', 0, -r - 0.018, 0.016));
    const v = M(new THREE.CapsuleGeometry(0.128 * q.W, 0.1, 6, 20).rotateX(Math.PI / 2).scale(1.03, 1.02, 0.86), (x, y, z, k) => k.set(Math.abs(y + 0.02) < 0.012 ? '#ffd23f' : '#22304d'), 0, q.y0 + 0.012, q.zf - 0.085); corpo.add(v); }
  else if (D.acc === 'bandana') { volta('#2f7fd6', 0.014); const f = new THREE.Shape([new THREE.Vector2(-0.075, 0.02), new THREE.Vector2(0.075, 0.02), new THREE.Vector2(0, -0.095)]), b = M(new THREE.ExtrudeGeometry(f, { depth: 0.006, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1 }), '#2f7fd6', 0, q.py - 0.065, q.pz + 0.055); b.rotation.x = 0.25; corpo.add(b); const p = M(new THREE.BoxGeometry(0.036, 0.011, 0.004), '#ffffff', 0, q.py - 0.082, q.pz + 0.072), p2 = p.clone(); p.rotation.x = p2.rotation.x = 0.25; p2.rotation.z = Math.PI / 2; corpo.add(p, p2); }
  else if (D.acc === 'espinhos') { const t = volta('#18161b', 0.02); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283, s = M(new THREE.ConeGeometry(0.0085, 0.028, 6), '#d6dbe2', Math.cos(a) * (r + 0.022), Math.sin(a) * (r + 0.022), 0); s.rotation.z = a - Math.PI / 2; t.add(s); } }
  else { const t = volta({ caramelo: '#1fa87c', husky: '#e8483f', pug: '#8d6bff', salsicha: '#ffd23f', orelha: '#3b5bff' }[Object.keys(CAES).find((k) => CAES[k] === D)] || '#e8483f', 0.011); t.add(M(new THREE.CylinderGeometry(0.018, 0.018, 0.006, 16).rotateX(Math.PI / 2), '#ffd23f', 0, -r - 0.022, 0.012)); }
}
// divide triângulos grandes para a estampa caber na cor dos vértices
function subdiv(g, max) {
  g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position.array, o = [], f = (a, b, c, n) => { const d = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)); if (d < max || n > 5) { o.push(...a.toArray(), ...b.toArray(), ...c.toArray()); return; } const x = a.clone().lerp(b, 0.5), y = b.clone().lerp(c, 0.5), z = c.clone().lerp(a, 0.5); f(a, x, z, n + 1); f(x, b, y, n + 1); f(z, y, c, n + 1); f(x, y, z, n + 1); };
  for (let i = 0; i < p.length; i += 9) f(V(p[i], p[i + 1], p[i + 2]), V(p[i + 3], p[i + 4], p[i + 5]), V(p[i + 6], p[i + 7], p[i + 8]), 0);
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(o, 3)); q.computeVertexNormals(); return q;
}

export function fazCao(id, { leve = !!window.__gfx?.lite } = {}) {
  const q = modela(id, leve), { D } = q, g = new THREE.Group(), corpo = new THREE.Group(), cab = new THREE.Group(), queixo = new THREE.Group(), pel = matPelo(), pernas = [], rabo = [], orelhas = [], mm = (geo, m = pel) => new THREE.Mesh(geo, m);
  g.add(corpo); corpo.add(mm(q.corpo)); if (q.pele[0]) corpo.add(mm(q.pele[0], matFios()));
  cab.position.set(0, q.py + 0.045, q.pz + 0.02); corpo.add(cab); cab.add(mm(q.cabeca), mm(q.brilho, matLiso())); if (q.pele[1]) cab.add(mm(q.pele[1], matFios()));
  queixo.position.set(0, -0.068 * (0.75 + 0.25 * D.foc), 0.03); queixo.add(mm(q.queixo, matFosco())); cab.add(queixo);
  for (const s of [-1, 1]) { const o = new THREE.Group(), m = mm(q.orelha); const p = D.pende; o.position.set(s * (p ? 0.07 : 0.062) * D.cran, (p ? 0.052 : 0.062) * D.cran, p ? -0.004 : -0.014); if (p) o.rotation.set(0, -s * 1.25, -s * p, 'ZYX'); else o.rotation.set(-0.12, s * (0.18 + D.orAng[1] * 0.4), -s * D.orAng[0], 'YXZ'); o.userData.z = -s * (p || D.orAng[0]); m.material = orelhaMat(); o.add(m); cab.add(o); orelhas.push(o); }
  for (const [x, z, t] of [[0.072, q.zf + 0.035, 0], [-0.072, q.zf + 0.035, 0], [0.07, q.zt - 0.015, 1], [-0.07, q.zt - 0.015, 1]]) {
    const p = new THREE.Group(), b = new THREE.Group(), geo = t ? q.tr : q.fr; p.position.set(x * q.W, D.perna + 0.004, z); b.position.y = -q.up; p.add(mm(geo[0]), b); b.add(mm(geo[1])); corpo.add(p); pernas.push({ p, b, t });
  }
  let pai = corpo; q.elos.forEach((e, i) => { const r = new THREE.Group(); r.position.set(0, i ? q.tl * 0.96 : q.y0 + 0.055, i ? 0 : q.zt - 0.105); r.add(mm(e)); pai.add(r); rabo.push(r); pai = r; });
  enfeita(D, corpo, cab, q);
  if (FESTA) { const c = chapeu(0.15); c.position.set(0.012, 0.074 * D.cran, -0.008); c.rotation.set(-0.12, 0, -0.16); cab.add(c); }
  g.scale.setScalar(D.esc * 1.12);
  g.userData = { corpo, cab, queixo, pernas, rabo, orelhas, tipo: D.rabo[0], pende: D.pende, id, abana: Math.random() * 9 };
  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return g;
}
const orelhaMat = () => (orelhaMat.m ||= Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), {}));

// t: relógio, v: velocidade; faz: 'late' | 'cava' | 'senta' | 'morde'
export function mexeCao(g, t, v, faz = null) {
  const { corpo, cab, queixo, pernas, rabo, orelhas, tipo, pende } = g.userData, r = clamp(v / 4, 0, 1), f = t * (8 + v * 1.25), corre = liso(v, 3.5, 6), senta = faz === 'senta' ? 1 : 0, s = (g.userData.s = mix(g.userData.s || 0, senta, 0.12));
  pernas.forEach(({ p, b, t: tr }, i) => {
    // trote em diagonal; correndo, as da frente e as de trás vão juntas
    const fase = mix(i === 0 || i === 3 ? 0 : Math.PI, tr ? 2.3 + (i % 2) * 0.5 : (i % 2) * 0.5, corre), q = Math.sin(f + fase), k = Math.max(0, Math.cos(f + fase));
    let a = q * mix(0.55, 0.95, corre) * r, j = (tr ? -1 : 1) * k * 0.95 * r;
    if (tr) { a += 0.16 - s * 1.35; j += -0.32 + s * 1.9 - 0.0; a -= 0.0; } else { a += s * 0.12; j += -s * 0.12; }
    if (faz === 'cava' && !tr) { a = -0.75 + Math.sin(t * 21 + (i % 2) * Math.PI) * 0.6; j = 0.5; }
    p.rotation.x = a; b.rotation.x = tr ? -j * 0.9 + (r ? 0 : 0) : j;
    if (tr) b.rotation.x = 0.32 + Math.max(0, -Math.cos(f + fase)) * 0.75 * r - s * 0 + s * 1.15, p.rotation.x = -0.18 + q * mix(0.5, 0.9, corre) * r - s * 1.05;
  });
  const res = Math.sin(t * (r ? 9 : 3.4));
  corpo.position.y = Math.abs(Math.sin(f)) * mix(0.018, 0.05, corre) * r + res * 0.002 - s * 0.075 - (faz === 'cava' ? 0.03 : 0); corpo.position.z = -s * 0.03;
  corpo.rotation.x = Math.sin(f + 0.6) * 0.13 * corre * r - s * 0.42 + (faz === 'cava' ? 0.3 : 0); corpo.rotation.z = Math.sin(f) * 0.03 * r;
  const late = faz === 'late' ? Math.pow(Math.max(0, Math.sin(t * 15)), 2) : faz === 'morde' ? Math.pow(Math.max(0, Math.sin(t * 19)), 2) : 0;
  cab.rotation.set(-corpo.rotation.x * 0.75 - late * 0.22 + (r ? Math.sin(f * 2) * 0.04 : Math.sin(t * 0.7) * 0.06) + (faz === 'cava' ? 0.5 : 0), r ? 0 : Math.sin(t * 0.42) * 0.4 * (faz ? 0.2 : 1), r ? 0 : Math.sin(t * 0.9) * 0.13);
  queixo.rotation.x = 0.05 + (Math.sin(t * 11) * 0.5 + 0.5) * 0.09 + late * 0.42;
  const ab = Math.sin(t * (r ? 13 : faz === 'senta' ? 6 : 9.5) + g.userData.abana) * (corre ? 0.18 : 0.42);
  rabo.forEach((e, i) => { const k = { foice: i ? -0.2 : -0.75, reto: i ? -0.06 : -1.35, caracol: i ? 0.62 : -0.35, pluma: i ? 0.13 : -1.35 }[tipo]; e.rotation.x = k - (corre && !i ? 0.35 : 0) + (tipo === 'pluma' ? Math.sin(t * 2.2 - i * 0.5) * 0.04 : 0); e.rotation.z = ab * (i ? 0.17 : 0.42); });
  orelhas.forEach((o, i) => { const q = i ? 1 : -1; o.rotation.z = o.userData.z - q * (Math.abs(Math.sin(f)) * 0.2 * r + Math.max(0, Math.sin(t * 1.3 + i * 2) - 0.93) * 2.2); if (!pende) o.rotation.x = -0.12 - corre * 0.4; });
}
