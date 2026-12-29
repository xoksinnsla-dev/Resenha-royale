// Personagens do Resenha Royale — modelados em código a partir das imagens de referência.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { heartGeometry, heartMaterial } from './coracao.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sp = (c, e) => Math.sign(c) * Math.pow(Math.abs(c), e);
const lerp = THREE.MathUtils.lerp;
const clamp = THREE.MathUtils.clamp;
const smooth = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);
const col = (h) => new THREE.Color(h);

export const SKINS = [
  { id: 'break', name: 'Break', tag: 'O marrento', ui: '#8a8a96' },
  { id: 'yuri22', name: 'Yuri22', tag: 'O estiloso', ui: '#3b5bff' },
  { id: 'oliver', name: 'Oliver Árvore', tag: 'O maluco beleza', ui: '#ff3d73' },
  { id: 'enaldinho', name: 'Enaldinho 1628', tag: 'O das pegadinhas', ui: '#ff2a2a' },
  { id: 'juliano', name: 'Juliano Ghost', tag: 'O fantasma', ui: '#8d6bff' },
  { id: 'principe', name: 'Menino Príncipe', tag: 'O rei da caneta', ui: '#e8b400' },
  { id: 'otto', name: 'Oto Chef', tag: 'O mestre-cuca', ui: '#1fa87c' },
  { id: 'elgato', name: 'El Gato', tag: 'O que chama o Claude', ui: '#e8793a' },
  { id: 'sapazana', name: 'Menino Sapazana', tag: 'O inventor do morro', ui: '#c8622a' },
  { id: 'tomate', name: 'Tomate Math', tag: 'O cantor', ui: '#e0322a' },
  { id: 'pegueogato', name: 'Pegue o Gato', tag: 'O protetor dos gatos', ui: '#2f7fd6' },
  { id: 'choraxx', name: 'Não Choraxx', tag: 'O coração valente', ui: '#ff5d7a' },
  { id: 'lia', name: 'Lia Sete Ondas', tag: 'A sorte de 2027', ui: '#e9b93a' },
  { id: 'rojao', name: 'Zé Rojão', tag: 'O dono da virada', ui: '#7a4bff' },
];

// ------------------------------------------------------------------ esqueleto
const BONE_DEF = [
  ['root', null, 0, 0, 0],
  ['hips', 'root', 0, 0.66, 0],
  ['spine', 'hips', 0, 0.78, 0],
  ['chest', 'spine', 0, 0.93, 0],
  ['neck', 'chest', 0, 1.17, 0],
  ['head', 'neck', 0, 1.25, 0],
  ['armR', 'chest', -0.2, 1.125, 0],
  ['foreR', 'armR', -0.43, 1.125, 0],
  ['handR', 'foreR', -0.645, 1.125, 0],
  ['armL', 'chest', 0.2, 1.125, 0],
  ['foreL', 'armL', 0.43, 1.125, 0],
  ['handL', 'foreL', 0.645, 1.125, 0],
  ['thighR', 'hips', -0.1, 0.64, 0],
  ['shinR', 'thighR', -0.145, 0.39, 0],
  ['footR', 'shinR', -0.19, 0.115, 0],
  ['thighL', 'hips', 0.1, 0.64, 0],
  ['shinL', 'thighL', 0.145, 0.39, 0],
  ['footL', 'shinL', 0.19, 0.115, 0],
];
const BI = Object.fromEntries(BONE_DEF.map((b, i) => [b[0], i]));
export const BONE_POS = Object.fromEntries(BONE_DEF.map((b) => [b[0], V(b[2], b[3], b[4])]));

const ATLAS = 512;
const WHITE_UV = [6 / ATLAS, 1 - 6 / ATLAS];

// ------------------------------------------------------------------ geometria
// fator de detalhe global (LOD) usado durante a construção
let QF = 1;
const sq = (n, min) => Math.max(min, Math.round(n * QF));

function gridGeo(fn, nu, nv, { closedU = false, outward = null, raw = false } = {}) {
  if (!raw) { nu = sq(nu, closedU ? 5 : 2); nv = sq(nv, nv < 3 ? 1 : 2); }
  const cols = closedU ? nu : nu + 1;
  const pos = new Float32Array(cols * (nv + 1) * 3);
  const uv = new Float32Array(cols * (nv + 1) * 2);
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i < cols; i++) {
      const u = i / nu, v = j / nv;
      const p = fn(u, v);
      const k = j * cols + i;
      pos[k * 3] = p.x; pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = p.z;
      uv[k * 2] = u; uv[k * 2 + 1] = v;
    }
  }
  let flip = false;
  if (outward) {
    let score = 0;
    const e = 1e-3;
    for (const [u, v] of [[0.13, 0.5], [0.37, 0.45], [0.61, 0.55], [0.86, 0.5], [0.5, 0.3]]) {
      const du = fn(u + e, v).sub(fn(u - e, v));
      const dv = fn(u, v + e).sub(fn(u, v - e));
      const n = du.cross(dv);
      score += Math.sign(n.dot(fn(u, v).sub(outward(u, v))));
    }
    flip = score < 0;
  }
  const idx = [];
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * cols + i, b = j * cols + ((i + 1) % cols);
      const c = (j + 1) * cols + ((i + 1) % cols), d = (j + 1) * cols + i;
      if (flip) idx.push(a, c, b, a, d, c);
      else idx.push(a, b, c, a, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Interpolação cúbica (Hermite) para anéis com espaçamento qualquer.
function hermite(keys, vals, t) {
  const n = keys.length;
  if (t <= keys[0]) return vals[0];
  if (t >= keys[n - 1]) return vals[n - 1];
  let i = 0;
  while (t > keys[i + 1]) i++;
  const h = keys[i + 1] - keys[i];
  const s = (t - keys[i]) / h;
  const m = (k) => {
    if (k === 0) return (vals[1] - vals[0]) / (keys[1] - keys[0]);
    if (k === n - 1) return (vals[n - 1] - vals[n - 2]) / (keys[n - 1] - keys[n - 2]);
    const a = (vals[k] - vals[k - 1]) / (keys[k] - keys[k - 1]);
    const b = (vals[k + 1] - vals[k]) / (keys[k + 1] - keys[k]);
    if (a * b <= 0) return 0;
    return (a + b) / 2;
  };
  const s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * vals[i] + (s3 - 2 * s2 + s) * h * m(i)
    + (-2 * s3 + 3 * s2) * vals[i + 1] + (s3 - s2) * h * m(i + 1);
}

// Loft: axis 'y' (tronco, pernas) ou 'x' (braços). rings = [t, cx, cz, a, b, n]
// Em 'y': a = raio em X, b = raio em Z, u=0 → +X, u=0.25 → frente.
// Em 'x': a = raio em Y, b = raio em Z, u=0 → topo, u=0.25 → frente.
function loft(axis, rings, { sign = 1, y0 = 0, wrinkle = null } = {}) {
  const sorted = [...rings].sort((p, q) => p[0] - q[0]);
  const keys = sorted.map((r) => r[0]);
  const pick = (k) => sorted.map((r) => r[k]);
  const C = pick(1), Z = pick(2), A = pick(3), B = pick(4), N = sorted.map((r) => r[5] || 2);
  const sample = (t) => ({
    c: hermite(keys, C, t), z: hermite(keys, Z, t),
    a: hermite(keys, A, t), b: hermite(keys, B, t), n: hermite(keys, N, t),
  });
  const center = (t) => {
    const s = sample(t);
    return axis === 'y' ? V(sign * s.c, t, s.z) : V(sign * t, s.c + y0, s.z);
  };
  const at = (u, t, off = 0) => {
    const s = sample(t);
    const th = u * Math.PI * 2;
    const e = 2 / s.n;
    const w = wrinkle ? wrinkle(u, t) : 1;
    const ca = sp(Math.cos(th), e) * (s.a * w + off);
    const sb = sp(Math.sin(th), e) * (s.b * w + off);
    if (axis === 'y') return V(sign * s.c + ca, t, s.z + sb);
    return V(sign * t, s.c + y0 + ca, s.z + sb);
  };
  return { at, center, t0: keys[0], t1: keys[keys.length - 1], sample };
}

function loftGeo(L, nu, nv, { t0 = L.t0, t1 = L.t1, off = 0 } = {}) {
  return gridGeo((u, v) => L.at(u, lerp(t0, t1, v), off), nu, nv,
    { closedU: true, outward: (u, v) => L.center(lerp(t0, t1, v)) });
}
// Retalho sobre um loft (listras, zíper, decalques). u em [u0,u1], t em [t0,t1].
function patchGeo(L, u0, u1, t0, t1, off, nu = 4, nv = 16, widen = null) {
  return gridGeo((u, v) => {
    const t = lerp(t0, t1, v);
    let a = u0, b = u1;
    if (widen) [a, b] = widen(t);
    return L.at(lerp(a, b, u), t, off);
  }, nu, nv, { outward: (u, v) => L.center(lerp(t0, t1, v)) });
}
function capGeo(L, t, dir, n = 20) {
  n = sq(n, 8);
  const pos = [], idx = [];
  const c = L.center(t);
  c.addScaledVector(dir, 0.004);
  pos.push(c.x, c.y, c.z);
  for (let i = 0; i < n; i++) { const p = L.at(i / n, t); pos.push(p.x, p.y, p.z); }
  const tmpN = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  a.fromArray(pos, 3).sub(c); b.fromArray(pos, 6).sub(c);
  const flip = tmpN.crossVectors(a, b).dot(dir) < 0;
  for (let i = 0; i < n; i++) {
    const p = 1 + i, q = 1 + ((i + 1) % n);
    if (flip) idx.push(0, q, p); else idx.push(0, p, q);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function ellipsoidGeo(c, rx, ry, rz, { nu = 16, nv = 12, n = 2, quat = null, deform = null } = {}) {
  const e = 2 / n;
  const fn = (u, v) => {
    const phi = u * Math.PI * 2, th = (v - 0.5) * Math.PI;
    const ct = sp(Math.cos(th), e), st = sp(Math.sin(th), e);
    let p = V(sp(Math.cos(phi), e) * ct * rx, st * ry, sp(Math.sin(phi), e) * ct * rz);
    if (deform) p = deform(p);
    if (quat) p.applyQuaternion(quat);
    return p.add(c);
  };
  return gridGeo(fn, nu, nv, { closedU: true, outward: () => c });
}

// Tubo com raio variável ao longo de uma curva.
function tubeGeo(points, radius, { seg = 16, radial = 8, closed = false, flat = 1, caps = true } = {}) {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'centripetal');
  const frames = curve.computeFrenetFrames(seg, closed);
  const r = typeof radius === 'function' ? radius : () => radius;
  const fn = (u, v) => {
    const i = Math.min(seg, Math.round(v * seg));
    const p = curve.getPointAt(Math.min(1, v));
    const th = u * Math.PI * 2;
    const rr = r(v);
    return p.addScaledVector(frames.normals[i], Math.cos(th) * rr)
      .addScaledVector(frames.binormals[i], Math.sin(th) * rr * flat);
  };
  const g = gridGeo(fn, radial, seg, { closedU: true, outward: (u, v) => curve.getPointAt(Math.min(1, Math.max(0, v))) });
  if (!caps || closed) return g;
  const parts = [g];
  for (const end of [0, 1]) {
    const rr = r(end);
    if (rr < 0.002) continue;
    const p = curve.getPointAt(end);
    const s = ellipsoidGeo(p, rr, rr * flat, rr, { nu: radial, nv: 6 });
    parts.push(s);
  }
  return mergeGeometries(parts);
}

function boxGeo(c, w, h, d, r = 0.006, quat = null) {
  return ellipsoidGeo(c, w / 2, h / 2, d / 2, { nu: 20, nv: 12, n: 6, quat });
}

// ------------------------------------------------------------------ construtor
class Builder {
  constructor(q) { this.q = q; this.parts = []; this.lens = []; }
  seg(n) { return n; } // o detalhe é aplicado dentro de gridGeo
  add(geo, color, bone, uvRect = null) {
    const n = geo.attributes.position.count;
    const pos = geo.attributes.position;
    const srcUv = geo.attributes.uv;
    const colors = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    const base = typeof color === 'function' ? null : col(color);
    const p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      p.fromBufferAttribute(pos, i);
      const c = base || color(p);
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
      if (uvRect && srcUv) {
        uv[i * 2] = uvRect[0] + srcUv.getX(i) * uvRect[2];
        uv[i * 2 + 1] = uvRect[1] + srcUv.getY(i) * uvRect[3];
      } else { uv[i * 2] = WHITE_UV[0]; uv[i * 2 + 1] = WHITE_UV[1]; }
      const w = typeof bone === 'function' ? bone(p) : [[bone, 1]];
      let sum = 0;
      for (let k = 0; k < w.length && k < 4; k++) { si[i * 4 + k] = BI[w[k][0]]; sw[i * 4 + k] = w[k][1]; sum += w[k][1]; }
      if (sum > 0) for (let k = 0; k < 4; k++) sw[i * 4 + k] /= sum;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', pos);
    out.setAttribute('normal', geo.attributes.normal);
    out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    out.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    let index = geo.index;
    if (!index) index = new THREE.BufferAttribute(Uint32Array.from({ length: n }, (_, i) => i), 1);
    out.setIndex(index);
    this.parts.push(out);
    return out;
  }
  merge() { return mergeGeometries(this.parts, false); }
}

// ------------------------------------------------------------------ pesos
const W = {
  torso: (p) => {
    const y = p.y;
    if (y < 0.7) return [['hips', 1]];
    if (y < 0.82) { const t = smooth(y, 0.7, 0.82); return [['hips', 1 - t], ['spine', t]]; }
    if (y < 0.99) { const t = smooth(y, 0.84, 0.99); return [['spine', 1 - t], ['chest', t]]; }
    return [['chest', 1]];
  },
  arm: (S) => (p) => {
    const x = Math.abs(p.x);
    if (x < 0.15) return [['chest', 1]];
    if (x < 0.27) { const t = smooth(x, 0.15, 0.27); return [['chest', 1 - t], ['arm' + S, t]]; }
    if (x < 0.39) return [['arm' + S, 1]];
    if (x < 0.47) { const t = smooth(x, 0.39, 0.47); return [['arm' + S, 1 - t], ['fore' + S, t]]; }
    if (x < 0.62) return [['fore' + S, 1]];
    if (x < 0.665) { const t = smooth(x, 0.62, 0.665); return [['fore' + S, 1 - t], ['hand' + S, t]]; }
    return [['hand' + S, 1]];
  },
  leg: (S) => (p) => {
    const y = p.y;
    if (y > 0.71) return [['hips', 1]];
    if (y > 0.55) { const t = smooth(y, 0.55, 0.71); return [['thigh' + S, 1 - t], ['hips', t]]; }
    if (y > 0.44) return [['thigh' + S, 1]];
    if (y > 0.34) { const t = smooth(y, 0.34, 0.44); return [['shin' + S, 1 - t], ['thigh' + S, t]]; }
    return [['shin' + S, 1]];
  },
  pelvis: (p) => {
    if (p.y > 0.62) return [['hips', 1]];
    const S = p.x < 0 ? 'R' : 'L';
    const t = smooth(Math.abs(p.x), 0.02, 0.12) * smooth(0.64 - p.y, 0, 0.08);
    return [['hips', 1 - t * 0.7], ['thigh' + S, t * 0.7]];
  },
  neck: (p) => { const t = smooth(p.y, 1.18, 1.27); return [['neck', 1 - t], ['head', t]]; },
};

// ------------------------------------------------------------------ cabeça
const HC = V(0, 1.47, 0);
const HR = { x: 0.232, y: 0.234, z: 0.214 };

function headPoint(u, v, grow = 0) {
  const phi = u * Math.PI * 2, th = (v - 0.5) * Math.PI;
  const e = 2 / 2.4;
  const ct = sp(Math.cos(th), e);
  let x = sp(Math.cos(phi), e) * ct * HR.x;
  let y = sp(Math.sin(th), e) * HR.y;
  let z = sp(Math.sin(phi), e) * ct * HR.z;
  if (y < 0) { const k = Math.pow(-y / HR.y, 2); x *= 1 - 0.17 * k; z *= 1 - 0.09 * k; }
  // bochechas
  const dx = Math.abs(x) / HR.x, dy = y / HR.y, dz = z / HR.z;
  const wk = Math.exp(-((dx - 0.62) ** 2 + (dy + 0.5) ** 2 + (dz - 0.62) ** 2) / 0.12);
  const len = Math.hypot(x, y, z) || 1;
  const g = grow + wk * 0.011;
  return V(x + (x / len) * g, y + (y / len) * g, z + (z / len) * g).add(HC);
}

// v (latitude paramétrica) correspondente a uma altura relativa ao centro.
function vForY(u, yRel) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (headPoint(u, m).y - HC.y < yRel) lo = m; else hi = m;
  }
  return lo;
}
// d = ângulo a partir da frente (0 = testa, PI = nuca)
const azFront = (u) => { let d = Math.abs(u - 0.25); if (d > 0.5) d = 1 - d; return d * Math.PI * 2; };
function lineAt(table, d) {
  if (d <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    if (d <= table[i][0]) {
      const [a, ya] = table[i - 1], [b, yb] = table[i];
      const s = smooth((d - a) / (b - a), 0, 1);
      return lerp(ya, yb, s);
    }
  }
  return table[table.length - 1][1];
}
function headCap(B, table, grow, color, topGrow = 0, nu = 48, nv = 16) {
  const g = gridGeo((u, w) => {
    const v0 = vForY(u, lineAt(table, azFront(u)));
    const v = lerp(v0, 1, w);
    const gr = w < 0.08 ? lerp(-0.004, grow, w / 0.08) : grow + topGrow * smooth(w, 0.3, 1);
    return headPoint(u, v, gr);
  }, B.seg(nu), B.seg(nv), { closedU: true, outward: () => HC });
  B.add(g, color, 'head');
  return g;
}

