// Helicóptero do Oliver Árvore: modelo, voo, carona para o time, vida própria (os inimigos podem derrubar) e queda.
// A origem do modelo é o pé do piloto: onde está o piloto, está o helicóptero.
import * as THREE from 'three';
import { Batch, propMaterial } from './assets.js';
import { arm } from './powers.js';


const PI = Math.PI, clamp = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp;
const liso = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const giro = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _c = new THREE.Vector3(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), CIMA = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

export const HELI = { vida: 1200, dur: 30, alto: 24, baixo: 1.55, teto: 46, sobeDesce: 12, vel: 15, corda: 13, espera: 4, chega: 1.6, sobe: 0.5, raio: 270, porta: 3.6, dano: 15 };
// piloto, copiloto e as duas portas (x para a esquerda, z para a frente); vira: para onde o banco olha
export const BANCOS = [{ x: -0.45, y: 0, z: 0.72, vira: 0 }, { x: 0.45, y: 0, z: 0.72, vira: 0 }, { x: 0.6, y: 0.02, z: -0.5, vira: 1.25 }, { x: -0.6, y: 0.02, z: -0.5, vira: -1.25 }];
const ORI = { x: -BANCOS[0].x, y: 0.06, z: -BANCOS[0].z };
const ESFERAS = [[0, 0.75, -0.3, 1.25], [0, 0.55, 1.15, 0.95], [0, 0.95, -1.7, 0.95], [0, 2.1, -0.7, 0.62], [0, 1.25, -3.2, 0.46], [0, 1.6, -4.9, 0.72]].map(([x, y, z, r]) => ({ x: x + ORI.x, y: y + ORI.y, z: z + ORI.z, r }));

