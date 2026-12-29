// Carros abertos de 4 lugares (conversível e jipe) e moto de 2, com portas que abrem, bancos e volante.
import * as THREE from 'three';
import { part, box, ball, cyl } from './powers.js';
import { propMaterial } from './assets.js';

// junta muitas peças pintadas numa malha só (um desenho por carro em vez de cinquenta)
class Lata {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, cor, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(), m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    g.applyMatrix4(m);
    const c = new THREE.Color(cor), P = g.attributes.position.array, N = g.attributes.normal.array;
    for (let i = 0; i < P.length; i += 3) { this.p.push(P[i], P[i + 1], P[i + 2]); this.n.push(N[i], N[i + 1], N[i + 2]); this.c.push(c.r, c.g, c.b); }
    g.dispose();
    return this;
  }
  // perfil visto de lado (pontos [z, y]) com largura de x0 a x1 e quinas arredondadas
  perfil(pts, x0, x1, cor, q = 0.035, furos = []) {
    const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
    for (const f of furos) s.holes.push(f);
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, x1 - x0 - q * 2), bevelEnabled: q > 0, bevelSize: q, bevelThickness: q, bevelOffset: -q, bevelSegments: 2, curveSegments: 10 });
    g.rotateY(-Math.PI / 2);
    return this.add(g, cor, x1 - q, 0, 0);
  }
  tubo(a, b, r, cor) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    return this.add(new THREE.CylinderGeometry(r, r, l, 8), cor, (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2, e.x, e.y, e.z);
  }
  fim() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    return g;
  }
}
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (a, b, h, s = 16) => new THREE.CylinderGeometry(a, b, h, s);
const S = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
// arco da roda no perfil, da frente para trás ou ao contrário
const arco = (z, y, r, de, ate, n = 9) => Array.from({ length: n + 1 }, (_, i) => { const a = de + ((ate - de) * i) / n; return [z + Math.cos(a) * r, y + Math.sin(a) * r]; });

export const BANCOS = [ // x para a esquerda do carro, z para a frente; quadril de quem senta
  { x: 0.4, z: -0.02, porta: 0 }, { x: -0.4, z: -0.02, porta: 1 }, { x: 0.4, z: -0.88, porta: 2 }, { x: -0.4, z: -0.88, porta: 3 },
];
const PRETO = '#1d1c22', CROMO = '#cdd2d9', COURO = '#efe0c4', COURO2 = '#d9c5a0', PNEU = '#1b1a1f';
const guarda = new Map();

function banco(L, x, z, y, cor, cor2) {
  L.add(B(0.52, 0.16, 0.5), cor, x, y, z + 0.1).add(B(0.4, 0.05, 0.42), cor2, x, y + 0.085, z + 0.11);
  L.add(B(0.52, 0.52, 0.14), cor, x, y + 0.3, z - 0.2, -0.16).add(B(0.38, 0.42, 0.04), cor2, x, y + 0.32, z - 0.122, -0.16);
}

