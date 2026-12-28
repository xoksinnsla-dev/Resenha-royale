// Parque da Resenha: roda-gigante, montanha-russa, carrossel e barco viking, com barracas e luzes à noite.
import * as THREE from 'three';
import { Batch, propMaterial } from './assets.js';
import { POI } from './layout.js';
import { CEU } from './environment.js';

const PI = Math.PI, CORES = ['#ff3d73', '#ffd23f', '#37b6ff', '#3fe08f', '#b45cff', '#ff8a1f'];
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
const m4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- montanha-russa: o trilho é uma curva fechada
const TRILHO = [[12, 1.5, -20], [12, 1.5, -9], [12, 2.4, 2], [13, 9.5, 14], [18, 12.6, 22], [26, 11, 22], [31, 4.2, 15], [30, 2.6, 6], [25, 6.8, 0], [21, 7.6, -5], [24, 3.2, -11], [31, 5.6, -15], [33, 6.6, -23], [27, 3.6, -29], [18, 1.8, -27]];
let pista = null;
function trilho() {
  if (pista) return pista;
  const c = new THREE.CatmullRomCurve3(TRILHO.map((p) => V(...p)), true, 'centripetal'), n = 220, pts = [];
  c.arcLengthDivisions = 600;
  for (let i = 0; i < n; i++) {
    const p = c.getPointAt(i / n), t = c.getTangentAt(i / n), t2 = c.getTangentAt(((i + 3) % n) / n), curva = t.x * t2.z - t.z * t2.x;
    const lado = V(t.z, 0, -t.x).normalize(), cima = V(0, 1, 0).addScaledVector(lado, -curva * 2.6).normalize();
    lado.crossVectors(cima, t).normalize(); cima.crossVectors(t, lado).normalize();
    pts.push({ p, t, lado, cima });
  }
  // tempo em cada pedaço: sobe devagar na corrente, desce embalado
  const passo = c.getLength() / n, tempo = [0]; let v = 3;
  for (let i = 0; i < n; i++) { const dy = pts[(i + 1) % n].p.y - pts[i].p.y; v = Math.sqrt(Math.max(9, v * v - 2 * 9.8 * dy * 0.92 - v * v * 0.004)); if (i < 60 && dy > 0) v = Math.max(3.4, Math.min(v, 4.4)); if (i < 26) v = Math.min(v, 2.6 + i * 0.05); tempo.push(tempo[i] + passo / v); }
  return (pista = { pts, tempo, n });
}
function naPista(seg, out) {
  const { pts, tempo, n } = trilho(), T = tempo[n], s = ((seg % T) + T) % T;
  let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (tempo[m] <= s) a = m; else b = m; }
  const u = (s - tempo[a]) / (tempo[a + 1] - tempo[a]), P = pts[a % n], Q = pts[(a + 1) % n];
  out.p.lerpVectors(P.p, Q.p, u); out.t.lerpVectors(P.t, Q.t, u).normalize(); out.c.lerpVectors(P.cima, Q.cima, u).normalize();
  return out;
}