// Projeta (x,y) na superfície mais à frente da malha (raio em -Z), com grade 2D.
function makeProjector(geo) {
  const pos = geo.attributes.position.array, idx = geo.index.array;
  const cell = 0.025, grid = new Map();
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const x0 = Math.floor(Math.min(pos[a], pos[b], pos[c]) / cell), x1 = Math.floor(Math.max(pos[a], pos[b], pos[c]) / cell);
    const y0 = Math.floor(Math.min(pos[a + 1], pos[b + 1], pos[c + 1]) / cell), y1 = Math.floor(Math.max(pos[a + 1], pos[b + 1], pos[c + 1]) / cell);
    for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) {
      const k = i * 4096 + j;
      let l = grid.get(k);
      if (!l) grid.set(k, (l = []));
      l.push(a, b, c);
    }
  }
  return (x, y, off = 0) => {
    const l = grid.get(Math.floor(x / cell) * 4096 + Math.floor(y / cell));
    let best = -Infinity;
    if (l) for (let t = 0; t < l.length; t += 3) {
      const a = l[t], b = l[t + 1], c = l[t + 2];
      const d = (pos[b + 1] - pos[c + 1]) * (pos[a] - pos[c]) + (pos[c] - pos[b]) * (pos[a + 1] - pos[c + 1]);
      if (Math.abs(d) < 1e-12) continue;
      const u = ((pos[b + 1] - pos[c + 1]) * (x - pos[c]) + (pos[c] - pos[b]) * (y - pos[c + 1])) / d;
      const v = ((pos[c + 1] - pos[a + 1]) * (x - pos[c]) + (pos[a] - pos[c]) * (y - pos[c + 1])) / d;
      const w = 1 - u - v;
      if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
      const z = u * pos[a + 2] + v * pos[b + 2] + w * pos[c + 2];
      if (z > best) best = z;
    }
    if (best === -Infinity) return V(x, y, 0.2 + off);
    return V(x, y, best + off);
  };
}

// Forma 2D (x,y no mundo) "colada" numa superfície, com espessura.
function shapeGeo(pts, proj, front, back, sub = 2) {
  const verts = pts.map(([x, y]) => new THREE.Vector2(x, y));
  let faces = THREE.ShapeUtils.triangulateShape(verts, []);
  if (QF < 0.8) sub = Math.max(1, sub - 1);
  for (let s = 0; s < sub; s++) {
    const mid = new Map();
    const m = (a, b) => {
      const k = a < b ? a + '_' + b : b + '_' + a;
      if (!mid.has(k)) { mid.set(k, verts.length); verts.push(verts[a].clone().add(verts[b]).multiplyScalar(0.5)); }
      return mid.get(k);
    };
    const next = [];
    for (const [a, b, c] of faces) {
      const ab = m(a, b), bc = m(b, c), ca = m(c, a);
      next.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
    }
    faces = next;
  }
  faces = faces.map(([a, b, c]) => {
    const A = verts[a], Bv = verts[b], C = verts[c];
    const cross = (Bv.x - A.x) * (C.y - A.y) - (Bv.y - A.y) * (C.x - A.x);
    return cross >= 0 ? [a, b, c] : [a, c, b];
  });
  const pos = [], idx = [];
  const F = verts.map((v) => proj(v.x, v.y, front));
  F.forEach((p) => pos.push(p.x, p.y, p.z));
  faces.forEach((f) => idx.push(...f));
  const edges = new Map();
  for (const [a, b, c] of faces) {
    for (const [p, q] of [[a, b], [b, c], [c, a]]) edges.set(p + '_' + q, [p, q]);
  }
  for (const [p, q] of edges.values()) {
    if (edges.has(q + '_' + p)) continue;
    const base = pos.length / 3;
    const bp = proj(verts[p].x, verts[p].y, back), bq = proj(verts[q].x, verts[q].y, back);
    for (const w of [F[p], F[q], bq, bp]) pos.push(w.x, w.y, w.z);
    idx.push(base, base + 3, base + 2, base, base + 2, base + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Decalque em grade projetado numa superfície (UVs 0..1).
function decalGeo(proj, cx, cy, w, h, off, n = 10) {
  return gridGeo((u, v) => proj(cx + (u - 0.5) * w, cy + (v - 0.5) * h, off), n, n,
    { outward: (u, v) => V(0, cy + (v - 0.5) * h, 0) });
}

function buildFace(B, P) {
  const skin = col(P.skin), skinDark = col(P.skin).multiplyScalar(0.82);
  const headHi = gridGeo((u, v) => headPoint(u, v), 72, 48, { closedU: true, outward: () => HC, raw: true });
  const head = gridGeo((u, v) => headPoint(u, v), B.seg(40), B.seg(30), { closedU: true, outward: () => HC });
  const chinShade = skin.clone().multiplyScalar(0.9);
  const tmp = new THREE.Color();
  B.add(head, (p) => tmp.copy(skin).lerp(chinShade, smooth(1.33 - p.y, 0, 0.09)), 'head');
  const proj = makeProjector(headHi);

  const eyeY = 1.408;
  for (const s of [-1, 1]) {
    // s = -1 olho à esquerda de quem olha; o canto de dentro aponta pro nariz
    const cx = s * 0.096, inner = -s;
    const w = 0.066;
    const top = (x) => eyeY + 0.024 - inner * 0.17 * (x - cx);
    const white = [];
    for (let i = 0; i <= 14; i++) {
      const t = Math.PI + (i / 14) * Math.PI;
      white.push([cx + w * Math.cos(t), eyeY + 0.004 + 0.055 * Math.sin(t)]);
    }
    for (let i = 0; i <= 6; i++) { const x = cx + w - (i / 6) * 2 * w; white.push([x, top(x)]); }
    B.add(shapeGeo(white, proj, 0.005, -0.004), '#fbf8f4', 'head');
    const px = cx + 0.02, py = eyeY - 0.006;
    const ell = (ox, oy, rx, ry, n, lim) => {
      const a = [];
      for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2;
        const x = ox + rx * Math.cos(t);
        a.push([x, Math.min(oy + ry * Math.sin(t), top(x) - lim)]);
      }
      return a;
    };
    B.add(shapeGeo(ell(px, py, 0.029, 0.037, 20, 0.003), proj, 0.0078, 0.004), '#120c0b', 'head');
    B.add(shapeGeo(ell(px + 0.01, py + 0.012, 0.0085, 0.0095, 10, 0.006), proj, 0.0102, 0.007, 1), '#ffffff', 'head');
    const lid = [];
    for (let i = 0; i <= 8; i++) { const x = cx - w - 0.006 + (i / 8) * (2 * w + 0.012); lid.push([x, top(x) - 0.006]); }
    for (let i = 8; i >= 0; i--) { const x = cx - w - 0.006 + (i / 8) * (2 * w + 0.012); lid.push([x, top(x) + 0.0065]); }
    B.add(shapeGeo(lid, proj, 0.0118, 0.0), '#2a1712', 'head');
    // sobrancelha grossa inclinada
    const bx = s * 0.097, by = 1.49 + (P.browLift || 0);
    const brow = P.fina ? [[bx + s * 0.07, by + 0.006], [bx - s * 0.055, by - 0.006], [bx - s * 0.058, by + 0.012], [bx + s * 0.02, by + 0.034], [bx + s * 0.074, by + 0.02]] : [
      [bx + s * 0.074, by + 0.004], [bx - s * 0.066, by - 0.033],
      [bx - s * 0.072, by + 0.004], [bx + s * 0.078, by + 0.043],
    ];
    B.add(shapeGeo(brow, proj, 0.019, -0.002, 3), P.brow, 'head');
  }
  // nariz
  const np = proj(0, 1.357, 0);
  B.add(ellipsoidGeo(np.add(V(0, 0, -0.002)), 0.022, 0.017, 0.017, { nu: 12, nv: 8 }), skin.getStyle(), 'head');
  // boca levemente emburrada
  const mouthPts = [[-0.043, 1.313], [-0.016, 1.323], [0.012, 1.3245], [0.044, 1.3185]].map(([x, y]) => proj(x, y, 0.0025));
  B.add(tubeGeo(mouthPts, (v) => 0.0042 + 0.0022 * Math.sin(v * Math.PI), { seg: 14, radial: 6 }), '#4b2015', 'head');

  // orelhas
  for (const s of [-1, 1]) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * 0.42, s * -0.1));
    const c = V(s * 0.232, 1.383, -0.012);
    B.add(ellipsoidGeo(c, 0.036, 0.064, 0.036, { nu: B.seg(18), nv: B.seg(14), quat: q }), skin.getStyle(), 'head');
    const inner = c.clone().add(V(s * 0.012, -0.002, 0.03).applyQuaternion(new THREE.Quaternion()));
    B.add(ellipsoidGeo(inner, 0.018, 0.038, 0.012, { nu: 12, nv: 10, quat: q }), skinDark.getStyle(), 'head');
    B.add(ellipsoidGeo(inner.clone().add(V(-s * 0.004, -0.014, 0.008)), 0.008, 0.012, 0.008, { nu: 8, nv: 6 }), skin.getStyle(), 'head');
  }

  // pescoço
  const neck = loft('y', [[1.13, 0, 0, 0.075, 0.07], [1.2, 0, 0, 0.066, 0.064], [1.31, 0, 0.0, 0.07, 0.066]]);
  const neckShade = skin.clone().multiplyScalar(0.84);
  B.add(loftGeo(neck, B.seg(24), B.seg(6)), neckShade.getStyle(), W.neck);
  return { proj, neck };
}

// ------------------------------------------------------------------ cabelos
function hairShades(base, k = 0.08) {
  const c = col(base);
  return [c.clone(), c.clone().multiplyScalar(1 + k), c.clone().multiplyScalar(1 - k)];
}
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

function hairBreak(B, P) {
  const table = [[0, 0.152], [0.55, 0.14], [0.95, 0.112], [1.22, 0.03], [1.5, 0.035], [1.75, 0.03], [2.25, -0.05], [Math.PI, -0.09]];
  const top = col(P.hair), fade = col('#cf9a72'), tmp = new THREE.Color();
  headCap(B, table, 0.007, (p) => {
    const side = smooth(Math.abs(p.x), 0.12, 0.21) * smooth(1.61 - p.y, 0, 0.13);
    const nape = smooth(-p.z, 0.1, 0.2) * smooth(1.52 - p.y, 0, 0.1);
    return tmp.copy(top).lerp(fade, clamp(Math.max(side, nape) * 0.85, 0, 0.85));
  }, 0.008, 48, 16);
  if (B.q < 0.5) return;
  const shades = hairShades(P.hair, 0.07);
  seed = 11;
  const rows = B.q < 0.8 ? 7 : 12;
  for (let j = 0; j < rows; j++) {
    const n = B.q < 0.8 ? 16 - j : 28 - Math.floor(j * 1.7);
    for (let i = 0; i < n; i++) {
      const u = (i + rnd() * 0.7 + (j % 2) * 0.5) / n;
      const d = azFront(u);
      const v0 = vForY(u, lineAt(table, d) + 0.016);
      const v = lerp(v0, 0.995, (j + rnd() * 0.5) / rows);
      const base = headPoint(u, v, 0.006 + 0.008 * smooth(v, 0.7, 1));
      const rel = base.y - HC.y;
      if (rel < 0.075 && Math.abs(base.x) > 0.14) continue;
      const nrm = base.clone().sub(HC).normalize();
      const fwd = V(0.35, 0.15, 1).addScaledVector(nrm, -nrm.dot(V(0.35, 0.15, 1))).normalize();
      const side = fwd.clone().cross(nrm).normalize();
      const dir = fwd.clone().addScaledVector(side, (rnd() - 0.5) * 0.7).normalize();
      const len = 0.034 + rnd() * 0.012;
      const p0 = base.clone().addScaledVector(dir, -len * 0.45).addScaledVector(nrm, -0.004);
      const p1 = base.clone().addScaledVector(nrm, 0.011);
      const p2 = base.clone().addScaledVector(dir, len * 0.6).addScaledVector(nrm, 0.008 + rnd() * 0.006);
      B.add(tubeGeo([p0, p1, p2], (t) => 0.0145 * Math.sin(Math.PI * (0.18 + 0.82 * t)) + 0.0008,
        { seg: 4, radial: 5, caps: false, flat: 0.55 }), shades[Math.floor(rnd() * 3)].getStyle(), 'head');
    }
  }
}

function curl(B, base, r, color, tilt, twist = 1) {
  const nrm = base.clone().sub(HC).normalize();
  const t1 = V(rnd() - 0.5, rnd() - 0.3, rnd() - 0.5).normalize();
  const tan = t1.addScaledVector(nrm, -t1.dot(nrm)).normalize();
  if (tilt) tan.lerp(tilt.clone().addScaledVector(nrm, -tilt.dot(nrm)).normalize(), 0.72).normalize();
  const side = tan.clone().cross(nrm).normalize().multiplyScalar(twist);
  const p0 = base.clone().addScaledVector(tan, -r * 1.4).addScaledVector(nrm, -0.008);
  const p1 = base.clone().addScaledVector(tan, -r * 0.35).addScaledVector(nrm, r * 0.55).addScaledVector(side, r * 0.45);
  const p2 = base.clone().addScaledVector(tan, r * 0.75).addScaledVector(nrm, r * 0.6).addScaledVector(side, -r * 0.15);
  const p3 = base.clone().addScaledVector(tan, r * 1.6).addScaledVector(nrm, r * 0.2).addScaledVector(side, -r * 0.7);
  B.add(tubeGeo([p0, p1, p2, p3], (t) => r * 0.82 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.16)), 0.8) * (1 - 0.6 * smooth(t, 0.6, 1)) + 0.001,
    { seg: B.seg(9), radial: B.seg(7), caps: false, flat: 0.72 }), color, 'head');
}