// ---------------------------------------------------------------- modelo
const COR = { rosa: '#ff4f9a', roxo: '#6b2fd6', claro: '#fff4e6', escuro: '#2b2836', metal: '#9aa2ae', ouro: '#ffc933', banco: '#3b2a63' };
// casca lisa: seções ao longo de z; cada uma tem centro, meia-largura e altura; de a0 até a1 em volta
function casca(S, a0, a1, n = 18, px = 0.78, py = 0.82) {
  const pos = [], idx = [], w = n + 1;
  for (const [z, cy, rx, up, dn = up] of S) for (let i = 0; i <= n; i++) {
    const a = mix(a0, a1, i / n), c = Math.cos(a), s = Math.sin(a);
    pos.push(Math.sign(c) * Math.abs(c) ** px * rx, cy + Math.sign(s) * Math.abs(s) ** py * (s > 0 ? up : dn), z);
  }
  for (let k = 0; k < S.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * w + i, b = a + 1, c = a + w, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const m4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
let G = null;
function pecas() {
  if (G) return G;
  const B = new Batch(), I = new THREE.Matrix4(), cubo = new THREE.BoxGeometry(1, 1, 1), cil = (n = 14) => new THREE.CylinderGeometry(1, 1, 1, n), bola = new THREE.SphereGeometry(1, 18, 12), tubo = (P, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p))), 22, r, 8);
  const TAU = PI * 2;
  // barriga: frente alta, soleira baixa na porta
  B.add(casca([[2.24, 0.42, 0.04, 0.02, 0.1], [2.1, 0.42, 0.42, 0.02, 0.42], [1.78, 0.42, 0.72, 0.02, 0.66], [1.3, 0.42, 0.9, 0.02, 0.84], [0.78, 0.42, 0.98, 0.02, 0.92], [0.26, 0.42, 1, 0.02, 0.96]], PI, TAU), I, COR.rosa);
  B.add(casca([[0.26, 0, 1, 0.02, 0.54], [-1.24, 0, 1, 0.02, 0.54]], PI, TAU), I, COR.rosa);
  // faixa clara em volta
  B.add(casca([[2.2, 0.44, 0.24, 0.05, 0.05], [2.09, 0.44, 0.45, 0.05, 0.05], [1.78, 0.44, 0.745, 0.05, 0.05], [1.3, 0.44, 0.925, 0.05, 0.05], [0.78, 0.44, 1.005, 0.05, 0.05], [0.26, 0.44, 1.02, 0.05, 0.05]], -0.6, PI + 0.6, 20, 0.7, 1), I, COR.claro);
  // traseira e cauda numa peça só
  const T = [[-1.24, 0.72, 1, 1.28, 1.26], [-1.6, 0.82, 0.93, 1.16, 1.12], [-2.0, 0.98, 0.72, 0.92, 0.84], [-2.4, 1.14, 0.47, 0.6, 0.5], [-2.9, 1.26, 0.3, 0.36, 0.32], [-3.8, 1.36, 0.22, 0.25, 0.23], [-4.75, 1.45, 0.16, 0.17, 0.17], [-5.1, 1.48, 0.1, 0.1, 0.1]];
  B.add(casca(T, 0, PI), I, COR.roxo); B.add(casca(T, PI, TAU), I, COR.rosa);
  B.add(casca(T.slice(0, 7).map(([z, c, r]) => [z, c - 0.02, r + 0.015, 0.06, 0.06]), -0.35, 0.35, 5, 0.8, 1), I, COR.claro); B.add(casca(T.slice(0, 7).map(([z, c, r]) => [z, c - 0.02, r + 0.015, 0.06, 0.06]), PI - 0.35, PI + 0.35, 5, 0.8, 1), I, COR.claro);
  // teto, parede de trás e piso
  B.add(casca([[0.5, 1.66, 0.99, 0.3, 0.06], [0.2, 1.68, 1.01, 0.34, 0.08], [-1.24, 1.68, 1.01, 0.34, 0.08]], 0, TAU, 28, 0.5, 0.8), I, COR.roxo);
  B.add(cubo, m4(0, 0.84, -1.2, 0, 0, 0, 1.86, 1.7, 0.06), COR.banco).add(cubo, m4(0, -0.02, -0.1, 0, 0, 0, 1.88, 0.06, 2.2), COR.escuro).add(cubo, m4(0, -0.02, 1.25, 0, 0, 0, 1.3, 0.06, 0.55), COR.escuro).add(cubo, m4(0, 0.84, -1.16, 0, 0, 0, 1.2, 0.05, 0.02), COR.ouro);
  // colunas das portas e estribo
  for (const s of [-1, 1]) {
    B.add(cubo, m4(s * 0.955, 0.98, 0.24, 0, 0, 0, 0.09, 1.45, 0.13), COR.roxo).add(cubo, m4(s * 0.97, 0.03, -0.5, 0, 0, 0, 0.1, 0.07, 1.5), COR.ouro);
    B.add(cubo, m4(s * 0.945, 1.05, 0.98, -0.62, 0, 0, 0.05, 1.42, 0.06), COR.claro); // moldura do vidro
    B.add(cubo, m4(s * 0.98, 1.6, -0.5, 0, 0, 0, 0.05, 0.05, 1.5), COR.metal);
  }
  B.add(tubo([[0, 1.95, 0.45], [0, 1.72, 1.15], [0, 1.32, 1.72], [0, 0.72, 2.12], [0, 0.46, 2.2]], 0.028), I, COR.claro);
  // motor, entradas de ar e escapamentos
  B.add(casca([[0.42, 1.98, 0.1, 0.1, 0.02], [0.25, 1.98, 0.42, 0.34, 0.04], [-0.2, 1.98, 0.56, 0.5, 0.06], [-0.9, 1.98, 0.54, 0.48, 0.1], [-1.5, 1.94, 0.36, 0.34, 0.12], [-1.95, 1.86, 0.08, 0.1, 0.08]], 0, TAU, 22), I, COR.rosa);
  for (const s of [-1, 1]) {
    B.add(cil(16), m4(s * 0.27, 2.12, 0.3, PI / 2, 0, 0, 0.15, 0.1, 0.15), COR.escuro).add(new THREE.TorusGeometry(0.155, 0.025, 8, 18), m4(s * 0.27, 2.12, 0.35), COR.metal);
    B.add(cil(12), m4(s * 0.46, 2.08, -1.35, PI / 2.4, 0, s * -0.5, 0.11, 0.5, 0.11), COR.metal).add(cil(12), m4(s * 0.57, 2.17, -1.56, PI / 2.4, 0, s * -0.5, 0.085, 0.1, 0.085), COR.escuro);
  }
  // esquis
  for (const s of [-1, 1]) {
    B.add(tubo([[s * 0.92, -0.72, 2.0], [s * 0.98, -1.0, 1.72], [s * 1.0, -1.08, 1.2], [s * 1.0, -1.08, 0], [s * 1.0, -1.08, -1.5]], 0.05), I, COR.escuro);
    for (const z of [0.85, -0.85]) B.add(tubo([[s * 0.35, -0.42, z], [s * 0.72, -0.62, z], [s * 1.0, -1.06, z]], 0.042), I, COR.metal);
  }
  // bancos: dois na frente e o das portas
  for (const s of [-1, 1]) {
    B.add(cubo, m4(s * 0.45, 0.2, 0.62, 0, 0, 0, 0.52, 0.3, 0.52), COR.banco).add(cubo, m4(s * 0.45, 0.4, 0.62, 0, 0, 0, 0.5, 0.1, 0.5), COR.roxo).add(cubo, m4(s * 0.45, 0.78, 0.34, -0.12, 0, 0, 0.5, 0.78, 0.12), COR.roxo).add(cubo, m4(s * 0.45, 0.78, 0.405, -0.12, 0, 0, 0.3, 0.6, 0.02), COR.ouro);
    B.add(cubo, m4(s * 0.42, 0.24, -0.5, 0, 0, 0, 0.62, 0.38, 0.74), COR.banco).add(cubo, m4(s * 0.44, 0.44, -0.5, 0, 0, 0, 0.6, 0.06, 0.72), COR.roxo);
  }
  // painel, alavancas e pedais
  B.add(cubo, m4(0, 0.62, 1.52, 0.45, 0, 0, 1.25, 0.34, 0.2), COR.escuro);
  for (let i = 0; i < 6; i++) B.add(cil(12), m4(-0.48 + i * 0.19, 0.68 + (i % 2) * 0.05, 1.41, PI / 2 + 0.45, 0, 0, 0.06, 0.02, 0.06), ['#7cf2ff', '#ffc933', '#62f08a', '#ff6b7a', '#7cf2ff', '#ffc933'][i]);
  for (const s of [-1, 1]) B.add(cil(8), m4(s * 0.45, 0.4, 1.12, 0.2, 0, 0, 0.022, 0.55, 0.022), COR.metal).add(bola, m4(s * 0.45, 0.68, 1.17, 0, 0, 0, 0.05), COR.escuro);
  // deriva, estabilizadores e o aro do rotor de cauda
  const barb = new THREE.Shape(); barb.moveTo(0, 0); barb.lineTo(0.62, 0); barb.lineTo(0.2, 1.2); barb.lineTo(-0.22, 1.2); barb.closePath();
  const der = new THREE.ExtrudeGeometry(barb, { depth: 0.09, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.025, bevelSegments: 2 }).translate(0, 0, -0.045);
  B.add(der, m4(0, 1.55, -5.0, 0, -PI / 2, 0), COR.rosa); B.add(der, m4(0, 1.36, -5.0, PI, -PI / 2, 0, 0.8, 0.5, 1), COR.roxo);
  B.add(cubo, m4(0, 1.42, -4.15, 0, 0, 0, 1.7, 0.06, 0.42), COR.roxo);
  for (const s of [-1, 1]) B.add(cubo, m4(s * 0.86, 1.5, -4.2, 0, 0, 0, 0.05, 0.52, 0.5), COR.rosa).add(cubo, m4(s * 0.865, 1.5, -4.2, 0, 0, 0, 0.052, 0.1, 0.5), COR.claro);
  B.add(new THREE.TorusGeometry(0.62, 0.045, 10, 30), m4(0.16, 1.95, -5.2, 0, PI / 2, 0), COR.claro);
  // mastro e farol
  B.add(cil(12), m4(0, 2.6, -0.45, 0, 0, 0, 0.09, 0.42, 0.09), COR.metal).add(cil(16), m4(0, 2.52, -0.45, 0, 0, 0, 0.2, 0.07, 0.2), COR.escuro);
  B.add(bola, m4(0, -0.18, 1.86, 0, 0, 0, 0.15, 0.13, 0.13), COR.claro);
  const corpo = B.build();

  const R = new Batch(); // rotor principal: cubo, quatro pás com ponta amarela
  R.add(cil(16), m4(0, 0, 0, 0, 0, 0, 0.17, 0.16, 0.17), COR.escuro).add(bola, m4(0, 0.09, 0, 0, 0, 0, 0.12, 0.09, 0.12), COR.rosa);
  for (let i = 0; i < 4; i++) { const a = (i * PI) / 2, M = new THREE.Matrix4().makeRotationY(a); for (const [x, l, w, h, c] of [[0.42, 0.6, 0.09, 0.07, COR.metal], [1.75, 2.2, 0.25, 0.035, COR.escuro], [3.05, 0.5, 0.25, 0.036, COR.ouro]]) R.add(cubo, M.clone().multiply(m4(x, 0, 0, 0.09, 0, -0.02, l, h, w)), c); }
  const Q = new Batch(); // rotor de cauda
  Q.add(cil(12), m4(0, 0, 0, 0, 0, PI / 2, 0.07, 0.12, 0.07), COR.metal);
  for (let i = 0; i < 4; i++) Q.add(cubo, new THREE.Matrix4().makeRotationX((i * PI) / 2).multiply(m4(0, 0.3, 0, 0, 0.2, 0, 0.03, 0.5, 0.11)), COR.escuro);
  const vidro = casca([[0.22, 0.46, 0.985, 1.24], [0.62, 0.46, 0.97, 1.22], [1.1, 0.46, 0.91, 1.08], [1.55, 0.46, 0.78, 0.82], [1.92, 0.46, 0.57, 0.5], [2.14, 0.46, 0.28, 0.22], [2.22, 0.46, 0.05, 0.05]], 0, PI, 22);

  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); // marca: a árvore e o nome
  g.clearRect(0, 0, 256, 128); g.fillStyle = '#7a3f1d'; g.fillRect(40, 66, 14, 42); g.fillStyle = '#3fbf5a'; for (const [x, y, r] of [[47, 48, 26], [28, 60, 18], [66, 60, 18]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.fillStyle = '#fff4e6'; g.strokeStyle = '#2b1550'; g.lineWidth = 9; g.lineJoin = 'round'; g.font = '400 50px "Lilita One", system-ui, sans-serif'; g.textBaseline = 'middle'; g.strokeText('OLIVER', 92, 68); g.fillText('OLIVER', 92, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (G = {
    corpo, rotor: R.build(), cauda: Q.build(), vidro, placa: new THREE.PlaneGeometry(1.5, 0.75), disco: new THREE.CircleGeometry(3.32, 40).rotateX(-PI / 2), luz: new THREE.SphereGeometry(0.055, 10, 8), barra: new THREE.PlaneGeometry(1, 1),
    mv: new THREE.MeshLambertMaterial({ color: '#9fe3ff', emissive: '#123a55', transparent: true, opacity: 0.36, side: THREE.DoubleSide, depthWrite: false }),
    mp: new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide }),
    md: new THREE.MeshBasicMaterial({ color: '#2b2836', transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }),
  });
}
let dupla = null;
export function modeloHeli() {
  const P = pecas(), g = new THREE.Group(), c = new THREE.Group(); c.position.set(ORI.x, ORI.y, ORI.z); g.add(c);
  if (!dupla) { dupla = propMaterial().clone(); dupla.side = THREE.DoubleSide; }
  const corpo = new THREE.Mesh(P.corpo, dupla), vidro = new THREE.Mesh(P.vidro, P.mv); corpo.castShadow = true; vidro.renderOrder = 2;
  const rotor = new THREE.Mesh(P.rotor, propMaterial()), disco = new THREE.Mesh(P.disco, P.md), cauda = new THREE.Mesh(P.cauda, propMaterial());
  rotor.position.set(0, 2.84, -0.45); disco.position.copy(rotor.position); cauda.position.set(0.2, 1.95, -5.2); rotor.castShadow = true;
  c.add(corpo, vidro, rotor, disco, cauda);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(P.placa, P.mp); p.scale.setScalar(0.92); p.position.set(s * 0.985, 1.06, -1.72); p.rotation.y = s * (PI / 2 + 0.22 * 1); c.add(p); }
  const luzes = [[0.88, 1.5, -4.46, '#ff3344'], [-0.88, 1.5, -4.46, '#33ff77'], [0, 2.78, -5.32, '#ffffff'], [0, -0.18, 1.98, '#fff2b0']].map(([x, y, z, cor]) => { const m = new THREE.Mesh(P.luz, new THREE.MeshBasicMaterial({ color: cor })); m.position.set(x, y, z); c.add(m); return m; });
  const reta = new THREE.Mesh((P.reta ||= new THREE.CylinderGeometry(0.035, 0.035, HELI.corda, 7).translate(0, -HELI.corda / 2 - 0.5, 0)), (P.mr ||= new THREE.MeshLambertMaterial({ color: '#d9b37a' }))); reta.visible = false; reta.position.z = -0.2; c.add(reta);
  g.userData = { reta, rotor, tail: cauda, cauda, disco, luzes, t: 0 };
  return g;
}
export function giraHeli(m, dt) {
  const U = m.userData; U.t += dt;
  U.rotor.rotation.y += dt * 27; U.cauda.rotation.x += dt * 34;
  U.luzes.forEach((l, i) => { if (i < 3) l.visible = Math.sin(U.t * 7 + i * 2) > -0.2; });
}

