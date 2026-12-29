// Construtor do cenário: peças, casas enterráveis, placas e pontos de saque.
import * as THREE from 'three';
import { Batch, placeMatrix } from './assets.js';
import { HALF, rng, clamp } from './layout.js';

export const CHUNK = 80;
export const chunkKey = (x, z) => clamp(Math.floor((z + HALF) / CHUNK), 0, 7) * 8 + clamp(Math.floor((x + HALF) / CHUNK), 0, 7);

export const WALLS = ['#f6e7c8', '#f4b3a1', '#a9d6e5', '#c9e8b0', '#ffd97d', '#dcc0f5', '#fbf6ee', '#f7a072', '#8ecae6', '#ff9fb8', '#9ee3c9'];
export const ROOFS = ['#c4503c', '#3f6fb5', '#5b8c3a', '#8450b8', '#d9812b', '#515777', '#b23a5a'];

export class Builder {
  constructor(terrain, models, colliders, seed = 2024) {
    this.terrain = terrain;
    this.models = models;
    this.col = colliders;
    this.batches = new Map();
    this.signs = [];
    this.loots = [];
    this.chests = [];
    this.reserved = [];
    this.animated = [];
    this.footprints = [];
    this.plants = [];
    this.postes = []; // lâmpadas que acendem de noite
    this.casas = [];
    this.R = rng(seed);
  }
  pick(a) { return a[(this.R() * a.length) | 0]; }
  range(a, b) { return a + (b - a) * this.R(); }
  // vegetação instanciada (tronco vira colisor)
  plant(type, x, z, s = 1, ry = null, y = null) {
    if (this.perto?.(x, z)) return;
    if (y === null) y = this.ground(x, z);
    this.plants.push({ type, x, y, z, s, ry: ry ?? this.R() * Math.PI * 2 });
    const trunk = type.startsWith('tree') || type === 'palm' ? 0.34 : type.startsWith('rock') ? this.models.info(type).size[0] * 0.36 : 0;
    if (trunk) {
      const h = type.startsWith('rock') ? this.models.info(type).size[1] * s * 0.82 : 3.4;
      const r = trunk * s;
      this.col.add(x - r, y - 1, z - r, x + r, y + h, z + r);
    }
  }
  batch(x, z) {
    const k = chunkKey(x, z);
    let b = this.batches.get(k);
    if (!b) this.batches.set(k, (b = new Batch()));
    return b;
  }
  reserve(x0, z0, x1, z1) { this.reserved.push([x0, z0, x1, z1]); }
  isFree(x, z, m = 0) {
    for (const r of this.reserved) if (x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m) return false;
    return true;
  }
  ground(x, z) { return this.terrain.heightAt(x, z); }