function hairYuri(B, P) {
  const table = [[0, 0.158], [0.6, 0.135], [1.0, 0.09], [1.25, 0.0], [1.5, 0.05], [1.75, 0.02], [2.25, -0.07], [Math.PI, -0.09]];
  headCap(B, table, 0.02, P.hair, 0.028);
  const shades = hairShades(P.hair, 0.07);
  seed = 29;
  const rows = B.q < 0.8 ? 4 : 6;
  const flow = V(-0.75, 0.28, 0.45);
  for (let j = 0; j < rows; j++) {
    const n = Math.round((B.q < 0.8 ? 12 : 19) - j * 2);
    for (let i = 0; i < n; i++) {
      const u = (i + rnd() * 0.6 + (j % 2) * 0.5) / n;
      const v0 = vForY(u, lineAt(table, azFront(u)) + 0.025);
      const v = lerp(v0, 0.985, (j + rnd() * 0.5) / rows);
      const base = headPoint(u, v, 0.022 + 0.022 * smooth(v, 0.65, 1));
      curl(B, base, 0.029 + rnd() * 0.012, shades[Math.floor(rnd() * 3)].getStyle(), flow, rnd() > 0.5 ? 1 : -1);
    }
  }
  // franja repicada
  for (let i = 0; i < 6; i++) {
    const u = 0.25 + (i - 2.5) * 0.03;
    const base = headPoint(u, vForY(u, 0.172 + rnd() * 0.012), 0.034);
    curl(B, base, 0.028, shades[i % 3].getStyle(), V(-1, -0.15, 0.2), i % 2 ? 1 : -1);
  }
  // óculos escuros apoiados no cabelo
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.82, 0, -0.04));
  const center = V(0.012, 1.772, 0.146);
  const L = (x, y, z) => V(x, y, z).applyQuaternion(q).add(center);
  for (const s of [-1, 1]) {
    const ring = [];
    for (let i = 0; i < 20; i++) {
      const t = (i / 20) * Math.PI * 2;
      ring.push(L(s * 0.079 + Math.cos(t) * 0.066, Math.sin(t) * 0.043, -Math.abs(Math.cos(t)) * 0.006));
    }
    B.add(tubeGeo(ring, 0.0095, { seg: 30, radial: 7, closed: true }), '#5b5660', 'head');
    B.add(ellipsoidGeo(L(s * 0.079, 0, -0.002), 0.064, 0.041, 0.011, { nu: 18, nv: 10, quat: q }), '#15131d', 'head');
    B.add(ellipsoidGeo(L(s * 0.079 - 0.022, 0.014, 0.0085), 0.014, 0.008, 0.003, { nu: 8, nv: 6, quat: q }), '#6d6a86', 'head');
    B.add(tubeGeo([L(s * 0.14, 0.006, -0.006), L(s * 0.178, 0.0, -0.07), V(s * 0.245, 1.6, -0.01), V(s * 0.24, 1.47, -0.04)],
      0.008, { seg: 14, radial: 6 }), '#5b5660', 'head');
  }
  B.add(tubeGeo([L(-0.016, 0.012, 0), L(0, 0.025, 0.004), L(0.016, 0.012, 0)], 0.007, { seg: 8, radial: 6 }), '#5b5660', 'head');
}

function hairOliver(B, P) {
  const table = [[0, 0.062], [0.55, 0.066], [0.9, 0.056], [1.12, -0.02], [1.3, -0.085], [1.45, 0.02], [1.95, -0.035], [2.5, -0.09], [Math.PI, -0.1]];
  const c = col(P.hair), tmp = new THREE.Color();
  const R = { x: 0.276, y: 0.296, z: 0.262 };
  const center = V(0, 1.478, -0.008);
  const bowl = (u, w, shrink = 1) => {
    const d = azFront(u);
    const yb = lineAt(table, d) - (HC.y === center.y ? 0 : 0.008);
    const phi = u * Math.PI * 2;
    const lat0 = Math.asin(clamp(yb / R.y, -1, 1));
    const lat = lerp(lat0, Math.PI / 2, w);
    const e = 2 / 2.25;
    const ct = sp(Math.cos(lat), e);
    const under = 1 - 0.07 * smooth(1 - w, 0.86, 1);
    const groove = 1 + 0.012 * Math.sin(phi * 34) * smooth(1 - w, 0.1, 0.6);
    return V(sp(Math.cos(phi), e) * ct * R.x * under * groove * shrink,
      sp(Math.sin(lat), e) * R.y * shrink,
      sp(Math.sin(phi), e) * ct * R.z * under * groove * shrink).add(center);
  };
  const paint = (p) => {
    const phi = Math.atan2(p.z + 0.008, p.x);
    const k = 1 + 0.17 * Math.sin(phi * 34) + 0.09 * Math.sin(phi * 13 + 1.7) + 0.3 * smooth(p.y, 1.66, 1.78) * 0.6;
    return tmp.copy(c).multiplyScalar(k);
  };
  B.add(gridGeo((u, w) => bowl(u, w), B.seg(108), B.seg(20), { closedU: true, outward: () => center }), paint, 'head');
  // parte de baixo (fecha a cuia)
  B.add(gridGeo((u, w) => {
    const a = bowl(u, 0);
    const b = headPoint(u, vForY(u, clamp(a.y - HC.y + 0.035, -0.2, 0.2)), -0.004);
    return a.lerp(b, w);
  }, B.seg(54), 3, { closedU: true, outward: (u) => V(0, 2.2, 0) }), c.clone().multiplyScalar(0.7).getStyle(), 'head');
  // costeletas
  for (const s of [-1, 1]) {
    const pts = [V(s * 0.215, 1.53, 0.08), V(s * 0.226, 1.45, 0.092), V(s * 0.214, 1.385, 0.092)];
    B.add(tubeGeo(pts, (t) => 0.03 * (1 - t) + 0.006, { seg: 8, radial: 8, flat: 0.55 }), P.hair, 'head');
  }
}

function glassesOliver(B, proj) {
  const red = '#e8261f';
  const cy = 1.383;
  const q = [];
  for (const s of [-1, 1]) {
    const cx = s * 0.093;
    const z = proj(cx, cy, 0).z + 0.034;
    const pts = [];
    const hw = 0.066, hh = 0.028;
    for (let i = 0; i < 24; i++) {
      const t = (i / 24) * Math.PI * 2;
      const x = sp(Math.cos(t), 0.55) * hw, y = sp(Math.sin(t), 0.7) * hh * (1 - 0.12 * (s * Math.cos(t) < 0 ? 1 : 0) * (Math.sin(t) < 0 ? 1 : 0));
      pts.push(V(cx + x, cy + y, z - Math.pow(Math.abs(cx + x), 2) * 0.85 + 0.008));
    }
    B.add(tubeGeo(pts, 0.0055, { seg: 36, radial: 6, closed: true }), red, 'head');
    // lente
    const lens = gridGeo((u, v) => {
      const t = u * Math.PI * 2;
      const x = sp(Math.cos(t), 0.55) * hw * v, y = sp(Math.sin(t), 0.7) * hh * v;
      return V(cx + x, cy + y, z - Math.pow(Math.abs(cx + x), 2) * 0.85 + 0.007);
    }, 24, 3, { closedU: true, outward: () => V(cx, cy, 0) });
    B.lens.push(lens);
    B.add(tubeGeo([V(cx + s * hw, cy + 0.012, z - 0.03), V(s * 0.215, cy + 0.016, 0.1), V(s * 0.248, cy + 0.02, 0.0), V(s * 0.244, cy - 0.01, -0.04)],
      0.0055, { seg: 14, radial: 6 }), red, 'head');
    q.push(z);
  }
  const z = (q[0] + q[1]) / 2;
  B.add(tubeGeo([V(-0.028, cy + 0.02, z + 0.002), V(0, cy + 0.027, z + 0.012), V(0.028, cy + 0.02, z + 0.002)], 0.0055, { seg: 8, radial: 6 }), red, 'head');
}

function hairEnaldinho(B, P) {
  const bandLo = [[0, 0.055], [0.9, 0.062], [1.6, 0.05], [2.4, 0.02], [Math.PI, 0.0]];
  const bandHi = (d) => lineAt(bandLo, d) + 0.068;
  // cabelo atrás/lados (abaixo da faixa)
  const low = [[0, 0.1], [0.7, 0.1], [1.0, 0.06], [1.25, -0.02], [1.45, 0.045], [1.75, 0.03], [2.3, -0.07], [Math.PI, -0.09]];
  headCap(B, low, 0.011, P.hair, 0.02);
  // faixa vermelha
  const band = (off) => gridGeo((u, w) => {
    const d = azFront(u);
    const yy = lerp(lineAt(bandLo, d), bandHi(d), w);
    return headPoint(u, vForY(u, yy), off);
  }, B.seg(56), 3, { closedU: true, outward: () => HC });
  B.add(band(0.028), '#ec1520', 'head');
  for (const [w, c] of [[0, '#c20f18'], [1, '#c20f18']]) {
    const pts = [];
    for (let i = 0; i < 32; i++) {
      const u = i / 32, d = azFront(u);
      pts.push(headPoint(u, vForY(u, lerp(lineAt(bandLo, d), bandHi(d), w)), 0.026));
    }
    B.add(tubeGeo(pts, 0.007, { seg: 48, radial: 6, closed: true }), c, 'head');
  }
  // fecho do boné virado pra frente
  const sc = headPoint(0.262, vForY(0.262, 0.098), 0.037);
  B.add(boxGeo(sc, 0.11, 0.04, 0.022), '#d3101b', 'head');
  B.add(ellipsoidGeo(sc.clone().add(V(0.028, 0, 0.011)), 0.01, 0.01, 0.006, { nu: 10, nv: 8 }), '#8e0a11', 'head');
  const sc2 = headPoint(0.205, vForY(0.205, 0.098), 0.034);
  B.add(boxGeo(sc2, 0.06, 0.066, 0.016, 0.006, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.45, 0))), '#e0131d', 'head');
  // parte de trás do boné
  B.add(tubeGeo([V(-0.248, 1.42, -0.07), V(-0.256, 1.37, -0.045), V(-0.23, 1.32, -0.07)], 0.015, { seg: 8, radial: 8 }), '#1a1214', 'head');

  // topete arrepiado
  const top = [[0, 0.118], [1.0, 0.125], [1.7, 0.11], [Math.PI, 0.07]];
  headCap(B, top, 0.026, P.hair, 0.062);
  const shades = hairShades(P.hair, 0.12);
  const H = (x, y, z) => V(x, y, z).add(HC);
  const lock = (a, b, c, r, k) => {
    B.add(tubeGeo([H(...a), H(...b), H(...c)], (t) => r * 1.12 * Math.pow(1 - t, 0.55) * (0.8 + 0.2 * Math.sin(t * 3.2)) + 0.002,
      { seg: B.seg(10), radial: B.seg(7), caps: false, flat: 0.8 }), shades[k % 3].getStyle(), 'head');
  };
  lock([0.02, 0.15, 0.14], [-0.07, 0.29, 0.13], [-0.215, 0.285, 0.02], 0.074, 0);
  lock([0.09, 0.16, 0.14], [0.02, 0.32, 0.12], [-0.12, 0.345, -0.01], 0.08, 1);
  lock([0.15, 0.15, 0.1], [0.12, 0.31, 0.06], [0.0, 0.36, -0.07], 0.08, 2);
  lock([0.18, 0.13, 0.06], [0.23, 0.27, 0.02], [0.17, 0.32, -0.11], 0.068, 0);
  lock([-0.1, 0.14, 0.12], [-0.2, 0.22, 0.08], [-0.265, 0.19, -0.04], 0.058, 2);
  lock([0.17, 0.12, -0.03], [0.26, 0.2, -0.07], [0.24, 0.2, -0.19], 0.062, 1);
  lock([-0.15, 0.13, -0.04], [-0.22, 0.22, -0.11], [-0.19, 0.19, -0.24], 0.066, 0);
  lock([0.02, 0.18, -0.05], [0.04, 0.3, -0.13], [0.0, 0.24, -0.27], 0.085, 1);
  lock([0.11, 0.16, -0.07], [0.15, 0.24, -0.18], [0.11, 0.15, -0.28], 0.07, 2);
  lock([-0.09, 0.16, -0.08], [-0.11, 0.24, -0.2], [-0.08, 0.13, -0.29], 0.07, 1);
  lock([0.0, 0.16, 0.16], [-0.09, 0.23, 0.19], [-0.17, 0.2, 0.16], 0.052, 1);
  // mecha caindo sobre a faixa
  lock([-0.07, 0.17, 0.175], [-0.105, 0.135, 0.255], [-0.075, 0.045, 0.248], 0.037, 0);
  // costeletas
  for (const s of [-1, 1]) {
    B.add(tubeGeo([H(s * 0.222, 0.06, 0.07), H(s * 0.224, -0.02, 0.085), H(s * 0.208, -0.085, 0.09)],
      (t) => 0.024 * (1 - t) + 0.004, { seg: 8, radial: 8, flat: 0.55 }), P.hair, 'head');
  }
}

// ------------------------------------------------------------------ mãos, braços, sapatos
function hands(B, P) {
  const skin = P.skin, shade = col(P.skin).multiplyScalar(0.86).getStyle();
  for (const s of [-1, 1]) {
    const S = s < 0 ? 'R' : 'L';
    const palm = loft('x', [
      [0.632, 1.125, 0, 0.034, 0.038],
      [0.67, 1.125, 0.002, 0.036, 0.052, 2.4],
      [0.715, 1.124, 0.003, 0.033, 0.056, 2.6],
      [0.755, 1.122, 0.002, 0.026, 0.047, 2.6],
      [0.788, 1.119, 0.0, 0.017, 0.033, 2.2],
    ], { sign: s });
    B.add(loftGeo(palm, B.seg(18), B.seg(10)), skin, 'hand' + S);
    B.add(ellipsoidGeo(V(s * 0.788, 1.119, 0), 0.012, 0.018, 0.033, { nu: 10, nv: 8 }), skin, 'hand' + S);
    B.add(tubeGeo([V(s * 0.665, 1.112, 0.035), V(s * 0.7, 1.09, 0.062), V(s * 0.732, 1.08, 0.068)],
      (t) => 0.024 - 0.006 * t, { seg: 8, radial: B.seg(8) }), skin, 'hand' + S);
    // divisão dos dedos
    B.add(tubeGeo([V(s * 0.725, 1.158, 0.008), V(s * 0.76, 1.148, 0.008), V(s * 0.792, 1.127, 0.006)],
      0.0032, { seg: 6, radial: 5 }), shade, 'hand' + S);
  }
}
function bareArms(B, P, from) {
  for (const s of [-1, 1]) {
    const S = s < 0 ? 'R' : 'L';
    const arm = loft('x', [
      [0.28, 1.125, 0, 0.055, 0.056], [0.37, 1.125, 0, 0.052, 0.053], [0.44, 1.123, 0, 0.047, 0.048],
      [0.5, 1.124, 0, 0.049, 0.05], [0.6, 1.125, 0, 0.038, 0.042], [0.652, 1.125, 0, 0.033, 0.039],
    ].filter((r) => r[0] >= from - 0.01), { sign: s });
    B.add(loftGeo(arm, B.seg(20), B.seg(16)), P.skin, W.arm(S));
  }
}

function shoes(B, style) {
  for (const s of [-1, 1]) {
    const S = s < 0 ? 'R' : 'L';
    const bone = 'foot' + S;
    const origin = V(s * 0.2, 0, 0);
    const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), s * 0.22);
    const P = (x, y, z) => V(x * 1.1, y, z * 1.1).applyQuaternion(q).add(origin);
    const ell = (x, y, z, rx, ry, rz, n, color, nu = 28, nv = 14, deform = null) =>
      B.add(ellipsoidGeo(P(x, y, z), rx * 1.1, ry * 1.05, rz * 1.1, { nu: B.seg(nu), nv: B.seg(nv), n, quat: q, deform }), color, bone);
    const flatBottom = (p) => { if (p.y < 0) p.y *= 0.45; if (p.z < 0 && p.y > 0) p.y *= 1.12; if (p.z > 0.03 && p.y > 0) p.y *= 1 - (p.z - 0.03) * 2.2; return p; };
    const boot = style.boot;
    const soleH = boot ? 0.04 : style.soleH || 0.031;
    ell(0, soleH, 0.042, 0.096, soleH, 0.148, 3.6, style.sole, 30, 10);
    if (style.midline) ell(0, soleH + 0.012, 0.042, 0.0975, 0.006, 0.1495, 3.6, style.midline, 30, 6);
    if (boot) {
      for (let i = 0; i < 18; i++) {
        const t = (i / 18) * Math.PI * 2;
        B.add(ellipsoidGeo(P(Math.cos(t) * 0.094, 0.018, 0.042 + Math.sin(t) * 0.146), 0.015, 0.016, 0.015, { nu: 8, nv: 6, n: 4 }), '#1c1a1d', bone);
      }
    }
    const uh = boot ? 0.085 : 0.072;
    const uy = soleH * 2 + 0.024;
    ell(0, uy, 0.036, 0.085, uh, 0.13, 2.5, style.upper, 32, 18, flatBottom);
    // biqueira
    const toe = (u, v) => {
      const [t0, t1] = style.toeRange || [-0.1, 0.42];
      const phi = lerp(0.12, 0.88, u) * Math.PI, th = lerp(t0, t1, v) * Math.PI;
      const e = 2 / 2.5, ct = sp(Math.cos(th), e);
      let p = V(sp(Math.cos(phi), e) * ct * 0.087, sp(Math.sin(th), e) * uh * 1.025, sp(Math.sin(phi), e) * ct * 0.133);
      p = flatBottom(p);
      return P(p.x, p.y + uy, p.z + 0.036);
    };
    if (style.toe) {
      const g = gridGeo((u, v) => { const p = toe(u, v); return p; }, B.seg(18), B.seg(8), { outward: () => P(0, uy - 0.02, 0.05) });
      // só a parte da frente
      const pos = g.attributes.position, inv = q.clone().invert(), t = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        t.fromBufferAttribute(pos, i).sub(origin).applyQuaternion(inv);
        if (t.z < 0.082) { t.z = 0.082; t.x *= 0.985; t.applyQuaternion(q).add(origin); pos.setXYZ(i, t.x, t.y, t.z); }
      }
      g.computeVertexNormals();
      B.add(g, style.toe, bone);
    }
    // recorte lateral
    if (style.panel) {
      for (const k of [-1, 1]) {
        B.add(tubeGeo([P(k * 0.084, uy - 0.022, 0.03), P(k * 0.085, uy + 0.015, 0.0), P(k * 0.066, uy + 0.05, -0.022)],
          0.022, { seg: 10, radial: 8, flat: 0.35 }), style.panel, bone);
      }
    }
    // língua + cadarços
    ell(0, uy + uh * 0.72, 0.035, 0.045, 0.032, 0.062, 2.4, style.tongue || style.upper, 14, 10);
    for (let i = 0; i < 3; i++) {
      const z = 0.045 + i * 0.032;
      const y = uy + uh * (0.98 - i * 0.14);
      B.add(tubeGeo([P(-0.045, y - 0.012, z), P(0, y + 0.012, z + 0.004), P(0.045, y - 0.012, z)], 0.0075, { seg: 8, radial: 5 }), style.lace, bone);
    }
    // colarinho do tênis
    const ring = [];
    for (let i = 0; i < 14; i++) {
      const t = (i / 14) * Math.PI * 2;
      ring.push(P(Math.cos(t) * 0.058, uy + uh * 0.82, -0.02 + Math.sin(t) * 0.062));
    }
    B.add(tubeGeo(ring, boot ? 0.02 : 0.016, { seg: 24, radial: 7, closed: true }), style.collar || style.upper, bone);
    if (style.stripe) {
      for (const k of [-1, 1]) {
        B.add(tubeGeo([P(k * 0.082, uy + 0.0, -0.05), P(k * 0.088, uy + 0.022, 0.02), P(k * 0.075, uy + 0.015, 0.1)],
          0.009, { seg: 10, radial: 6, flat: 0.5 }), style.stripe, bone);
      }
    }
  }
}

