// Enfeites da Temporada 1 no mapa: "2027" gigante preso em balões, arcos de balão e chapéu de festa. Nada disso segura tiro nem jogador.
import * as THREE from 'three';
import { LARGADA } from './layout.js';
import { chapa } from './armas.js';
import { ALGARISMO } from './armasfesta.js';

const TAU = Math.PI * 2, BAL = ['#ffd23f', '#fffaf0', '#c08bff', '#ff5d8f'];
const bola = new THREE.SphereGeometry(1, 12, 9), gomo = new THREE.ConeGeometry(1, 1, 6);
const M = (x, y, z, sx = 1, sy = sx, sz = sx, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz));

// algarismos em pé, virados para +Z e -Z, com altura h
function numero(bt, txt, x, y, z, h, ry, cor, borda) {
  const G = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  [...txt].forEach((d, i) => { for (const f of ALGARISMO[d]()) for (const [e, c, k] of [[0.3, borda, 1.0], [0.36, cor, 0.985]]) {
    const g = chapa(f, e, c, 0.02); g.applyMatrix4(new THREE.Matrix4().makeRotationY(-Math.PI / 2)); // o contorno olha para ±Z
    bt.add(g, G.clone().multiply(M(((txt.length - 1) / 2 - i) * h * 0.72, 0, 0, h * k, h * k, h * (k < 1 ? 1 : 0.9))));
  } });
}
const balao = (bt, x, y, z, r, c) => { bt.add(bola, M(x, y, z, r, r * 1.15, r), c); bt.add(gomo, M(x, y - r * 1.2, z, r * 0.16, r * 0.2, r * 0.16), c); };
function arco(B, x, z, w, h, ry) {
  const bt = B.batch(x, z), c = Math.cos(ry), s = Math.sin(ry), y0 = B.ground(x, z);
  for (let i = 0; i <= 26; i++) { const a = (i / 26) * Math.PI, u = -Math.cos(a) * w * 0.5, v = Math.sin(a) * h; for (let k = 0; k < 2; k++) balao(bt, x + u * c + (k - 0.5) * 0.36 * s, y0 + v + 0.24, z - u * s + (k - 0.5) * 0.36 * c, 0.25 + ((i * 7 + k * 3) % 5) * 0.028, BAL[(i + k) % 4]); }
}
export function poeFesta(B) {
  // sobre a praça: 2027 flutuando, com cachos de balão e fitas
  const cartaz = (x, y, z, h, ry) => {
    const bt = B.batch(x, z), c = Math.cos(ry), s = Math.sin(ry); for (const l of [-1, 1]) numero(bt, '2027', x + l * s * h * 0.19, y, z + l * c * h * 0.19, h, ry + (l > 0 ? Math.PI : 0), '#ffd23f', '#5b2bd6'); // um para cada lado, para ler dos dois
    for (let i = 0; i < 4; i++) { const u = (i - 1.5) * h * 0.72, X = x + u * c, Z = z - u * s; for (let j = 0; j < 7; j++) { const a = (j / 7) * TAU + i, r = j ? h * 0.2 : 0; balao(bt, X + Math.cos(a) * r, y + h * (1.5 + (j % 3) * 0.1), Z + Math.sin(a) * r, h * 0.12, BAL[(i + j) % 4]); bt.beam([X + Math.cos(a) * r, y + h * 1.4, Z + Math.sin(a) * r], [X, y + h * 0.98, Z], 0.035, '#fff7ea'); } }
  };
  cartaz(-15, B.ground(-15, 15) + 13, 15, 4.6, 0); cartaz(LARGADA.x, LARGADA.h + 9.6, LARGADA.z, 3, 0);
  for (const [dx, dz, ry] of [[0, 17.5, 0], [0, -17.5, 0], [16, 0, Math.PI / 2], [-16.5, 0, Math.PI / 2]]) arco(B, LARGADA.x + dx, LARGADA.z + dz, 5.4, 4, ry);
  for (const [x, z, ry] of [[-15, 33.5, 0], [-15, -4.5, 0]]) arco(B, x, z, 6.4, 4.6, ry);
}
// chapeuzinho de festa para cabeça de cachorro ou de capivara (y para cima)
let geoCh = null, matCh = null;
export function chapeu(h = 1) {
  if (!geoCh) {
    geoCh = new THREE.ConeGeometry(0.36, 1, 16, 5); const p = geoCh.attributes.position, c = new Float32Array(p.count * 3), k = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.5, a = Math.atan2(p.getZ(i), p.getX(i)); k.set(Math.floor(y * 5 + (a / TAU) * 2 + 9) % 2 ? '#ff3d73' : '#ffd23f'); c.set([k.r, k.g, k.b], i * 3); }
    geoCh.translate(0, 0.5, 0); geoCh.setAttribute('color', new THREE.BufferAttribute(c, 3)); matCh = new THREE.MeshLambertMaterial({ vertexColors: true });
  }
  const g = new THREE.Group(), m = new THREE.Mesh(geoCh, matCh), t = new THREE.Mesh(bola, new THREE.MeshLambertMaterial({ color: '#fffaf0' })); t.position.y = 1; t.scale.setScalar(0.13); g.add(m, t); g.scale.setScalar(h); return g;
}
