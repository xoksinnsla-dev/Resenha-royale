// Orelhões da Resenha: telefones públicos espalhados pela ilha, de onde o time chama de volta quem morreu.
import * as THREE from 'three';
import { Batch } from './assets.js';
import { distToRoad } from './layout.js';

export const ORELHOES = [
  [-14.5, -1], [130.5, 76], [113, -119.5], [-144.5, -85.5], [2, 228.5], [-107, 142.5],
  [-201, -3.5], [219.5, -10], [-19, -182.5], [58, -49.5], [45.5, 53],
].map(([x, z]) => ({ x, z }));

const _q = new THREE.Quaternion(), _e = new THREE.Euler();
const m4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

let modelo = null;
function geometria() {
  if (modelo) return modelo;
  const B = new Batch(), PI = Math.PI, cil = (n) => new THREE.CylinderGeometry(1, 1, 1, n), cubo = new THREE.BoxGeometry(1, 1, 1), esf = new THREE.SphereGeometry(1, 12, 8);
  B.add(cil(16), m4(0, 0.06, 0, 0, 0, 0, 0.72, 0.12, 0.72), '#aab0b8');
  B.add(cil(10), m4(0, 1.25, -0.5, 0, 0, 0, 0.075, 2.5, 0.075), '#3b5bff');
  // concha: por fora amarela com faixa rosa, por dentro azul clarinha
  const abre = 0.98, casca = (r) => new THREE.SphereGeometry(r, 26, 14, PI / 2 + abre, PI * 2 - abre * 2, 0, PI * 0.71);
  const fora = casca(0.72), n = fora.attributes.position.count, cor = new Float32Array(n * 3), A = new THREE.Color('#ffd23f'), R = new THREE.Color('#ff3d73');
  for (let i = 0; i < n; i++) { const y = fora.attributes.position.getY(i), c = y > -0.02 && y < 0.17 ? R : A; cor.set([c.r, c.g, c.b], i * 3); }
  fora.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  B.add(fora, m4(0, 1.98, -0.02, 0, 0, 0, 1, 1.02, 1));
  const dentro = casca(0.68), ix = dentro.index.array, nr = dentro.attributes.normal.array;
  for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  for (let i = 0; i < nr.length; i++) nr[i] *= -1;
  B.add(dentro, m4(0, 1.98, -0.02, 0, 0, 0, 1, 1.02, 1), '#bfe6ff');
  // borda da concha
  const arco = new THREE.TorusGeometry(0.7, 0.028, 6, 14, PI * 0.71);
  for (const s of [-1, 1]) B.add(arco, m4(0, 1.98, -0.02, 0, -PI / 2 + s * abre, PI / 2 - PI * 0.71, 1, 1.02, 1), '#ff3d73');
  // telefone
  B.add(cubo, m4(0, 1.78, -0.5, 0, 0, 0, 0.34, 0.5, 0.16), '#2b2a4a');
  B.add(cubo, m4(0, 1.95, -0.415, 0, 0, 0, 0.22, 0.09, 0.02), '#9dffb0');
  for (let i = 0; i < 9; i++) B.add(cubo, m4(0.02 + ((i % 3) - 0.2) * 0.06, 1.83 - Math.floor(i / 3) * 0.06, -0.415, 0, 0, 0, 0.035, 0.035, 0.02), '#fff7ea');
  B.add(cil(8), m4(-0.115, 1.78, -0.39, 0, 0, 0, 0.026, 0.3, 0.026), '#15131c');
  for (const s of [-1, 1]) B.add(esf, m4(-0.115, 1.78 + s * 0.15, -0.375, 0, 0, 0, 0.05, 0.042, 0.055), '#15131c');
  // plaquinha no alto
  B.add(cil(20), m4(0, 2.95, -0.5, PI / 2, 0, 0, 0.27, 0.05, 0.27), '#ff3d73');
  B.add(cil(20), m4(0, 2.95, -0.5, PI / 2, 0, 0, 0.22, 0.07, 0.22), '#ffd23f');
  B.add(cil(8), m4(0, 2.62, -0.5, 0, 0, 0, 0.03, 0.42, 0.03), '#3b5bff');
  for (const d of [-0.5, -0.5]) B.add(new THREE.TorusGeometry(0.1, 0.034, 6, 10, PI), m4(0, 2.93, d, 0, 0, 0, 1, 0.9, 2.6), '#2b2a4a');
  for (const s of [-1, 1]) B.add(cubo, m4(s * 0.1, 2.91, -0.5, 0, 0, 0, 0.09, 0.075, 0.12), '#2b2a4a');
  return (modelo = B.build());
}

// chamado na montagem do mapa: vira parte do cenário, com colisor
export function poeOrelhoes(B) {
  for (const o of ORELHOES) {
    const dx = distToRoad(o.x + 1, o.z) - distToRoad(o.x - 1, o.z), dz = distToRoad(o.x, o.z + 1) - distToRoad(o.x, o.z - 1);
    o.yaw = Math.atan2(-dx, -dz); // a boca da concha fica virada para a rua
    o.y = B.ground(o.x, o.z);
    B.batch(o.x, o.z).add(geometria(), m4(o.x, o.y, o.z, 0, o.yaw, 0));
    const bx = o.x - Math.sin(o.yaw) * 0.5, bz = o.z - Math.cos(o.yaw) * 0.5;
    B.col.add(bx - 0.24, o.y - 0.5, bz - 0.24, bx + 0.24, o.y + 2.6, bz + 0.24);
    B.reserve(o.x - 2.2, o.z - 2.2, o.x + 2.2, o.z + 2.2);
  }
}