// ------------------------------------------------------------------ calças
function pants(B, rings, color, { wrinkle = null, weightHem = false } = {}) {
  const legs = {};
  for (const s of [-1, 1]) {
    const S = s < 0 ? 'R' : 'L';
    const L = loft('y', rings, { sign: s, wrinkle });
    legs[S] = L;
    const wf = W.leg(S);
    const weights = weightHem
      ? (p) => { if (p.y < 0.2) { const t = smooth(0.2 - p.y, 0, 0.14) * 0.6; return [['shin' + S, 1 - t], ['foot' + S, t]]; } return wf(p); }
      : wf;
    B.add(loftGeo(L, B.seg(32), B.seg(30)), color, weights);
    const inner = typeof color === 'function' ? '#14121a' : col(color).multiplyScalar(0.45).getStyle();
    B.add(capGeo(L, L.t0 + 0.012, V(0, -1, 0)), inner, weights);
  }
  return legs;
}
function pelvis(B, a, b, color) {
  const L = loft('y', [
    [0.575, 0, 0, a * 0.45, b * 0.55, 2.2], [0.61, 0, 0, a * 0.86, b * 0.9, 2.4], [0.66, 0, 0, a, b, 2.6],
    [0.735, 0, 0, a * 0.95, b * 0.97, 2.6],
  ]);
  B.add(loftGeo(L, B.seg(32), B.seg(10)), color, W.pelvis);
  return L;
}

// ------------------------------------------------------------------ tronco
function tshirt(B, color) {
  const L = loft('y', [
    [0.698, 0, 0, 0.213, 0.143, 2.8], [0.73, 0, 0, 0.202, 0.137, 2.8], [0.85, 0, 0, 0.191, 0.131, 2.6],
    [0.98, 0, 0, 0.201, 0.137, 2.6], [1.07, 0, 0, 0.213, 0.135, 2.6], [1.13, 0, 0, 0.197, 0.121, 2.4],
    [1.165, 0, 0, 0.145, 0.1, 2.2], [1.188, 0, 0, 0.079, 0.074, 2],
  ]);
  const geo = loftGeo(L, B.seg(40), B.seg(30));
  B.add(geo, color, W.torso);
  B.add(capGeo(L, 0.7, V(0, -1, 0)), col(color).multiplyScalar(0.5).getStyle(), 'hips');
  const ring = [];
  for (let i = 0; i < 24; i++) ring.push(L.at(i / 24, 1.186, 0.002));
  B.add(tubeGeo(ring, 0.011, { seg: 40, radial: 8, closed: true }), col(color).multiplyScalar(0.8).getStyle(), 'chest');
  const hem = [];
  for (let i = 0; i < 24; i++) hem.push(L.at(i / 24, 0.702, -0.001));
  B.add(tubeGeo(hem, 0.006, { seg: 40, radial: 6, closed: true }), col(color).multiplyScalar(0.9).getStyle(), W.torso);
  return { L, geo };
}
function shortSleeves(B, color) {
  const out = {};
  for (const s of [-1, 1]) {
    const S = s < 0 ? 'R' : 'L';
    const L = loft('x', [
      [0.07, 1.112, 0, 0.055, 0.075], [0.15, 1.11, 0, 0.084, 0.096, 2.3], [0.21, 1.117, 0, 0.08, 0.088],
      [0.3, 1.123, 0, 0.07, 0.074], [0.372, 1.124, 0, 0.069, 0.071],
    ], { sign: s });
    B.add(loftGeo(L, B.seg(28), B.seg(16)), color, W.arm(S));
    const ring = [];
    for (let i = 0; i < 16; i++) ring.push(L.at(i / 16, 0.37, 0.001));
    B.add(tubeGeo(ring, 0.0065, { seg: 28, radial: 6, closed: true }), col(color).multiplyScalar(0.82).getStyle(), W.arm(S));
    out[S] = L;
  }
  return out;
}

function puffSleeves(B, color, cuffColor, ribColor) {
  for (const s of [-1, 1]) {
    const S = s < 0 ? 'R' : 'L';
    const wr = (u, t) => 1 + 0.035 * Math.sin(t * 70 + u * 9) * smooth(t, 0.34, 0.42) * (1 - smooth(t, 0.5, 0.57));
    const L = loft('x', [
      [0.08, 1.105, 0, 0.06, 0.08], [0.17, 1.108, 0, 0.099, 0.11, 2.3], [0.26, 1.118, 0, 0.092, 0.098],
      [0.43, 1.121, 0, 0.083, 0.088], [0.53, 1.122, 0, 0.087, 0.09], [0.578, 1.124, 0, 0.074, 0.077], [0.59, 1.125, 0, 0.055, 0.058],
    ], { sign: s, wrinkle: wr });
    B.add(loftGeo(L, B.seg(28), B.seg(28)), color, W.arm(S));
    const cuff = loft('x', [[0.575, 1.125, 0, 0.058, 0.061], [0.6, 1.125, 0, 0.056, 0.059], [0.638, 1.125, 0, 0.048, 0.052]],
      { sign: s, wrinkle: (u) => 1 + 0.035 * Math.abs(Math.sin(u * Math.PI * 18)) });
    B.add(loftGeo(cuff, B.seg(54), 3), cuffColor, W.arm(S));
    B.add(capGeo(cuff, 0.636, V(s, 0, 0)), ribColor, W.arm(S));
  }
}

// ------------------------------------------------------------------ skins
const PALETTE = {
  break: { skin: '#f4a264', brow: '#2f201c', hair: '#e6d2b0' },
  yuri22: { skin: '#f6a86b', brow: '#211b1d', hair: '#dcc29a' },
  oliver: { skin: '#f09252', brow: '#2c1d17', hair: '#3b2a23' },
  enaldinho: { skin: '#f9ab66', brow: '#3a241b', hair: '#432a20' },
  juliano: { skin: '#e79e70', brow: '#1d1413', hair: '#231a19' },
  principe: { skin: '#d48c59', brow: '#241714', hair: '#2c1c15' },
  otto: { skin: '#f4ad80', brow: '#38231a', hair: '#54361f' },
  elgato: { skin: '#c9814f', brow: '#1c1210', hair: '#201613' },
  sapazana: { skin: '#7a452c', brow: '#1c100c', hair: '#170f0d' },
  tomate: { skin: '#d9966a', brow: '#201513', hair: '#1a1210' },
  pegueogato: { skin: '#9a5f3b', brow: '#140d0b', hair: '#17100e' },
  choraxx: { skin: '#cf2b38', brow: '#8e1724', hair: '#8e1724' },
  lia: { skin: '#b8764a', brow: '#2a1710', hair: '#2e1a12', fina: 1 },
  rojao: { skin: '#dd9c68', brow: '#1f1412', hair: '#1a1210' },
};

function outfitBreak(B, P, atlasRects) {
  const black = '#2c2930', stripe = '#5a5761';
  const torso = tshirt(B, black);
  const sleeves = shortSleeves(B, black);
  for (const s of [-1, 1]) {
    const S = s < 0 ? 'R' : 'L';
    for (const u of [0.035, 0.105]) B.add(patchGeo(sleeves[S], u - 0.017, u + 0.017, 0.085, 0.37, 0.0035, 3, 20), stripe, W.arm(S));
  }
  bareArms(B, P, 0.3);
  const proj = makeProjector(torso.geo);
  B.add(decalGeo(proj, 0.11, 1.015, 0.066, 0.112, 0.004), '#ffffff', 'chest', atlasRects.logo);
  pelvis(B, 0.192, 0.133, '#29262c');
  const legs = pants(B, [
    [0.124, 0.19, -0.008, 0.126, 0.118, 2.2], [0.25, 0.166, 0.0, 0.116, 0.124], [0.42, 0.136, 0, 0.106, 0.117],
    [0.6, 0.1, 0, 0.104, 0.122], [0.7, 0.086, 0, 0.102, 0.124],
  ], '#29262c', { wrinkle: (u, t) => 1 + 0.03 * Math.sin(t * 60 + Math.sin(u * 12.5) * 2) * (1 - smooth(t, 0.14, 0.28)) });
  for (const S of ['R', 'L']) {
    const base = S === 'R' ? 0.5 : 0.0;
    const dir = S === 'R' ? -1 : 1;
    for (const off of [0.045, 0.105]) {
      const u = base + dir * off;
      B.add(patchGeo(legs[S], u - 0.018, u + 0.018, 0.128, 0.69, 0.0035, 3, 30), stripe, W.leg(S));
    }
  }
  const lp = legs.L;
  B.add(patchGeo(lp, 0.16, 0.285, 0.39, 0.5, 0.004, 8, 8), '#ffffff', W.leg('L'), mirrorRect(atlasRects.logoLeg));
  shoes(B, { sole: '#f1ede8', upper: '#2a272c', toe: '#f1ede8', toeRange: [0.1, 0.46], lace: '#4a474d', tongue: '#2a272c', panel: '#f1ede8', soleH: 0.025 });
}
const mirrorRect = (r) => [r[0] + r[2], r[1], -r[2], r[3]];

function outfitYuri(B, P, atlasRects, face) {
  const blue = '#2842c8', darkBlue = '#1a2a92', white = '#efedee';
  const J = loft('y', [
    [0.705, 0, 0, 0.212, 0.146, 2.8], [0.75, 0, 0, 0.228, 0.156, 2.8], [0.86, 0, 0, 0.214, 0.147, 2.6],
    [0.98, 0, 0, 0.222, 0.152, 2.6], [1.08, 0, 0, 0.231, 0.149, 2.6], [1.14, 0, 0, 0.212, 0.133, 2.4],
    [1.17, 0, 0, 0.152, 0.106, 2.2], [1.196, 0, 0, 0.09, 0.083, 2],
  ]);
  const geo = loftGeo(J, B.seg(44), B.seg(32));
  B.add(geo, blue, W.torso);
  B.add(capGeo(J, 0.707, V(0, -1, 0)), darkBlue, 'hips');
  // barra canelada
  const rib = loft('y', [[0.695, 0, 0, 0.206, 0.142, 2.8], [0.722, 0, 0, 0.222, 0.153, 2.8], [0.745, 0, 0, 0.229, 0.157, 2.8]],
    { wrinkle: (u) => 1 + 0.018 * Math.abs(Math.sin(u * Math.PI * 46)) });
  B.add(loftGeo(rib, B.seg(120), 3), '#2138b4', W.torso);
  // faixa branca do peito
  B.add(patchGeo(J, 0, 1, 0.945, 1.012, 0.0028, B.seg(56), 4), white, W.torso);
  // abertura em V com camiseta preta
  const vw = (t) => { const k = smooth(t, 0.985, 1.19); const w = 0.004 + 0.072 * k; return [0.25 - w, 0.25 + w]; };
  B.add(patchGeo(J, 0, 0, 0.99, 1.193, 0.0055, 10, 14, vw), '#1b191d', W.torso);
  // lapelas brancas
  for (const s of [-1, 1]) {
    const lap = (t) => {
      const [a, b] = vw(t);
      const extra = 0.052 * smooth(t, 0.99, 1.09) + 0.004;
      return s < 0 ? [b, b + extra] : [a - extra, a];
    };
    B.add(patchGeo(J, 0, 0, 0.99, 1.194, 0.013, 4, 14, lap), white, W.torso);
  }
  // gola em pé atrás
  const collar = [];
  for (let i = 0; i <= 14; i++) { const u = lerp(0.345, 1.155, i / 14) % 1; collar.push(J.at(u, 1.19, 0.008).add(V(0, 0.012, 0))); }
  B.add(tubeGeo(collar, 0.024, { seg: 36, radial: 8, flat: 0.75 }), white, 'chest');
  // zíper
  B.add(patchGeo(J, 0.2455, 0.2545, 0.705, 0.992, 0.0065, 3, 24), '#b9bcc6', W.torso);
  B.add(boxGeo(J.at(0.25, 0.965, 0.014), 0.015, 0.045, 0.01), '#c8cbd4', 'chest');
  // bolsos
  for (const s of [-1, 1]) {
    const pts = [J.at(0.25 - s * 0.075, 0.875, 0.006), J.at(0.25 - s * 0.096, 0.83, 0.006), J.at(0.25 - s * 0.112, 0.78, 0.006)];
    B.add(tubeGeo(pts, 0.0085, { seg: 10, radial: 6, flat: 0.5 }), darkBlue, W.torso);
  }
  const proj = makeProjector(geo);
  B.add(decalGeo(proj, 0.142, 1.048, 0.07, 0.062, 0.0045), '#ffffff', 'chest', atlasRects.badge);
  // corrente e cruz
  const chain = [];
  const pj = (x, y) => { const p = proj(x, y, 0.017); if (y > 1.15) p.z = Math.max(p.z, 0.084); return p; };
  for (const [x, y] of [[-0.062, 1.208], [-0.05, 1.16], [-0.025, 1.11], [0, 1.085], [0.025, 1.11], [0.05, 1.16], [0.062, 1.208]]) chain.push(pj(x, y));
  B.add(tubeGeo(chain, 0.0038, { seg: 30, radial: 5 }), '#d9a83b', 'chest');
  const cr = pj(0, 1.056).add(V(0, 0, 0.004));
  B.add(boxGeo(cr, 0.012, 0.05, 0.009), '#e3b446', 'chest');
  B.add(boxGeo(cr.clone().add(V(0, 0.007, 0)), 0.034, 0.012, 0.009), '#e3b446', 'chest');
  // tatuagem no pescoço
  B.add(patchGeo(face.neck, 0.25 + 0.19, 0.25 - 0.19, 1.168, 1.272, 0.0022, 14, 6), '#ffffff', W.neck, atlasRects.tattoo);
  // fone
  B.add(ellipsoidGeo(V(-0.258, 1.375, 0.02), 0.018, 0.022, 0.018, { nu: 12, nv: 8 }), '#18161a', 'head');
  B.add(tubeGeo([V(-0.262, 1.372, 0.028), V(-0.262, 1.34, 0.036), V(-0.255, 1.322, 0.045)], 0.008, { seg: 8, radial: 6 }), '#18161a', 'head');

  puffSleeves(B, blue, '#2138b4', darkBlue);
  pelvis(B, 0.2, 0.145, white);
  const legs = pants(B, [
    [0.165, 0.185, 0.004, 0.096, 0.106], [0.2, 0.183, 0.008, 0.136, 0.145, 2.1], [0.3, 0.163, 0.006, 0.132, 0.14],
    [0.45, 0.13, 0, 0.116, 0.127], [0.6, 0.102, 0, 0.114, 0.132], [0.7, 0.088, 0, 0.108, 0.133],
  ], white, { wrinkle: (u, t) => 1 + 0.028 * Math.sin(t * 75 + Math.sin(u * 19) * 2.5) * (1 - smooth(t, 0.2, 0.33)) });
  // punho da calça
  for (const s of [-1, 1]) {
    const S = s < 0 ? 'R' : 'L';
    const c = loft('y', [[0.128, 0.19, 0.004, 0.092, 0.1], [0.155, 0.187, 0.004, 0.1, 0.11], [0.182, 0.184, 0.006, 0.104, 0.114]],
      { sign: s, wrinkle: (u) => 1 + 0.03 * Math.abs(Math.sin(u * Math.PI * 22)) });
    B.add(loftGeo(c, B.seg(66), 3), '#e3e0e3', W.leg(S));
  }
  for (const u of [0.262, 0.355]) B.add(patchGeo(legs.R, u - 0.027, u + 0.027, 0.133, 0.68, 0.0085, 3, 30), blue, W.leg('R'));
  shoes(B, { sole: '#1d1b1e', upper: '#29272b', lace: '#111013', boot: true, collar: '#1d1b1f' });
}

