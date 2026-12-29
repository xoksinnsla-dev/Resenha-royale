// Capivarão: o modelo do chefão. Corpo feito de anéis alisados; cabeça, queixo e pernas são peças soltas para animar.
import * as THREE from 'three';
import { Batch, propMaterial } from './assets.js';

const PI = Math.PI, clamp = THREE.MathUtils.clamp;
const _c = new THREE.Color(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
export const m4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
const acaso = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const mix = (a, b, t) => a + (b - a) * clamp(t, 0, 1);

// aneis: [z, altura do centro, meia largura, meia altura, quadrado] — quanto maior o último, mais "caixa"
function pele(aneis, cor, seg = 26, sub = 4) {
  const pos = [], col = [], idx = [], n = aneis.length, cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const passos = (n - 1) * sub;
  for (let s = 0; s <= passos; s++) {
    const i = Math.min(n - 2, Math.floor(s / sub)), t = s / sub - i, P = (k) => aneis[clamp(k, 0, n - 1)];
    const v = [0, 1, 2, 3, 4].map((k) => cr(P(i - 1)[k] ?? 2.2, P(i)[k] ?? 2.2, P(i + 1)[k] ?? 2.2, P(i + 2)[k] ?? 2.2, t));
    const w = Math.max(0.001, v[2]), h = Math.max(0.001, v[3]), p = 2 / Math.max(1.8, v[4]);
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const x = w * Math.sign(ca) * Math.abs(ca) ** p, y = v[1] + h * Math.sign(sa) * Math.abs(sa) ** p;
      pos.push(x, y, v[0]);
      _c.set(cor(sa, v[0], ca, s * seg + j)); col.push(_c.r, _c.g, _c.b);
    }
  }
  for (let s = 0; s < passos; s++) for (let j = 0; j < seg; j++) { const a = s * seg + j, b = s * seg + ((j + 1) % seg), c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

const PELO = { costas: '#7d4c28', lado: '#a36a3a', barriga: '#c99a63', escuro: '#54321d', focinho: '#6b4125', pe: '#3c2417' };
const tom = (a, b, t) => '#' + _c.set(a).lerp(new THREE.Color(b), clamp(t, 0, 1)).getHexString();
const fio = (n, k = 0.1) => 1 - k / 2 + acaso(n) * k;
function pelagem(sa, z, n) {
  const base = sa > 0.25 ? tom(PELO.lado, PELO.costas, (sa - 0.25) / 0.6) : sa < -0.35 ? tom(PELO.lado, PELO.barriga, (-0.35 - sa) / 0.5) : PELO.lado;
  _c.set(base).multiplyScalar(fio(n, 0.13));
  return '#' + _c.getHexString();
}

let pecas = null;
function geometrias() {
  if (pecas) return pecas;
  const esf = new THREE.SphereGeometry(1, 12, 8), bola = new THREE.SphereGeometry(1, 7, 5), cone = new THREE.ConeGeometry(1, 1, 4, 1, true).translate(0, 0.5, 0), cone3 = new THREE.ConeGeometry(1, 1, 8), cil = new THREE.CylinderGeometry(1, 1, 1, 18), cubo = new THREE.BoxGeometry(1, 1, 1), oct = new THREE.OctahedronGeometry(1, 0);
  const G = {};
  // ---- tronco: barril pesado, sem rabo
  G.tronco = pele([[-2.12, 0.02, 0.05, 0.06, 2.2], [-2.02, 0.03, 0.56, 0.6, 2.3], [-1.7, 0.05, 1.0, 0.98, 2.4], [-1.1, 0.04, 1.2, 1.12, 2.4], [-0.35, 0.02, 1.26, 1.12, 2.4], [0.4, 0.08, 1.18, 1.08, 2.4], [0.95, 0.22, 1.0, 1.0, 2.3], [1.4, 0.38, 0.8, 0.84, 2.2], [1.72, 0.48, 0.55, 0.62, 2.2], [1.8, 0.48, 0.001, 0.001, 2.2]], (sa, z, ca, n) => pelagem(sa, z, n), 24, 3);
  // tufos: a silhueta fica peluda
  const T = new Batch(), V = G.tronco.attributes.position, N3 = G.tronco.attributes.normal, _n = new THREE.Vector3(), _t = new THREE.Vector3(), _s = new THREE.Vector3(), B3 = new THREE.Matrix4();
  for (let i = 0, k = 0; i < 1600 && k < 210; i++) {
    const v = (acaso(i) * V.count) | 0;
    _n.fromBufferAttribute(N3, v);
    if (_n.y < -0.15 || V.getZ(v) > 1.45 || V.getZ(v) < -1.95) continue;
    // o fio deita para trás, saindo um pouco da pele
    _t.set(0, 0, -1).addScaledVector(_n, _n.z).normalize().addScaledVector(_n, 0.1 + acaso(i + 5) * 0.1).normalize();
    _s.crossVectors(_t, _n).normalize(); _n.crossVectors(_s, _t);
    const w = 0.13 + acaso(i + 7) * 0.07, h = 0.34 + acaso(i + 3) * 0.2;
    B3.makeBasis(_s.clone().multiplyScalar(w), _t.clone().multiplyScalar(h), _n.clone().multiplyScalar(0.05)).setPosition(V.getX(v) - _n.x * 0.02, V.getY(v) - _n.y * 0.02, V.getZ(v) - _n.z * 0.02);
    T.add(cone, B3.clone(), pelagem(clamp(V.getY(v), -1, 1), 0, i + 40));
    k++;
  }
  G.tufos = T.build();
  // corrente de ouro com medalhão
  const C = new Batch(), elo = new THREE.TorusGeometry(0.1, 0.036, 4, 8);
  for (let i = 0; i < 26; i++) { const a = (i / 26) * PI * 2; C.add(elo, m4(Math.sin(a) * 0.95, 0.32 + Math.cos(a) * 1.0, 1.22 - Math.cos(a) * 0.3, 0.3, i % 2 ? PI / 2 : 0.2, -a, 1.15, 1.35, 1.15), i % 2 ? '#ffd23f' : '#f0b429'); }
  C.add(cil, m4(0, -0.92, 1.62, PI / 2 - 0.3, 0, 0, 0.4, 0.1, 0.4), '#ffd23f');
  C.add(cil, m4(0, -0.9, 1.68, PI / 2 - 0.3, 0, 0, 0.33, 0.06, 0.33), '#e63964');
  { // o "R" da resenha
    const R = new THREE.Matrix4().compose(new THREE.Vector3(0, -0.89, 1.725), _q.setFromEuler(_e.set(-0.3, 0, 0)), new THREE.Vector3(1, 1, 1)).clone(), letra = (...q) => C.add(cubo, R.clone().multiply(m4(...q)), '#ffd23f');
    letra(-0.1, 0, 0, 0, 0, 0, 0.075, 0.36, 0.05); letra(0.01, 0.145, 0, 0, 0, 0, 0.2, 0.07, 0.05); letra(0.01, 0.0, 0, 0, 0, 0, 0.2, 0.07, 0.05); letra(0.11, 0.075, 0, 0, 0, 0, 0.07, 0.16, 0.05); letra(0.075, -0.1, 0, 0, 0, 0.5, 0.075, 0.19, 0.05);
  }
  G.corrente = C.build();
  // ---- cabeça: caixote alto e focinho quadrado
  G.cabeca = pele([[-0.5, 0.0, 0.42, 0.44, 2.3], [-0.2, 0.04, 0.72, 0.68, 2.5], [0.2, 0.1, 0.77, 0.7, 2.7], [0.55, 0.04, 0.71, 0.6, 2.9], [0.92, -0.05, 0.62, 0.48, 3.2], [1.3, -0.09, 0.6, 0.43, 3.4], [1.55, -0.11, 0.56, 0.38, 3.2], [1.69, -0.12, 0.4, 0.26, 2.6], [1.75, -0.12, 0.001, 0.001, 2.2]], (sa, z, ca, n) => {
    const k = z > 0.55 ? (z - 0.55) / 0.7 : 0;
    _c.set(pelagem(sa * 0.9 + 0.1, z, n)).lerp(new THREE.Color(PELO.focinho), clamp(k, 0, 0.85));
    return '#' + _c.getHexString();
  }, 24, 3);
  const D = new Batch();
  for (const s of [-1, 1]) {
    // orelhas pequenas e redondas, lá atrás
    D.add(esf, m4(s * 0.56, 0.78, -0.12, 0.2, s * 0.5, -s * 0.35, 0.19, 0.23, 0.09), PELO.lado);
    D.add(esf, m4(s * 0.59, 0.78, -0.06, 0.2, s * 0.5, -s * 0.35, 0.12, 0.15, 0.07), '#3b2114');
    // narinas
    D.add(esf, m4(s * 0.2, 0.09, 1.755, 0.2, s * 0.3, 0, 0.09, 0.07, 0.03), '#120906');
    for (let i = 0; i < 7; i++) D.add(cone, m4(s * (0.66 + acaso(i) * 0.05), -0.42 + i * 0.13, 0.12 - acaso(i + 4) * 0.25, -1.45, 0, -s * 0.35, 0.09, 0.42, 0.04), tom(PELO.lado, PELO.costas, acaso(i + 8)));
  }
  D.add(esf, m4(0, 0.05, 1.62, 0, 0, 0, 0.42, 0.2, 0.15), '#2a1710'); // nariz
  for (let i = 0; i < 12; i++) D.add(cone, m4((acaso(i) - 0.5) * 0.8, 0.76, -0.3 + acaso(i + 30) * 0.55, -1.2, 0, (acaso(i + 60) - 0.5) * 0.9, 0.07, 0.36, 0.05), PELO.costas);
  G.cara = D.build();
  // olhos (aparecem quando os óculos caem)
  const O = new Batch();
  for (const s of [-1, 1]) O.add(esf, m4(s * 0.66, 0.34, 0.5, 0, 0, 0, 0.12, 0.15, 0.17), '#ffffff');
  G.olhos = O.build();
  const I = new Batch();
  for (const s of [-1, 1]) { I.add(esf, m4(s * 0.75, 0.34, 0.56, 0, 0, 0, 0.055, 0.085, 0.09), '#ffffff'); }
  G.iris = I.build();
  const S = new Batch(); // sobrancelhas bravas
  for (const s of [-1, 1]) S.add(cubo, m4(s * 0.68, 0.52, 0.5, 0.55, 0, -s * 0.25, 0.18, 0.1, 0.46), '#2e1a10');
  G.sobra = S.build();
  // óculos espelhados
  const Z = new Batch(), arco = new THREE.CylinderGeometry(0.86, 0.86, 0.36, 22, 3, true, -1.28, 2.56);
  Z.add(arco, m4(0, 0.52, -0.2, 0.06, 0, 0, 1.1, 1.1, 1.3), '#ffffff');
  G.lente = Z.build();
  { // reflexo: do roxo ao laranja, de baixo para cima
    const p = G.lente.attributes.position, c = G.lente.attributes.color, a = new THREE.Color('#ff7a2e'), b = new THREE.Color('#ff3d9a'), d = new THREE.Color('#4a3bff');
    for (let i = 0; i < p.count; i++) { const t = clamp((p.getY(i) - 0.32) / 0.4, 0, 1); _c.copy(t < 0.5 ? d : b).lerp(t < 0.5 ? b : a, t < 0.5 ? t * 2 : t * 2 - 1); c.setXYZ(i, _c.r, _c.g, _c.b); }
  }
  const H = new Batch(), aro = new THREE.TorusGeometry(0.87, 0.036, 5, 22, 2.56);
  H.add(aro, m4(0, 0.72, -0.19, PI / 2 + 0.06, 0, PI / 2 - 1.28, 1.1, 1.3, 1.2), '#15131c');
  H.add(aro, m4(0, 0.325, -0.21, PI / 2 + 0.06, 0, PI / 2 - 1.28, 1.1, 1.3, 1.2), '#15131c');
  for (const s of [-1, 1]) H.add(cubo, m4(s * 0.86, 0.55, -0.12, 0.06, 0, 0, 0.07, 0.24, 0.5), '#15131c');
  H.add(cubo, m4(0, 0.5, 0.92, 0.06, 0, 0, 0.13, 0.42, 0.07), '#15131c');
  G.armacao = H.build();
  // coroa
  const K = new Batch();
  K.add(cil, m4(0, 0, 0, 0, 0, 0, 0.5, 0.2, 0.5), '#ffd23f');
  K.add(cil, m4(0, -0.09, 0, 0, 0, 0, 0.53, 0.07, 0.53), '#f0a81e');
  K.add(cil, m4(0, 0.1, 0, 0, 0, 0, 0.45, 0.02, 0.45), '#a51f45');
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * PI * 2, x = Math.sin(a) * 0.46, z = Math.cos(a) * 0.46;
    K.add(cone3, m4(x * 1.04, 0.32, z * 1.04, z * 0.35, 0, -x * 0.35, 0.13, 0.48, 0.13), '#ffd23f');
    K.add(bola, m4(x * 1.2, 0.57, z * 1.2, 0, 0, 0, 0.065), '#fff3b0');
    K.add(oct, m4(Math.sin(a + 0.45) * 0.52, 0.02, Math.cos(a + 0.45) * 0.52, 0, a, 0, 0.07, 0.09, 0.05), i % 2 ? '#37d6ff' : '#ff3d73');
  }
  G.coroa = K.build();
  // queixo com dentões
  const Q = new Batch();
  Q.add(esf, m4(0, -0.03, 0.42, 0, 0, 0, 0.47, 0.17, 0.52), tom(PELO.focinho, PELO.barriga, 0.35));
  Q.add(esf, m4(0, 0.08, 0.45, 0, 0, 0, 0.3, 0.07, 0.4), '#e5677f');
  G.queixo = Q.build();
  const N = new Batch();
  for (const s of [-1, 1]) N.add(cubo, m4(s * 0.1, -0.55, 1.58, 0.06, 0, 0, 0.17, 0.34, 0.07), '#fff3d2');
  N.add(esf, m4(0, -0.42, 1.2, 0, 0, 0, 0.42, 0.1, 0.46), '#7c1f35');
  G.dentes = N.build();
  // pernas
  const perna = (tras) => {
    const L = new Batch(), k = tras ? 1.12 : 1;
    L.add(pele([[-1.02, 0, 0.27, 0.27, 2.2], [-0.72, 0, 0.27, 0.27, 2.2], [-0.3, 0, 0.38 * k, 0.4 * k, 2.2], [0.05, 0, 0.44 * k, 0.5 * k, 2.2], [0.3, 0, 0.3 * k, 0.36 * k, 2.2], [0.42, 0, 0.03, 0.03, 2.2]], (sa, z, ca, n) => { _c.set(tom(PELO.lado, PELO.pe, clamp((-z - 0.35) / 0.6, 0, 1))).multiplyScalar(fio(n)); return '#' + _c.getHexString(); }, 14, 3), m4(0, 0, 0, -PI / 2, 0, 0));
    L.add(esf, m4(0, -0.95, 0.12, 0, 0, 0, 0.34, 0.15, 0.42), PELO.pe);
    for (const i of tras ? [-1, 0, 1] : [-1.5, -0.5, 0.5, 1.5]) {
      L.add(bola, m4(i * 0.17, -0.97, 0.46 - Math.abs(i) * 0.03, 0, 0, 0, 0.11, 0.11, 0.18), PELO.pe);
      L.add(bola, m4(i * 0.17, -0.98, 0.61 - Math.abs(i) * 0.03, 0, 0, 0, 0.055, 0.06, 0.08), '#1a120e');
    }
    return L.build();
  };
  G.frente = perna(false); G.tras = perna(true);
  return (pecas = G);
}

export function capivarao() {
  const G = geometrias(), pelo = propMaterial(), liso = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), olho = new THREE.MeshBasicMaterial({ color: '#1a0f0a' });
  const g = new THREE.Group(), corpo = new THREE.Group(), cabeca = new THREE.Group(), queixo = new THREE.Group(), oculos = new THREE.Group(), pernas = [];
  const malha = (pai, geo, m = pelo) => { const x = new THREE.Mesh(geo, m); x.castShadow = true; pai.add(x); return x; };
  g.add(corpo);
  malha(corpo, G.tronco); malha(corpo, G.tufos); malha(corpo, G.corrente);
  cabeca.position.set(0, 0.58, 1.5);
  corpo.add(cabeca);
  malha(cabeca, G.cabeca); malha(cabeca, G.cara); malha(cabeca, G.dentes); const bravo = new THREE.Group(); // olhos bravos: só quando os óculos caem
  malha(bravo, G.sobra); malha(bravo, G.olhos);
  const iris = malha(bravo, G.iris, olho);
  bravo.visible = false; cabeca.add(bravo);
  malha(oculos, G.lente, liso); malha(oculos, G.armacao);
  cabeca.add(oculos);
  const coroa = malha(cabeca, G.coroa);
  coroa.position.set(0, 0.92, 0.14); coroa.rotation.set(-0.06, 0.3, 0.1); coroa.scale.setScalar(1.12);
  queixo.position.set(0, -0.45, 0.62);
  malha(queixo, G.queixo);
  cabeca.add(queixo);
  for (const [x, z, t] of [[-0.72, 0.95, 0], [0.72, 0.95, 0], [-0.76, -1.25, 1], [0.76, -1.25, 1]]) {
    const p = new THREE.Group(); p.position.set(x, -0.42, z); p.rotation.order = 'YXZ';
    malha(p, t ? G.tras : G.frente); corpo.add(p); pernas.push(p);
  }
  corpo.position.y = ALTO;
  g.userData = { corpo, cabeca, queixo, oculos, coroa, pernas, bravo, iris, olho };
  g.userData.solta = () => { liso.dispose(); olho.dispose(); };
  return g;
}
export const ALTO = 1.5; // altura do meio do corpo com ela de pé