// ---------------------------------------------------------------- corpo sentado
export function poseHeli(b, a) {
  if (a.corda) return poseCorda(b, a);
  const i = a.hseat || 0, e = a.sobeHeli, s = e ? liso(e.t / 0.45, 0.25, 1) : 1, L = (r, x, y, z) => r.set(mix(r.x, x, s), mix(r.y, y, s), mix(r.z, z, s)), porta = i > 1, t = a.game?.time || 0;
  if (porta) { // sentado na porta, pernas para fora balançando
    const w = Math.sin(t * 2.3 + i) * 0.12;
    L(b.thighL.rotation, -1.3, 0, 0.16); L(b.thighR.rotation, -1.3, 0, -0.16); L(b.shinL.rotation, 1.15 + w, 0, 0); L(b.shinR.rotation, 1.2 - w, 0, 0); L(b.footL.rotation, 0.2, 0, 0); L(b.footR.rotation, 0.15, 0, 0);
  } else { L(b.thighL.rotation, -1.42, 0, 0.12); L(b.thighR.rotation, -1.42, 0, -0.12); L(b.shinL.rotation, 0.95, 0, 0); L(b.shinR.rotation, 0.9, 0, 0); L(b.footL.rotation, 0.1, 0, 0); L(b.footR.rotation, 0.2, 0, 0); }
  if (!i) { arm(b, 'R', -0.12, -0.55, 0.8, 0.25, 0.1, 0.95); arm(b, 'L', 0.35, -0.8, 0.45, 0.1, -0.35, 0.9); b.head.rotation.x += 0.05; return; }
  const d = giro(a.yaw - (a.rumo ?? a.yaw));
  if (a.wmesh?.visible) { b.spine.rotation.y += d * 0.45; b.chest.rotation.y += d * 0.55; }
  else { b.head.rotation.y += clamp(d, -1.2, 1.2) * 0.8; b.chest.rotation.y += clamp(d, -1, 1) * 0.2; if (!a.healing) { arm(b, 'L', 0.35, -0.85, 0.3, -0.15, -0.45, 0.9); arm(b, 'R', -0.35, -0.85, 0.3, 0.15, -0.45, 0.9); } }
}

// pendurado: mão esquerda na corda, pernas abraçando; subindo, puxa com as duas
const ALTURA_MAO = 1.78; // da sola do pé até a mão que segura
function poseCorda(b, a) {
  const t = a.game?.time || 0, k = a.corda, anda = Math.min(1, Math.abs(k.anda || 0)), w = Math.sin((k.fase || 0) * 5.2), sol = Math.sin(t * 2.1 + a.id) * 0.05, arma = a.wmesh?.visible;
  b.thighL.rotation.set(-0.95 - 0.35 * w * anda + sol, 0, -0.1); b.thighR.rotation.set(-0.7 - 0.35 * w * anda - sol, 0, 0.12);
  b.shinL.rotation.set(1.35 + 0.3 * w * anda, 0, 0); b.shinR.rotation.set(1.55 + 0.3 * w * anda, 0, 0); b.footL.rotation.set(0.35, 0, 0); b.footR.rotation.set(0.55, 0, 0);
  arm(b, 'L', 0.02, 1, 0.22 + 0.06 * w * anda, -0.22, 1 - 0.35 * Math.max(0, w) * anda, 0.12);
  if (!arma && !a.healing) arm(b, 'R', -0.02, 0.95 - 0.5 * Math.max(0, -w) * anda, 0.35, 0.28, 0.8 - 0.4 * Math.max(0, -w) * anda, 0.2);
  b.head.rotation.x -= anda ? 0.25 * Math.sign(k.anda) : 0;
}