function outfitOliver(B, P, atlasRects, face) {
  const purple = '#5a32b8', pink = '#fb3562', denim = '#8aa6d2';
  const split = 1.008;
  const J = loft('y', [
    [0.71, 0, 0, 0.214, 0.148, 2.8], [0.75, 0, 0, 0.227, 0.155, 2.8], [0.86, 0, 0, 0.216, 0.149, 2.6],
    [0.98, 0, 0, 0.222, 0.153, 2.6], [1.08, 0, 0, 0.229, 0.149, 2.6], [1.14, 0, 0, 0.21, 0.133, 2.4],
    [1.172, 0, 0, 0.152, 0.107, 2.2], [1.2, 0, 0, 0.094, 0.086, 2],
  ]);
  B.add(loftGeo(J, B.seg(44), B.seg(20), { t1: split }), pink, W.torso);
  const geoTop = loftGeo(J, B.seg(44), B.seg(16), { t0: split });
  B.add(geoTop, purple, W.torso);
  B.add(capGeo(J, 0.712, V(0, -1, 0)), '#8f1b38', 'hips');
  const hem = [];
  for (let i = 0; i < 24; i++) hem.push(J.at(i / 24, 0.716, -0.002));
  B.add(tubeGeo(hem, 0.012, { seg: 44, radial: 7, closed: true }), '#e62c57', W.torso);
  // costura divisória
  const seam = [];
  for (let i = 0; i < 24; i++) seam.push(J.at(i / 24, split, 0.001));
  B.add(tubeGeo(seam, 0.0045, { seg: 44, radial: 6, closed: true }), '#47259a', W.torso);
  // gola alta
  const coll = loft('y', [[1.165, 0, 0, 0.118, 0.1], [1.2, 0, 0, 0.098, 0.092], [1.25, 0, 0.004, 0.094, 0.09], [1.268, 0, 0.004, 0.084, 0.08]]);
  B.add(loftGeo(coll, B.seg(30), B.seg(8)), purple, 'chest');
  // carcela rosa com botões
  B.add(patchGeo(J, 0.224, 0.276, 0.712, 1.19, 0.008, 3, 28), pink, W.torso);
  B.add(patchGeo(coll, 0.212, 0.288, 1.168, 1.264, 0.0045, 3, 8), pink, 'chest');
  for (const y of [1.12, 1.01, 0.89, 0.775]) B.add(ellipsoidGeo(J.at(0.25, y, 0.014), 0.015, 0.015, 0.008, { nu: 12, nv: 8 }), '#19131c', W.torso);
  B.add(ellipsoidGeo(coll.at(0.25, 1.228, 0.009), 0.011, 0.011, 0.006, { nu: 10, nv: 8 }), '#5c1224', 'chest');
  // bolsos
  for (const s of [-1, 1]) {
    B.add(patchGeo(J, 0.25 - s * 0.128, 0.25 - s * 0.098, 0.755, 0.86, 0.006, 3, 8), '#4c2aa6', W.torso);
    const dia = [];
    for (let i = 0; i <= 6; i++) dia.push(J.at(0.25 - s * lerp(0.04, 0.115, i / 6), lerp(0.99, 0.865, i / 6), 0.003));
    B.add(tubeGeo(dia, 0.0038, { seg: 12, radial: 5 }), '#d91f4d', W.torso);
  }
  const proj = makeProjector(geoTop);
  B.add(decalGeo(proj, 0.132, 1.064, 0.084, 0.033, 0.006), '#ffffff', 'chest', atlasRects.name);
  puffSleeves(B, purple, '#4b27a0', '#3b1d80');

  const dBase = col(denim), dDark = col(denim).multiplyScalar(0.84), tmp = new THREE.Color();
  const paint = (p) => {
    const n = Math.sin(p.x * 260) * Math.sin(p.y * 170 + p.z * 90) * 0.045 + Math.sin(p.y * 18 + p.x * 9) * 0.035;
    return tmp.copy(p.y < 0.095 ? dDark : dBase).multiplyScalar(1 + n);
  };
  pelvis(B, 0.194, 0.138, paint);
  const legs = pants(B, [
    [0.048, 0.182, 0.0, 0.19, 0.152, 2.3], [0.13, 0.176, 0.0, 0.175, 0.15, 2.2], [0.3, 0.153, 0, 0.142, 0.143],
    [0.45, 0.128, 0, 0.116, 0.128], [0.6, 0.1, 0, 0.104, 0.125], [0.7, 0.087, 0, 0.102, 0.126],
  ], paint, { wrinkle: (u, t) => 1 + 0.05 * Math.sin(u * Math.PI * 10) * (1 - smooth(t, 0.05, 0.4)), weightHem: true });
  for (const S of ['R', 'L']) {
    const side = S === 'R' ? 0.5 : 0;
    B.add(patchGeo(legs[S], side - 0.006, side + 0.006, 0.06, 0.68, 0.003, 2, 30), '#6f89b6', W.leg(S));
    B.add(patchGeo(legs[S], 0, 1, 0.078, 0.084, 0.003, B.seg(32), 2), '#c3b08a', W.leg(S));
  }
  // bolso cargo com zíper amarelo
  const lg = legs.L;
  B.add(patchGeo(lg, 0.07, 0.215, 0.27, 0.455, 0.011, 10, 10), '#83a0cd', W.leg('L'));
  const edge = [];
  for (const [u, t] of [[0.07, 0.455], [0.07, 0.3], [0.09, 0.27], [0.143, 0.262], [0.196, 0.27], [0.215, 0.3], [0.215, 0.455]]) edge.push(lg.at(u, t, 0.012));
  B.add(tubeGeo(edge, 0.0036, { seg: 28, radial: 5 }), '#5f79a8', W.leg('L'));
  B.add(patchGeo(lg, 0.078, 0.207, 0.427, 0.447, 0.015, 12, 2), '#d8a619', W.leg('L'));
  B.add(boxGeo(lg.at(0.195, 0.437, 0.022), 0.026, 0.017, 0.012), '#3a3128', W.leg('L'));
  shoes(B, { sole: '#e9e3da', upper: '#f4f0ea', lace: '#e2ddd5', toe: '#efeae2' });
  hairOliver(B, P);
  glassesOliver(B, face.proj);
}

function outfitEnaldinho(B, P, atlasRects) {
  const red = '#ee1a22', black = '#353036';
  const torso = tshirt(B, red);
  shortSleeves(B, red);
  bareArms(B, P, 0.3);
  const proj = makeProjector(torso.geo);
  B.add(decalGeo(proj, 0.004, 0.958, 0.232, 0.225, 0.0045, 14), '#ffffff', W.torso, atlasRects.logo);
  pelvis(B, 0.186, 0.13, black);
  // cintura / zíper da calça
  const legs = pants(B, [
    [0.108, 0.19, 0.0, 0.09, 0.1], [0.17, 0.18, 0, 0.11, 0.118], [0.26, 0.163, 0, 0.106, 0.114], [0.36, 0.145, 0, 0.096, 0.107],
    [0.48, 0.122, 0, 0.097, 0.108], [0.6, 0.097, 0, 0.098, 0.115], [0.7, 0.083, 0, 0.099, 0.12],
  ], black, { wrinkle: (u, t) => 1 + 0.1 * Math.pow(Math.max(0, Math.sin(t * 82 + Math.sin(u * 6.28) * 1.4)), 2) * (1 - smooth(t, 0.25, 0.34)) });
  for (const S of ['R', 'L']) {
    const side = S === 'R' ? 0.5 : 0.0;
    const sgn = S === 'R' ? -1 : 1;
    const u0 = side + sgn * 0.02, u1 = side + sgn * 0.14;
    B.add(patchGeo(legs[S], u0 - 0.05, u1, 0.385, 0.51, 0.016, 8, 8), '#231f24', W.leg(S));
    B.add(patchGeo(legs[S], u0 - 0.055, u1 + 0.004, 0.485, 0.525, 0.024, 8, 3), '#302a31', W.leg(S));
  }
  shoes(B, { sole: '#f2ede8', upper: red, lace: '#9c0d14', toe: '#f0252d', stripe: '#a80f17', tongue: red });
}