function conversivel(cor) {
  const L = new Lata(), esc = new THREE.Color(cor).multiplyScalar(0.72), R = 0.43;
  // assoalho e soleira
  L.add(B(1.62, 0.1, 2.5), PRETO, 0, 0.27, -0.2);
  for (const s of [-1, 1]) L.add(B(0.12, 0.2, 2.1), esc, s * 0.87, 0.31, -0.15);
  // frente: bloco do meio e para-lamas com o arco da roda
  const capo = [[0.78, 0.3], [2.12, 0.34], [2.17, 0.5], [2.14, 0.72], [2.0, 0.82], [1.4, 0.92], [0.78, 0.97]];
  L.perfil(capo, -0.6, 0.6, cor, 0.05);
  const lama = [[0.78, 0.3], ...arco(1.42, 0.36, R, Math.PI, 0), [2.1, 0.38], [2.15, 0.5], [2.1, 0.76], [1.95, 0.85], [1.42, 0.93], [0.78, 0.95]];
  L.perfil(lama, 0.55, 0.95, cor, 0.05); L.perfil(lama, -0.95, -0.55, cor, 0.05);
  L.add(B(0.05, 0.02, 1.05), esc, 0.34, 0.965, 1.32, 0.085).add(B(0.05, 0.02, 1.05), esc, -0.34, 0.965, 1.32, 0.085);
  // traseira: porta-malas e para-lamas
  const mala = [[-1.22, 0.3], [-2.08, 0.36], [-2.15, 0.52], [-2.1, 0.86], [-1.98, 0.95], [-1.22, 0.99]];
  L.perfil(mala, -0.6, 0.6, cor, 0.05);
  const lamaT = [[-1.13, 0.36], [-1.13, 0.96], [-1.5, 0.99], [-1.98, 0.93], [-2.09, 0.84], [-2.14, 0.5], [-2.08, 0.38], ...arco(-1.56, 0.36, R, Math.PI, 0).slice(1)];
  L.perfil(lamaT, 0.55, 0.95, cor, 0.05); L.perfil(lamaT, -0.95, -0.55, cor, 0.05);
  L.add(B(1.6, 0.1, 0.16), PRETO, 0, 1.0, -1.24); // capota recolhida
  L.add(C(0.11, 0.11, 1.5, 12), '#3a3844', 0, 1.02, -1.36, 0, 0, Math.PI / 2);
  // para-choques, grade, placa, faróis
  for (const [z, d] of [[2.17, 1], [-2.16, -1]]) L.add(B(1.86, 0.14, 0.12), CROMO, 0, 0.42, z).add(B(0.44, 0.13, 0.02), '#f4f4ef', 0, 0.44, z + d * 0.07).add(B(0.3, 0.05, 0.022), '#2a3a66', 0, 0.44, z + d * 0.072);
  L.add(B(0.92, 0.17, 0.05), PRETO, 0, 0.62, 2.155); for (let i = -4; i <= 4; i++) L.add(B(0.022, 0.15, 0.03), CROMO, i * 0.1, 0.62, 2.18);
  for (const s of [-1, 1]) {
    L.add(C(0.145, 0.145, 0.08, 18), CROMO, s * 0.71, 0.64, 2.12, Math.PI / 2);
    L.add(B(0.16, 0.06, 0.04), '#ff9a3d', s * 0.72, 0.5, 2.165);
    L.add(B(0.3, 0.12, 0.05), '#c4161c', s * 0.7, 0.72, -2.135).add(B(0.1, 0.12, 0.052), '#ffe9c9', s * 0.49, 0.72, -2.136);
  }
  // painel, console e bancos
  L.perfil([[0.52, 0.74], [0.8, 0.66], [0.84, 0.98], [0.62, 1.0], [0.52, 0.92]], -0.82, 0.82, '#3a2a24', 0.03);
  L.add(C(0.07, 0.07, 0.02, 14), '#f4f1ea', 0.32, 0.9, 0.51, Math.PI / 2 - 0.2).add(C(0.07, 0.07, 0.02, 14), '#f4f1ea', 0.5, 0.9, 0.51, Math.PI / 2 - 0.2).add(B(0.24, 0.12, 0.03), '#7fb7d8', 0, 0.86, 0.52);
  L.add(B(0.14, 0.12, 0.62), '#3a2a24', 0, 0.38, 0.22).add(C(0.012, 0.012, 0.16, 6), CROMO, 0, 0.52, 0.3).add(S(0.03, 8, 6), PRETO, 0, 0.61, 0.3);
  banco(L, 0.4, -0.02, 0.4, COURO, COURO2); banco(L, -0.4, -0.02, 0.4, COURO, COURO2);
  L.add(B(1.42, 0.16, 0.5), COURO, 0, 0.42, -0.78).add(B(1.42, 0.5, 0.14), COURO, 0, 0.72, -1.08, -0.16);
  for (const s of [-1, 1]) L.add(B(0.5, 0.05, 0.42), COURO2, s * 0.4, 0.505, -0.77).add(B(0.5, 0.4, 0.04), COURO2, s * 0.4, 0.74, -1.0, -0.16);
  // moldura do para-brisa e retrovisor
  for (const s of [-1, 1]) L.tubo([s * 0.84, 0.95, 0.82], [s * 0.72, 1.44, 0.5], 0.028, cor);
  L.tubo([-0.72, 1.44, 0.5], [0.72, 1.44, 0.5], 0.028, cor); L.add(B(0.22, 0.07, 0.03), PRETO, 0, 1.38, 0.5);
  // coluna no meio, onde as portas batem
  for (const s of [-1, 1]) L.add(B(0.1, 0.5, 0.06), esc, s * 0.87, 0.62, -0.3);
  const vidro = [[-0.8, 0.98, 0.81], [0.8, 0.98, 0.81], [0.71, 1.42, 0.52], [-0.71, 1.42, 0.52]];
  return { L, vidro, roda: 0.35, eixos: [1.42, -1.56], bitola: 0.8, portas: [[0.76, -0.27, 0.3, 0.95], [-0.33, -1.13, 0.3, 0.96]], volante: [0.4, 0.92, 0.42], farol: [0.71, 0.64, 2.165, 0.115], x: 0.9, y0: 0 };
}