  // coloca um modelo pronto e cria o colisor pela caixa envolvente
  prop(name, x, y, z, ry = 0, s = 1, opts = {}) {
    const { collide = true, shrink = 0, height = null, tint = null } = opts;
    if (y === null) y = this.ground(x, z);
    if (name === 'lamp') this.postes.push({ x: x + Math.sin(ry) * 0.53, y, z: z + Math.cos(ry) * 0.53, h: y + 4.72 });
    this.batch(x, z).add(this.models.geometry(name), placeMatrix(x, y, z, ry, s), tint);
    if (!collide) return;
    const { min, max } = this.models.info(name);
    const c = Math.cos(ry), sn = Math.sin(ry);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [px, pz] of [[min[0], min[2]], [max[0], min[2]], [min[0], max[2]], [max[0], max[2]]]) {
      const wx = (px * c + pz * sn) * s, wz = (-px * sn + pz * c) * s;
      x0 = Math.min(x0, wx); x1 = Math.max(x1, wx); z0 = Math.min(z0, wz); z1 = Math.max(z1, wz);
    }
    const kx = ((x1 - x0) * shrink) / 2, kz = ((z1 - z0) * shrink) / 2;
    this.col.add(x + x0 + kx, y + min[1] * s - 0.1, z + z0 + kz, x + x1 - kx, y + (height ?? max[1] * s), z + z1 - kz);
  }

  frame(x, y, z, r = 0) { return new Frame(this, x, y, z, r); }

  loot(x, y, z) { this.loots.push({ x, y, z }); }
  // o lugar final e o colisor saem de arrumaBaus, quando o cenário já está de pé
  chest(x, y, z, ry = 0) { this.chests.push({ x, y, z, ry }); }

  sign(text, x, y, z, ry, w = 4, h = 1, bg = '#2b2d5c', fg = '#ffd93d') {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = Math.round((512 * h) / w);
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.fillStyle = bg;
    g.fillRect(0, 0, cv.width, cv.height);
    g.strokeStyle = fg; g.lineWidth = 10;
    g.strokeRect(12, 12, cv.width - 24, cv.height - 24);
    let size = cv.height * 0.56;
    g.font = `900 ${size}px "Arial Black", Arial, sans-serif`;
    const tw = g.measureText(text).width;
    if (tw > cv.width - 56) size *= (cv.width - 56) / tw;
    g.font = `900 ${size}px "Arial Black", Arial, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = size * 0.16; g.strokeStyle = 'rgba(0,0,0,.45)';
    g.strokeText(text, cv.width / 2, cv.height / 2 + 4);
    g.fillStyle = fg;
    g.fillText(text, cv.width / 2, cv.height / 2 + 4);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.25 }));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    this.signs.push(m);
    return m;
  }
}

// sistema de coordenadas local de uma construção (rotações de 90°)
export class Frame {
  constructor(B, x, y, z, r) { this.B = B; this.x = x; this.y = y; this.z = z; this.r = ((r % 4) + 4) % 4; }
  w(lx, ly, lz) {
    const r = this.r;
    const dx = r === 0 ? lx : r === 1 ? lz : r === 2 ? -lx : -lz;
    const dz = r === 0 ? lz : r === 1 ? -lx : r === 2 ? -lz : lx;
    return [this.x + dx, this.y + ly, this.z + dz];
  }
  get ry() { return (this.r * Math.PI) / 2; }
  collider(x0, y0, z0, x1, y1, z1) {
    const a = this.w(x0, y0, z0), b = this.w(x1, y1, z1);
    this.B.col.add(a[0], a[1], a[2], b[0], b[1], b[2]);
  }
  // faixa inclinada no eixo z local: altura ya em za e yb em zb; base é o fundo da caixa
  rampa(x0, za, x1, zb, ya, yb, base) {
    const a = this.w(x0, ya, za), b = this.w(x1, yb, zb), lado = Math.abs(a[2] - b[2]) > 0 && this.r % 2 === 0 ? 'z' : 'x', p = lado === 'z' ? 2 : 0, menor = a[p] < b[p];
    this.B.col.add(a[0], this.y + base, a[2], b[0], Math.max(a[1], b[1]), b[2], { ra: [lado, menor ? a[1] : b[1], menor ? b[1] : a[1]] });
  }
  box(x0, y0, z0, x1, y1, z1, color, { collide = false, faces = 'all' } = {}) {
    const a = this.w(x0, y0, z0), b = this.w(x1, y1, z1);
    this.B.batch(this.x, this.z).box(Math.min(a[0], b[0]), a[1], Math.min(a[2], b[2]), Math.max(a[0], b[0]), b[1], Math.max(a[2], b[2]), color, faces);
    if (collide) this.collider(x0, y0, z0, x1, y1, z1);
  }
  poly(verts, color, under = null) {
    const vs = verts.map((v) => this.w(v[0], v[1], v[2]));
    const bt = this.B.batch(this.x, this.z);
    bt.poly(vs, color);
    if (under) bt.poly(vs.slice().reverse().map((v) => [v[0], v[1] - 0.06, v[2]]), under);
  }
  cyl(lx, ly, lz, r0, r1, h, color, seg = 12, collide = false) {
    const p = this.w(lx, ly, lz);
    this.B.batch(this.x, this.z).cyl(p[0], p[1], p[2], r0, r1, h, color, seg);
    if (collide) { const r = Math.max(r0, r1) * 0.85; this.B.col.add(p[0] - r, p[1], p[2] - r, p[0] + r, p[1] + h, p[2] + r); }
  }
  beam(a, b, width, color) { this.B.batch(this.x, this.z).beam(this.w(...a), this.w(...b), width, color); }
  model(name, lx, ly, lz, lr = 0, s = 1, opts) {
    const p = this.w(lx, ly, lz);
    this.B.prop(name, p[0], p[1], p[2], this.ry + lr, s, opts);
  }
  loot(lx, ly, lz) { const p = this.w(lx, ly, lz); this.B.loot(p[0], p[1], p[2]); }
  chest(lx, ly, lz, lr = 0) { const p = this.w(lx, ly, lz); this.B.chest(p[0], p[1], p[2], this.ry + lr); }
  sign(text, lx, ly, lz, lr, w, h, bg, fg) { const p = this.w(lx, ly, lz); return this.B.sign(text, p[0], p[1], p[2], this.ry + lr, w, h, bg, fg); }
}

// cores "acesas" para o interior das casas (albedo > 1 simula a luz que rebate dentro)
const brightCache = new Map();
function bright(hex, k) {
  const key = hex + k;
  let c = brightCache.get(key);
  if (!c) { c = new THREE.Color(hex).multiplyScalar(k); brightCache.set(key, c); }
  return c;
}

// parede com aberturas (axis 'x': corre ao longo de X entre z=c0..c1)
function wall(F, axis, c0, c1, u0, u1, openings, color, H, inside = 0) {
  const light = '#' + new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.55).getHexString();
  const put = (ua, ub, va, vb) => {
    if (ub - ua < 0.02 || vb - va < 0.02) return;
    if (axis === 'x') F.box(ua, va, c0, ub, vb, c1, color, { collide: true });
    else F.box(c0, va, ua, c1, vb, ub, color, { collide: true });
    if (!inside) return;
    // pintura interna mais clara
    const k = (inside > 0 ? c1 : c0) + inside * 0.006;
    const q = axis === 'x' ? [[ua, va, k], [ub, va, k], [ub, vb, k], [ua, vb, k]] : [[k, va, ub], [k, va, ua], [k, vb, ua], [k, vb, ub]];
    F.poly(inside > 0 ? q : q.reverse(), bright(light, 1.4));
  };
  let cur = u0;
  for (const o of openings.slice().sort((a, b) => a.u0 - b.u0)) {
    put(cur, o.u0, 0, H);
    if (o.v0 > 0) put(o.u0, o.u1, 0, o.v0);
    put(o.u0, o.u1, o.v1, H);
    cur = o.u1;
  }
  put(cur, u1, 0, H);
}

// moldura externa de janelas e portas; face = coordenada da face externa, dir = para fora
function trimOpening(F, axis, face, dir, o, color) {
  const a = face - dir * 0.02, b = face + dir * 0.07;
  const c0 = Math.min(a, b), c1 = Math.max(a, b), k = 0.11;
  const put = (ua, ub, va, vb) => (axis === 'x' ? F.box(ua, va, c0, ub, vb, c1, color) : F.box(c0, va, ua, c1, vb, ub, color));
  put(o.u0 - k, o.u1 + k, o.v1, o.v1 + k);
  put(o.u0 - k, o.u0, o.v0, o.v1);
  put(o.u1, o.u1 + k, o.v0, o.v1);
  if (o.v0 > 0) {
    put(o.u0 - k, o.u1 + k, o.v0 - k, o.v0);
    const um = (o.u0 + o.u1) / 2;
    put(um - 0.035, um + 0.035, o.v0, o.v1);
  }
}

export function house(B, cx, cz, r, o = {}) {
  const w = o.w || 9.5, d = o.d || 8, H = o.H || 3.3, t = 0.26;
  const rot = ((r % 4) + 4) % 4;
  const hw = rot % 2 ? d / 2 : w / 2, hd = rot % 2 ? w / 2 : d / 2;
  const y = o.y ?? Math.max(1.2, Math.round(B.ground(cx, cz) * 4) / 4);
  B.terrain.addPad(cx - hw - 1.2, cz - hd - 1.2, cx + hw + 1.2, cz + hd + 1.2, y);
  B.reserve(cx - hw - 2.5, cz - hd - 2.5, cx + hw + 2.5, cz + hd + 2.5);
  B.footprints.push({ x: cx, z: cz, w: hw * 2, d: hd * 2, color: o.roof || '#c4503c' });
  B.casas.push({ x: cx, y, z: cz, w: hw, d: hd, h: H });
  const F = B.frame(cx, y, cz, rot);
  const color = o.wall || B.pick(WALLS), roof = o.roof || B.pick(ROOFS), trim = o.trim || '#fdfbf5';
  const floorC = o.floor || B.pick(['#b9895c', '#a8774e', '#c9a074', '#9a8b80']);
  const x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2;

  // piso e base
  F.box(x0, -1.2, z0, x1, 0.08, z1, bright(floorC, 1.35), { collide: true });
  F.box(x0 - 0.08, -1.2, z0 - 0.08, x1 + 0.08, 0.02, z1 + 0.08, '#8d8478');
  const plank = bright('#' + new THREE.Color(floorC).multiplyScalar(0.62).getHexString(), 1.35);
  for (let i = 1; i < 8; i++) F.box(x0 + t, 0.081, z0 + (d * i) / 8 - 0.015, x1 - t, 0.084, z0 + (d * i) / 8 + 0.015, plank, { faces: 't' });

  const door = { u0: -0.95, u1: 0.95, v0: 0, v1: 2.45 };
  const win = (c, ww = 1.5) => ({ u0: c - ww / 2, u1: c + ww / 2, v0: 1.05, v1: 2.35 });
  const front = [door, win(-w / 4 - 0.55), win(w / 4 + 0.55)];
  const bx = w / 4;
  const back = [{ u0: -bx - 0.85, u1: -bx + 0.85, v0: 0, v1: 2.45 }, win(w / 4)];
  const side = [win(0, 1.7)];
  wall(F, 'x', z1 - t, z1, x0, x1, front, color, H, -1);
  wall(F, 'x', z0, z0 + t, x0, x1, back, color, H, 1);
  wall(F, 'z', x0, x0 + t, z0 + t, z1 - t, side, color, H, 1);
  wall(F, 'z', x1 - t, x1, z0 + t, z1 - t, side, color, H, -1);
  for (const op of front) trimOpening(F, 'x', z1, 1, op, trim);
  for (const op of back) trimOpening(F, 'x', z0, -1, op, trim);
  trimOpening(F, 'z', x0, -1, side[0], trim);
  trimOpening(F, 'z', x1, 1, side[0], trim);
  // rodapé colorido
  const base = o.base || '#7d6f66';
  F.box(x0 - 0.05, 0, z1 - 0.02, door.u0 - 0.11, 0.4, z1 + 0.05, base);
  F.box(door.u1 + 0.11, 0, z1 - 0.02, x1 + 0.05, 0.4, z1 + 0.05, base);
  F.box(x0 - 0.05, 0, z0, x0 + 0.02, 0.4, z1, base);
  F.box(x1 - 0.02, 0, z0, x1 + 0.05, 0.4, z1, base);
  // cantos
  for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) F.box(px - 0.09, 0, pz - 0.09, px + 0.09, H, pz + 0.09, trim);
  // porta aberta
  const doorC = o.door || B.pick(['#8a5a36', '#2f7f6f', '#a33b3b', '#35508f']);
  F.box(door.u1 - 0.08, 0.08, z1 - t - 1.55, door.u1 + 0.01, 2.42, z1 - t, doorC);
  F.box(door.u1 - 0.14, 1.1, z1 - t - 1.45, door.u1 - 0.08, 1.2, z1 - t - 1.3, '#ffd34d');
  // varanda e degrau
  F.box(-1.5, -1, z1, 1.5, 0.05, z1 + 1.15, '#a8998a', { collide: true });
  // floreiras
  for (const op of [front[1], front[2]]) {
    F.box(op.u0, 0.72, z1, op.u1, 0.93, z1 + 0.26, '#9a5b3a');
    for (let i = 0; i < 6; i++) {
      const u = op.u0 + 0.14 + (i * (op.u1 - op.u0 - 0.28)) / 5;
      F.box(u - 0.08, 0.92, z1 + 0.06, u + 0.08, 1.06 + B.R() * 0.06, z1 + 0.22, B.pick(['#ff5d7a', '#ffd23f', '#ff8fd0', '#59b84a', '#59b84a']));
    }
  }

  // telhado
  F.box(x0 + t, H - 0.03, z0 + t, x1 - t, H, z1 - t, bright('#fdf6ea', 1.9), { faces: 'b' });
  F.collider(x0, H, z0, x1, H + (o.style === 'flat' ? 0.22 : 0.03), z1);
  if (o.style === 'flat') {
    F.box(x0, H, z0, x1, H + 0.22, z1, '#b9b3aa');
    for (const [a, b, c, e] of [[x0 - 0.1, z0 - 0.1, x1 + 0.1, z0 + 0.14], [x0 - 0.1, z1 - 0.14, x1 + 0.1, z1 + 0.1], [x0 - 0.1, z0 + 0.14, x0 + 0.14, z1 - 0.14], [x1 - 0.14, z0 + 0.14, x1 + 0.1, z1 - 0.14]])
      F.box(a, H + 0.1, b, c, H + 0.75, e, roof, { collide: true });
    F.box(x0 + 0.8, H + 0.22, z0 + 0.8, x0 + 2.2, H + 0.9, z0 + 1.8, '#d9d9df');
  } else {
    const rise = Math.min(w, d) * 0.3, e = 0.55, yE = H - (rise * e) / (d / 2), yR = H + rise;
    // telhado inclinado que dá para pisar: faixas com rampa
    for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const k = i / 5, q = (i + 1) / 5, Z = z1 + e; F.rampa(x0 - e, Z * k * s, x1 + e, Z * q * s, yR + (yE - yR) * k, yR + (yE - yR) * q, i < 4 ? H : Math.min(H, yE) - 0.06); }
    const under = '#8f5f46';
    F.poly([[x0 - e, yE, z1 + e], [x1 + e, yE, z1 + e], [x1 + e, yR, 0], [x0 - e, yR, 0]], roof, under);
    F.poly([[x1 + e, yE, z0 - e], [x0 - e, yE, z0 - e], [x0 - e, yR, 0], [x1 + e, yR, 0]], roof, under);
    // fileiras de telhas
    for (let i = 1; i < 6; i++) {
      const k = i / 6, yy = yE + (yR - yE) * k + 0.04, zz = (z1 + e) * (1 - k);
      F.box(x0 - e, yy - 0.04, zz - 0.05, x1 + e, yy + 0.02, zz + 0.05, roof);
      F.box(x0 - e, yy - 0.04, -zz - 0.05, x1 + e, yy + 0.02, -zz + 0.05, roof);
    }
    F.poly([[x1, H, z1], [x1, H, z0], [x1, yR - 0.08, 0]], color);
    F.poly([[x0, H, z0], [x0, H, z1], [x0, yR - 0.08, 0]], color);
    F.box(x0 - e - 0.03, yR - 0.04, -0.14, x1 + e + 0.03, yR + 0.14, 0.14, trim);
    F.box(x0 - e, yE - 0.14, z1 + e - 0.08, x1 + e, yE + 0.02, z1 + e + 0.02, trim);
    F.box(x0 - e, yE - 0.14, z0 - e - 0.02, x1 + e, yE + 0.02, z0 - e + 0.08, trim);
    // chaminé
    F.box(w / 4, H, -d / 4 - 0.35, w / 4 + 0.7, yR + 0.45, -d / 4 + 0.35, '#b0604a');
    F.box(w / 4 - 0.08, yR + 0.45, -d / 4 - 0.43, w / 4 + 0.78, yR + 0.6, -d / 4 + 0.43, '#8d4a3a');
  }

  furnish(B, F, w, d, t, o.layout ?? ((B.R() * 3) | 0));
  if (o.sign) F.sign(o.sign, 0, H - 0.45, z1 + 0.09, 0, Math.min(w - 1, 5), 0.75, o.signBg, o.signFg);
  return F;
}

function furnish(B, F, w, d, t, layout) {
  const ix = w / 2 - t, iz = d / 2 - t, fy = 0.08;
  if (layout === 0) {
    F.model('rug', 0.4, fy, 0, 0, 1.2, { collide: false });
    F.model('couch', ix - 1.15, fy, -iz + 0.6);
    F.model('tableLow', ix - 1.2, fy, -iz + 2.0);
    F.model('shelf', -ix + 0.2, fy + 1.45, 0.9, Math.PI / 2, 1, { collide: false });
    F.model('floorLamp', ix - 0.4, fy, iz - 0.4, 0, 1, { shrink: 0.5 });
    F.model('armchair', -ix + 0.65, fy, iz - 1.0, Math.PI / 2);
  } else if (layout === 1) {
    F.model('bed', ix - 1.15, fy, -iz + 1.05);
    F.model('cabinet', -ix + 0.36, fy, 0.9, Math.PI / 2);
    F.model('rug', 0, fy, 0.6, Math.PI / 2, 1, { collide: false });
    F.model('cactus', -ix + 0.36, fy + 0.68, 0.9, 0, 0.9, { collide: false });
    F.model('shelf', ix - 0.2, fy + 1.5, 1.2, -Math.PI / 2, 1, { collide: false });
  } else {
    F.model('table', ix - 1.3, fy, -0.2);
    F.model('chair', ix - 1.3, fy, -1.2, 0);
    F.model('chair', ix - 1.3, fy, 0.85, Math.PI);
    F.model('chair', ix - 2.35, fy, -0.2, Math.PI / 2);
    F.model('cabinet', 0.4, fy, -iz + 0.36);
    F.model('cabinet', 1.8, fy, -iz + 0.36);
    F.model('cactus', 1.8, fy + 0.68, -iz + 0.36, 0, 0.8, { collide: false });
    F.model('boxes', -ix + 0.55, fy, iz - 0.6, 0, 0.75);
  }
  F.loot(-ix + 1.4, fy, -0.3);
  F.loot(1.0, fy, iz - 1.3);
  if (B.R() < 0.42) F.chest(-ix + 0.75, fy, iz - 0.65, Math.PI / 2);
}