// ------------------------------------------------------------------ Juliano, Príncipe e Oto
function beard(B, P, proj, color, grow) {
  const line = [[0, -0.176], [0.35, -0.166], [0.6, -0.175], [1.0, -0.125], [1.35, -0.07], [1.68, 0.01]];
  const g = gridGeo((t, w) => {
    const u = 0.25 + (t - 0.5) * 0.53;
    const v = lerp(0.015, vForY(u, lineAt(line, azFront(u))), w);
    return headPoint(u, v, grow * (1 - smooth(w, 0.7, 1) * 1.15));
  }, B.seg(44), B.seg(10), { outward: () => HC });
  B.add(g, color, 'head');
  const m = [[-0.056, 1.318], [-0.025, 1.338], [0, 1.336], [0.025, 1.338], [0.056, 1.318]].map(([x, y]) => proj(x, y, 0.007));
  B.add(tubeGeo(m, (v) => 0.0035 + 0.0065 * Math.sin(v * Math.PI), { seg: 16, radial: 6 }), color, 'head');
}
function lockHair(B, shades) {
  const H = (x, y, z) => V(x, y, z).add(HC);
  return (a, b, c, r, k) => B.add(tubeGeo([H(...a), H(...b), H(...c)], (t) => r * Math.pow(1 - t, 0.55) + 0.003,
    { seg: B.seg(10), radial: B.seg(7), caps: false, flat: 0.75 }), shades[k % 3].getStyle(), 'head');
}
function hairJuliano(B, P) {
  headCap(B, [[0, 0.125], [0.9, 0.11], [1.3, 0.03], [1.6, -0.01], [2.3, -0.085], [Math.PI, -0.1]], 0.022, P.hair, 0.035);
  const lock = lockHair(B, hairShades(P.hair, 0.18));
  lock([0.05, 0.2, 0.1], [-0.08, 0.3, 0.18], [-0.23, 0.17, 0.14], 0.07, 0);
  lock([0.1, 0.2, 0.08], [0.02, 0.33, 0.14], [-0.14, 0.3, 0.12], 0.075, 1);
  lock([0.06, 0.21, 0.1], [0.19, 0.3, 0.16], [0.27, 0.13, 0.08], 0.07, 2);
  lock([0.0, 0.2, 0.15], [-0.1, 0.24, 0.24], [-0.19, 0.1, 0.21], 0.045, 1);
  lock([0.02, 0.2, 0.16], [0.11, 0.23, 0.24], [0.17, 0.11, 0.21], 0.04, 0);
  lock([-0.12, 0.18, 0.0], [-0.27, 0.2, -0.02], [-0.3, 0.02, -0.06], 0.07, 2);
  lock([0.12, 0.18, 0.0], [0.27, 0.2, -0.04], [0.3, 0.02, -0.08], 0.07, 0);
  lock([0.0, 0.23, -0.02], [-0.04, 0.33, -0.14], [-0.08, 0.16, -0.27], 0.085, 1);
  lock([0.03, 0.23, -0.04], [0.14, 0.28, -0.17], [0.15, 0.04, -0.26], 0.08, 2);
  lock([-0.03, 0.22, -0.06], [-0.17, 0.23, -0.19], [-0.16, 0.0, -0.25], 0.08, 0);
}
function hairPrincipe(B, P) {
  headCap(B, [[0, 0.118], [1.1, 0.085], [1.6, 0.03], [2.3, -0.04], [Math.PI, -0.07]], 0.006, col(P.hair).multiplyScalar(1.35).getStyle(), 0.004);
  headCap(B, [[0, 0.135], [0.8, 0.16], [1.6, 0.19], [Math.PI, 0.13]], 0.022, P.hair, 0.03);
  const lock = lockHair(B, hairShades(P.hair, 0.22));
  for (let i = 0; i < 5; i++) {
    const z = -0.14 + i * 0.075, x = (i % 2 ? 0.02 : -0.02);
    lock([x, 0.19, z - 0.03], [x, 0.32 + (i > 2 ? 0.02 : 0), z + 0.02], [x * 2, 0.27, z + 0.11], 0.062, i);
  }
  lock([0.06, 0.18, 0.1], [0.07, 0.27, 0.18], [0.01, 0.25, 0.23], 0.045, 1);
  lock([-0.06, 0.18, 0.1], [-0.06, 0.27, 0.18], [0.0, 0.26, 0.23], 0.045, 2);
}
function hairOtto(B, P) {
  headCap(B, [[0, 0.12], [1.0, 0.095], [1.4, 0.02], [1.7, -0.01], [2.4, -0.07], [Math.PI, -0.085]], 0.016, P.hair, 0.03);
  const shades = hairShades(P.hair, 0.16);
  for (let i = 0; i < 46; i++) {
    const u = (i * 0.618) % 1, top = vForY(u, lineAt([[0, 0.14], [1.4, 0.09], [Math.PI, -0.03]], azFront(u)));
    const v = lerp(top, 0.985, ((i * 0.377) % 1));
    const c = headPoint(u, v, 0.036 + 0.02 * smooth(v, 0.7, 0.95));
    B.add(ellipsoidGeo(c, 0.047, 0.04, 0.047, { nu: B.seg(10), nv: B.seg(8) }), shades[i % 3].getStyle(), 'head');
  }
}
function jeans(B, color, waist = 0.186) {
  pelvis(B, waist, 0.13, color);
  return pants(B, [
    [0.108, 0.19, 0.0, 0.077, 0.087], [0.2, 0.175, 0, 0.085, 0.092], [0.36, 0.145, 0, 0.087, 0.096],
    [0.48, 0.122, 0, 0.09, 0.1], [0.6, 0.097, 0, 0.096, 0.112], [0.7, 0.083, 0, 0.099, 0.12],
  ], color, { wrinkle: (u, t) => 1 + 0.05 * Math.max(0, Math.sin(t * 66 + Math.sin(u * 6.28))) * (1 - smooth(t, 0.22, 0.34)) });
}
function outfitJuliano(B, P, rects) {
  const white = '#f6f2ee';
  const torso = tshirt(B, white);
  shortSleeves(B, white);
  bareArms(B, P, 0.3);
  const arm = loft('x', [[0.37, 1.125, 0, 0.052, 0.053], [0.44, 1.123, 0, 0.047, 0.048], [0.5, 1.124, 0, 0.049, 0.05], [0.6, 1.125, 0, 0.038, 0.042]], { sign: -1 });
  B.add(patchGeo(arm, 0, 1, 0.385, 0.59, 0.0022, 18, 12), '#ffffff', W.arm('R'), rects.tattoo);
  B.add(decalGeo(makeProjector(torso.geo), 0, 0.945, 0.24, 0.24, 0.0045, 14), '#ffffff', W.torso, rects.logo);
  jeans(B, '#25232b');
  shoes(B, { sole: '#efeae4', upper: '#3a3840', lace: '#e8e8ee', stripe: '#e8e8ee' });
}
function outfitPrincipe(B, P, rects) {
  const yellow = '#ffd312', green = '#128a3e', blue = '#1f4fc4';
  const torso = tshirt(B, yellow);
  const sleeves = shortSleeves(B, yellow);
  for (const S of ['R', 'L']) {
    const ring = [];
    for (let i = 0; i < 16; i++) ring.push(sleeves[S].at(i / 16, 0.355, 0.003));
    B.add(tubeGeo(ring, 0.014, { seg: 28, radial: 6, closed: true }), green, W.arm(S));
  }
  const neck = [];
  for (let i = 0; i < 24; i++) neck.push(torso.L.at(i / 24, 1.184, 0.005));
  B.add(tubeGeo(neck, 0.015, { seg: 40, radial: 8, closed: true }), green, 'chest');
  bareArms(B, P, 0.3);
  B.add(tubeGeo(Array.from({ length: 12 }, (_, i) => V(-0.612, 1.125 + Math.cos(i / 12 * 6.283) * 0.043, Math.sin(i / 12 * 6.283) * 0.046)),
    0.014, { seg: 24, radial: 6, closed: true }), '#ffffff', W.arm('R'));
  B.add(decalGeo(makeProjector(torso.geo), 0, 0.95, 0.2, 0.2, 0.0045, 12), '#ffffff', W.torso, rects.logo);
  pelvis(B, 0.19, 0.133, blue);
  pants(B, [[0.43, 0.133, 0, 0.098, 0.108], [0.5, 0.118, 0, 0.1, 0.11], [0.6, 0.097, 0, 0.102, 0.118], [0.7, 0.083, 0, 0.101, 0.122]], blue);
  pants(B, [[0.24, 0.17, 0, 0.062, 0.068], [0.33, 0.152, 0, 0.068, 0.076], [0.4, 0.14, 0, 0.062, 0.07], [0.46, 0.128, 0, 0.074, 0.08]], P.skin);
  pants(B, [[0.108, 0.19, 0, 0.064, 0.07], [0.18, 0.18, 0, 0.072, 0.082], [0.27, 0.165, 0, 0.07, 0.078]], '#f4f4f4');
  shoes(B, { sole: '#f4f4f4', upper: '#1794e0', lace: '#ffffff', stripe: '#ffd312', toe: '#35aef2' });
}
function outfitOtto(B, P, rects) {
  const white = '#f3efe9';
  const torso = tshirt(B, white);
  puffSleeves(B, white, '#e6e0d8', '#d8d2ca');
  const proj = makeProjector(torso.geo);
  for (const x of [-0.062, 0.062]) for (let i = 0; i < 4; i++) {
    B.add(ellipsoidGeo(proj(x, 0.8 + i * 0.095, 0.006), 0.012, 0.012, 0.008, { nu: 8, nv: 6 }), '#2b2830', i > 2 ? 'chest' : 'spine');
  }
  B.add(tubeGeo([[-0.07, 1.165], [-0.02, 1.12], [0.04, 1.06], [0.07, 0.98], [0.075, 0.85], [0.075, 0.73]].map(([x, y]) => proj(x, y, 0.004)),
    0.0045, { seg: 30, radial: 5 }), '#c9c2b8', W.torso);
  const collar = [];
  for (let i = 0; i < 24; i++) collar.push(torso.L.at(i / 24, 1.19, 0.006));
  B.add(tubeGeo(collar, 0.022, { seg: 40, radial: 8, closed: true }), white, 'chest');
  B.add(decalGeo(proj, -0.105, 1.09, 0.062, 0.044, 0.006, 6), '#ffffff', 'chest', rects.logo);
  B.add(tubeGeo(Array.from({ length: 12 }, (_, i) => V(0.625, 1.125 + Math.cos(i / 12 * 6.283) * 0.052, Math.sin(i / 12 * 6.283) * 0.055)),
    0.009, { seg: 24, radial: 6, closed: true }), '#2a2a30', W.arm('L'));
  B.add(ellipsoidGeo(V(0.625, 1.125, 0.058), 0.026, 0.026, 0.012, { nu: 12, nv: 8 }), '#d9dde3', W.arm('L'));
  jeans(B, '#232229', 0.19);
  shoes(B, { sole: '#1d1b1e', upper: '#2a282d', lace: '#111013' });
}
function hairElgato(B, P) {
  // lateral raspada e topo cacheado
  headCap(B, [[0, 0.115], [1.1, 0.08], [1.6, 0.02], [2.3, -0.05], [Math.PI, -0.075]], 0.006, col(P.hair).multiplyScalar(1.5).getStyle(), 0.004);
  headCap(B, [[0, 0.135], [0.8, 0.155], [1.6, 0.18], [Math.PI, 0.12]], 0.02, P.hair, 0.035);
  const shades = hairShades(P.hair, 0.2);
  for (let i = 0; i < 40; i++) {
    const u = (i * 0.618) % 1, top = vForY(u, lineAt([[0, 0.15], [1.4, 0.18], [Math.PI, 0.1]], azFront(u)));
    const c = headPoint(u, lerp(top, 0.99, (i * 0.377) % 1), 0.045);
    B.add(ellipsoidGeo(c, 0.042, 0.038, 0.042, { nu: B.seg(10), nv: B.seg(8) }), shades[i % 3].getStyle(), 'head');
  }
}
function outfitElgato(B, P) {
  const black = '#1d1b20';
  const torso = tshirt(B, black);
  puffSleeves(B, black, '#141317', '#141317');
  const collar = [];
  for (let i = 0; i < 24; i++) collar.push(torso.L.at(i / 24, 1.195, 0.004));
  B.add(tubeGeo(collar, 0.033, { seg: 40, radial: 8, closed: true }), black, 'chest');
  const proj = makeProjector(torso.geo);
  B.add(tubeGeo([[-0.1, 1.15], [-0.06, 1.06], [0, 0.99], [0.06, 1.06], [0.1, 1.15]].map(([x, y]) => proj(x, y, 0.008)), 0.006, { seg: 30, radial: 5 }), '#d8ae4a', 'chest');
  // brinco com cruz na orelha
  const e = V(0.245, 1.34, 0.02);
  B.add(boxGeo(e, 0.012, 0.062, 0.012), '#e0b74e', 'head');
  B.add(boxGeo(V(e.x, e.y - 0.008, e.z), 0.012, 0.012, 0.038), '#e0b74e', 'head');
  jeans(B, '#2a2830');
  shoes(B, { sole: '#efeae4', upper: '#1d1b20', lace: '#efeae4' });
}
// uniforme tático preto com colete, bandeiras do Brasil e da Bahia e luvas brancas
function outfitPegue(B, P, rects) {
  const preto = '#1c1d24', colete = '#272831', fita = '#3b3d48';
  tshirt(B, preto);
  puffSleeves(B, preto, '#15161b', '#15161b');
  const gola = loft('y', [[1.15, 0, 0, 0.1, 0.088], [1.19, 0, 0, 0.088, 0.08], [1.225, 0, -0.004, 0.086, 0.08]]);
  B.add(loftGeo(gola, B.seg(24), B.seg(4)), '#15161b', 'chest');
  // colete: placa da frente e das costas, alças e bolsos
  const V1 = loft('y', [[0.74, 0, 0, 0.214, 0.155, 3], [0.8, 0, 0, 0.222, 0.168, 3.2], [0.95, 0, 0, 0.226, 0.172, 3.2], [1.05, 0, 0, 0.22, 0.166, 3], [1.1, 0, 0, 0.2, 0.15, 3]]);
  const vg = loftGeo(V1, B.seg(44), B.seg(14));
  B.add(vg, colete, W.torso);
  const proj = makeProjector(vg);
  for (const y of [0.775, 0.835]) { const r = []; for (let i = 0; i < 28; i++) r.push(V1.at(i / 28, y, 0.006)); B.add(tubeGeo(r, 0.013, { seg: 44, radial: 6, closed: true, flat: 0.5 }), fita, W.torso); }
  for (const s of [-1, 1]) {
    B.add(tubeGeo([V(s * 0.115, 1.06, 0.163), V(s * 0.128, 1.15, 0.128), V(s * 0.135, 1.187, 0.03), V(s * 0.13, 1.16, -0.1), V(s * 0.115, 1.06, -0.16)], 0.036, { seg: 26, radial: 8, flat: 0.45 }), fita, 'chest');
    B.add(boxGeo(V(s * 0.12, 1.1, 0.155), 0.05, 0.028, 0.02), '#0e0e12', 'chest');
    const c = proj(s * 0.105, 0.8, 0.02); // porta-carregadores
    B.add(boxGeo(c, 0.092, 0.105, 0.05, 0.01), '#1d1e25', 'spine'); B.add(boxGeo(c.clone().add(V(0, 0.036, 0.008)), 0.096, 0.036, 0.052, 0.01), fita, 'spine');
  }
  const rad = V(-0.13, 1.09, 0.15); // rádio no ombro
  B.add(boxGeo(rad.clone().add(V(-0.02, 0.0, 0.03)), 0.045, 0.07, 0.035), '#0f0f14', 'chest'); B.add(tubeGeo([V(-0.165, 1.12, 0.175), V(-0.168, 1.19, 0.168)], 0.006, { seg: 6, radial: 5 }), '#0f0f14', 'chest');
  B.add(decalGeo(proj, 0, 0.925, 0.25, 0.1, 0.0055, 14), '#ffffff', W.torso, rects.logo);
  B.add(decalGeo(proj, 0.077, 1.03, 0.078, 0.054, 0.0075, 7), '#ffffff', 'chest', rects.bahia);
  B.add(decalGeo(proj, -0.077, 1.03, 0.07, 0.05, 0.0075, 7), '#ffffff', 'chest', rects.brasil);
  // luvas brancas por cima da mão
  for (const s of [-1, 1]) B.add(tubeGeo(Array.from({ length: 12 }, (_, i) => V(s * 0.628, 1.125 + Math.cos(i / 12 * 6.283) * 0.047, Math.sin(i / 12 * 6.283) * 0.05)), 0.016, { seg: 24, radial: 6, closed: true }), '#f4f4f1', W.arm(s < 0 ? 'R' : 'L'));
  jeans(B, '#1a1b21', 0.192);
  // cinto, coldre e joelheiras
  const cin = loft('y', [[0.69, 0, 0, 0.206, 0.147, 2.8], [0.735, 0, 0, 0.206, 0.147, 2.8]]);
  B.add(loftGeo(cin, B.seg(36), 3), '#0d0d11', 'hips'); B.add(boxGeo(V(0, 0.712, 0.15), 0.06, 0.05, 0.02), '#8e95a1', 'hips');
  B.add(boxGeo(V(-0.215, 0.6, 0.0), 0.05, 0.15, 0.09), '#0f0f14', 'thighR');
  for (const s of [-1, 1]) B.add(ellipsoidGeo(V(s * 0.148, 0.385, 0.075), 0.062, 0.07, 0.036, { nu: 14, nv: 10, n: 3 }), '#0f0f14', s < 0 ? 'shinR' : 'shinL');
  shoes(B, { sole: '#0c0c10', upper: '#17181d', lace: '#2c2e37' });
}
function hairPegue(B, P) {
  // degradê: lateral bem baixa e topo curtinho
  headCap(B, [[0, 0.125], [0.9, 0.11], [1.35, 0.03], [2.0, -0.05], [Math.PI, -0.08]], 0.004, col(P.hair).lerp(col(P.skin), 0.3).getStyle(), 0.003);
  headCap(B, [[0, 0.142], [0.9, 0.15], [1.6, 0.135], [2.4, 0.1], [Math.PI, 0.07]], 0.013, P.hair, 0.012);
}
function cavanhaque(B, proj, cor) {
  const L = (pts, r) => B.add(tubeGeo(pts.map(([x, y]) => proj(x, y, 0.004)), r, { seg: 18, radial: 6, flat: 0.8 }), cor, 'head');
  L([[-0.052, 1.327], [-0.028, 1.341], [0, 1.338], [0.028, 1.341], [0.052, 1.327]], (v) => 0.004 + 0.0058 * Math.sin(v * Math.PI));
  for (const s of [-1, 1]) L([[s * 0.053, 1.326], [s * 0.056, 1.305], [s * 0.044, 1.283]], 0.0055);
  L([[-0.042, 1.281], [-0.02, 1.27], [0, 1.267], [0.02, 1.27], [0.042, 1.281]], (v) => 0.006 + 0.01 * Math.sin(v * Math.PI));
}
function outfitSapazana(B, P) {
  const shirt = '#a9542a', green = '#4c8a46';
  tshirt(B, shirt);
  shortSleeves(B, shirt);
  bareArms(B, P, 0.3);
  pelvis(B, 0.19, 0.133, green);
  pants(B, [[0.41, 0.135, 0, 0.098, 0.108], [0.5, 0.118, 0, 0.1, 0.11], [0.6, 0.097, 0, 0.102, 0.118], [0.7, 0.083, 0, 0.101, 0.122]], green);
  pants(B, [[0.108, 0.19, 0, 0.05, 0.055], [0.18, 0.18, 0, 0.058, 0.068], [0.27, 0.165, 0, 0.056, 0.063], [0.34, 0.152, 0, 0.062, 0.07], [0.43, 0.14, 0, 0.064, 0.072]], P.skin);
  shoes(B, { sole: '#2f5fb0', upper: '#3f7ad0', lace: '#3f7ad0' });
}
function hairSapazana(B, P) {
  headCap(B, [[0, 0.115], [1.1, 0.075], [1.6, 0.02], [2.3, -0.05], [Math.PI, -0.075]], 0.008, P.hair, 0.008);
}
// ------------------------------------------------------------------ Temporada 1 · Ano Novo
const estrela5 = (cx, cy, R, r = R * 0.45, n = 5, g = 0) => Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2 + g, q = i % 2 ? r : R; return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; });
function outfitLia(B, P, proj) {
  const branco = '#fffaf0', ouro = '#f2bd3c', sombra = '#efe3cf';
  // corpo do vestido, sem manga, com alças
  const L = loft('y', [[0.69, 0, 0, 0.19, 0.132, 2.5], [0.76, 0, 0, 0.172, 0.12, 2.4], [0.86, 0, 0, 0.176, 0.122, 2.4], [0.97, 0, 0.004, 0.197, 0.142, 2.4], [1.04, 0, 0.004, 0.2, 0.14, 2.4], [1.075, 0, 0, 0.192, 0.128, 2.4]]);
  const g = loftGeo(L, B.seg(40), B.seg(20)); B.add(g, branco, W.torso);
  const pele = loft('y', [[1.03, 0, 0, 0.185, 0.122, 2.4], [1.1, 0, 0, 0.178, 0.112, 2.3], [1.15, 0, 0, 0.142, 0.096, 2.2], [1.19, 0, 0, 0.078, 0.072, 2]]); B.add(loftGeo(pele, B.seg(32), B.seg(10)), P.skin, 'chest');
  for (const s of [-1, 1]) { // ombro e alça
    const S = s < 0 ? 'R' : 'L';
    B.add(ellipsoidGeo(V(s * 0.185, 1.112, 0), 0.075, 0.064, 0.07, { nu: 18, nv: 12 }), P.skin, W.arm(S));
    const br = loft('x', [[0.17, 1.115, 0, 0.056, 0.06], [0.28, 1.122, 0, 0.055, 0.056], [0.37, 1.125, 0, 0.05, 0.051], [0.44, 1.123, 0, 0.045, 0.046], [0.5, 1.124, 0, 0.047, 0.048], [0.6, 1.125, 0, 0.037, 0.041], [0.652, 1.125, 0, 0.033, 0.039]], { sign: s }); B.add(loftGeo(br, B.seg(20), B.seg(18)), P.skin, W.arm(S));
    B.add(tubeGeo([V(s * 0.1, 1.05, 0.137), V(s * 0.112, 1.13, 0.1), V(s * 0.115, 1.165, 0.0), V(s * 0.112, 1.13, -0.095), V(s * 0.1, 1.05, -0.132)], 0.013, { seg: 20, radial: 6, flat: 0.6 }), branco, 'chest');
    for (const x of [0.6, 0.622]) B.add(tubeGeo(Array.from({ length: 10 }, (_, i) => V(s * x, 1.125 + Math.cos(i / 10 * 6.283) * 0.043, Math.sin(i / 10 * 6.283) * 0.046)), 0.0065, { seg: 20, radial: 6, closed: true }), ouro, 'fore' + S);
    B.add(ellipsoidGeo(V(s * 0.246, 1.312, 0.012), 0.012, 0.022, 0.012, { nu: 8, nv: 6 }), ouro, 'head'); B.add(ellipsoidGeo(V(s * 0.247, 1.282, 0.012), 0.017, 0.017, 0.008, { nu: 10, nv: 6 }), ouro, 'head');
  }
  // saia rodada: acompanha um pouco as coxas
  const saiaW = (p) => { const t = smooth(0.7 - p.y, 0, 0.3) * 0.62, S = smooth(p.x, -0.09, 0.09); return [['hips', 1 - t], ['thighL', t * S], ['thighR', t * (1 - S)]]; };
  const saia = (dy, k) => loft('y', [[0.7 + dy, 0, 0, 0.19 * k, 0.134 * k, 2.4], [0.63 + dy, 0, 0, 0.225 * k, 0.17 * k, 2.2], [0.53 + dy, 0, 0, 0.272 * k, 0.216 * k, 2.1], [0.445 + dy, 0, 0, 0.312 * k, 0.255 * k, 2]], { wrinkle: (u, t) => 1 + 0.045 * Math.sin(u * Math.PI * 2 * 11) * smooth(0.66 - (0.7 - t * 0.255), -0.05, 0.2) });
  const s1 = saia(0, 1), s2 = saia(0.055, 0.97); B.add(loftGeo(s1, B.seg(66), B.seg(12)), sombra, saiaW); B.add(loftGeo(s2, B.seg(66), B.seg(10), { off: 0.012 }), branco, saiaW);
  for (const [l, y] of [[s1, 0.45], [s2, 0.505]]) { const r = []; for (let i = 0; i < 44; i++) r.push(l.at(i / 44, y, 0.004)); B.add(tubeGeo(r, 0.0085, { seg: 88, radial: 5, closed: true }), ouro, saiaW); }
  const cinto = []; for (let i = 0; i < 24; i++) cinto.push(L.at(i / 24, 0.735, 0.006)); B.add(tubeGeo(cinto, 0.02, { seg: 44, radial: 7, closed: true, flat: 0.5 }), ouro, W.torso);
  const pt = makeProjector(g); B.add(shapeGeo(estrela5(0, 0.735, 0.04), pt, 0.034, 0.01), '#fff2b8', W.torso);
  if (B.q > 0.6) for (let i = 0; i < 26; i++) { const y = 0.79 + ((i * 0.618) % 1) * 0.24, a = i * 2.4, p = L.at((a / 6.283) % 1, y, 0.002); B.add(ellipsoidGeo(p, 0.0065, 0.0065, 0.0065, { nu: 6, nv: 4 }), ouro, W.torso); }
  B.add(tubeGeo([[-0.075, 1.17], [-0.045, 1.1], [0, 1.07], [0.045, 1.1], [0.075, 1.17]].map(([x, y]) => V(x, y, 0.1 + (1.17 - y) * 0.34)), 0.0055, { seg: 22, radial: 5 }), ouro, 'chest'); B.add(ellipsoidGeo(V(0, 1.056, 0.143), 0.015, 0.018, 0.009, { nu: 10, nv: 8 }), '#37d6ff', 'chest');
  // pernas e tênis
  pelvis(B, 0.17, 0.12, branco);
  pants(B, [[0.105, 0.19, 0, 0.047, 0.052], [0.18, 0.18, 0, 0.055, 0.064], [0.27, 0.165, 0, 0.055, 0.062], [0.36, 0.15, 0, 0.06, 0.068], [0.47, 0.13, 0, 0.074, 0.084], [0.62, 0.095, 0, 0.085, 0.1]], P.skin);
  shoes(B, { sole: '#f2bd3c', upper: '#fffaf0', lace: '#f2bd3c' });
  // boca e cílios
  B.add(tubeGeo([[-0.04, 1.317], [-0.014, 1.327], [0, 1.3245], [0.014, 1.327], [0.04, 1.319]].map(([x, y]) => proj(x, y, 0.005)), (v) => 0.0045 + 0.0045 * Math.sin(v * Math.PI), { seg: 16, radial: 6 }), '#c43a55', 'head'); B.add(tubeGeo([[-0.032, 1.313], [0, 1.306], [0.034, 1.314]].map(([x, y]) => proj(x, y, 0.004)), (v) => 0.003 + 0.0055 * Math.sin(v * Math.PI), { seg: 12, radial: 6 }), '#d64a66', 'head');
  for (const s of [-1, 1]) for (const [x, y, dx, dy] of [[0.166, 1.42, 0.02, 0.012], [0.16, 1.438, 0.017, 0.02]]) B.add(tubeGeo([proj(s * x, y, 0.01), proj(s * (x + dx * 0.6), y + dy * 0.5, 0.018), proj(s * (x + dx), y + dy, 0.024)], (t) => 0.0045 * (1 - t) + 0.001, { seg: 5, radial: 5 }), '#1c100d', 'head');
}
function hairLia(B, P) {
  headCap(B, [[0, 0.125], [0.8, 0.12], [1.25, 0.05], [1.7, -0.08], [2.3, -0.16], [Math.PI, -0.18]], 0.018, P.hair, 0.026);
  const solto = (p) => { const t = smooth(1.27 - p.y, 0, 0.2) * 0.75; return [['head', 1 - t], ['chest', t]]; }, claro = col('#8a5526'), base = hairShades(P.hair, 0.35), n = B.q < 0.6 ? 15 : 26;
  for (let i = 0; i < n; i++) { // mechas compridas e onduladas, do lado e atrás
    const a = lerp(-2.42, 2.42, i / (n - 1)), s = Math.sin(Math.PI + a), c = Math.cos(Math.PI + a), f = 1 + 0.05 * Math.sin(i * 5.1), cor = base[i % 3].clone(), fim = 1.0 + 0.06 * Math.sin(i * 2.3) + 0.09 * Math.abs(a) / 2.4;
    const pts = []; for (let k = 0; k <= 6; k++) { const t = k / 6, y = lerp(1.6, fim, t), r = k === 0 ? 0.17 : lerp(0.246, 0.205, t) * f, w = Math.sin(t * 9 + i * 1.3) * 0.016 * t; pts.push(V(s * r + c * w, y, c * (r * 0.94) - s * w - 0.004)); }
    B.add(tubeGeo(pts, (t) => 0.038 * Math.sin(Math.PI * (0.2 + 0.74 * t)) + 0.004, { seg: 14, radial: 7, caps: false, flat: 0.62 }), (p) => cor.clone().lerp(claro, smooth(1.3 - p.y, 0, 0.32) * 0.75), solto);
  }
  for (const s of [-1, 1]) B.add(tubeGeo([V(0, 1.695, 0.1), V(s * 0.1, 1.66, 0.185), V(s * 0.19, 1.57, 0.17), V(s * 0.236, 1.46, 0.1), V(s * 0.244, 1.36, 0.06)], (t) => 0.034 * Math.sin(Math.PI * (0.22 + 0.7 * t)) + 0.004, { seg: 14, radial: 7, flat: 0.6 }), base[1].getStyle(), 'head');
  // coroa de flores brancas
  for (let i = 0; i < 13; i++) {
    const a = lerp(-1.75, 1.75, i / 12), p = V(Math.sin(a) * 0.247, 1.6 + 0.035 * Math.cos(a), Math.cos(a) * 0.226), R = i % 2 ? 0.024 : 0.032, u = V(Math.cos(a), 0, -Math.sin(a)), o = V(Math.sin(a), 0.35, Math.cos(a)).normalize();
    for (let k = 0; k < 5; k++) { const h = (k / 5) * 6.283 + i; B.add(ellipsoidGeo(p.clone().addScaledVector(u, Math.cos(h) * R * 0.72).add(V(0, Math.sin(h) * R * 0.72, 0)).addScaledVector(o, 0.012), R * 0.52, R * 0.52, R * 0.42, { nu: 8, nv: 6 }), i % 3 === 1 ? '#ffe9f1' : '#ffffff', 'head'); }
    B.add(ellipsoidGeo(p.clone().addScaledVector(o, 0.024), R * 0.36, R * 0.36, R * 0.36, { nu: 8, nv: 6 }), '#ffc93c', 'head');
    if (i % 2) B.add(ellipsoidGeo(p.clone().addScaledVector(u, 0.03).add(V(0, -0.018, 0)), 0.02, 0.009, 0.01, { nu: 8, nv: 5 }), '#4c9a4a', 'head');
  }
}
function outfitRojao(B, P, proj) {
  const camisa = '#fffdf6', ouro = '#f2bd3c';
  const t = tshirt(B, camisa); shortSleeves(B, camisa); bareArms(B, P, 0.3);
  const pt = makeProjector(t.geo);
  // camisa aberta no peito, gola e corrente
  B.add(shapeGeo([[-0.062, 1.172], [0, 0.985], [0.062, 1.172], [0.03, 1.185], [-0.03, 1.185]], pt, 0.0045, -0.004), P.skin, 'chest');
  for (const s of [-1, 1]) B.add(shapeGeo([[s * 0.052, 1.185], [s * 0.118, 1.16], [s * 0.09, 1.085], [s * 0.028, 1.07]], pt, 0.017, 0.002), '#efe6d3', 'chest');
  B.add(tubeGeo([[-0.06, 1.165], [-0.032, 1.085], [0, 1.05], [0.032, 1.085], [0.06, 1.165]].map(([x, y]) => pt(x, y, 0.014)), 0.0085, { seg: 26, radial: 6 }), ouro, 'chest'); B.add(shapeGeo(estrela5(0, 1.035, 0.024), pt, 0.024, 0.006), ouro, 'chest');
  for (const y of [0.94, 0.87, 0.8]) B.add(ellipsoidGeo(pt(0, y, 0.004), 0.009, 0.009, 0.005, { nu: 8, nv: 6 }), ouro, W.torso);
  // estampa: estouros coloridos
  [['#ff3d73', -0.115, 0.9, 0.05], ['#37a9ff', 0.12, 0.83, 0.042], ['#f2bd3c', 0.125, 0.99, 0.036], ['#7a4bff', -0.12, 0.78, 0.036]].forEach(([c, x, y, r]) => { for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; B.add(tubeGeo([pt(x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.35, 0.003), pt(x + Math.cos(a) * r, y + Math.sin(a) * r, 0.003)], 0.0042, { seg: 3, radial: 5 }), c, W.torso); } });
  // três rojões nas costas
  [['#ff3d73', -0.085, 0.24], ['#ffd23f', 0, 0], ['#37a9ff', 0.085, -0.24]].forEach(([c, x, inc]) => {
    const dir = V(Math.sin(-inc) * 0.9, 1, -0.05).normalize(), at = (h) => V(x, 0.86, -0.185).addScaledVector(dir, h);
    B.add(tubeGeo([at(-0.2), at(0.02)], 0.0065, { seg: 3, radial: 6 }), '#b98a54', 'chest');
    for (let k = 0; k < 6; k++) B.add(tubeGeo([at(k * 0.055), at(k * 0.055 + 0.056)], 0.04, { seg: 3, radial: 14, caps: k === 0 || k === 5 }), k % 2 ? '#fffdf6' : c, 'chest');
    B.add(tubeGeo([at(0.33), at(0.36), at(0.45)], (v) => 0.052 * (1 - v) + 0.002, { seg: 6, radial: 14 }), c, 'chest');
  });
  for (const y of [0.92, 1.05]) B.add(tubeGeo([V(-0.15, y, -0.14), V(-0.1, y, -0.225), V(0, y, -0.238), V(0.1, y, -0.225), V(0.15, y, -0.14)], 0.013, { seg: 20, radial: 6, flat: 0.6 }), '#3a2352', 'chest');
  for (const s of [-1, 1]) B.add(tubeGeo([V(s * 0.1, 0.8, 0.14), V(s * 0.135, 1.0, 0.147), V(s * 0.14, 1.15, 0.08), V(s * 0.14, 1.165, -0.03), V(s * 0.12, 1.05, -0.17)], 0.018, { seg: 24, radial: 7, flat: 0.45 }), '#3a2352', 'chest');
  // bermuda branca com faixa dourada e chinelo
  pelvis(B, 0.19, 0.133, '#f3ead6');
  const calca = pants(B, [[0.37, 0.142, 0, 0.099, 0.108], [0.5, 0.118, 0, 0.1, 0.11], [0.6, 0.097, 0, 0.102, 0.118], [0.7, 0.083, 0, 0.101, 0.122]], '#f3ead6');
  for (const S of ['L', 'R']) { const r = []; for (let i = 0; i < 22; i++) r.push(calca[S].at(i / 22, 0.385, 0.003)); B.add(tubeGeo(r, 0.009, { seg: 40, radial: 5, closed: true }), ouro, W.leg(S)); }
  pants(B, [[0.108, 0.19, 0, 0.05, 0.055], [0.18, 0.18, 0, 0.058, 0.068], [0.27, 0.165, 0, 0.056, 0.063], [0.34, 0.152, 0, 0.062, 0.07], [0.41, 0.142, 0, 0.066, 0.074]], P.skin);
  shoes(B, { sole: '#7a4bff', upper: '#fffdf6', lace: '#f2bd3c' });
  cavanhaque(B, proj, '#1a1210');
  // óculos 2027
  const T = (l, c = '#ffc93c') => B.add(tubeGeo(l.map(([x, y]) => proj(x, y, 0.03)), 0.0115, { seg: 16, radial: 7 }), c, 'head'), y0 = 1.352, h = 0.115, D2 = (x) => T([[x - 0.036, y0 + h * 0.72], [x - 0.02, y0 + h * 0.98], [x + 0.02, y0 + h * 0.98], [x + 0.036, y0 + h * 0.7], [x + 0.012, y0 + h * 0.38], [x - 0.036, y0], [x + 0.038, y0]], '#ff3d73');
  D2(-0.158); D2(0.05); T([[-0.055 + 0.036, y0 + h / 2], [-0.055 + 0.026, y0 + h * 0.95], [-0.055 - 0.026, y0 + h * 0.95], [-0.055 - 0.037, y0 + h / 2], [-0.055 - 0.026, y0 + 0.004], [-0.055 + 0.026, y0 + 0.004], [-0.055 + 0.036, y0 + h / 2]]); T([[0.118, y0 + h * 0.98], [0.19, y0 + h * 0.98], [0.165, y0 + h * 0.5], [0.142, y0]]);
  for (const s of [-1, 1]) B.add(tubeGeo([proj(s * 0.19, 1.45, 0.024), V(s * 0.25, 1.43, 0.07), V(s * 0.247, 1.41, -0.03)], 0.008, { seg: 10, radial: 6 }), '#ffc93c', 'head');
}
function hairRojao(B, P) {
  headCap(B, [[0, 0.115], [0.9, 0.1], [1.35, 0.0], [2.0, -0.09], [Math.PI, -0.1]], 0.012, P.hair, 0.01);
  // cartola branca com fita e estrela
  const aba = loft('y', [[1.6, 0, -0.012, 0.335, 0.318], [1.614, 0, -0.012, 0.342, 0.325], [1.628, 0, -0.012, 0.332, 0.315]]), copa = loft('y', [[1.6, 0, -0.012, 0.23, 0.216], [1.74, 0, -0.012, 0.224, 0.211], [1.87, 0, -0.012, 0.246, 0.232], [1.885, 0, -0.012, 0.24, 0.226]]), fita = loft('y', [[1.628, 0, -0.012, 0.237, 0.223], [1.7, 0, -0.012, 0.234, 0.22]]);
  B.add(loftGeo(aba, B.seg(40), 5), '#fffdf6', 'head'); B.add(capGeo(aba, 1.6, V(0, -1, 0)), '#e6dcc8', 'head'); B.add(capGeo(aba, 1.627, V(0, 1, 0)), '#fffdf6', 'head');
  const cg = loftGeo(copa, B.seg(40), B.seg(10)); B.add(cg, '#fffdf6', 'head'); B.add(capGeo(copa, 1.884, V(0, 1, 0)), '#efe6d3', 'head'); B.add(loftGeo(fita, B.seg(40), 3), '#7a4bff', 'head');
  const pc = makeProjector(cg); B.add(shapeGeo(estrela5(0, 1.69, 0.052), pc, 0.024, 0.004), '#ffc93c', 'head');
  for (let i = 0; i < 9; i++) { const a = i * 2.4; B.add(ellipsoidGeo(V(Math.sin(a) * 0.236, 1.76 + (i % 4) * 0.026, -0.012 + Math.cos(a) * 0.222), 0.009, 0.009, 0.009, { nu: 6, nv: 5 }), ['#ff3d73', '#37a9ff', '#ffc93c'][i % 3], 'head'); }
}
function outfitTomate(B, P) {
  const black = '#17161b';
  tshirt(B, black);
  puffSleeves(B, black, '#0f0e12', '#0f0e12');
  jeans(B, '#131217', 0.19);
  shoes(B, { sole: '#111014', upper: '#1b1a20', lace: '#2a2930' });
  // capuz preto por trás da máscara (a máscara é um recorte de papel, presa por elástico)
  B.add(ellipsoidGeo(V(0, 1.45, -0.01), 0.245, 0.262, 0.245, { nu: B.seg(32), nv: B.seg(24), n: 2.1 }), black, 'head');
  B.add(ellipsoidGeo(V(0, 1.235, 0), 0.13, 0.075, 0.12, { nu: B.seg(20), nv: B.seg(10) }), '#121116', 'head');
  B.add(tubeGeo([V(-0.25, 1.46, 0.235), V(-0.262, 1.47, 0.05), V(-0.17, 1.475, -0.2), V(0, 1.475, -0.262), V(0.17, 1.475, -0.2), V(0.262, 1.47, 0.05), V(0.25, 1.46, 0.235)], 0.008, { seg: 30, radial: 5 }), '#e9e4da', 'head');
}
// máscara plana: tomate pintado em papel, recortado com borda branca
let tomatoMask = null;
function makeTomatoMask() {
  if (!tomatoMask) {
    const S = 256, cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const g = cv.getContext('2d', { willReadFrequently: true });
    const body = (k) => { g.beginPath(); g.ellipse(128, 146, 112 + k, 92 + k, 0, 0, 7); };
    const leaf = () => {
      g.beginPath();
      const pts = [[128, 62], [92, 44], [66, 84], [102, 78], [112, 104], [128, 80], [150, 108], [156, 78], [194, 82], [164, 46]];
      g.moveTo(...pts[0]);
      for (let i = 1; i <= pts.length; i++) { const p = pts[i % pts.length], q = pts[i - 1]; g.quadraticCurveTo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 4, p[0], p[1]); }
      g.closePath();
    };
    // borda do recorte
    g.fillStyle = g.strokeStyle = '#fbf8f1'; g.lineJoin = g.lineCap = 'round';
    body(8); g.fill(); g.lineWidth = 16; leaf(); g.stroke(); g.fill();
    g.lineWidth = 30; g.beginPath(); g.moveTo(128, 60); g.lineTo(136, 22); g.stroke();
    // tomate
    const r = g.createRadialGradient(92, 104, 10, 128, 146, 124);
    r.addColorStop(0, '#ff8a6a'); r.addColorStop(0.35, '#ee4a35'); r.addColorStop(0.8, '#d42c25'); r.addColorStop(1, '#a81c1d');
    g.fillStyle = r; body(0); g.fill();
    g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.ellipse(64, 104, 22, 11, -0.7, 0, 7); g.fill();
    g.strokeStyle = '#2f7a2a'; g.lineWidth = 15; g.beginPath(); g.moveTo(128, 62); g.quadraticCurveTo(127, 40, 136, 24); g.stroke();
    g.fillStyle = '#4aa53a'; leaf(); g.fill(); g.strokeStyle = '#2f7a2a'; g.lineWidth = 3; g.stroke();
    // cara de deboche
    g.strokeStyle = g.fillStyle = '#1c0d0a';
    const line = (w, ...p) => { g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[2], p[3], p[4], p[5]); g.stroke(); };
    line(8, 62, 128, 84, 112, 112, 128); line(8, 146, 124, 176, 102, 198, 116);
    for (const [x, y] of [[88, 147], [172, 145]]) {
      g.fillStyle = '#fff4ea'; g.beginPath(); g.ellipse(x, y, 20, 8.5, 0, 0, 7); g.fill();
      g.fillStyle = '#1c0d0a'; g.beginPath(); g.arc(x + 3, y, 7.5, 0, 7); g.fill();
      line(5, x - 21, y - 1, x, y - 13, x + 21, y - 2); line(2.5, x - 15, y + 9, x, y + 14, x + 15, y + 8);
    }
    line(6, 92, 196, 138, 206, 180, 180); line(4, 180, 180, 187, 176, 188, 168); line(3, 204, 172, 212, 186, 204, 202);
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace;
    tomatoMask = {
      geo: new THREE.PlaneGeometry(0.68, 0.68),
      front: new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.14 }),
      back: new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, color: '#000000', emissive: '#8d877b' }),
    };
  }
  const g = new THREE.Group(), T = tomatoMask;
  // três folhas coladas dão a espessura do papelão
  g.add(new THREE.Mesh(T.geo, T.front));
  for (const z of [-0.004, -0.008]) { const m = new THREE.Mesh(T.geo, T.back); m.position.z = z; g.add(m); }
  const m = new THREE.Mesh(T.geo, T.back);
  m.position.z = -0.011; m.rotation.y = Math.PI; m.scale.x = -1;
  T.back.side = THREE.DoubleSide;
  g.add(m);
  g.position.set(0, 0.215, 0.262);
  return g;
}
function drawFlag(g, x, y, w, h) {
  g.fillStyle = '#149a45'; g.fillRect(x, y, w, h);
  g.fillStyle = '#ffd312';
  g.beginPath(); g.moveTo(x + w / 2, y + h * 0.1); g.lineTo(x + w * 0.92, y + h / 2); g.lineTo(x + w / 2, y + h * 0.9); g.lineTo(x + w * 0.08, y + h / 2); g.fill();
  g.fillStyle = '#17377e'; g.beginPath(); g.arc(x + w / 2, y + h / 2, h * 0.22, 0, 7); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = h * 0.045; g.beginPath(); g.arc(x + w / 2, y + h * 0.78, h * 0.34, -2.15, -1.0); g.stroke();
}
function drawGhostPrint(g, x, y, s) {
  g.fillStyle = '#9be0f2'; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.44, 0, 7); g.fill();
  g.fillStyle = '#4cae63'; g.beginPath(); g.ellipse(x + s / 2, y + s * 0.82, s * 0.36, s * 0.13, 0, 0, 7); g.fill();
  g.fillStyle = '#ffffff'; g.strokeStyle = '#2a2440'; g.lineWidth = s * 0.022;
  g.beginPath();
  g.moveTo(x + s * 0.3, y + s * 0.74);
  g.lineTo(x + s * 0.3, y + s * 0.42);
  g.arc(x + s / 2, y + s * 0.42, s * 0.2, Math.PI, 0);
  g.lineTo(x + s * 0.7, y + s * 0.74);
  for (let i = 0; i < 4; i++) g.quadraticCurveTo(x + s * (0.65 - i * 0.1), y + s * (i % 2 ? 0.8 : 0.66), x + s * (0.6 - i * 0.1), y + s * 0.74);
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#2a2440';
  for (const k of [-1, 1]) { g.beginPath(); g.ellipse(x + s * (0.5 + k * 0.075), y + s * 0.42, s * 0.032, s * 0.052, 0, 0, 7); g.fill(); }
  g.beginPath(); g.ellipse(x + s / 2, y + s * 0.54, s * 0.038, s * 0.03, 0, 0, 7); g.fill();
  g.fillStyle = '#ff9bb5';
  for (const k of [-1, 1]) { g.beginPath(); g.arc(x + s * (0.5 + k * 0.135), y + s * 0.5, s * 0.026, 0, 7); g.fill(); }
}