// ---------------------------------------------------------------- partes fixas
export function parque(B) {
  const { x: cx, z: cz, h: y } = POI.parque, F = B.frame(cx, y, cz, 0);
  B.terrain.addPad(cx - 38, cz - 38, cx + 38, cz + 38, y, 8);
  B.reserve(cx - 39, cz - 41, cx + 39, cz + 39);
  B.terrain.paintOps.push((g) => {
    g.fillStyle = '#dcc69a'; g.beginPath(); g.arc(cx, cz, 39, 0, 7); g.fill();
    for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#e9d6ae' : '#e2a98e'; g.beginPath(); g.moveTo(cx - 4, cz + 2); g.arc(cx - 4, cz + 2, 11, (i / 12) * 6.2832, ((i + 1) / 12) * 6.2832); g.fill(); }
    g.fillStyle = '#c9d8e8'; g.beginPath(); g.arc(cx - 22, cz - 7, 8.4, 0, 7); g.fill();
    g.strokeStyle = 'rgba(120,90,50,.25)'; g.lineWidth = 0.18;
    for (let r = 14; r < 39; r += 3.2) { g.beginPath(); g.arc(cx, cz, r, 0, 7); g.stroke(); }
    g.fillStyle = '#e9d6ae'; g.fillRect(cx - 11, cz - 42, 9, 34);
    g.fillStyle = '#7fae55'; for (const [x, z, r] of [[-33, 22, 6], [35, 30, 5], [-32, -28, 7]]) { g.beginPath(); g.arc(cx + x, cz + z, r, 0, 7); g.fill(); }
  });
  // ---- portal
  for (const s of [-1, 1]) {
    F.box(-6.5 + s * 5 - 0.6, 0, -39.6, -6.5 + s * 5 + 0.6, 5.2, -38.4, s < 0 ? '#ff3d73' : '#37b6ff', { collide: true });
    for (let i = 0; i < 4; i++) F.box(-6.5 + s * 5 - 0.63, 0.5 + i * 1.25, -39.63, -6.5 + s * 5 + 0.63, 1.0 + i * 1.25, -38.37, '#fff7ea');
    F.cyl(-6.5 + s * 5, 5.2, -39, 0.95, 0, 1.7, '#ffd23f', 10);
  }
  F.box(-12.1, 5.1, -39.4, -0.9, 6.9, -38.6, '#2b2a5c');
  F.sign('PARQUE DA RESENHA', -6.5, 6, -39.46, PI, 10.6, 1.5, '#2b2a5c', '#ffd93d'); F.sign('VOLTE SEMPRE!', -6.5, 6, -38.54, 0, 10.6, 1.5, '#2b2a5c', '#ff9db6');
  // ---- estátua da coxinha de ouro no meio
  F.cyl(-4, 0, 2, 2.6, 2.4, 0.7, '#b9bec8', 16, true); F.cyl(-4, 0.7, 2, 1.5, 1.35, 1.5, '#e8ebf0', 14, true);
  B.batch(cx, cz).add(new THREE.LatheGeometry([[0, 0], [0.75, 0.08], [1.12, 0.5], [1.14, 0.95], [0.9, 1.5], [0.55, 2.05], [0.26, 2.6], [0.1, 3.0], [0, 3.12]].map(([a, b]) => new THREE.Vector2(a, b)), 20), m4(cx - 4, y + 2.2, cz + 2), '#ffb92e');
  F.sign('COXINHA DE OURO', -4, 1.45, 0.59, PI, 2.3, 0.5, '#8a5a10', '#ffe9a0');
  // ---- roda-gigante: cavaletes
  const rz = 25;
  for (const z of [rz - 1.7, rz + 1.7]) for (const s of [-1, 1]) { F.beam([s * 6.4, 0, z + Math.sign(z - rz) * 1.2], [0, 14.6, z], 0.42, '#f4f1ea'); F.beam([s * 3.2, 7.3, z + Math.sign(z - rz) * 0.6], [-s * 0.2, 7.3, z + Math.sign(z - rz) * 0.6], 0.24, '#d8d4c8'); F.collider(s * 6.4 - 0.4, 0, z - 1.4, s * 6.4 + 0.4, 3, z + 1.4); }
  F.box(-3.4, 0, rz - 2.6, 3.4, 0.42, rz + 2.6, '#c4503c', { collide: true }); F.box(-3.5, 0.42, rz - 2.7, 3.5, 0.5, rz + 2.7, '#ffd23f');
  F.box(-5.6, 0, rz - 4.6, -3.8, 2.3, rz - 3, '#37b6ff', { collide: true }); F.box(-5.9, 2.3, rz - 4.9, -3.5, 2.5, rz - 2.7, '#ff3d73');
  B.animated.push({ type: 'roda', x: cx, y: y + 14.6, z: cz + rz });
  // ---- carrossel
  F.cyl(-22, 0, -7, 6.3, 6.3, 0.36, '#fff7ea', 28, true); F.cyl(-22, 0.36, -7, 6.05, 6.05, 0.05, '#ff9db6', 28);
  F.cyl(-22, 0.4, -7, 1.15, 1.15, 4.1, '#ffd23f', 14, true);
  B.animated.push({ type: 'carrossel', x: cx - 22, y: y + 0.41, z: cz - 7 });
  // ---- barco viking
  for (const z of [13.2, 20.8]) for (const s of [-1, 1]) { F.beam([-24 + s * 4.6, 0, z], [-24, 8.6, z], 0.36, '#6a3fe0'); F.collider(-24 + s * 4.6 - 0.35, 0, z - 0.4, -24 + s * 4.6 + 0.35, 2.6, z + 0.4); }
  F.beam([-24, 8.6, 13], [-24, 8.6, 21], 0.34, '#ffd23f');
  F.box(-28, 0, 12.4, -20, 0.2, 21.6, '#8a5a36');
  B.animated.push({ type: 'viking', x: cx - 24, y: y + 8.6, z: cz + 17 });
  // ---- montanha-russa: trilhos, dormentes e pilares
  const { pts, n } = trilho(), W = (p) => [p.x, p.y, p.z];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    for (const s of [-0.48, 0.48]) F.beam(W(a.p.clone().addScaledVector(a.lado, s)), W(b.p.clone().addScaledVector(b.lado, s)), 0.13, '#e63964');
    if (i % 3 === 0) F.beam(W(a.p.clone().addScaledVector(a.lado, -0.62).addScaledVector(a.cima, -0.1)), W(a.p.clone().addScaledVector(a.lado, 0.62).addScaledVector(a.cima, -0.1)), 0.11, '#fff7ea');
    if (i % 9 === 4 && a.p.y > 1.2) {
      const q = a.p.clone().addScaledVector(a.cima, -0.15);
      F.beam([q.x, 0, q.z], W(q), 0.24, '#f4f1ea'); F.collider(q.x - 0.22, 0, q.z - 0.22, q.x + 0.22, Math.max(1, q.y - 0.4), q.z + 0.22);
      if (a.p.y > 5) F.beam([q.x + a.lado.x * 1.9, 0, q.z + a.lado.z * 1.9], [q.x, q.y * 0.72, q.z], 0.17, '#dcd8cc');
    }
  }
  // estação
  F.box(8.2, 0, -21, 11, 1.1, -8, '#b9895c', { collide: true }); F.box(8.6, 0, -8, 10.6, 0.55, -7.2, '#a8774e', { collide: true });
  for (const z of [-20.6, -14.5, -8.4]) F.box(8.4, 1.1, z - 0.1, 8.6, 4, z + 0.1, '#fff7ea', { collide: true });
  F.poly([[7.6, 4, -21.8], [7.6, 4, -7.4], [14, 4.7, -7.4], [14, 4.7, -21.8]], '#37b6ff', '#dff1ff');
  F.sign('MONTANHA-RUSSA DO GRAU', 7.55, 4.5, -14.6, -PI / 2, 9, 1.1, '#c4121f', '#ffffff');
  B.animated.push({ type: 'trem', x: cx, y, z: cz });
  // ---- barracas
  const barraca = (x, z, r, nome, cor) => {
    const Q = B.frame(cx + x, y, cz + z, r);
    Q.box(-2, 0, -1.4, 2, 0.08, 1.4, '#c9a074', { collide: true });
    Q.box(-2, 0, 1.15, 2, 1.05, 1.4, cor, { collide: true }); Q.box(-2.1, 1.05, 1.0, 2.1, 1.15, 1.5, '#fff7ea');
    Q.box(-2, 0, -1.4, 2, 2.7, -1.2, cor, { collide: true });
    for (const s of [-1, 1]) { Q.box(s * 2 - 0.1, 0, -1.4, s * 2 + 0.1, 2.75, -1.2, '#fff7ea'); Q.box(s * 2 - 0.08, 0, 1.3, s * 2 + 0.08, 2.5, 1.45, '#fff7ea', { collide: true }); }
    for (let i = 0; i < 8; i++) { const a = -2.3 + i * 0.575; Q.poly([[a, 2.75, 0], [a, 2.42, 2.0], [a + 0.575, 2.42, 2.0], [a + 0.575, 2.75, 0]], i % 2 ? '#fff7ea' : cor, i % 2 ? '#e9e0d0' : cor); Q.poly([[a, 2.8, -1.7], [a, 2.75, 0], [a + 0.575, 2.75, 0], [a + 0.575, 2.8, -1.7]], i % 2 ? '#fff7ea' : cor, '#e9e0d0'); }
    Q.collider(-2.3, 2.42, -1.7, 2.3, 2.85, 1.9);
    Q.sign(nome, 0, 3.25, 0.9, 0, 4, 0.75, '#2b2a5c', '#ffd93d');
    Q.loot(0.9, 0.1, -0.3);
    B.postes.push({ x: cx + x + Math.sin(r * PI / 2) * 1.6, y, z: cz + z + Math.cos(r * PI / 2) * 1.6, h: y + 2.4, r: 4.4 });
  };
  barraca(-15, -26, 1, 'PIPOCA', '#ff3d73'); barraca(1.5, -27, 3, 'ALGODÃO-DOCE', '#37b6ff'); barraca(-15.5, -19, 1, 'PESCARIA', '#3fe08f'); barraca(2, -19.5, 3, 'TIRO AO PATO', '#ff8a1f'); barraca(-34, 6, 1, 'MAÇÃ DO AMOR', '#d9202a');
  // ---- postes, bancos, baús e saque
  for (const [x, z, r] of [[-11.8, -34, PI / 2], [-1.2, -34, -PI / 2], [6.4, -4, -PI / 2], [-13, 11, PI / 2], [9, 14, -PI / 2], [-11, 33, 0], [11, 33, 0], [-33, -14, PI / 2]]) { B.prop('lamp', cx + x, y, cz + z, r, 1, { collide: false }); B.col.add(cx + x - 0.16, y, cz + z - 0.16, cx + x + 0.16, y + 5, cz + z + 0.16); }
  for (const [x, z, r] of [[-9.6, 6.5, 0.7], [1.6, 6.5, -0.7], [-9.6, -2.5, 2.4], [1.4, -2.6, -2.4], [-14.5, 26, 0], [15, 31, 0]]) B.prop('bench', cx + x, y, cz + z, r);
  for (const [x, z, k] of [[5.5, 9, 'crate'], [6.4, 8, 'boxes'], [-16, 5, 'crate'], [-30, 26, 'barrel'], [24, -8, 'crate'], [22, 9, 'barrier'], [27, -22, 'crate'], [-8, 16, 'barrier'], [16, 26, 'barrel'], [-30, -20, 'boxes'], [20, -18, 'barrier']]) B.prop(k, cx + x, y, cz + z, (x * 7 + z) % 6);
  F.chest(9.6, 1.1, -14.5, -PI / 2); F.chest(0, 0.5, rz, PI); F.chest(-24, 0.2, 17, PI / 2); F.chest(27, 0, 4, -PI / 2);
  for (const [x, z] of [[-6.5, -30], [4, -10], [-14, -1], [-28, 1], [-17, 22], [8, 28], [22, 14], [28, -4], [19, -23], [-20, -31], [34, 10], [-4, 12]]) F.loot(x, 0.02, z);
  for (const [t, x, z, s] of [['tree1', -33, 24, 1.1], ['tree3', -35, 19, 0.9], ['tree2', 35, 31, 1], ['tree1', -33, -28, 1.1], ['tree4', -29, -31, 0.9], ['bush1', -30, 20, 1.1], ['bush2', 33, 27, 1], ['bush1', -36, -24, 1.2]]) B.plant(t, cx + x, cz + z, s);
  B.footprints.push({ x: cx, z: cz + rz, w: 24, d: 3, color: '#ff3d73' }, { x: cx - 22, z: cz - 7, w: 11, d: 11, color: '#ffd23f' }, { x: cx + 9.6, z: cz - 14.5, w: 4, d: 13, color: '#37b6ff' }, { x: cx - 24, z: cz + 17, w: 8, d: 8, color: '#6a3fe0' });
}