function jipe(cor) {
  const L = new Lata(), esc = new THREE.Color(cor).multiplyScalar(0.7), R = 0.5, H = 0.06;
  L.add(B(1.6, 0.12, 3.5), PRETO, 0, 0.32, 0);
  for (const s of [-1, 1]) L.add(B(0.16, 0.07, 1.9), PRETO, s * 0.95, 0.3, -0.18);
  L.perfil([[0.76, 0.36], [1.98, 0.38], [2.0, 0.96], [1.9, 1.02], [0.76, 1.08]], -0.64, 0.64, cor, 0.035);
  // para-lamas soltos, de borracha
  for (const s of [-1, 1]) for (const z of [1.36, -1.5]) {
    const a = arco(z, 0.4, R + 0.09, Math.PI * 0.98, Math.PI * 0.02), b = arco(z, 0.4, R, Math.PI * 0.02, Math.PI * 0.98);
    L.perfil([...a, ...b], s > 0 ? 0.62 : -1.02, s > 0 ? 1.02 : -0.62, PRETO, 0.02);
  }
  // caixa de trás
  const cx = [[-1.06, 0.36], [-1.06, 1.06], [-2.0, 1.06], [-2.02, 0.42], ...arco(-1.5, 0.4, R, 0, Math.PI).filter(([z]) => z > -2 && z < -1.07).reverse()];
  L.perfil([[-1.06, 0.62], [-1.06, 1.06], [-2.0, 1.06], [-2.0, 0.62], [-1.9, 0.42], [-2.0, 0.42]].slice(0, 4), 0.72, 0.94, cor, 0.03); L.perfil([[-1.06, 0.62], [-1.06, 1.06], [-2.0, 1.06], [-2.0, 0.62]], -0.94, -0.72, cor, 0.03);
  L.add(B(1.8, 0.62, 0.1), cor, 0, 0.72, -2.0).add(B(1.5, 0.5, 0.86), esc, 0, 0.62, -1.56);
  // estepe
  L.add(new THREE.TorusGeometry(0.29, 0.11, 8, 18), PNEU, 0, 0.86, -2.17).add(C(0.2, 0.2, 0.12, 14), CROMO, 0, 0.86, -2.15, Math.PI / 2).add(S(0.07, 8, 6), PRETO, 0, 0.86, -2.22);
  // grade com sete frestas, faróis redondos, para-choque com guincho
  L.add(B(1.26, 0.56, 0.05), cor, 0, 0.72, 2.0); for (let i = -3; i <= 3; i++) L.add(B(0.055, 0.36, 0.03), PRETO, i * 0.1, 0.74, 2.02);
  for (const s of [-1, 1]) L.add(C(0.15, 0.15, 0.06, 18), CROMO, s * 0.48, 0.78, 2.03, Math.PI / 2).add(S(0.045, 8, 6), '#ff9a3d', s * 0.48, 0.55, 2.03).add(B(0.1, 0.2, 0.05), '#c4161c', s * 0.8, 0.84, -2.06);
  L.add(B(1.94, 0.18, 0.2), PRETO, 0, 0.42, 2.12).add(C(0.07, 0.07, 0.4, 10), '#6d727b', 0, 0.56, 2.14, 0, 0, Math.PI / 2).add(B(1.8, 0.16, 0.16), PRETO, 0, 0.42, -2.08);
  for (const s of [-1, 1]) L.tubo([s * 0.3, 0.5, 2.2], [s * 0.3, 0.98, 2.16], 0.03, PRETO); L.tubo([-0.3, 0.98, 2.16], [0.3, 0.98, 2.16], 0.03, PRETO);
  for (const s of [-1, 1]) L.add(B(0.05, 0.04, 0.16), PRETO, s * 0.56, 1.07, 1.5);
  // painel e bancos
  L.perfil([[0.54, 0.8], [0.8, 0.72], [0.82, 1.08], [0.58, 1.08]], -0.8, 0.8, '#26252c', 0.03);
  L.add(C(0.075, 0.075, 0.02, 14), '#f4f1ea', 0.4, 0.97, 0.545, Math.PI / 2 - 0.1).add(B(0.3, 0.1, 0.02), '#ff9a3d', -0.1, 0.96, 0.55);
  for (const s of [-1, 1]) banco(L, s * 0.4, -0.02, 0.46, '#3a3a42', '#55555f');
  L.add(B(1.42, 0.16, 0.5), '#3a3a42', 0, 0.48, -0.78).add(B(1.42, 0.5, 0.14), '#3a3a42', 0, 0.78, -1.08, -0.16);
  for (const s of [-1, 1]) L.add(B(0.5, 0.05, 0.42), '#55555f', s * 0.4, 0.565, -0.77);
  // santantônio por cima de todo mundo e moldura do vidro
  const T = 2.02;
  for (const s of [-1, 1]) { L.tubo([s * 0.84, 1.06, 0.74], [s * 0.78, 1.5, 0.62], 0.032, PRETO); L.tubo([s * 0.78, 1.5, 0.62], [s * 0.76, T, 0.3], 0.032, PRETO); L.tubo([s * 0.76, T, 0.3], [s * 0.76, T, -1.15], 0.034, PRETO); L.tubo([s * 0.76, T, -1.15], [s * 0.84, 1.04, -1.6], 0.034, PRETO); L.tubo([s * 0.76, T, -0.42], [s * 0.86, 0.6, -0.3], 0.034, PRETO); }
  for (const z of [0.3, -0.42, -1.15]) L.tubo([-0.76, T, z], [0.76, T, z], 0.034, PRETO); L.tubo([-0.78, 1.5, 0.62], [0.78, 1.5, 0.62], 0.03, PRETO);
  for (const x of [-0.45, -0.15, 0.15, 0.45]) L.add(C(0.085, 0.07, 0.08, 12), '#fff3c4', x, T + 0.09, 0.32, Math.PI / 2);
  const vidro = [[-0.8, 1.08, 0.74], [0.8, 1.08, 0.74], [0.76, 1.48, 0.63], [-0.76, 1.48, 0.63]];
  return { L, vidro, roda: 0.41, eixos: [1.36, -1.5], bitola: 0.82, portas: [[0.74, -0.27, 0.36, 0.98], [-0.33, -1.04, 0.36, 0.98]], volante: [0.4, 0.99, 0.42], farol: [0.48, 0.78, 2.07, 0.12], x: 0.88, y0: H };
}