// ------------------------------------------------------------------ atlas de decalques
function makeAtlas(id, P, images) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = ATLAS;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff';
  g.fillRect(0, 0, ATLAS, ATLAS);
  const rect = (x, y, w, h) => [x / ATLAS, 1 - (y + h) / ATLAS, w / ATLAS, h / ATLAS];
  const tinted = (img, x, y, w, h, color) => {
    const t = document.createElement('canvas');
    t.width = w; t.height = h;
    const c = t.getContext('2d', { willReadFrequently: true });
    c.drawImage(img, 0, 0, w, h);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = color;
    c.fillRect(0, 0, w, h);
    g.drawImage(t, x, y);
  };
  const bg = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x - 24, y - 24, w + 48, h + 48); };
  const rects = {};
  if (id === 'break') {
    bg(40, 40, 110, 186, '#2c2930');
    tinted(images.crown, 40, 40, 110, 186, '#77747d');
    rects.logo = rect(40, 40, 110, 186);
    bg(200, 40, 130, 220, '#29262c');
    tinted(images.crown, 210, 57, 110, 186, '#5d5a62');
    rects.logoLeg = rect(200, 40, 130, 220);
  } else if (id === 'enaldinho') {
    bg(40, 40, 256, 248, '#ee1a22');
    tinted(images.ed, 40, 40, 256, 248, '#160f10');
    rects.logo = rect(40, 40, 256, 248);
  } else if (id === 'yuri22') {
    bg(40, 40, 141, 126, '#2842c8');
    tinted(images.badge, 40, 40, 141, 126, '#f2f0f3');
    rects.badge = rect(40, 40, 141, 126);
    const skin = col(P.skin).multiplyScalar(0.84).getStyle();
    bg(220, 40, 204, 124, skin);
    tinted(images.tattoo, 220, 40, 204, 124, 'rgba(46,38,44,0.95)');
    rects.tattoo = rect(220, 40, 204, 124);
  } else if (id === 'oliver') {
    bg(40, 40, 200, 80, '#5a32b8');
    g.fillStyle = '#17141c';
    g.beginPath(); g.roundRect(44, 44, 192, 72, 12); g.fill();
    g.fillStyle = '#f4f2f6';
    g.font = 'bold 50px Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Oliver', 140, 83);
    rects.name = rect(40, 40, 200, 80);
  } else if (id === 'juliano') {
    drawGhostPrint(g, 40, 40, 220);
    rects.logo = rect(40, 40, 220, 220);
    bg(280, 40, 204, 124, col(P.skin).multiplyScalar(0.9).getStyle());
    tinted(images.tattoo, 280, 40, 204, 124, 'rgba(46,38,44,0.95)');
    rects.tattoo = rect(280, 40, 204, 124);
  } else if (id === 'principe') {
    bg(40, 40, 200, 200, '#ffd312');
    g.fillStyle = '#128a3e';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 34px Arial, sans-serif'; g.fillText('BRASIL', 140, 62);
    g.font = 'bold 170px Arial, sans-serif'; g.fillText('10', 140, 158);
    rects.logo = rect(40, 40, 200, 200);
  } else if (id === 'otto') {
    drawFlag(g, 40, 40, 140, 100);
    rects.logo = rect(40, 40, 140, 100);
  } else if (id === 'pegueogato') {
    bg(40, 40, 250, 100, '#272831');
    g.fillStyle = '#f2f2ee'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 47px Arial, sans-serif'; g.fillText('PEGUE', 165, 66);
    g.font = 'bold 41px Arial, sans-serif'; g.fillText('O GATO', 165, 112);
    rects.logo = rect(40, 40, 250, 100);
    drawFlag(g, 340, 40, 140, 100); rects.brasil = rect(340, 40, 140, 100);
    // Bahia: quatro faixas e o triângulo no canto
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#d3202c' : '#f7f7f5'; g.fillRect(40, 200 + i * 27, 156, 27); }
    g.fillStyle = '#1f4da0'; g.fillRect(40, 200, 58, 54); g.fillStyle = '#f7f7f5'; g.beginPath(); g.moveTo(69, 208); g.lineTo(91, 246); g.lineTo(47, 246); g.fill();
    g.strokeStyle = '#e9e9e4'; g.lineWidth = 4; g.strokeRect(42, 202, 152, 104);
    rects.bahia = rect(40, 200, 156, 108);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return { tex, rects };
}