// corda de verdade: pontos que balançam com o voo
const NOS = 9;
class Corda {
  constructor(root) {
    this.len = 0; this.p = Array.from({ length: NOS }, () => new THREE.Vector3()); this.q = this.p.map((v) => v.clone()); this.solta = false;
    Corda.g ||= [new THREE.CylinderGeometry(0.035, 0.035, 1, 7), new THREE.SphereGeometry(0.075, 8, 6)]; Corda.m ||= [new THREE.MeshLambertMaterial({ color: '#d9b37a' }), new THREE.MeshLambertMaterial({ color: '#b98a4e' })];
    this.fio = new THREE.InstancedMesh(Corda.g[0], Corda.m[0], NOS - 1); this.no = new THREE.InstancedMesh(Corda.g[1], Corda.m[1], NOS);
    this.fio.frustumCulled = this.no.frustumCulled = false; this.fio.castShadow = true; root.add(this.fio, this.no); this.root = root;
  }
  // alvo: ponto de cima; peso: quem está pendurado puxa para baixo
  passo(top, on, dt, chao, livre = 1) {
    const quer = on ? HELI.corda : 0, antes = this.len; this.len += clamp(quer - this.len, -dt * 14, dt * 11);
    if (this.len < 0.05) { this.len = Math.max(0, this.len); this.fio.visible = this.no.visible = false; this.p.forEach((v, i) => { v.copy(top); this.q[i].copy(top); }); return; }
    if (antes < 0.05) this.p.forEach((v, i) => { v.copy(top); v.y -= i * 0.02; this.q[i].copy(v); });
    const seg = this.len / (NOS - 1), h = Math.min(dt, 0.05) / 2;
    for (let s = 0; s < 2; s++) {
      for (let i = 1; i < NOS; i++) { const v = this.p[i], o = this.q[i], dx = (v.x - o.x) * 0.992, dy = (v.y - o.y) * 0.992, dz = (v.z - o.z) * 0.992; o.copy(v); v.x += dx; v.y += dy - 17 * h * h; v.z += dz; }
      for (let k = 0; k < 10; k++) {
        this.p[0].copy(top);
        for (let i = 0; i < NOS - 1; i++) { const a = this.p[i], b = this.p[i + 1], d = _v.subVectors(b, a), l = d.length() || 1e-4, e = (l - seg) / l; if (i) { a.addScaledVector(d, e * 0.5); b.addScaledVector(d, -e * 0.5); } else b.addScaledVector(d, -e); }
      }
    }
    if (livre) for (let i = 1; i < NOS; i++) { const v = this.p[i], y = chao(v.x, v.z, v.y) + 0.06; if (v.y < y) { v.y = y; const o = this.q[i]; o.x = mix(o.x, v.x, 0.5); o.z = mix(o.z, v.z, 0.5); o.y = y; } }
    this.pinta();
  }
  pinta() {
    this.fio.visible = this.no.visible = true;
    for (let i = 0; i < NOS; i++) {
      this.no.setMatrixAt(i, _m.makeScale(i === NOS - 1 ? 1.5 : 1, i === NOS - 1 ? 1.5 : 1, i === NOS - 1 ? 1.5 : 1).setPosition(this.p[i]));
      if (i === NOS - 1) break;
      const d = _v.subVectors(this.p[i], this.p[i + 1]), l = d.length() || 1e-4;
      this.fio.setMatrixAt(i, _m.compose(_c.addVectors(this.p[i], this.p[i + 1]).multiplyScalar(0.5), _q.setFromUnitVectors(CIMA, d.multiplyScalar(1 / l)), _s.set(1, l, 1)));
    }
    this.fio.instanceMatrix.needsUpdate = this.no.instanceMatrix.needsUpdate = true;
  }
  em(d, out) { const s = clamp(d / Math.max(0.01, this.len), 0, 1) * (NOS - 1), i = Math.min(NOS - 2, Math.floor(s)); return out.lerpVectors(this.p[i], this.p[i + 1], s - i); } // d metros abaixo do helicóptero
  tira() { this.root.remove(this.fio, this.no); this.fio.dispose(); this.no.dispose(); }
}

// ---------------------------------------------------------------- os helicópteros da partida
export class Helis {
  constructor(game) { this.game = game; this.l = []; this.root = new THREE.Group(); game.root.add(this.root); }
  de(id) { return this.l.find((h) => h.dono.id === id && h.fase !== 'cai') || null; }