function porta(cor, l, y0, y1, cromo) {
  const L = new Lata(), esc = new THREE.Color(cor).multiplyScalar(0.72); // dobradiça em z=0, a porta vai para trás
  L.perfil([[-0.015, y0], [-0.015, y1], [-l + 0.015, y1], [-l + 0.015, y0 + 0.02]], -0.05, 0.05, cor, 0.025);
  L.add(B(0.02, (y1 - y0) * 0.7, l * 0.8), '#5a4636', -0.055, (y0 + y1) / 2, -l / 2).add(B(0.05, 0.05, l * 0.36), '#3a2a24', -0.075, y1 - 0.16, -l * 0.5);
  L.add(B(0.03, 0.035, 0.15), cromo, 0.062, y1 - 0.13, -l + 0.16).add(B(0.012, 0.02, l * 0.92), esc, 0.052, y0 + 0.2, -l / 2);
  return L;
}

const vidroMat = () => (vidroMat.m ||= new THREE.MeshLambertMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false }));
const farolMat = () => (farolMat.m ||= new THREE.MeshLambertMaterial({ color: '#fff6cf', emissive: '#b89a48' }));

function rodaGeo(r, jip) {
  const k = 'roda' + r;
  if (!guarda.has(k)) {
    const L = new Lata(), h = Math.PI / 2, w = jip ? 0.27 : 0.23;
    L.add(new THREE.TorusGeometry(r * 0.74, r * 0.27, 10, 22), PNEU, 0, 0, 0, 0, h, 0, 1, 1, (w / 2) / (r * 0.27));
    L.add(C(r * 0.6, r * 0.6, w * 0.7, 18), '#5b5f69', 0, 0, 0, 0, 0, h);
    for (const s of [-1, 1]) {
      L.add(C(r * 0.56, r * 0.6, 0.03, 18), CROMO, s * w * 0.37, 0, 0, 0, 0, -s * h);
      for (let i = 0; i < 5; i++) L.add(B(0.03, r * 0.42, r * 0.17), jip ? '#3a3d45' : '#8e95a1', s * w * 0.42, Math.cos((i * Math.PI * 2) / 5) * r * 0.3, Math.sin((i * Math.PI * 2) / 5) * r * 0.3, (i * Math.PI * 2) / 5);
      L.add(C(r * 0.13, r * 0.15, 0.05, 10), cromoEsc, s * w * 0.42, 0, 0, 0, 0, h);
    }
    if (jip) for (let i = 0; i < 14; i++) L.add(B(w * 0.96, 0.03, 0.07), '#26252b', 0, Math.cos(i * Math.PI / 7) * r * 0.99, Math.sin(i * Math.PI / 7) * r * 0.99, i * Math.PI / 7);
    guarda.set(k, L.fim());
  }
  return guarda.get(k);
}
const cromoEsc = '#9aa1ac';