function vinylMaterial(opts) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.66, metalness: 0, ...opts });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.6);
        totalEmissiveRadiance += diffuseColor.rgb * (0.055 + rim * 0.34);
      }`);
  };
  return m;
}

const cache = new Map();
const atlasCache = new Map();
const matCache = new Map();
export function buildSkin(id, images, q = 1) {
  const key = id + '|' + q;
  if (cache.has(key)) return cache.get(key);
  if (id === 'choraxx') {
    const geo = heartGeometry(q);
    geo.boundingSphere = new THREE.Sphere(V(0, 0.95, 0), 1.35);
    geo.boundingBox = new THREE.Box3(V(-0.95, 0, -0.5), V(0.95, 1.9, 0.5));
    const out = { geo, material: heartMaterial(vinylMaterial), lensGeo: null };
    cache.set(key, out);
    return out;
  }
  const P = PALETTE[id];
  QF = q;
  const B = new Builder(q);
  const atlas = atlasCache.get(id) || makeAtlas(id, P, images);
  atlasCache.set(id, atlas);
  const face = id === 'tomate' ? null : buildFace(B, P);
  hands(B, id === 'pegueogato' ? { ...P, skin: '#f1f1ec' } : P); // luvas
  if (id === 'break') { outfitBreak(B, P, atlas.rects); hairBreak(B, P); }
  else if (id === 'yuri22') { outfitYuri(B, P, atlas.rects, face); hairYuri(B, P); }
  else if (id === 'oliver') { outfitOliver(B, P, atlas.rects, face); }
  else if (id === 'juliano') { outfitJuliano(B, P, atlas.rects); beard(B, P, face.proj, '#2a1f1d', 0.008); hairJuliano(B, P); }
  else if (id === 'principe') { outfitPrincipe(B, P, atlas.rects); hairPrincipe(B, P); }
  else if (id === 'elgato') { outfitElgato(B, P); beard(B, P, face.proj, '#3a2219', 0.003); hairElgato(B, P); }
  else if (id === 'pegueogato') { outfitPegue(B, P, atlas.rects); cavanhaque(B, face.proj, '#1b110e'); hairPegue(B, P); }
  else if (id === 'sapazana') { outfitSapazana(B, P); hairSapazana(B, P); }
  else if (id === 'tomate') outfitTomate(B, P);
  else if (id === 'lia') { outfitLia(B, P, face.proj); hairLia(B, P); }
  else if (id === 'rojao') { outfitRojao(B, P, face.proj); hairRojao(B, P); }
  else if (id === 'otto') { outfitOtto(B, P, atlas.rects); beard(B, P, face.proj, '#5a3a24', 0.005); hairOtto(B, P); }
  else { outfitEnaldinho(B, P, atlas.rects); hairEnaldinho(B, P); }
  const geo = B.merge();
  geo.boundingSphere = new THREE.Sphere(V(0, 0.95, 0), 1.35);
  geo.boundingBox = new THREE.Box3(V(-0.95, 0, -0.5), V(0.95, 1.9, 0.5));
  const material = matCache.get(id) || vinylMaterial({ map: atlas.tex, vertexColors: true });
  matCache.set(id, material);
  let lensGeo = null;
  if (B.lens.length) {
    lensGeo = mergeGeometries(B.lens);
    lensGeo.translate(-BONE_POS.head.x, -BONE_POS.head.y, -BONE_POS.head.z);
  }
  const out = { geo, material, lensGeo };
  QF = 1;
  cache.set(key, out);
  return out;
}

const lensMat = new THREE.MeshStandardMaterial({ color: '#3a0607', roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.7, side: THREE.DoubleSide });

export function createCharacter(id, images, { quality = 1, lowQuality = 0.5, lod = true } = {}) {
  const hi = buildSkin(id, images, quality);
  const lo = lod ? buildSkin(id, images, lowQuality) : null;
  const group = new THREE.Group();
  const bones = {};
  const list = [];
  for (const [name, parent] of BONE_DEF) {
    const b = new THREE.Bone();
    b.name = name;
    const p = BONE_POS[name];
    if (parent) { b.position.copy(p).sub(BONE_POS[parent]); bones[parent].add(b); }
    else b.position.copy(p);
    bones[name] = b;
    list.push(b);
  }
  if (id === 'choraxx') for (const [k, s] of [['armL', 1], ['armR', -1]]) { bones[k].position.x += s * 0.185; bones[k].position.y -= 0.125; } // os braços saem da lateral do coração
  group.add(bones.root);
  group.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(list);
  const make = (s) => {
    const m = new THREE.SkinnedMesh(s.geo, s.material);
    m.bind(skeleton, new THREE.Matrix4());
    m.boundingSphere = s.geo.boundingSphere.clone();
    m.castShadow = true;
    m.receiveShadow = false;
    group.add(m);
    return m;
  };
  const mesh = make(hi);
  const meshLow = lo ? make(lo) : null;
  if (meshLow) meshLow.visible = false;
  let lens = null;
  if (hi.lensGeo) { lens = new THREE.Mesh(hi.lensGeo, lensMat); bones.head.add(lens); }
  if (id === 'tomate') bones.head.add(makeTomatoMask());
  if (id === 'sapazana') group.scale.setScalar(0.84); // criança: mais baixinho
  return { id, group, bones, skeleton, mesh, meshLow, lens };
}

export function loadDecalImages(base) {
  const names = ['crown', 'ed', 'badge', 'tattoo'];
  return Promise.all(names.map((n) => new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res([n, im]);
    im.onerror = () => rej(new Error('decalque ' + n));
    im.src = typeof base === 'string' ? base + n + '.png' : (base && base[n]) || `assets/decals/${n}.png`;
  }))).then(Object.fromEntries);
}