  // Oliver chamou: o helicóptero desce ao lado dele e ele pula para dentro
  chama(a, idade = 0) {
    const g = this.game, w = g.world, gy = a.pos.y, s = Math.sin(a.yaw), c = Math.cos(a.yaw);
    if (!a.remote) { // precisa de céu aberto
      for (const [x, z] of [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]) if (w.colliders.ceilingY(a.pos.x + x, a.pos.z + z, 0.4, gy + 1.8) < gy + 9) { g.powers.toast(a, 'Vá para um lugar aberto para chamar o helicóptero', '#ffd1d1'); return false; }
    }
    this.l.filter((h) => h.dono === a).forEach((h) => this.tira(h));
    const m = modeloHeli(), h = { dono: a, m, fase: 'chega', t: 0, hp: HELI.vida, mostra: HELI.vida, alt: HELI.baixo, get baixo() { return this.alt < 3; }, mexeu: false, corda: false, fio: new Corda(this.root), seats: [null, null, null, null], yaw: a.yaw, incl: 0, rola: 0, puff: 0, som: 0, dor: 0, ps: ESFERAS.map(() => new THREE.Vector3()), de: a.pos.clone(), pouso: new THREE.Vector3(a.pos.x - c * 2.3, 0, a.pos.z + s * 2.3) };
    h.pouso.y = Math.max(gy, this.chao(h.pouso.x, h.pouso.z, gy + 1)) + HELI.baixo;
    h.alvo = this.alvo(h);
    this.root.add(m); this.l.push(h);
    a.heli = h; a.hseat = 0; a.heliFim = -9;
    if (idade > HELI.chega + HELI.sobe) { h.fase = 'voa'; h.t = idade - HELI.chega - HELI.sobe; h.alt = HELI.alto; h.mexeu = true; g.refazAlvos(); this.poe(h, 0.01); return true; }
    a.locked = true; a.intent.fire = a.intent.aim = false; a.vel.set(0, 0, 0); a.healing = a.reloadT = a.emote = null;
    g.powers.toast(a, 'O helicóptero está chegando!');
    const p = g.player;
    if (a !== p && a.team === p.team && p.alive && !g.replay && Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) < 70) { g.hud.banner('HELICÓPTERO DO TIME!', `${a.name} chamou: chegue perto e toque em ENTRAR`, '#ff86ae', 3); }
    this.poe(h, 0.01);
    return true;
  }
  chao(x, z, y) { const w = this.game.world; return w.colliders.supportY(x, z, 0.5, y, 0.6, Math.max(0, w.terrain.heightAt(x, z), w.agua?.(x, z) ?? 0)); }

  // para tiros, bots e mira ele se comporta como um personagem
  alvo(h) {
    const a = h.dono, S = this;
    return {
      id: -20 - a.id, name: `Helicóptero de ${a.name}`, get team() { return a.team; }, get alive() { return h.fase === 'voa' && h.hp > 0; }, get mode() { return 'ground'; }, human: true, shield: 0, onGround: false, crouching: false, down: false, locked: false, invisT: 0, protT: 0, lastShot: -10, skin: 'heli', meio: 0.8, pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, heli: h,
      anim: { hurt() {} }, get hp() { return h.hp; },
      raio(o, d, max) { let best = null; h.ps.forEach((c, i) => { const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z, r = ESFERAS[i].r, b = ox * d.x + oy * d.y + oz * d.z, q = b * b - (ox * ox + oy * oy + oz * oz - r * r); if (q < 0) return; const t = -b - Math.sqrt(q); if (t > 0 && t < max && (!best || t < best.t)) best = { t, head: false }; }); return best; },
      toca(p, r) { return h.ps.some((c, i) => c.distanceTo(p) < ESFERAS[i].r + r); },
      damage(n, from) { return S.dano(h, n, from); },
    };
  }
  dano(h, n, from) {
    if (h.fase !== 'voa' || !(n > 0) || (from && from.team === h.dono.team)) return 0;
    if (from && !from.human) n *= 0.5;
    n = Math.min(n, 220); // nem sniper na lataria derruba sozinho
    h.dor = 1;
    if (h.dono.remote) { if (from && !from.remote) this.game.manda('V', h.dono.id, from.id, +n.toFixed(1)); } else this.perde(h, n, from);
    if (from?.isPlayer) { h.meuT = this.game.time; }
    return n;
  }
  perde(h, n, from) {
    if (h.fase !== 'voa') return;
    h.hp -= n; h.dor = 1;
    if (h.hp > 0) return;
    h.hp = 0;
    this.game.manda('D', h.dono.id, from ? from.id : -1);
    this.explode(h, from);
  }
  // chega de quem cuida do piloto
  tiro(id, de, n) { const h = this.de(id), a = this.game.actors[de]; if (h && a && !h.dono.remote && n > 0 && a.team !== h.dono.team) this.perde(h, Math.min(220, n), a); }
  derrubado(id, de) { const h = this.de(id); if (h) this.explode(h, this.game.actors[de] || null); }

  explode(h, from) {
    const g = this.game, c = h.ps[0];
    if (h.fase === 'cai') return;
    g.effects.burst(c, 60, ['#ffb224', '#ff5a36', '#fff1d8', '#55535c'], { speed: 9, up: 5, size: 0.34, life: 1.1, g: 7 });
    if (g.camDist(c) < 160) { g.audio.impact(c, false); g.audio.blast?.(c, false); }
    g.hud.feed(from?.name, `o helicóptero de ${h.dono.name}`, from ? 'derrubou' : 'caiu', from === g.player);
    if (from === g.player && !g.replay) g.hud.banner('HELICÓPTERO DERRUBADO!', `Você acertou em cheio o de ${h.dono.name}`, '#ffb224', 2.6);
    this.cai(h, true, from);
  }
  // acabou o tempo ou foi derrubado: todo mundo daqui pula de paraquedas
  cai(h, fogo = false, from = null) {
    if (h.fase === 'cai') return;
    h.fase = 'cai'; h.t = 0; h.fogo = fogo; h.dono.heliFim = this.game.time; h.v = new THREE.Vector3(h.dono.vel.x * 0.5, fogo ? 1 : 0, h.dono.vel.z * 0.5);
    for (const a of this.game.actors) if (a.heli === h) {
      if (!a.remote && a.mode === 'heli') { this.sai(a); this.game.powers.toast(a, fogo ? 'Derrubaram o helicóptero! Paraquedas aberto' : 'O helicóptero vai cair! Paraquedas aberto', '#ffb26b'); if (fogo && a.alive) a.damage(HELI.dano, from, { weapon: 'Helicóptero', direct: true, force: true, net: true }); }
      else this.solta(a);
    }
    this.game.refazAlvos();
  }

  // ---------- entrar e sair ----------
  perto(a) {
    if (!a.alive || a.down || a.mode !== 'ground' || a.nada || a.sobe || a.locked) return null;
    for (const h of this.l) if (h.fase === 'voa' && h.dono.team === a.team && h.dono !== a && h.dono.mode === 'heli' && Math.hypot(h.ps[0].x - a.pos.x, h.ps[0].z - a.pos.z) < HELI.porta && Math.abs(h.m.position.y - a.pos.y) < 3 && this.vaga(h, a) > 0) return h;
    return null;
  }
  vaga(h, a) { let m = 0, md = 1e9; for (let i = 1; i < 4; i++) if (!h.seats[i]) { this.banco(h, i, _p); const d = _p.distanceToSquared(a.pos); if (d < md) { md = d; m = i; } } return m; }
  banco(h, i, out) { const b = BANCOS[i], o = BANCOS[0]; return out.set(b.x - o.x, b.y - o.y, b.z - o.z).applyQuaternion(h.m.quaternion).add(h.m.position); }
  entra(a, h, i = this.vaga(h, a)) {
    if (!i) return;
    a.corda = null; a.heli = h; a.hseat = i; h.seats[i] = a; a.mode = 'heli';
    a.healing = a.reloadT = a.emote = a.reviving = null; a.crouching = false; a.desl = null; a.intent.fire = a.intent.aim = a.intent.jump = false; a.vel.set(0, 0, 0);
    a.sobeHeli = { t: 0, x: a.pos.x, y: a.pos.y, z: a.pos.z };
    if (a.isPlayer) { this.game.input.crouch = this.game.input.aim = false; this.game.hud.syncToggles(); this.game.audio.swing(a.pos, true); this.game.powers.toast(a, 'Dá para atirar daqui! Toque em SAIR para pular', '#8ff0ff'); }
  }
  solta(a) { const h = a.heli; a.corda = null; if (h && h.seats[a.hseat] === a) h.seats[a.hseat] = null; a.heli = null; a.hseat = 0; a.sobeHeli = null; a.rumo = null; a.pose = null; }
  // pula fora: perto do chão, desce andando; no alto, abre o paraquedas
  sai(a) {
    const g = this.game, h = a.heli, i = a.hseat, x = h ? BANCOS[i].x : 0, fio = !!a.corda;
    this.solta(a);
    if (a.mode !== 'heli') return;
    const alto = a.pos.y - this.chao(a.pos.x, a.pos.z, a.pos.y), l = x > 0 ? 1 : -1, c = Math.cos(h?.yaw || 0), s = Math.sin(h?.yaw || 0);
    a.onGround = false;
    if (fio && alto < 5) { a.mode = 'ground'; a.vel.set(a.vel.x * 0.7, 0, a.vel.z * 0.7); return; }
    if (alto < 4) { a.mode = 'ground'; a.vel.set(c * l * 2.5, 1.5, -s * l * 2.5); g.world.colliders.moveXZ(a.pos, c * l * 1.5, -s * l * 1.5, 0.34, 1.7, 0.55); return; }
    a.mode = 'skydive'; a.vel.set(a.vel.x * 0.4 + c * l * 3, -3, a.vel.z * 0.4 - s * l * 3); a.pos.y -= 1.8;
    const b = g.brains.get(a);
    if (b) { b.drop = { x: a.pos.x, z: a.pos.z }; b.path = null; b.goal = null; }
    g.deploy.open(a);
  }
  // estado que chegou de outro aparelho: v é o piloto, lug o banco
  deLonge(a, v, lug, fio = false) {
    let h = this.de(v);
    if (!h && !lug && v === a.id && !(this.game.time - (a.heliFim ?? -9) < 3)) { this.chama(a, 3); h = this.de(v); } // entrei no meio do voo dele
    if (!h) { a.heli = null; a.hseat = lug; return; }
    if (v === a.id) h.corda = fio;
    else if (fio) { if (a.heli !== h || !a.corda) { this.solta(a); a.heli = h; a.hseat = 0; a.corda = { d: clamp(h.fio.p[0].y - a.pos.y - ALTURA_MAO, 0.7, Math.max(1, h.fio.len)), anda: 0, fase: 0, t: 1 }; } return; }
    if (a.heli !== h || a.hseat !== lug || a.corda) { if (a.heli) this.solta(a); a.heli = h; a.hseat = lug; h.seats[lug] = a; }
  }

  // ---------- quadro a quadro ----------
  update(dt) {
    const g = this.game;
    for (const h of [...this.l]) {
      const a = h.dono; h.t += dt; h.dor = Math.max(0, h.dor - dt * 4);
      if (h.fase === 'chega' || h.fase === 'sobe') {
        if (!a.alive || a.down) { a.locked = false; this.solta(a); this.tira(h); continue; }
        const k = h.fase === 'sobe' ? 1 : clamp(h.t / HELI.chega, 0, 1), e = 1 - (1 - k) ** 2.2;
        if (h.fase === 'chega' && k >= 1) { h.fase = 'sobe'; h.t = 0; if (g.camDist(a.pos) < 60) g.effects.dust(_p.set(h.pouso.x, h.pouso.y - HELI.baixo + 0.1, h.pouso.z), 18); }
        const longe = 1 - e; h.m.position.set(h.pouso.x + Math.sin(h.yaw) * -26 * longe, h.pouso.y + 26 * longe, h.pouso.z + Math.cos(h.yaw) * -26 * longe);
        h.m.rotation.set(-0.3 * Math.sin(k * PI) * longe - 0.12 * Math.sin(k * PI), h.yaw, 0);
        if (h.fase === 'sobe') {
          const u = clamp(h.t / HELI.sobe, 0, 1), s = liso(u, 0, 1);
          if (!a.remote) a.pos.set(mix(h.de.x, h.pouso.x, s), mix(h.de.y, h.pouso.y, s) + Math.sin(u * PI) * 0.45, mix(h.de.z, h.pouso.z, s));
          if (u >= 1) {
            h.fase = 'voa'; h.t = 0; a.locked = false; a.hseat = 0; h.seats[0] = a; h.desde = g.time;
            if (!a.remote) {
              a.mode = 'heli'; a.pos.copy(h.pouso); a.vel.set(0, 0, 0);
              const amigos = g.duo && g.mates(a).some((m) => m.alive && !m.down && Math.hypot(m.pos.x - a.pos.x, m.pos.z - a.pos.z) < 45);
              h.alt = amigos ? HELI.baixo : HELI.alto; if (!amigos) h.mexeu = true;
              g.powers.toast(a, amigos ? 'Esperando o time entrar. Segure SUBIR para decolar!' : `${HELI.dur} segundos de voo. SUBIR e DESCER mudam a altura, CORDA puxa o time`);
            }
            g.refazAlvos();
          }
        }
      } else if (h.fase === 'voa') {
        if (!a.alive || (a.mode !== 'heli' && (!a.remote || g.time - h.desde > 1.2))) { this.cai(h); continue; }
        if (a.mode === 'heli') h.desde = g.time;
        if (!a.remote) { this.voa(h, a, dt); if (h.fase !== 'voa') continue; }
        this.transforma(h, a, dt);
      } else { // caindo
        const fim = this.queda(h, dt);
        if (fim) { this.tira(h); continue; }
      }
      giraHeli(h.m, h.fase === 'cai' ? dt * 0.35 : dt);
      this.poe(h, dt);
      h.fio.passo(_p.set(ORI.x, -0.5, ORI.z - 0.2).applyMatrix4(h.m.matrixWorld), h.corda && h.fase === 'voa', dt, (x, z, y) => this.chao(x, z, y + 0.6), !this.naCorda(h).length || 1);
      if (h.fase === 'voa') for (const o of this.naCorda(h)) this.pendura(h, o, dt);
      // vento, fumaça e som
      const d = g.camDist(h.ps[0]), forca = 1 - h.hp / HELI.vida;
      if (h.fase !== 'cai' && d < 75 && (h.som -= dt) <= 0) { h.som = 0.105; g.audio.helice?.(h.ps[0], g.player.heli === h); }
      if (h.fase === 'voa' && forca > 0.45 && d < 170 && (h.puff -= dt) <= 0) { h.puff = forca > 0.75 ? 0.05 : 0.11; g.effects.burst(_p.set(h.ps[3].x, h.ps[3].y + 0.3, h.ps[3].z), forca > 0.75 ? 3 : 2, forca > 0.75 ? ['#3a3840', '#ffb224', '#ff5a36'] : ['#6d6b75', '#8f8c98'], { speed: 1, up: 1.8, size: 0.34, life: 1.1, g: -1 }); }
      if (h.fase === 'voa' && h.m.position.y - this.chao(h.m.position.x, h.m.position.z, h.m.position.y) < 4 && d < 45 && Math.random() < dt * 14) g.effects.dust(_p.set(h.ps[0].x + (Math.random() - 0.5) * 5, h.m.position.y - HELI.baixo + 0.15, h.ps[0].z + (Math.random() - 0.5) * 5), 2);
    }
    this.barras();
  }
  // quem está com o piloto decide para onde ele vai
  voa(h, a, dt) {
    const g = this.game, brain = g.brains.get(a), it = a.intent, W = g.world;
    let hx = it.x, hz = it.z;
    const cheio = h.seats.slice(1).filter(Boolean).length, vindo = h.baixo && !h.mexeu && g.duo ? g.mates(a).filter((m) => m.alive && !m.down && m.mode === 'ground' && Math.hypot(m.pos.x - a.pos.x, m.pos.z - a.pos.z) < 30).length : 0;
    if (!h.mexeu && h.baixo) { if (h.t > HELI.espera || !vindo || cheio === 3) { h.alt = HELI.alto; h.mexeu = true; h.t = 0; if (a.isPlayer) g.powers.toast(a, `${HELI.dur} segundos de voo. Segure SUBIR ou DESCER para mudar a altura`); } }
    if (it.sobe || it.desce) { if (!h.mexeu) { h.t = 0; h.mexeu = true; } h.alt = clamp(h.alt + (it.sobe ? 1 : -1) * HELI.sobeDesce * dt, HELI.baixo, HELI.teto); }
    if (it.corda) { it.corda = false; this.mexeCorda(h, a); }
    if (brain) {
      const z = g.zone, dx = z.nx - a.pos.x, dz = z.nz - a.pos.z, d = Math.hypot(dx, dz) || 1;
      hx = d > 8 && !h.baixo ? dx / d : 0; hz = d > 8 && !h.baixo ? dz / d : 0;
      if (d > 8 && !h.baixo) a.yaw = Math.atan2(hx, hz);
    }
    const l = Math.hypot(hx, hz); if (l > 1) { hx /= l; hz /= l; }
    const v = HELI.vel * mix(0.55, 1, liso(h.alt, 2, 10)) * (h.corda ? 0.8 : 1), k = Math.min(1, dt * 2.5);
    a.vel.x += (hx * v - a.vel.x) * k; a.vel.z += (hz * v - a.vel.z) * k; a.vel.y = 0;
    const x0 = a.pos.x, z0 = a.pos.z;
    W.colliders.moveXZ(a.pos, a.vel.x * dt, a.vel.z * dt, 1.5, 2.2, 0.3); // não atravessa prédio
    if (Math.hypot(a.pos.x - x0, a.pos.z - z0) < Math.hypot(a.vel.x, a.vel.z) * dt * 0.4) { a.vel.x *= 0.6; a.vel.z *= 0.6; }
    const r = Math.hypot(a.pos.x, a.pos.z); if (r > HELI.raio) { a.pos.x *= HELI.raio / r; a.pos.z *= HELI.raio / r; }
    const solo = Math.max(this.chao(a.pos.x, a.pos.z, a.pos.y + 0.5), this.chao(h.ps[0].x, h.ps[0].z, a.pos.y + 0.5));
    const terra = Math.max(0, W.terrain.heightAt(a.pos.x, a.pos.z)), want = Math.max(solo + HELI.baixo, mix(solo, terra, liso(h.alt, 5, 14)) + h.alt); // baixinho segue telhados; no alto, só o terreno
    a.pos.y += clamp(want - a.pos.y, -14, 14) * Math.min(1, dt * 1.9); if (a.pos.y < solo + 1.2) a.pos.y = solo + 1.2;
    if (h.mexeu && h.t > HELI.dur) return this.cai(h);
    if (it.use) { it.use = false; this.cai(h); }
  }
  // soltar ou recolher a corda; com gente pendurada ela não sobe
  mexeCorda(h, a) {
    const g = this.game;
    if (h.corda && this.naCorda(h).length) return g.powers.toast(a, 'Tem gente na corda!', '#ffd1d1');
    h.corda = !h.corda; if (!h.mexeu) { h.t = 0; h.mexeu = true; }
    if (a.isPlayer) { g.audio.swing(a.pos, true); g.powers.toast(a, h.corda ? 'Corda solta! O time pode subir por ela' : 'Corda recolhida', '#ffd98a'); }
  }
  naCorda(h) { return this.game.actors.filter((o) => o.corda && o.heli === h && o.mode === 'heli' && o.alive); }
  // ponta ou meio da corda ao alcance da mão
  pertoCorda(a) {
    if (!a.alive || a.down || a.mode !== 'ground' || a.nada || a.sobe || a.locked) return null;
    for (const h of this.l) {
      if (h.fase !== 'voa' || h.fio.len < 4 || h.dono.team !== a.team || h.dono === a) continue;
      for (let i = NOS - 1; i > 1; i--) { const n = h.fio.p[i]; if (Math.hypot(n.x - a.pos.x, n.z - a.pos.z) < 1.7 && n.y > a.pos.y - 0.4 && n.y < a.pos.y + 2.7) return { h, d: Math.min(h.fio.len, h.fio.p[0].distanceTo(_p.set(n.x, a.pos.y + ALTURA_MAO, n.z))) }; }
    }
    return null;
  }
  agarra(a, h, d = h.fio.len) {
    for (const o of this.naCorda(h)) if (o !== a && Math.abs(o.corda.d - d) < 1.7) d = o.corda.d + 1.7; // um embaixo do outro
    if (d > h.fio.len + 0.4) { this.game.powers.toast(a, 'A ponta da corda está ocupada', '#ffd1d1'); return false; }
    if (a.heli) this.solta(a);
    a.heli = h; a.hseat = 0; a.mode = 'heli'; a.corda = { d: Math.min(d, h.fio.len), anda: 0, fase: 0, dentro: 0, px: a.pos.x, py: a.pos.y, pz: a.pos.z, t: 0 };
    a.healing = a.reloadT = a.emote = a.reviving = null; a.crouching = false; a.desl = null; a.intent.fire = a.intent.aim = a.intent.jump = false; a.vel.set(0, 0, 0);
    if (a.isPlayer) { this.game.input.crouch = this.game.input.aim = false; this.game.hud.syncToggles(); this.game.audio.swing(a.pos, true); this.game.powers.toast(a, 'Analógico sobe e desce na corda. Dá para atirar daqui!', '#ffd98a'); }
    return true;
  }
  // corpo pendurado: acompanha o balanço; quem é deste aparelho sobe, desce e entra na cabine
  pendura(h, a, dt) {
    const g = this.game, k = a.corda, L = h.fio.len, eu = !a.remote;
    if (eu) {
      if (!h.corda || L < 3) { this.sai(a); return; }
      let v = clamp(k.vai || 0, -1, 1) * 3.1; if (Math.abs(v) < 0.5) v = 0;
      let d = clamp(k.d - v * dt, 0.7, L); // d: metros abaixo do helicóptero
      for (const o of this.naCorda(h)) if (o !== a && Math.abs(o.corda.d - d) < 1.6 && Math.abs(o.corda.d - d) < Math.abs(o.corda.d - k.d)) d = k.d;
      k.anda = (k.d - d) / Math.max(dt, 0.004) / 3.1; k.d = d;
      if (d < 1.1 && v > 0) { const i = this.vaga(h, a); if (i) { const x = a.pos.clone(); this.entra(a, h, i); a.sobeHeli.x = x.x; a.sobeHeli.y = x.y; a.sobeHeli.z = x.z; return; } if (!(k.aviso > g.time)) { k.aviso = g.time + 3; g.powers.toast(a, 'Cabine cheia: fique na corda', '#ffd1d1'); } }
    } else { // de outro aparelho: a altura dele diz em que ponto da corda está
      const d = clamp(h.fio.p[0].y - (a.pos.y + ALTURA_MAO), 0.7, L); k.anda = clamp((k.d - d) / Math.max(dt, 0.004) / 3.1, -1, 1) * 0.5 + (k.anda || 0) * 0.5; if (Math.abs(k.anda) < 0.15) k.anda = 0; k.d += (d - k.d) * Math.min(1, dt * 10);
    }
    k.fase += k.anda * dt; k.t += dt;
    h.fio.em(k.d, _p);
    const s = Math.sin(a.yaw), c = Math.cos(a.yaw), u = liso(k.t / 0.3, 0, 1); // a corda passa na frente do ombro esquerdo
    let x = _p.x - s * 0.2 - c * 0.2, y = _p.y - ALTURA_MAO, z = _p.z - c * 0.2 + s * 0.2;
    const solo = this.chao(x, z, y + 1); if (y < solo) y = solo;
    if (eu) { x = mix(k.px, x, u); y = mix(k.py, y, u); z = mix(k.pz, z, u); }
    a.pos.set(x, y, z); a.vel.copy(h.dono.vel); a.rumo = a.yaw; a.pose = (b) => poseHeli(b, a);
    if (!eu) return;
    // bateu numa parede: solta a corda
    const bate = g.world.colliders.query(x - 0.15, z - 0.15, x + 0.15, z + 0.15, []).some((b) => b.y1 > y + 0.7 && b.y0 < y + 1.3);
    k.dentro = bate ? k.dentro + dt : 0;
    if (!bate) (k.livre ||= new THREE.Vector3()).copy(a.pos); else if (k.dentro > 0.12) { if (k.livre) a.pos.copy(k.livre); this.sai(a); g.powers.toast(a, 'Você bateu e soltou a corda!', '#ffb26b'); }
  }
  transforma(h, a, dt) {
    const s = Math.sin(h.yaw), c = Math.cos(h.yaw), fr = a.vel.x * s + a.vel.z * c, la = a.vel.x * c - a.vel.z * s, k = Math.min(1, dt * 4);
    h.yaw += giro(a.yaw - h.yaw) * k;
    h.incl += (clamp(fr * 0.016, -0.2, 0.24) - h.incl) * k; h.rola += (clamp(-la * 0.018, -0.24, 0.24) - h.rola) * k;
    const t = this.game.time, sac = h.dor * 0.05;
    h.m.position.copy(a.pos); h.m.position.y += Math.sin(t * 1.9) * 0.06;
    h.m.rotation.set(h.incl + Math.sin(t * 1.3) * 0.012 + Math.sin(t * 60) * sac, h.yaw, h.rola + Math.sin(t * 1.7) * 0.014 + Math.cos(t * 53) * sac);
  }
  // bancos, esferas de acerto e corpos no lugar
  poe(h, dt) {
    const g = this.game; h.m.rotation.order = 'YXZ'; h.m.updateMatrixWorld(true);
    ESFERAS.forEach((e, i) => h.ps[i].set(e.x, e.y, e.z).applyMatrix4(h.m.matrixWorld));
    h.alvo.pos.set(h.ps[0].x, h.ps[0].y - 0.8, h.ps[0].z); h.alvo.vel.copy(h.dono.vel);
    if (h.fase !== 'voa') return;
    h.seats[0] = h.dono;
    for (const a of g.actors) {
      if (a.heli !== h || a.mode !== 'heli' || !a.alive) { if (a.heli === h && a !== h.dono && !a.remote && a.mode !== 'heli') this.solta(a); continue; }
      if (a.corda) continue; // pendurado: resolvido junto com a corda
      const i = a === h.dono ? 0 : a.hseat, o = h.seats[i];
      if (i && o && o !== a && o.heli === h && o.mode === 'heli' && !a.remote && o.id < a.id) { const n = [1, 2, 3].find((x) => !h.seats[x]); if (n) { a.hseat = n; h.seats[n] = a; } else { this.sai(a); } continue; } // dois no mesmo banco
      h.seats[i] = a;
      a.pose = (b) => poseHeli(b, a);
      a.rumo = h.yaw + BANCOS[i].vira;
      if (!i) continue;
      this.banco(h, i, _p);
      const e = a.sobeHeli;
      if (e) { e.t += dt; const u = liso(e.t / 0.45, 0, 1); a.pos.set(mix(e.x, _p.x, u), mix(e.y, _p.y, u) + Math.sin(u * PI) * 0.5, mix(e.z, _p.z, u)); if (e.t >= 0.45) a.sobeHeli = null; } else a.pos.copy(_p);
      a.vel.copy(h.dono.vel);
    }
    for (let i = 1; i < 4; i++) { const o = h.seats[i]; if (o && (o.heli !== h || o.hseat !== i || o.mode !== 'heli' || !o.alive)) h.seats[i] = null; }
  }
  queda(h, dt) {
    const g = this.game, m = h.m, f = h.fogo;
    h.v.y -= (f ? 13 : 8) * dt; m.position.addScaledVector(h.v, dt);
    m.rotation.y += dt * (f ? 6.5 : 3.6); m.rotation.z = Math.min(0.9, h.t * 0.45); m.rotation.x = Math.min(0.6, h.t * 0.3);
    if ((h.puff -= dt) <= 0 && g.camDist(m.position) < 170) { h.puff = 0.05; g.effects.burst(h.ps[3], f ? 5 : 3, f ? ['#ff5a36', '#ffb224', '#3a3840', '#55535c'] : ['#55535c', '#8a8791'], { speed: 1.6, up: 2, size: 0.36, life: 0.9, g: -0.5 }); }
    if (h.t < 6 && m.position.y - 0.6 > this.chao(m.position.x, m.position.z, m.position.y + 1)) return false;
    g.effects.burst(m.position, 70, ['#ffb224', '#ff5a36', '#55535c', '#fff1d8', '#ff4f9a'], { speed: 9, up: 6, size: 0.36, life: 1.2, g: 9 }); g.effects.dust(m.position, 20);
    if (g.camDist(m.position) < 140) g.audio.impact(m.position, false);
    return true;
  }
  tira(h) { const i = this.l.indexOf(h); if (i >= 0) this.l.splice(i, 1); if (h.fase !== 'cai') for (const a of this.game.actors) if (a.heli === h) { if (!a.remote && a.mode === 'heli') this.sai(a); else this.solta(a); } this.root.remove(h.m); h.fio.tira(); h.m.userData.luzes.forEach((l) => l.material.dispose()); this.game.refazAlvos(); }
  limpa() { for (const h of [...this.l]) this.tira(h); }

  // barra de vida em cima dele, para todo mundo ver
  barras() {
    const g = this.game, P = this.l.length ? pecas() : null;
    this.bar ||= [];
    this.l.forEach((h, i) => {
      if (!this.bar[i]) { const mk = (c, o) => { const m = new THREE.Mesh(P.barra, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false, depthWrite: false, fog: false })); m.renderOrder = 8 + o; return m; }; const b = new THREE.Group(); b.add(mk('#1b1530', 0.75), mk('#62f08a', 0.95)); this.root.add(b); this.bar[i] = b; }
      const b = this.bar[i], d = g.camDist(h.ps[0]); h.mostra += (h.hp - h.mostra) * 0.2;
      b.visible = h.fase === 'voa' && d < 150 && (h.hp < HELI.vida - 1 || h.dor > 0) && g.player.heli !== h;
      if (!b.visible) return;
      const k = clamp(h.mostra / HELI.vida, 0, 1), s = Math.max(1, d / 22);
      b.position.set(h.ps[0].x, h.ps[3].y + 1.6 + s * 0.2, h.ps[0].z); b.quaternion.copy(g.camera.quaternion);
      b.children[0].scale.set(2.5 * s, 0.32 * s, 1); b.children[1].scale.set(2.36 * s * k, 0.2 * s, 1); b.children[1].position.set(-1.18 * s * (1 - k), 0, 0.01);
      b.children[1].material.color.set(k > 0.5 ? '#62f08a' : k > 0.25 ? '#ffd23f' : '#ff4d5f');
    });
    for (let i = this.l.length; i < this.bar.length; i++) this.bar[i].visible = false;
  }
  dispose() { this.limpa(); for (const b of this.bar || []) for (const m of b.children) m.material.dispose(); }
}