// ---------------------------------------------------------------- partes que se mexem
const luzinhas = (pts) => { // lâmpadas coloridas: fracas de dia, fortes de noite
  const g = new THREE.BufferGeometry(), c = new THREE.Color(), pos = [], cor = [];
  pts.forEach(([x, y, z], i) => { pos.push(x, y, z); c.set(CORES[i % 6]); cor.push(c.r, c.g, c.b); });
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.15, fog: false, vertexColors: true, map: bolinha(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  m.frustumCulled = false; m.renderOrder = 3;
  return m;
};
let _bol = null;
function bolinha() {
  if (_bol) return _bol;
  const cv = document.createElement('canvas'); cv.width = cv.height = 32;
  const g = cv.getContext('2d'), r = g.createRadialGradient(16, 16, 1, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(0.35, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 32, 32);
  return (_bol = new THREE.CanvasTexture(cv));
}
const brilha = (m, t, k = 1) => { m.visible = CEU.noite.value > 0.05 || CEU.nuvem.value > 0.6; m.material.opacity = (0.35 + 0.65 * CEU.noite.value) * (0.75 + 0.25 * Math.sin(t * 5)) * k; };
const solta = (b) => { const m = b.mesh(propMaterial(), { cast: true, receive: false }); return m; };

function cavalo(b, M, cor, crina) {
  const esf = cavalo.e ||= new THREE.SphereGeometry(1, 9, 7), cil = cavalo.c ||= new THREE.CylinderGeometry(1, 1, 1, 6), cone = cavalo.k ||= new THREE.ConeGeometry(1, 1, 5), p = (g, c, ...a) => b.add(g, M.clone().multiply(m4(...a)), c);
  p(esf, cor, 0, 0, 0, 0, 0, 0, 0.24, 0.27, 0.56); p(esf, cor, 0, 0.3, 0.52, -0.5, 0, 0, 0.14, 0.36, 0.18); p(esf, cor, 0, 0.58, 0.72, 0.5, 0, 0, 0.12, 0.13, 0.27);
  for (const s of [-1, 1]) { p(cone, cor, s * 0.06, 0.76, 0.6, 0, 0, 0, 0.04, 0.14, 0.04); p(cil, cor, s * 0.13, -0.32, 0.42, -0.9, 0, 0, 0.055, 0.42, 0.055); p(cil, cor, s * 0.13, -0.36, -0.38, 0.7, 0, 0, 0.06, 0.46, 0.06); p(esf, '#3a2417', s * 0.13, -0.42, 0.62, 0, 0, 0, 0.07, 0.06, 0.09); p(esf, '#3a2417', s * 0.13, -0.53, -0.56, 0, 0, 0, 0.07, 0.06, 0.09); }
  p(esf, crina, 0, 0.42, 0.38, -0.5, 0, 0, 0.05, 0.34, 0.12); p(esf, crina, 0, -0.02, -0.66, 0.9, 0, 0, 0.07, 0.1, 0.32); p(esf, '#c4121f', 0, 0.22, -0.02, 0, 0, 0, 0.26, 0.09, 0.24);
  p(cil, '#ffd23f', 0, 0.7, 0, 0, 0, 0, 0.032, 3.4, 0.032);
}

export function animado(a, g) {
  if (a.type === 'roda') {
    const R = 12.2, n = 12, rotor = new THREE.Group(), b = new Batch(), aro = new THREE.TorusGeometry(R, 0.17, 6, 48), cil = new THREE.CylinderGeometry(1, 1, 1, 10).rotateX(PI / 2);
    for (const z of [-1.25, 1.25]) { b.add(aro, m4(0, 0, z), '#ff3d73'); b.add(new THREE.TorusGeometry(R * 0.55, 0.1, 5, 36), m4(0, 0, z), '#ffd23f'); for (let i = 0; i < n; i++) { const q = (i / n) * PI * 2; b.beam([0, 0, z], [Math.cos(q) * R, Math.sin(q) * R, z], 0.14, '#fff7ea'); } }
    for (let i = 0; i < n; i++) { const q = (i / n) * PI * 2; b.beam([Math.cos(q) * R, Math.sin(q) * R, -1.25], [Math.cos(q) * R, Math.sin(q) * R, 1.25], 0.12, '#d8d4c8'); }
    b.add(cil, m4(0, 0, 0, 0, 0, 0, 0.75, 0.75, 4.4), '#ffd23f');
    rotor.add(solta(b));
    const pts = []; for (let i = 0; i < 72; i++) { const q = (i / 72) * PI * 2; for (const z of [-1.42, 1.42]) pts.push([Math.cos(q) * R, Math.sin(q) * R, z]); } for (let i = 0; i < n; i++) for (let k = 2; k < 11; k += 1.5) { const q = (i / n) * PI * 2; pts.push([Math.cos(q) * k, Math.sin(q) * k, 1.4], [Math.cos(q) * k, Math.sin(q) * k, -1.4]); }
    const luz = luzinhas(pts); rotor.add(luz); g.add(rotor);
    const cab = [];
    for (let i = 0; i < n; i++) {
      const c = new Batch(), cor = CORES[i % 6];
      c.box(-0.85, -2.1, -0.8, 0.85, -1.2, 0.8, cor); c.box(-0.75, -2.0, -0.7, 0.75, -1.19, 0.7, '#3a2a4a', 't'); c.box(-0.95, -0.28, -0.9, 0.95, -0.12, 0.9, '#fff7ea'); c.cyl(0, -0.12, 0, 0.8, 0.1, 0.36, cor, 8);
      for (const x of [-0.8, 0.8]) for (const z of [-0.74, 0.74]) c.box(x - 0.04, -1.2, z - 0.04, x + 0.04, -0.28, z + 0.04, '#fff7ea');
      const m = new THREE.Group(); m.add(solta(c)); g.add(m); cab.push(m);
    }
    return (t) => { const w = t * 0.16; rotor.rotation.z = w; brilha(luz, t); cab.forEach((m, i) => { const q = w + (i / n) * PI * 2; m.position.set(Math.cos(q) * R, Math.sin(q) * R, 0); m.rotation.z = Math.sin(t * 1.3 + i) * 0.05; }); };
  }
  if (a.type === 'carrossel') {
    const giro = new THREE.Group(), b = new Batch(), n = 16;
    for (let i = 0; i < n; i++) { const p = (i / n) * PI * 2, q = ((i + 1) / n) * PI * 2, c = i % 2 ? '#fff7ea' : '#ff3d73', P = [Math.cos(p) * 6.5, 3.9, Math.sin(p) * 6.5], Q = [Math.cos(q) * 6.5, 3.9, Math.sin(q) * 6.5]; b.poly([[0, 6.2, 0], Q, P], c); b.poly([[0, 3.9, 0], P, Q], '#ffe9b8'); b.poly([[P[0], 3.4, P[2]], [Q[0], 3.4, Q[2]], Q, P].reverse(), i % 2 ? '#ffd23f' : '#37b6ff'); b.poly([[P[0], 3.4, P[2]], [Q[0], 3.4, Q[2]], Q, P], i % 2 ? '#ffd23f' : '#37b6ff'); }
    b.cyl(0, 6.1, 0, 0.3, 0.02, 1.1, '#ffd23f', 8);
    giro.add(solta(b)); g.add(giro);
    const sobe = [0, 1].map((k) => { const c = new Batch(); for (let i = k; i < 10; i += 2) { const q = (i / 10) * PI * 2, r = i % 4 < 2 ? 4.7 : 3.1; cavalo(c, m4(Math.cos(q) * r, 1.35, Math.sin(q) * r, 0, -q, 0, 1.15), ['#fdfbf5', '#c98a4a', '#5b5e68', '#f4b3a1', '#fdfbf5'][(i / 2) | 0], CORES[i % 6]); } const m = new THREE.Group(); m.add(solta(c)); giro.add(m); return m; });
    const pts = []; for (let i = 0; i < 40; i++) { const q = (i / 40) * PI * 2; pts.push([Math.cos(q) * 6.6, 3.65, Math.sin(q) * 6.6]); }
    const luz = luzinhas(pts); giro.add(luz);
    return (t) => { giro.rotation.y = -t * 0.5; brilha(luz, t); sobe[0].position.y = Math.sin(t * 2.4) * 0.24; sobe[1].position.y = -Math.sin(t * 2.4) * 0.24; };
  }
  if (a.type === 'viking') {
    const p = new THREE.Group(), b = new Batch(), L = 5.2;
    for (const z of [-1.9, 1.9]) for (const x of [-2.6, 2.6]) b.beam([0, 0, z * 1.5], [x, -6.1, z * 0.72], 0.16, '#fff7ea');
    // casco: fatias que sobem nas pontas
    const m = 14, seg = (i) => { const u = (i / m) * 2 - 1, k = Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 3.2)); return { x: u * L, w: 0.35 + 1.15 * k, y0: -7.9 + Math.abs(u) ** 2.4 * 1.9, y1: -6.3 + Math.abs(u) ** 2.2 * 1.7 }; };
    for (let i = 0; i < m; i++) { const A = seg(i), Q = seg(i + 1), c = i % 2 ? '#a8623a' : '#b8703f'; for (const s of [-1, 1]) { const v = [[A.x, A.y1, s * A.w], [Q.x, Q.y1, s * Q.w], [Q.x, Q.y0, s * Q.w * 0.42], [A.x, A.y0, s * A.w * 0.42]]; b.poly(s > 0 ? v.slice().reverse() : v, c); b.poly(s > 0 ? v : v.slice().reverse(), '#8a4c2a'); const f = [[A.x, A.y1 + 0.16, s * (A.w + 0.05)], [Q.x, Q.y1 + 0.16, s * (Q.w + 0.05)], [Q.x, Q.y1 - 0.12, s * (Q.w + 0.05)], [A.x, A.y1 - 0.12, s * (A.w + 0.05)]]; b.poly(s > 0 ? f.slice().reverse() : f, '#ffd23f'); } b.poly([[A.x, A.y0, -A.w * 0.42], [Q.x, Q.y0, -Q.w * 0.42], [Q.x, Q.y0, Q.w * 0.42], [A.x, A.y0, A.w * 0.42]], '#6b3a20'); b.poly([[A.x, A.y1 - 0.55, A.w * 0.85], [Q.x, Q.y1 - 0.55, Q.w * 0.85], [Q.x, Q.y1 - 0.55, -Q.w * 0.85], [A.x, A.y1 - 0.55, -A.w * 0.85]], '#c9a074'); }
    for (let i = -2; i <= 2; i++) b.box(i * 1.5 - 0.12, -6.7, -1.1, i * 1.5 + 0.12, -6.1, 1.1, CORES[(i + 2) % 6]);
    const esf = new THREE.SphereGeometry(1, 10, 8), cone = new THREE.ConeGeometry(1, 1, 7); // cabeça de dragão
    b.add(esf, m4(5.35, -4.1, 0, 0, 0, 0.35, 0.34, 0.95, 0.3), '#3fae5a'); b.add(esf, m4(5.75, -3.2, 0, 0, 0, -0.2, 0.62, 0.36, 0.34), '#3fae5a'); for (const s of [-1, 1]) { b.add(esf, m4(5.75, -2.98, s * 0.24, 0, 0, 0, 0.12), '#ffffff'); b.add(esf, m4(5.84, -2.96, s * 0.29, 0, 0, 0, 0.06), '#15131c'); b.add(cone, m4(5.35, -2.75, s * 0.2, 0, 0, 0.6, 0.09, 0.4, 0.09), '#ffd23f'); }
    p.add(solta(b)); g.add(p); g.rotation.y = PI / 2;
    return (t) => { p.rotation.z = Math.sin(t * 1.05) * 0.95; };
  }
  if (a.type === 'trem') {
    const o = { p: V(0, 0, 0), t: V(0, 0, 1), c: V(0, 1, 0) }, z = V(0, 0, 0), M = new THREE.Matrix4(), carros = [];
    for (let i = 0; i < 4; i++) { const b = new Batch(), c = CORES[(i * 2) % 6]; b.box(-0.55, 0.12, -0.95, 0.55, 0.42, 0.95, '#2b2a33'); b.box(-0.62, 0.3, -1.0, 0.62, 0.86, -0.82, c); b.box(-0.62, 0.3, 0.7, 0.62, 0.8, 0.95, c); for (const s of [-0.62, 0.5]) b.box(s, 0.3, -1, s + 0.12, 0.7, 0.95, c); b.box(-0.45, 0.4, -0.75, 0.45, 0.95, -0.55, '#ffd23f'); if (!i) b.add(new THREE.ConeGeometry(0.5, 0.9, 6), m4(0, 0.48, 1.3, PI / 2, 0, 0, 1.1, 1, 0.75), c); const m = solta(b); m.matrixAutoUpdate = false; g.add(m); carros.push(m); }
    const pts = trilho().pts.filter((_, i) => i % 3 === 0).map((q) => [q.p.x + q.lado.x * 0.7, q.p.y + 0.05, q.p.z + q.lado.z * 0.7]), luz = luzinhas(pts); g.add(luz);
    return (t) => { brilha(luz, t, 0.9); carros.forEach((m, i) => { // cada vagão fica a uma distância fixa do da frente
      naPista(recua(t, i * 2.25), o); z.crossVectors(o.c, o.t).normalize(); M.makeBasis(z, o.c, o.t).setPosition(o.p); m.matrix.copy(M); m.matrixWorldNeedsUpdate = true; }); };
  }
  return null;
}
// tempo em que a pista estava tantos metros atrás
function recua(t, dist) {
  if (!dist) return t;
  const { tempo, n, pts } = trilho(), T = tempo[n], s = ((t % T) + T) % T;
  let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (tempo[m] <= s) a = m; else b = m; }
  const passo = (pista.passo ||= pts.reduce((x, p, i) => x + p.p.distanceTo(pts[(i + 1) % n].p), 0) / n);
  let pos = (a + (s - tempo[a]) / (tempo[a + 1] - tempo[a])) - dist / passo; pos = ((pos % n) + n) % n;
  const i = Math.floor(pos);
  return tempo[i] + (tempo[i + 1] - tempo[i]) * (pos - i);
}