// devolve o carro montado: portas[i] gira em rotation.y, volante em rotation.z, rodas em rotation.x (as da frente esterçam no pai)
export function fazCarro(estilo, cor) {
  const k = estilo + cor;
  let M = guarda.get(k);
  if (!M) {
    const d = (estilo === 'jipe' ? jipe : conversivel)(cor);
    M = { ...d, corpo: d.L.fim(), porta: d.portas.map(([a, b, y0, y1]) => { const l = a - b; return [porta(cor, l, y0, y1, estilo === 'jipe' ? PRETO : CROMO).fim(), a]; }) };
    const v = d.vidro, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...v[0], ...v[1], ...v[2], ...v[0], ...v[2], ...v[3]], 3)); g.computeVertexNormals(); M.vidroG = g;
    guarda.set(k, M);
  }
  const g = new THREE.Group(), mat = propMaterial(), corpo = new THREE.Mesh(M.corpo, mat);
  corpo.castShadow = true;
  g.add(corpo, new THREE.Mesh(M.vidroG, vidroMat()));
  for (const s of [-1, 1]) part(g, ball(M.farol[3], 12), farolMat(), s * M.farol[0], M.farol[1], M.farol[2] - 0.03).scale.z = 0.45;
  const wheels = [], frente = [];
  for (const [i, z] of M.eixos.entries()) for (const s of [1, -1]) {
    const e = new THREE.Group(), r = new THREE.Mesh(rodaGeo(M.roda, estilo === 'jipe'), mat);
    e.position.set(s * M.bitola, M.roda, z); e.add(r); g.add(e); wheels.push(r); if (!i) frente.push(e);
  }
  const portas = [];
  for (const [geo2, z] of M.porta) for (const s of [1, -1]) {
    const p = new THREE.Group(); p.position.set(s * M.x, 0, z);
    const m = new THREE.Mesh(geo2, mat); m.scale.x = s; // a do outro lado é espelhada
    if (s < 0) { m.geometry = espelha(geo2); m.scale.x = 1; }
    p.add(m); p.userData.lado = s; g.add(p); portas.push(p);
  }
  const vol = new THREE.Group(), [vx, vy, vz] = M.volante, aro = new THREE.Group();
  vol.position.set(vx, vy, vz); vol.rotation.x = -0.42; vol.add(aro);
  part(aro, volanteGeo(), '#1d1c22'); part(aro, box(0.3, 0.03, 0.02), '#cdd2d9'); part(aro, box(0.03, 0.15, 0.02), '#cdd2d9', 0, -0.075, 0); part(aro, ball(0.045, 10), '#e63946', 0, 0, -0.005).scale.z = 0.5;
  part(vol, cyl(0.02, 0.02, 0.2, 8), '#26252c', 0, 0, 0.1).rotation.x = Math.PI / 2;
  g.add(vol);
  return { g, wheels, frente, portas, volante: aro, y0: M.y0, vidro: g.children[1] };
}
const volanteGeo = () => (volanteGeo.g ||= new THREE.TorusGeometry(0.165, 0.021, 8, 22));
const esp = new Map();
function espelha(g) {
  if (esp.has(g)) return esp.get(g);
  const e = g.clone(), P = e.attributes.position.array, N = e.attributes.normal.array, K = e.attributes.color.array;
  for (let i = 0; i < P.length; i += 9) { // troca dois cantos para a face continuar virada para fora
    for (const A of [P, N, K]) for (let j = 0; j < 3; j++) { const t = A[i + 3 + j]; A[i + 3 + j] = A[i + 6 + j]; A[i + 6 + j] = t; }
    for (let v = 0; v < 9; v += 3) { P[i + v] *= -1; N[i + v] *= -1; }
  }
  esp.set(g, e);
  return e;
}
