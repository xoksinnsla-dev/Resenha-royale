// Habilidades dos personagens e a parede dos pedreiros.
import * as THREE from 'three';
import { createCharacter } from './characters.js';
import { Animator } from './animator.js';
import { rayWorld, rayActor } from './actor.js';
import { recycledParts } from './vehicles.js';
import { maisPoderes } from './poderesfesta.js';

export const POWERS = {
  break: { label: 'CLONE', name: 'Clone azul', cd: 40 },
  yuri22: { label: 'APOSTA', name: 'Aposta', cd: 25 },
  oliver: { label: 'HELI', name: 'Helicóptero', cd: 45 },
  enaldinho: { label: '16 28', name: 'Chuva de 16 28', cd: 32 },
  juliano: { label: 'VIRAR', name: 'Controle invertido', cd: 30 },
  principe: { label: 'CANETA', name: 'Caneta', cd: 45 },
  otto: { label: 'CHEF', name: 'Cozinha do chef', cd: 30 },
  elgato: { label: 'CLAUDE', name: 'Armadura do Claude', cd: 45 },
  sapazana: { label: 'MOTO', name: 'Motinha reciclada', cd: 30 },
  tomate: { label: 'CANTAR', name: 'Cantoria', cd: 60 },
  pegueogato: { label: 'GATO', name: 'Pegue o gato', cd: 50 },
  choraxx: { label: 'CHINELO', name: 'Chinelo teleguiado', cd: 16 },
  lia: { label: '7 ONDAS', name: 'Sete Ondas', cd: 32 },
  rojao: { label: 'ROJÃO', name: 'Rojão da Virada', cd: 34 },
};
const WALL = { max: 3, refill: 10, hp: 350, life: 30, width: 3.2, height: 2.2 };

const $ = (id) => document.getElementById(id);
const clamp = THREE.MathUtils.clamp;
const rnd = (a, b) => a + Math.random() * (b - a);
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3(), _p3 = new THREE.Vector3();

// geometrias e materiais reaproveitados entre partidas (leve para o celular)
const G = {}, M = {};
const geo = (k, make) => (G[k] ||= make());
const mat = (color, extra) => (M[color + (extra ? JSON.stringify(extra) : '')] ||= new THREE.MeshLambertMaterial({ color, ...extra }));
const box = (w, h, d) => geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
const ball = (r, s = 12) => geo(`s${r},${s}`, () => new THREE.SphereGeometry(r, s, Math.max(6, s - 3)));
const cyl = (a, b, h, s = 10) => geo(`c${a},${b},${h},${s}`, () => new THREE.CylinderGeometry(a, b, h, s));
export function part(parent, g, color, x = 0, y = 0, z = 0, extra) {
  const m = new THREE.Mesh(g, typeof color === 'string' ? mat(color, extra) : color);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
export { box, ball, cyl, mat };

function canvasTex(key, w, h, paint) {
  if (!M[key]) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    paint(cv.getContext('2d', { willReadFrequently: true }), w, h);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    M[key] = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide });
  }
  return M[key];
}
const concrete = () => canvasTex('concrete', 256, 176, (g, w, h) => {
  g.fillStyle = '#b9bdc2'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = Math.random() < 0.5 ? '#a9adb3' : '#c9cdd1'; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
  g.strokeStyle = '#777b82'; g.lineWidth = 4;
  for (let r = 0; r <= 4; r++) {
    const y = (r * h) / 4;
    g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    for (let x = (r % 2) * 32; x <= w; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h / 4); g.stroke(); }
  }
});
const flagMat = () => canvasTex('flag', 200, 140, (g, w, h) => {
  g.fillStyle = '#149a45'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffd312';
  g.beginPath(); g.moveTo(w / 2, 14); g.lineTo(w - 16, h / 2); g.lineTo(w / 2, h - 14); g.lineTo(16, h / 2); g.fill();
  g.fillStyle = '#17377e'; g.beginPath(); g.arc(w / 2, h / 2, 32, 0, 7); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, h / 2 + 40, 48, -2.15, -1.0); g.stroke();
});
const ballMat = () => canvasTex('ball', 256, 128, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1b1b1f';
  for (let i = 0; i < 12; i++) { g.beginPath(); g.arc((i % 6) * 44 + (i > 5 ? 34 : 12), i > 5 ? 90 : 36, 13, 0, 7); g.fill(); }
});
const snackMat = () => canvasTex('snack', 128, 160, (g, w, h) => {
  g.fillStyle = '#e3131f'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffd23f'; g.beginPath(); g.ellipse(w / 2, h * 0.55, 54, 40, -0.15, 0, 7); g.fill();
  g.fillStyle = '#7a1014'; g.textAlign = 'center'; g.font = 'bold 30px Arial'; g.fillText('SNACK', w / 2, h * 0.53);
  g.font = 'bold 20px Arial'; g.fillText('1628', w / 2, h * 0.68);
  g.fillStyle = '#fff'; g.font = 'bold 19px Arial'; g.fillText('ENALDINHO', w / 2, 30);
});

// ---------------------------------------------------------------- modelos
export function makeHeli() {
  const g = new THREE.Group();
  part(g, ball(1, 16), '#ff3d73', 0, 0, 0).scale.set(1.05, 0.95, 1.6);
  part(g, ball(0.78, 14), '#9fe3ff', 0, 0.12, 0.92, { emissive: '#1c4a66' }).scale.set(1.1, 0.95, 1);
  part(g, box(0.32, 0.32, 2.4), '#7a3cff', 0, 0.2, -2.3);
  part(g, box(0.12, 0.95, 0.55), '#ff3d73', 0, 0.6, -3.35);
  const rotor = new THREE.Group();
  rotor.position.y = 1.2;
  part(rotor, box(6.2, 0.05, 0.26), '#2b2a33');
  part(rotor, box(0.26, 0.05, 6.2), '#2b2a33');
  part(g, cyl(0.1, 0.1, 0.35), '#2b2a33', 0, 1.02, 0);
  g.add(rotor);
  const tail = new THREE.Group();
  tail.position.set(0.14, 0.62, -3.45);
  part(tail, box(0.04, 1.1, 0.14), '#2b2a33');
  part(tail, box(0.04, 0.14, 1.1), '#2b2a33');
  g.add(tail);
  for (const s of [-1, 1]) {
    part(g, box(0.1, 0.1, 2.3), '#3a3844', s * 0.75, -1.25, 0.1);
    for (const z of [-0.45, 0.65]) part(g, box(0.07, 0.55, 0.07), '#3a3844', s * 0.66, -0.98, z);
  }
  g.userData = { rotor, tail };
  return g;
}

function makeBuilder() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) part(g, box(0.07, 0.16, 0.09), '#27406b', s * 0.06, 0.08, 0);
  part(g, box(0.24, 0.22, 0.16), '#ff8a1f', 0, 0.27, 0);
  part(g, box(0.245, 0.035, 0.165), '#f4f4f4', 0, 0.27, 0);
  part(g, ball(0.11, 10), '#f0a878', 0, 0.47, 0);
  part(g, geo('hat', () => new THREE.SphereGeometry(0.128, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2)), '#ffd312', 0, 0.5, 0);
  part(g, cyl(0.15, 0.15, 0.02, 12), '#ffd312', 0, 0.5, 0);
  for (const s of [-1, 1]) part(g, ball(0.018, 6), '#1b1210', s * 0.04, 0.47, 0.1);
  const arm = new THREE.Group();
  arm.position.set(0.15, 0.34, 0);
  part(arm, box(0.06, 0.06, 0.2), '#f0a878', 0, 0, 0.09);
  part(arm, box(0.11, 0.025, 0.1), '#c7cbd1', 0, 0, 0.23);
  g.add(arm);
  g.userData.arm = arm;
  return g;
}

function makeGhost() {
  const g = new THREE.Group();
  const body = mat('#ffffff', { emissive: '#8a7fd0', transparent: true, opacity: 0.9 });
  part(g, ball(0.17, 12), body, 0, 0, 0);
  part(g, cyl(0.17, 0.2, 0.2, 12), body, 0, -0.1, 0);
  for (const s of [-1, 1]) part(g, ball(0.032, 6), '#241d3a', s * 0.065, 0.02, 0.155);
  return g;
}

function makeAcaraje() {
  const g = new THREE.Group();
  part(g, ball(0.16, 12), '#c4641c', 0, 0, 0).scale.set(1.25, 0.8, 0.95);
  part(g, box(0.3, 0.05, 0.12), '#ffb03a', 0, 0.07, 0.05);
  for (const [x, c] of [[-0.08, '#3da84a'], [0.02, '#e2402a'], [0.1, '#ff8a6b']]) part(g, ball(0.045, 8), c, x, 0.1, 0.07);
  return g;
}

// chinelo rosa claro: sola com formato de pé e a tira em V
export function makeChinelo() {
  const g = new THREE.Group();
  const sola = (k, h, y) => geo('sola' + k, () => {
    const s = new THREE.Shape();
    s.moveTo(-0.034 * k, -0.145 * k);
    s.bezierCurveTo(-0.034 * k, -0.18 * k, 0.034 * k, -0.18 * k, 0.036 * k, -0.14 * k);
    s.bezierCurveTo(0.036 * k, -0.06 * k, 0.05 * k, 0.0, 0.058 * k, 0.07 * k);
    s.bezierCurveTo(0.064 * k, 0.16 * k, -0.046 * k, 0.178 * k, -0.056 * k, 0.09 * k);
    s.bezierCurveTo(-0.06 * k, 0.02 * k, -0.036 * k, -0.06 * k, -0.034 * k, -0.145 * k);
    return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 10 }).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, y, 0);
  });
  part(g, sola(1, 0.014, 0), '#ff9dbd');
  part(g, sola(0.93, 0.006, 0.02), '#ffc9d9');
  const tira = geo('tira', () => {
    const lado = (s) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.002, 0.026, 0.088], [s * 0.012, 0.058, 0.066], [s * 0.038, 0.062, 0.02], [s * 0.05, 0.024, -0.03]].map((p) => new THREE.Vector3(...p))), 12, 0.0085, 6);
    const a = lado(1).toNonIndexed(), b = lado(-1).toNonIndexed(), o = new THREE.BufferGeometry();
    for (const k of ['position', 'normal']) { const u = a.attributes[k].array, v = b.attributes[k].array, m = new Float32Array(u.length + v.length); m.set(u); m.set(v, u.length); o.setAttribute(k, new THREE.BufferAttribute(m, 3)); }
    return o;
  });
  part(g, tira, '#ff86ae');
  return g;
}

function makeMug() {
  const g = new THREE.Group();
  part(g, cyl(0.15, 0.13, 0.24, 14), '#3fb4ff');
  part(g, geo('handle', () => new THREE.TorusGeometry(0.075, 0.022, 6, 14)), '#3fb4ff', 0.17, 0, 0);
  const cake = new THREE.Group();
  cake.position.y = 0.11;
  cake.add(new THREE.Mesh(ball(0.14, 12), new THREE.MeshLambertMaterial({ color: '#a8643a' })));
  g.add(cake);
  g.userData.cake = cake;
  return g;
}

function makeNumber(text) {
  const front = canvasTex('num' + text, 128, 96, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.font = 'bold 82px Arial Black, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#2a0c12'; g.strokeText(text, w / 2, h / 2 + 3);
    g.fillStyle = text === '16' ? '#ffd23f' : '#ff3d5a'; g.fillText(text, w / 2, h / 2 + 3);
  });
  front.transparent = true;
  front.alphaTest = 0.4;
  front.side = THREE.FrontSide;
  front.emissive.set('#333333');
  const g = new THREE.Group(), plane = geo('num', () => new THREE.PlaneGeometry(0.46, 0.345));
  g.add(new THREE.Mesh(plane, front));
  const back = new THREE.Mesh(plane, front);
  back.rotation.y = Math.PI;
  g.add(back);
  return g;
}

// ajoelhado, de cabeça baixa
export function kneel(b) {
  b.root.position.y = -0.26;
  b.thighL.rotation.set(-0.08, 0, 0.06); b.thighR.rotation.set(-0.08, 0, -0.06);
  b.shinL.rotation.set(1.7, 0, 0); b.shinR.rotation.set(1.7, 0, 0);
  b.spine.rotation.x = 0.12; b.head.rotation.x = 0.4;
  b.armL.rotation.set(0, -0.5, -1.2); b.armR.rotation.set(0, 0.5, 1.2);
  b.foreL.rotation.set(0, -0.5, 0); b.foreR.rotation.set(0, 0.5, 0);
}

// emblema do Claude: estrela de raios laranja
const sparkMat = () => {
  const m = canvasTex('spark', 128, 128, (g, w) => {
    g.fillStyle = '#fbf3ea'; g.beginPath(); g.arc(w / 2, w / 2, 62, 0, 7); g.fill();
    g.strokeStyle = '#d97757'; g.lineCap = 'round'; g.lineWidth = 11;
    const len = [50, 40, 47, 36, 50, 43, 38, 49, 41, 46, 37];
    len.forEach((r, i) => {
      const a = (i / len.length) * Math.PI * 2 + (i % 3) * 0.07;
      g.beginPath(); g.moveTo(w / 2, w / 2); g.lineTo(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); g.stroke();
    });
  });
  m.transparent = true; m.alphaTest = 0.5; m.side = THREE.FrontSide;
  return m;
};

// lataria com brilho; as luzes (olhos, mãos, peito) só acendem no fim da cena
const metal = (color) => (M['metal' + color] ||= new THREE.MeshPhongMaterial({ color, shininess: 80, specular: '#8d8074' }));
const glowMat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
const easeIO = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
const span = (t, a, b) => clamp((t - a) / (b - a), 0, 1);

// momento em que cada peça trava no corpo, dos pés à cabeça
function makeArmor() {
  const O = metal('#e2703a'), W = metal('#f6f0e8'), D = metal('#3a3440');
  const eyes = new THREE.MeshBasicMaterial({ color: '#241f2a', toneMapped: false }), palm = new THREE.MeshBasicMaterial({ color: '#2a3a44', toneMapped: false });
  const list = [];
  const piece = (at, bone, x, y, z, build) => { const mesh = new THREE.Group(); build(mesh); list.push({ at, bone, pos: new THREE.Vector3(x, y, z), mesh }); return mesh; };
  const emblem = (g, x, y, z, s) => part(g, geo('emblem', () => new THREE.CircleGeometry(0.5, 24)), sparkMat(), x, y, z).scale.setScalar(s);
  for (const [S, s, d] of [['L', 1, 0], ['R', -1, 0.12]]) {
    piece(2.45 + d, 'foot' + S, s * 0.012, -0.055, 0.035, (g) => {
      part(g, box(0.17, 0.12, 0.27), O); part(g, box(0.19, 0.045, 0.3), W, 0, -0.06, 0); part(g, box(0.12, 0.05, 0.1), W, 0, 0.055, 0.07); part(g, box(0.1, 0.1, 0.05), D, 0, 0, -0.145);
    });
    piece(2.72 + d, 'shin' + S, s * 0.024, -0.14, 0, (g) => {
      part(g, cyl(0.1, 0.086, 0.24, 12), W); part(g, box(0.1, 0.1, 0.07), O, 0, 0.12, 0.085); part(g, box(0.05, 0.15, 0.04), O, 0, -0.01, 0.09);
      part(g, box(0.03, 0.14, 0.08), D, s * 0.1, 0, -0.02);
    });
    piece(2.96 + d, 'thigh' + S, s * 0.022, -0.11, 0, (g) => { part(g, cyl(0.12, 0.102, 0.22, 12), O); part(g, box(0.09, 0.15, 0.04), W, s * 0.02, 0.01, 0.105); });
    piece(3.78 + d, 'arm' + S, s * 0.04, 0.02, 0, (g) => {
      part(g, ball(0.125, 14), W); part(g, cyl(0.13, 0.13, 0.035, 14), O, 0, -0.03, 0); emblem(g, s * 0.01, 0.03, 0.124, 0.13);
    });
    piece(3.94 + d * 0.6, 'arm' + S, s * 0.15, 0, 0, (g) => { part(g, cyl(0.082, 0.082, 0.16, 12), O).rotation.z = Math.PI / 2; });
    piece(4.12 + d, 'fore' + S, s * 0.11, 0, 0, (g) => {
      part(g, cyl(0.08, 0.074, 0.2, 12), W).rotation.z = Math.PI / 2; part(g, cyl(0.086, 0.086, 0.045, 12), O, s * 0.07, 0, 0).rotation.z = Math.PI / 2;
      part(g, box(0.14, 0.03, 0.06), O, 0, 0.082, 0);
    });
    piece(4.32 + d, 'hand' + S, s * 0.05, 0, 0, (g) => { part(g, ball(0.078, 10), O); part(g, box(0.06, 0.04, 0.11), W, 0, 0.055, 0); part(g, ball(0.036, 8), palm, s * 0.068, 0, 0); });
  }
  piece(3.22, 'hips', 0, 0.02, 0, (g) => { part(g, cyl(0.225, 0.205, 0.14, 16), D).scale.z = 0.72; part(g, box(0.15, 0.1, 0.06), O, 0, 0, 0.15); for (const s of [-1, 1]) part(g, box(0.05, 0.12, 0.14), W, s * 0.21, -0.01, 0); });
  piece(3.38, 'spine', 0, 0.05, 0, (g) => { part(g, cyl(0.218, 0.213, 0.15, 16), W).scale.z = 0.74; for (const y of [-0.045, 0, 0.045]) part(g, box(0.2, 0.012, 0.03), D, 0, y, 0.15); });
  piece(3.56, 'chest', 0, 0.06, 0, (g) => {
    part(g, ball(0.245, 18), O).scale.set(1.08, 0.95, 0.73);
    for (const s of [-1, 1]) { part(g, box(0.13, 0.05, 0.06), W, s * 0.13, 0.135, 0.12).rotation.z = -s * 0.25; part(g, box(0.09, 0.02, 0.03), D, s * 0.13, -0.11, 0.155); }
    emblem(g, 0, 0.01, 0.187, 0.22);
  });
  piece(3.68, 'chest', 0, 0.06, -0.19, (g) => {
    part(g, box(0.24, 0.26, 0.11), W); part(g, box(0.1, 0.2, 0.05), O, 0, 0.01, -0.07);
    for (const s of [-1, 1]) { part(g, cyl(0.05, 0.062, 0.18, 12), D, s * 0.15, -0.06, -0.04); part(g, cyl(0.056, 0.056, 0.05, 12), O, s * 0.15, 0.045, -0.04); }
  });
  // capacete aberto na frente e o rosto, que desce como uma viseira
  const visor = new THREE.Group();
  piece(4.92, 'head', 0, 0.205, 0.005, (g) => {
    part(g, geo('casco', () => new THREE.SphereGeometry(0.35, 26, 18, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9)), metalTwo());
    part(g, geo('testa', () => new THREE.SphereGeometry(0.356, 24, 10, 0, Math.PI * 2, 0, 1.06)), metalTwo());
    for (const s of [-1, 1]) { part(g, cyl(0.08, 0.08, 0.05, 14), W, s * 0.35, -0.02, 0).rotation.z = Math.PI / 2; part(g, cyl(0.045, 0.045, 0.07, 12), O, s * 0.355, -0.02, 0).rotation.z = Math.PI / 2; }
    part(g, cyl(0.012, 0.012, 0.12, 6), D, 0, 0.37, 0); part(g, ball(0.035, 8), O, 0, 0.44, 0);
    visor.position.set(0, 0.12, 0.06);
    const f = new THREE.Group();
    f.position.set(0, -0.12, -0.06);
    part(f, ball(0.27, 20), W, 0, -0.03, 0.1).scale.set(0.98, 0.86, 0.92);
    part(f, box(0.2, 0.03, 0.05), O, 0, 0.09, 0.318).rotation.x = -0.25;
    part(f, box(0.1, 0.02, 0.03), D, 0, -0.14, 0.31);
    for (const s of [-1, 1]) { part(f, box(0.1, 0.036, 0.03), eyes, s * 0.09, 0.005, 0.338).rotation.z = s * 0.12; part(f, box(0.02, 0.12, 0.03), O, s * 0.19, -0.09, 0.27); }
    visor.add(f);
    visor.rotation.x = -2.3;
    g.add(visor);
  });
  // chamas dos propulsores (pés e costas)
  const flames = [];
  const flame = (bone, x, y, z, s) => {
    const g = new THREE.Group(), cone = geo('chama', () => new THREE.ConeGeometry(0.5, 1, 10, 1, true).rotateX(Math.PI).translate(0, -0.5, 0));
    const o = new THREE.Mesh(cone, glowMat('#ff7a2a', 0.75)), c = new THREE.Mesh(cone, glowMat('#ffe9b8', 0.95));
    c.scale.set(0.5, 0.6, 0.5); g.add(o, c); g.position.set(x, y, z); g.scale.set(s, 0.01, s); g.visible = false;
    flames.push({ g, bone, s });
  };
  flame('footL', 0.01, -0.1, 0, 0.15); flame('footR', -0.01, -0.1, 0, 0.15); flame('chest', 0.15, -0.1, -0.24, 0.12); flame('chest', -0.15, -0.1, -0.24, 0.12);
  return { list, eyes, palm, visor, flames };
}
const metalTwo = () => (M.casco2 ||= new THREE.MeshPhongMaterial({ color: '#e2703a', shininess: 80, specular: '#8d8074', side: THREE.DoubleSide }));

// aponta braço e antebraço para direções no espaço do peito (x+ = esquerda do boneco)
const _bx = new THREE.Vector3(), _dv = new THREE.Vector3(), _iq = new THREE.Quaternion();
export function arm(b, S, x, y, z, fx = x, fy = y, fz = z) {
  _bx.set(S === 'R' ? -1 : 1, 0, 0);
  const A = b['arm' + S], F = b['fore' + S];
  A.quaternion.setFromUnitVectors(_bx, _dv.set(x, y, z).normalize());
  F.quaternion.setFromUnitVectors(_bx, _dv.set(fx, fy, fz).normalize().applyQuaternion(_iq.copy(A.quaternion).invert()));
}
const mix = THREE.MathUtils.lerp;
// passa por poses [tempo, x, y, z, fx, fy, fz] com transição suave
function keys(t, list) {
  let i = 0;
  while (i < list.length - 2 && t >= list[i + 1][0]) i++;
  const p = list[i], q = list[Math.min(i + 1, list.length - 1)], k = easeIO(span(t, p[0], Math.max(q[0], p[0] + 0.001)));
  return p.slice(1).map((v, j) => mix(v, q[j + 1], k));
}

// contatos das embaixadinhas (S: pé direito/esquerdo ou K = coxa)
const JUGGLE = [
  { t: 0, x: 0, y: 1.12, z: 0.3 }, { t: 0.5, x: -0.12, y: 0.4, z: 0.42, S: 'R' }, { t: 0.98, x: 0.12, y: 0.4, z: 0.42, S: 'L' },
  { t: 1.5, x: -0.1, y: 0.8, z: 0.32, S: 'K' }, { t: 2.1, x: -0.1, y: 0.15, z: 0.36 }, { t: 2.45, x: -0.1, y: 0.15, z: 0.36 },
];

// ---------------------------------------------------------------- sistema
export class Powers {
  constructor(game) {
    this.game = game;
    this.root = new THREE.Group();
    game.root.add(this.root);
    this.tweens = [];
    this.walls = [];
    this.clones = [];
    this.shooters = [];
    this.shots = [];
    this.flyers = [];
    this.songs = [];
    this.clips = [];
    this.shoes = [];
    this.cines = [];
    this.mats = new Map();
    this.fx = new Set();
    this.botT = 1;
    this.chefOpen = false;
    this.ui = {};
    this.ghostMat = new THREE.MeshBasicMaterial({ color: '#bfe9ff', transparent: true, opacity: 0.2, depthWrite: false });
    for (const a of game.actors) {
      a.abCd = a.human ? 0 : rnd(12, 40);
      a.bikes = a.built = 0;
      a.walls = WALL.max;
      a.wallT = 0;
      a.boostT = a.invisT = a.invertT = a.burnT = 0;
      a.locked = false;
      a.acaraje = a.cineHold = null;
      a.numsT = a.stunT = a.flyT = 0;
      a.armor = a.suit = a.suitT = null;
    }
    this.onCake = () => this.choose('cake');
    this.onFood = () => this.choose('acaraje');
    $('bCake').addEventListener('click', this.onCake);
    $('bAcaraje').addEventListener('click', this.onFood);
    this.paint(true);
  }

  dispose() {
    this.limpaFesta();
    $('bCake').removeEventListener('click', this.onCake);
    $('bAcaraje').removeEventListener('click', this.onFood);
    $('chef').classList.add('hidden');
    $('invfx').classList.add('hidden');
    for (const w of this.walls) this.removeBoxes(w);
    for (const c of this.clones) c.char.skeleton.dispose();
    for (const m of this.mats.values()) m.dispose();
    this.ghostMat.dispose();
    for (const s of this.songs) s.clip.stop();
    for (const c of this.clips) c.clip.stop();
    for (const f of this.flyers) f.beam.material.dispose();
    this.songs.length = this.clips.length = this.flyers.length = this.shooters.length = this.shots.length = this.shoes.length = this.cines.length = 0;
    this.walls.length = this.clones.length = this.tweens.length = 0;
    this.game.cine = null;
    this.game.frozen = false;
  }

  add(obj) { this.root.add(obj); return obj; }
  tween(dur, step, end) { this.tweens.push({ t: 0, dur, step, end }); }
  toast(a, text, color = '#ffd23f') { if (a.isPlayer) this.game.hud.toast(text, color); }
  near(a) { return a.isPlayer || this.game.camDist(a.pos) < 60; }
  announce(a) {
    if (a.team !== this.game.player.team && this.game.player.alive && a.pos.distanceTo(this.game.player.pos) < 30) this.game.hud.toast(`${a.name} usou ${POWERS[a.skin].name}`, '#ff9bd0');
  }
  opponents(a, max) {
    return this.game.actors.filter((o) => o.team !== a.team && o.alive && !o.down && o.mode === 'ground' && !o.locked && o.invisT <= 0 && Math.hypot(o.pos.x - a.pos.x, o.pos.z - a.pos.z) < max && Math.abs(o.pos.y - a.pos.y) < 7);
  }
  groundY(x, z, y) {
    const w = this.game.world;
    return w.colliders.supportY(x, z, 0.3, y, 0.8, Math.max(0, w.terrain.heightAt(x, z)));
  }

  // ---------- habilidade ----------
  use(a, target = null) {
    if (!a.alive || a.down || a.mode !== 'ground' || a.locked || a.stunT > 0 || this.game.over || a.sobe) return false;
    if (this.game.largada?.ativa) { this.toast(a, 'Guarde a habilidade para a partida', '#8ff0ff'); return false; }
    if (a.nada) { this.toast(a, 'Saia da água para usar', '#8ff0ff'); return false; }
    if (this.game.x1 && !this.game.x1.hab) { this.toast(a, 'Este X1 é sem habilidades', '#ffd1d1'); return false; }
    if (a.acaraje) return this.throwAcaraje(a, target);
    if (a.abCd > 0) { this.toast(a, `Habilidade recarregando: ${Math.ceil(a.abCd)}s`, '#ffd1d1'); return false; }
    this.extra = 0;
    a.reviving = null;
    const ok = this[a.skin](a, target);
    if (ok === false) return false;
    a.abCd = POWERS[a.skin].cd;
    if (a.isPlayer) this.game.feito('poderes');
    this.announce(a);
    if (this.extra !== false) this.game.manda('p', a.id, this.extra);
    return true;
  }
  // usada em outro aparelho: aqui acontece só o que se vê e se ouve
  replay(a, x) {
    if (!a.alive) return;
    if ((a.skin !== 'otto' || x.w === 'cake' || x.w === 'hold') && x.w !== 'ataca') this.announce(a);
    this[a.skin](a, null, x || {});
  }

  // Oliver Árvore: chama o helicóptero e voa por 15 segundos
  oliver(a) {
    const heli = this.add(makeHeli());
    const x = a.pos.x, z = a.pos.z, gy = a.pos.y;
    a.locked = true;
    a.intent.fire = a.intent.aim = false;
    a.vel.set(0, 0, 0);
    this.game.audio.wind(a.isPlayer ? 0.5 : 0);
    this.toast(a, 'O helicóptero está chegando!');
    this.tween(1.6, (t, k) => {
      const e = 1 - (1 - k) * (1 - k);
      heli.position.set(x + (1 - e) * 18, gy + 1.5 + (1 - e) * 24, z);
      heli.rotation.y = a.yaw;
      this.spin(heli, 0.033);
    }, () => {
      a.locked = false;
      if (!a.alive) { this.root.remove(heli); return; }
      if (!a.remote) { a.mode = 'heli'; a.pos.y = gy + 4; }
      a.heliT = 0;
      this.toast(a, '15 segundos de voo: use o analógico');
      this.fly(a, heli);
    });
    return true;
  }

  spin(heli, dt) {
    heli.userData.rotor.rotation.y += dt * 28;
    heli.userData.tail.rotation.x += dt * 34;
  }

  fly(a, heli) {
    const brain = this.game.brains.get(a);
    let last = 0;
    this.tween(15, (t) => {
      const dt = t - last; last = t;
      if (!a.alive) return;
      if (a.remote) { heli.position.copy(a.pos); heli.rotation.set(Math.min(0.22, Math.hypot(a.vel.x, a.vel.z) * 0.014), a.yaw, 0); this.spin(heli, dt); return; }
      let hx = a.intent.x, hz = a.intent.z;
      if (brain) {
        const zone = this.game.zone, dx = zone.nx - a.pos.x, dz = zone.nz - a.pos.z, d = Math.hypot(dx, dz) || 1;
        hx = d > 8 ? dx / d : 0; hz = d > 8 ? dz / d : 0;
        if (d > 8) a.yaw = Math.atan2(hx, hz);
      }
      const l = Math.hypot(hx, hz);
      if (l > 1) { hx /= l; hz /= l; }
      const k = Math.min(1, dt * 2.5);
      a.vel.x += (hx * 15 - a.vel.x) * k;
      a.vel.z += (hz * 15 - a.vel.z) * k;
      a.vel.y = 0;
      a.pos.x += a.vel.x * dt;
      a.pos.z += a.vel.z * dt;
      const r = Math.hypot(a.pos.x, a.pos.z);
      if (r > 270) { a.pos.x *= 270 / r; a.pos.z *= 270 / r; }
      const want = Math.max(0, this.game.world.terrain.heightAt(a.pos.x, a.pos.z)) + 24;
      a.pos.y += (want - a.pos.y) * Math.min(1, dt * 1.4);
      heli.position.set(a.pos.x, a.pos.y, a.pos.z);
      heli.rotation.y += Math.atan2(Math.sin(a.yaw - heli.rotation.y), Math.cos(a.yaw - heli.rotation.y)) * Math.min(1, dt * 4);
      heli.rotation.x = Math.min(0.22, Math.hypot(a.vel.x, a.vel.z) * 0.014);
      this.spin(heli, dt);
    }, () => this.crash(a, heli));
  }

  crash(a, heli) {
    if (a.alive && a.mode === 'heli' && !a.remote) {
      // pula de paraquedas antes da queda
      a.mode = 'skydive';
      a.onGround = false;
      a.vel.set(a.vel.x * 0.4, -3, a.vel.z * 0.4);
      a.pos.y -= 1.8;
      const b = this.game.brains.get(a);
      if (b) { b.drop = { x: a.pos.x, z: a.pos.z }; b.path = null; b.goal = null; }
      this.game.deploy.open(a);
      this.toast(a, 'O helicóptero vai cair! Paraquedas aberto', '#ffb26b');
    }
    const y0 = heli.position.y, x0 = heli.position.x, z0 = heli.position.z, floor = this.groundY(x0 + 6, z0, y0);
    let puff = 0;
    this.tween(1.8, (t, k) => {
      heli.position.set(x0 + k * 6, y0 + (floor + 1 - y0) * k * k, z0);
      heli.rotation.y += 0.22;
      heli.rotation.z = k * 0.7;
      this.spin(heli, 0.012);
      if (t > puff) { puff = t + 0.12; this.game.effects.burst(heli.position, 5, ['#55535c', '#8a8791', '#ffb224'], { speed: 1.5, up: 2, size: 0.28, life: 0.8, g: 1 }); }
    }, () => {
      this.game.effects.burst(heli.position, 30, ['#ffb224', '#ff5a36', '#55535c'], { speed: 7, up: 5, size: 0.3, life: 1, g: 9 });
      this.root.remove(heli);
    });
  }

  // Yuri22: aposta a própria vida
  yuri22(a, target, x) {
    const win = x ? !!x.w : Math.random() < 0.5;
    this.extra = { w: win ? 1 : 0 };
    const coin = this.add(new THREE.Group());
    part(coin, cyl(0.24, 0.24, 0.05, 20), '#ffd23f', 0, 0, 0, { emissive: '#8a6200' }).rotation.x = Math.PI / 2;
    this.toast(a, 'Apostando…');
    this.tween(1.2, (t, k) => {
      coin.position.set(a.pos.x, a.pos.y + 2.1 + Math.sin(k * Math.PI) * 0.8, a.pos.z);
      coin.rotation.x = t * 17;
    }, () => {
      this.root.remove(coin);
      if (!a.alive) return;
      if (a.remote) { if (!win) a.anim.hurt(); }
      else if (win) a.hp = Math.min(100, a.hp + 50);
      else { a.hp = Math.max(1, a.hp - 50); a.anim.hurt(); }
      this.game.effects.burst(_v.set(a.pos.x, a.pos.y + 1.6, a.pos.z), 22, win ? ['#62f08a', '#fff', '#ffd23f'] : ['#ff3d5a', '#7a1020'], { speed: 3, up: 3, size: 0.1, life: 0.9, g: 7 });
      this.toast(a, win ? 'GANHOU! +50 de vida' : 'PERDEU! -50 de vida', win ? '#62f08a' : '#ff6b7a');
    });
    return true;
  }

  // Enaldinho: 16 numa mão, 28 na outra, atirando por 10 segundos
  enaldinho(a) {
    const held = [['16', a.char.bones.handR, -1], ['28', a.char.bones.handL, 1]].map(([t, hand, s]) => {
      const m = makeNumber(t);
      m.position.set(s * 0.04, 0.2, 0.05);
      hand.add(m);
      return m;
    });
    a.numsT = 10;
    a.reloadT = null;
    this.shooters.push({ a, held, t: 0, next: 0.5, side: 0 });
    this.toast(a, '16 28 liberado por 10s: mire e pronto!');
    return true;
  }

  updateShooters(dt) {
    for (let i = this.shooters.length - 1; i >= 0; i--) {
      const sh = this.shooters[i], a = sh.a;
      sh.t += dt;
      if (!a.alive || sh.t > 10 || a.mode !== 'ground') {
        for (const m of sh.held) m.parent?.remove(m);
        a.numsT = 0;
        a.pose = null;
        this.shooters.splice(i, 1);
        continue;
      }
      a.numsT = 10 - sh.t;
      if (!a.stunT) a.pose = (b) => {
        const kickR = sh.side ? 0 : 1, f = Math.max(0, (sh.next - sh.t) / 0.34);
        b.armR.rotation.set(0, 1.15 + 0.35 * f * kickR, 0.12); b.armL.rotation.set(0, -1.15 - 0.35 * f * (1 - kickR), -0.12);
        b.foreR.rotation.set(0, 0.15, 0); b.foreL.rotation.set(0, -0.15, 0);
      };
      if (sh.t < sh.next || a.remote || a.locked || a.stunT > 0 || this.game.over) continue;
      const target = a.isPlayer ? null : this.game.brains.get(a)?.visible ? this.game.brains.get(a).target : null;
      if (!a.isPlayer && !target) continue;
      sh.next = sh.t + 0.34;
      sh.side ^= 1;
      const from = sh.held[sh.side].getWorldPosition(new THREE.Vector3());
      const to = target ? new THREE.Vector3(target.pos.x, target.pos.y + 1.1, target.pos.z) : a.aimPoint.clone();
      this.number(a, sh.side, from, to.sub(from).normalize());
      this.game.manda('n', a.id, sh.side, +from.x.toFixed(2), +from.y.toFixed(2), +from.z.toFixed(2), +to.x.toFixed(3), +to.y.toFixed(3), +to.z.toFixed(3));
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i], step = Math.min(34 * dt, s.left);
      const wh = rayWorld(this.game.world, s.m.position, s.dir, step);
      const hit = this.firstHit(s.a, s.m.position, s.dir, wh.t);
      s.m.position.addScaledVector(s.dir, hit ? hit.t : wh.t);
      s.m.lookAt(this.game.camera.position);
      s.m.scale.setScalar(1.25);
      s.left -= step;
      if (hit) this.zap(s.a, hit.actor, 11, hit.head, '16 28', s.m.position);
      if (hit || wh.t < step - 0.01 || s.left <= 0) {
        this.game.effects.burst(s.m.position, 8, ['#ffd23f', '#ff3d5a', '#fff'], { speed: 3, up: 2, size: 0.08, life: 0.5, g: 6 });
        this.root.remove(s.m);
        this.shots.splice(i, 1);
      }
    }
  }

  number(a, side, from, dir) {
    const m = this.add(makeNumber(side ? '28' : '16'));
    m.position.copy(from);
    this.shots.push({ a, m, dir, left: 55 });
    this.game.audio.swing(a.pos, a.isPlayer);
    this.game.noise(a);
    if (a.remote) for (const sh of this.shooters) if (sh.a === a) { sh.side = side; sh.next = sh.t + 0.34; }
  }

  firstHit(a, origin, dir, max) {
    let best = null;
    for (const o of this.game.alvos) {
      if (o.team === a.team || !o.alive || o.mode === 'plane') continue;
      const r = rayActor(origin, dir, o, best ? best.t : max);
      if (r) best = { t: r.t, head: r.head, actor: o };
    }
    return best;
  }

  // dano de habilidade, com número na tela e marcador de acerto
  zap(a, victim, amount, head, weapon, point, slow = 0) {
    if (a.remote) return;
    let dmg = amount * (a.human ? 1 : this.game.botDamage * 0.7) * (this.game.pets?.damageBoost(a) || 1);
    dmg = Math.round(head ? dmg * 1.4 : dmg);
    if (victim.damage(dmg, a, { weapon, head, slow })) this.game.onHit(a, victim, { dmg, head, point: point.clone() });
  }

  // El Gato: chama o Claude, veste a armadura, voa e solta laser
  elgato(a) {
    const g = this.game, own = a.isPlayer, END = 6.25;
    const clip = g.audio.clip('claude', a.pos, own);
    this.clips.push({ a, clip, t: 7 });
    a.locked = true;
    a.vel.set(0, 0, 0);
    a.intent.fire = a.intent.aim = a.intent.crouch = a.crouching = false;
    a.healing = null; a.reloadT = null; a.emote = null;
    if (own) g.hud.banner('CLAUDE, PREPARA A ARMADURA!', '', '#ff9a52', 1.6);
    const gy = a.pos.y, suit = makeArmor(), pieces = suit.list;
    a.armor = pieces;
    a.suit = suit;
    pieces.forEach((p, i) => { p.done = false; p.i = i; this.add(p.mesh); p.mesh.visible = false; });
    for (const f of suit.flames) a.char.bones[f.bone].add(f.g);
    const rings = [0, 1].map(() => {
      const r = this.add(new THREE.Mesh(geo('anel', () => new THREE.RingGeometry(0.86, 0.94, 40).rotateX(-Math.PI / 2)), glowMat('#ff9a52', 0)));
      return r;
    });
    const wave = this.add(new THREE.Mesh(rings[0].geometry, glowMat('#ffd9b0', 0)));
    const bone = new THREE.Vector3(), quat = new THREE.Quaternion(), hit = { t: -9 };
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), once = {};
    const beat = (name, t, at, fn) => { if (t >= at && !once[name]) { once[name] = true; fn(); } };
    a.suitT = 0;
    a.pose = (b) => {
      const t = a.suitT ?? END, N = a.anim, jolt = Math.exp(-(t - hit.t) * 14);
      const charge = easeIO(span(t, 5.5, 5.86)) * (1 - easeIO(span(t, 5.9, 6.02))), open = easeIO(span(t, 1.2, 1.9));
      b.hips.position.y -= 0.02 * open + 0.17 * charge + 0.025 * jolt;
      N.foot('L', 0, 0.03 * open, 0, 0.13 * open); N.foot('R', 0, -0.03 * open, 0, 0.13 * open);
      const R = keys(t, [[0, -0.3, -1, 0, -0.3, -1, 0.1], [0.32, -0.25, 1, 0.1, -0.05, 1, 0.15], [1.15, -0.25, 1, 0.1, -0.05, 1, 0.15], [1.75, -0.8, -0.62, 0.05, -0.75, -0.5, 0.25],
        [4.1, -0.8, -0.62, 0.05, -0.75, -0.5, 0.25], [4.3, -0.62, -0.45, 0.55, -0.1, 0.45, 0.9], [4.72, -0.62, -0.42, 0.55, -0.1, 0.55, 0.85], [4.95, -0.55, -0.85, 0, -0.45, -0.8, 0.3],
        [5.5, -0.55, -0.85, 0, -0.45, -0.8, 0.3], [5.84, -0.45, -0.75, -0.55, -0.4, -0.8, -0.2], [6.0, -0.4, -1, 0.05, -0.4, -1, 0]]);
      const L = keys(t, [[0, 0.3, -1, 0, 0.3, -1, 0.1], [1.15, 0.3, -1, 0, 0.3, -1, 0.1], [1.75, 0.8, -0.62, 0.05, 0.75, -0.5, 0.25], [4.75, 0.8, -0.62, 0.05, 0.75, -0.5, 0.25],
        [4.95, 0.55, -0.85, 0, 0.45, -0.8, 0.3], [5.5, 0.55, -0.85, 0, 0.45, -0.8, 0.3], [5.84, 0.45, -0.75, -0.55, 0.4, -0.8, -0.2], [6.0, 0.4, -1, 0.05, 0.4, -1, 0]]);
      arm(b, 'R', ...R); arm(b, 'L', ...L);
      const up = easeIO(span(t, 0.05, 0.35)) * (1 - easeIO(span(t, 1.05, 1.3))), hand = easeIO(span(t, 4.1, 4.28)) * (1 - easeIO(span(t, 4.7, 4.88))), feet = easeIO(span(t, 2.3, 2.5)) * (1 - easeIO(span(t, 3.1, 3.4)));
      b.head.rotation.set(-0.42 * up + 0.42 * feet + 0.12 * hand + 0.3 * charge - 0.12 * jolt, -0.5 * hand, 0);
      b.chest.rotation.set(-0.1 * up + 0.3 * charge - 0.07 * open + 0.06 * jolt, -0.14 * hand, 0);
      b.spine.rotation.set(0.12 * charge, 0, 0);
    };
    let caiu = false;
    this.tween(END, (t) => {
      if (caiu) return;
      if (!a.alive || a.down) { // derrubado no meio da transformação: a armadura cai em pedaços
        caiu = true; a.locked = false; a.pose = null;
        for (const r of [...rings, wave]) r.visible = false;
        return this.removeArmor(a);
      }
      a.suitT = t;
      a.char.group.updateMatrixWorld(true);
      const near = this.near(a);
      // o robô cai do céu atrás dele, inteiro
      const u0 = span(t, 0.7, 1.2), drop = 17 * (1 - u0 * u0);
      if (t > 0.7 && t < 1.2 && near) g.effects.burst(_v.set(a.pos.x - fx * 1.5, gy + drop + 0.8, a.pos.z - fz * 1.5), 5, ['#ffb224', '#ff5a36', '#fff1d8'], { speed: 1, up: 3, size: 0.18, life: 0.45, g: 1 });
      beat('queda', t, 1.2, () => {
        g.audio.impact(a.pos, own); g.effects.dust(_v.set(a.pos.x - fx * 1.5, gy + 0.05, a.pos.z - fz * 1.5), 16);
        wave.position.set(a.pos.x - fx * 1.5, gy + 0.06, a.pos.z - fz * 1.5); hit.wave = t; if (own) g.ctl.shake = 0.12;
      });
      beat('abre', t, 1.75, () => g.audio.servo(a.pos, own));
      const free = easeIO(span(t, 1.75, 2.3)), c = Math.cos(a.yaw), s = Math.sin(a.yaw);
      for (const p of pieces) {
        if (p.done) continue;
        p.mesh.visible = t > 0.7;
        const b = a.char.bones[p.bone];
        bone.copy(p.pos).applyMatrix4(b.matrixWorld);
        b.getWorldQuaternion(quat);
        const ang = p.i * 2.399 + t * 0.9, rad = 1.05 + (p.i % 3) * 0.2;
        const x0 = bone.x - fx * 1.5, y0 = bone.y + drop, z0 = bone.z - fz * 1.5;
        const x1 = a.pos.x + Math.cos(ang) * rad, y1 = mix(bone.y, gy + 1.1, 0.35) + Math.sin(t * 2.5 + p.i) * 0.06, z1 = a.pos.z + Math.sin(ang) * rad;
        let x = mix(x0, x1, free), y = mix(y0, y1, free), z = mix(z0, z1, free);
        // aproxima, freia a um palmo do corpo e encaixa com um tranco
        const go = span(t, p.at - 0.36, p.at), e = go < 0.72 ? easeIO(go / 0.72) * 0.86 : 0.86 + 0.14 * ((go - 0.72) / 0.28) ** 2;
        const n = Math.hypot(x1 - bone.x, z1 - bone.z) || 1, out = 0.17 * Math.min(1, go * 3) * (1 - span(go, 0.72, 1));
        x = mix(x, bone.x, e) + ((x1 - bone.x) / n) * out; y = mix(y, bone.y, e); z = mix(z, bone.z, e) + ((z1 - bone.z) / n) * out;
        p.mesh.position.set(x, y, z);
        p.mesh.quaternion.copy(quat);
        const spin = free * (1 - easeIO(go * 1.35));
        p.mesh.rotateY(spin * (2.5 + Math.sin(t * 1.4 + p.i) * 0.8)); p.mesh.rotateX(spin * Math.sin(t * 1.7 + p.i * 2) * 0.7);
        p.mesh.scale.setScalar(1 + 0.16 * Math.sin(Math.min(1, go) * Math.PI));
        if (go >= 1) {
          p.done = true;
          b.add(p.mesh);
          p.mesh.position.copy(p.pos); p.mesh.quaternion.identity(); p.mesh.scale.setScalar(1);
          hit.t = t;
          if (near) g.effects.burst(bone, 7, ['#ffd9a0', '#ff9a52', '#ffffff'], { speed: 2.4, up: 0.8, size: 0.035, life: 0.3, g: 6 });
          g.audio.clank(a.pos, own, 1 + (p.i % 5) * 0.09);
          if (own) g.ctl.shake = Math.max(g.ctl.shake, 0.018);
        }
      }
      // anéis de luz medem o corpo dele
      rings.forEach((r, i) => {
        const k = span(t, 1.5 + i * 0.25, 2.5 + i * 0.25);
        r.position.set(a.pos.x, gy + 0.05 + Math.sin(k * Math.PI) * 1.8, a.pos.z);
        r.scale.setScalar(0.62 + 0.1 * Math.sin(t * 20));
        r.material.opacity = Math.sin(k * Math.PI) * 0.8;
      });
      if (hit.wave != null) { const k = span(t, hit.wave, hit.wave + 0.5); wave.scale.setScalar(0.4 + k * 4); wave.material.opacity = (1 - k) * 0.75; }
      // luz nas mãos, viseira desce, olhos piscam e acendem
      suit.palm.color.set(t > 4.5 ? '#c9f4ff' : '#2a3a44');
      beat('mao', t, 4.5, () => { g.audio.charge(a.pos, own); if (near) g.effects.burst(a.char.bones.handR.getWorldPosition(bone), 10, ['#c9f4ff', '#7fe0ff'], { speed: 1.4, up: 0.4, size: 0.05, life: 0.35, g: 0 }); });
      suit.visor.rotation.x = -2.3 * (1 - easeIO(span(t, 5.02, 5.2)));
      beat('viseira', t, 5.2, () => { g.audio.clank(a.pos, own, 0.7); hit.t = t; if (own) g.ctl.shake = 0.03; });
      suit.eyes.color.set(t > 5.42 || (t > 5.26 && Math.sin(t * 90) > 0) ? '#d8f8ff' : '#241f2a');
      beat('olhos', t, 5.42, () => g.audio.charge(a.pos, own));
      // carrega e decola
      const burn = Math.max(0.35 * easeIO(span(t, 5.5, 5.75)), easeIO(span(t, 5.88, 6)));
      this.burn(suit, burn, t);
      beat('decola', t, 5.92, () => {
        g.audio.blast(a.pos, own); g.effects.dust(_v.set(a.pos.x, gy + 0.05, a.pos.z), 22);
        wave.position.set(a.pos.x, gy + 0.06, a.pos.z); hit.wave = t; if (own) g.ctl.shake = 0.12;
      });
      const lift = span(t, 5.92, END);
      if (!a.remote) a.pos.y = gy + lift * lift * 1.5;
    }, () => {
      for (const r of [...rings, wave]) { this.root.remove(r); r.material.dispose(); }
      if (caiu) return;
      a.locked = false;
      a.suitT = null;
      a.pose = null;
      if (!a.alive || g.over) return this.removeArmor(a);
      if (!a.remote) a.mode = 'fly';
      a.onGround = false;
      a.flyT = 5;
      const beam = this.add(new THREE.Mesh(geo('beam', () => new THREE.CylinderGeometry(0.055, 0.055, 1, 8, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2)), glowMat('#ffb066', 0.95)));
      beam.visible = false;
      this.flyers.push({ a, beam, tick: 0 });
      this.toast(a, 'Voando! Armadura segura 40% do dano', '#ffb066');
    });
    return true;
  }

  burn(suit, k, t) {
    for (const f of suit.flames) {
      f.g.visible = k > 0.02;
      if (f.g.parent == null) continue;
      f.g.scale.set(f.s * (0.7 + 0.3 * k), k * (0.42 + 0.1 * Math.sin(t * 70 + f.s * 40) + Math.random() * 0.08), f.s * (0.7 + 0.3 * k));
    }
  }

  // faísca e som de lata quando a armadura leva tiro
  clang(a) {
    if (!this.near(a) || this.game.time - (a.clangT || -1) < 0.08) return;
    a.clangT = this.game.time;
    this.game.effects.burst(_v.set(a.pos.x + rnd(-0.2, 0.2), a.pos.y + rnd(0.7, 1.3), a.pos.z + rnd(-0.2, 0.2)), 6, ['#fff1d8', '#ffb224'], { speed: 3.5, up: 1, size: 0.035, life: 0.3, g: 8 });
    this.game.audio.clank(a.pos, a.isPlayer, 1.3);
  }

  removeArmor(a) {
    if (a.armor && a.alive && this.near(a)) for (const p of a.armor) {
      if (p.done) this.game.effects.burst(p.mesh.getWorldPosition(_v), 3, ['#e2703a', '#f6f0e8', '#7fe0ff'], { speed: 2.2, up: 1.4, size: 0.07, life: 0.55, g: 5 });
    }
    for (const p of a.armor || []) p.mesh.parent?.remove(p.mesh);
    if (a.suit) {
      for (const f of a.suit.flames) { f.g.parent?.remove(f.g); for (const m of f.g.children) m.material.dispose(); }
      a.suit.eyes.dispose(); a.suit.palm.dispose();
    }
    a.armor = a.suit = null;
    a.suitT = null;
  }

  updateFlyers(dt) {
    const g = this.game;
    for (let i = this.flyers.length - 1; i >= 0; i--) {
      const f = this.flyers[i], a = f.a;
      a.flyT -= dt;
      if (!a.alive || a.down || a.flyT <= 0 || (a.mode !== 'fly' && !a.remote)) {
        if (a.alive && a.mode === 'fly' && !a.remote) { a.mode = 'ground'; a.onGround = false; a.vel.y = 0; }
        a.pose = null;
        this.removeArmor(a);
        this.root.remove(f.beam);
        f.beam.material.dispose();
        this.flyers.splice(i, 1);
        continue;
      }
      let hx = a.intent.x, hz = a.intent.z, target = null;
      const brain = g.brains.get(a);
      if (brain && !a.remote) {
        target = brain.target?.alive ? brain.target : this.opponents(a, 45)[0] || null;
        hx = hz = 0;
        if (target) {
          const dx = target.pos.x - a.pos.x, dz = target.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 1;
          a.yaw = Math.atan2(dx, dz);
          if (d > 10) { hx = dx / d; hz = dz / d; }
        }
      }
      if (a.invertT > 0) { hx = -hx; hz = -hz; }
      const l = Math.hypot(hx, hz);
      if (l > 1) { hx /= l; hz /= l; }
      const k = Math.min(1, dt * 4);
      if (a.remote) a.aimPoint.set(a.pos.x + Math.sin(a.yaw) * Math.cos(a.pitch) * 40, a.pos.y + 1.2 + Math.sin(a.pitch) * 40, a.pos.z + Math.cos(a.yaw) * Math.cos(a.pitch) * 40);
      else {
        a.vel.x += (hx * 11 - a.vel.x) * k;
        a.vel.z += (hz * 11 - a.vel.z) * k;
        a.vel.y = 0;
        const want = Math.max(0, g.world.terrain.heightAt(a.pos.x, a.pos.z)) + 3.6 + Math.sin(a.flyT * 4) * 0.15;
        a.pos.y += (want - a.pos.y) * Math.min(1, dt * 2.5);
        g.world.colliders.moveXZ(a.pos, a.vel.x * dt, a.vel.z * dt, 0.4, 1.7, 0.2);
      }
      const cy = Math.cos(a.yaw), sy = Math.sin(a.yaw), vf = a.vel.x * sy + a.vel.z * cy, vs = a.vel.x * cy - a.vel.z * sy;
      f.tx = (f.tx || 0) + (vf * 0.05 - (f.tx || 0)) * Math.min(1, dt * 5); f.tz = (f.tz || 0) + (-vs * 0.04 - (f.tz || 0)) * Math.min(1, dt * 5);
      const aim = Math.atan2((target ? target.pos.y + 1 : a.aimPoint.y) - a.pos.y - 1.2, Math.max(1, Math.hypot((target ? target.pos.x : a.aimPoint.x) - a.pos.x, (target ? target.pos.z : a.aimPoint.z) - a.pos.z)));
      a.pose = (b) => {
        // corpo inclinado para onde voa, pernas soltas atrás, braço do laser firme na mira
        b.root.rotation.set(f.tx, 0, f.tz);
        b.chest.rotation.set(-f.tx * 0.3, 0.12, 0); b.spine.rotation.set(-f.tx * 0.2, 0, 0); b.head.rotation.set(-f.tx * 0.45 - aim * 0.4, -0.1, -f.tz * 0.6);
        const e = aim + f.tx * 0.5;
        arm(b, 'R', -0.12, Math.sin(e), Math.cos(e)); arm(b, 'L', 0.75, -0.6, -0.25, 0.6, -0.8, 0.15);
        const w = Math.sin(a.flyT * 5) * 0.06;
        b.thighL.rotation.set(0.12 + w + f.tx * 0.5, 0, 0.09); b.thighR.rotation.set(-0.25 - w + f.tx * 0.5, 0, -0.07); b.shinL.rotation.set(0.3, 0, 0); b.shinR.rotation.set(0.75, 0, 0);
        b.footL.rotation.set(0.5, 0, 0); b.footR.rotation.set(0.45, 0, 0);
      };
      if (a.suit) this.burn(a.suit, 0.75 + Math.min(0.5, Math.hypot(a.vel.x, a.vel.z) * 0.04), a.flyT);
      if (this.near(a) && Math.random() < dt * 24) g.effects.burst(_v.set(a.pos.x + rnd(-0.15, 0.15), a.pos.y - 0.2, a.pos.z), 1, ['#ffb224', '#ff5a36', '#cfc8c0'], { speed: 0.4, up: -2, size: 0.13, life: 0.4, g: 3 });
      const firing = g.time >= 0 && !g.over && (a.human || a.remote || !!target);
      f.beam.visible = firing;
      if (!firing) continue;
      a.char.group.updateMatrixWorld(true);
      const from = a.char.bones.handR.getWorldPosition(new THREE.Vector3());
      const to = target ? new THREE.Vector3(target.pos.x, target.pos.y + 1, target.pos.z) : a.aimPoint.clone();
      const dir = to.sub(from).normalize();
      const wh = rayWorld(g.world, from, dir, 60);
      const hit = this.firstHit(a, from, dir, wh.t);
      const len = hit ? hit.t : wh.t;
      f.beam.position.copy(from);
      f.beam.lookAt(_v.copy(from).addScaledVector(dir, len));
      f.beam.scale.set(1 + Math.random() * 0.6, 1 + Math.random() * 0.6, len);
      f.tick -= dt;
      if (f.tick <= 0) {
        f.tick = 0.14;
        _v.copy(from).addScaledVector(dir, len);
        g.effects.burst(_v, 4, ['#ffb066', '#fff'], { speed: 2.5, up: 1, size: 0.08, life: 0.3, g: 5 });
        g.audio.laser(a.pos, a.isPlayer);
        g.noise(a);
        if (hit) this.zap(a, hit.actor, 6, false, 'Laser', _v);
        else if (wh.box?.wall && !a.remote) this.hitWall(wh.box.wall, 12);
      }
    }
  }

  // Pegue o Gato: chama o gato para o colo; depois ele anda junto e ataca quem machucar o dono
  pegueogato(a, target, x) {
    const G = this.game.gatos;
    if (x?.w === 'ataca') { const o = x.t === this.game.chefe.id ? this.game.chefe : this.game.actors[x.t]; if (o) G.ataca(a, o); return true; }
    G.chama(a);
    if (!x) this.extra = { w: 'pega' };
    if (a.isPlayer) this.game.hud.banner('PEGUE O GATO!', 'Ele vai atrás de quem te atacar', '#7fc4ff', 2.2);
    return true;
  }

  // Menino Sapazana: monta uma motinha com recicláveis em 0,5s
  sapazana(a, target, x) {
    const s = Math.sin(a.yaw), c = Math.cos(a.yaw), yaw = x ? x.y : a.yaw, id = 100 + a.id * 64 + (a.bikes++ % 64);
    const spot = new THREE.Vector3(x ? x.x : a.pos.x, a.pos.y + 0.2, x ? x.z : a.pos.z);
    if (!x) this.game.world.colliders.moveXZ(spot, s * 1.6, c * 1.6, 0.55, 1.4, 0.5);
    this.extra = { x: +spot.x.toFixed(2), z: +spot.z.toFixed(2), y: +yaw.toFixed(3) };
    const base = this.groundY(spot.x, spot.z, a.pos.y);
    const holder = this.add(new THREE.Group());
    holder.position.set(spot.x, base, spot.z);
    holder.rotation.y = yaw;
    const parts = recycledParts().map((p, i) => {
      const to = p.position.clone(), ang = i * 2.399;
      const from = new THREE.Vector3(Math.cos(ang) * 1.8, 0.2 + (i % 4) * 0.45, Math.sin(ang) * 1.8);
      p.position.copy(from);
      p.scale.setScalar(0.01);
      holder.add(p);
      return { p, to, from, i };
    });
    this.tween(0.5, (t, k) => {
      for (const { p, to, from, i } of parts) {
        const u = clamp(k * 1.5 - (i % 6) * 0.08, 0, 1);
        p.position.lerpVectors(from, to, u * u);
        p.scale.setScalar(Math.min(1, u * 2.5) || 0.01);
        p.rotation.y = (1 - u) * 7;
      }
    }, () => {
      this.root.remove(holder);
      for (const { p, to } of parts) { p.position.copy(to); p.scale.setScalar(1); p.rotation.set(0, 0, 0); }
      this.game.vehicles.add('recy', spot.x, spot.z, yaw, 0, parts.map((q) => q.p), id);
      this.game.effects.burst(_v.set(spot.x, base + 0.6, spot.z), 20, ['#8fd6f2', '#ffd23f', '#e2402a'], { speed: 3, up: 3, size: 0.09, life: 0.6, g: 7 });
    });
    this.game.audio.chest(a.pos);
    this.toast(a, 'Motinha pronta! Toque em DIRIGIR', '#ffb26b');
    return true;
  }

  // Não Choraxx: tira o chinelo do pé e ele persegue o inimigo, desviando das paredes
  choraxx(a, target, x) {
    const g = this.game, own = a.isPlayer;
    target = x ? g.actors[x.t] || null : target || this.lock(a);
    if (!x) this.extra = { t: target ? target.id : -1 };
    this.clips.push({ a, clip: g.audio.clip('choraxx', a.pos, own, 45), t: 2.7 });
    a.healing = null; a.reloadT = null; a.emote = null;
    const shoe = makeChinelo(), hand = a.char.bones.handR;
    shoe.scale.setScalar(1.15);
    shoe.visible = false;
    shoe.position.set(-0.08, 0.02, 0.05);
    shoe.rotation.set(0.2, 0, Math.PI / 2);
    hand.add(shoe);
    let gone = false;
    const pose = (b) => {
      // levanta o pé, pega o chinelo, arma o braço e solta
      const k = pose.k, lift = easeIO(span(k, 0, 0.22)) * (1 - easeIO(span(k, 0.34, 0.5))), wind = easeIO(span(k, 0.36, 0.58)), go = easeIO(span(k, 0.6, 0.74)), back = easeIO(span(k, 0.82, 1));
      b.thighR.rotation.x += -1.25 * lift; b.shinR.rotation.x += 1.5 * lift; b.thighR.rotation.z -= 0.25 * lift;
      b.spine.rotation.x += 0.42 * lift; b.head.rotation.x -= 0.2 * lift;
      const P = keys(k, [[0, -0.35, -0.9, 0.2, -0.2, -0.9, 0.35], [0.26, -0.3, -0.85, 0.55, -0.05, -0.95, 0.4], [0.58, -0.8, 0.4, -0.45, -0.25, 0.9, -0.4], [0.72, -0.2, 0.15, 1, 0, 0, 1], [0.84, 0.15, -0.5, 0.85, 0.35, -0.6, 0.7], [1, -0.4, -0.9, 0.1, -0.3, -0.8, 0.45]]);
      arm(b, 'R', ...P);
      b.chest.rotation.y += -0.45 * wind * (1 - go) + 0.55 * go * (1 - back);
    };
    pose.k = 0;
    a.pose = pose;
    this.tween(0.78, (t, k) => {
      pose.k = k;
      if (!gone) shoe.visible = k > 0.24;
      if (gone || k < 0.66 || !a.alive) return;
      gone = true;
      a.char.group.updateMatrixWorld(true);
      const from = shoe.getWorldPosition(new THREE.Vector3());
      hand.remove(shoe);
      this.throwShoe(a, shoe, from, target);
    }, () => { if (a.pose === pose) a.pose = null; if (!gone) shoe.parent?.remove(shoe); });
    if (own) this.toast(a, target ? `Chinelo atrás de ${target.name}!` : 'Ninguém por perto: ele vai e volta', '#ffb3cb');
    return true;
  }

  // melhor alvo do chinelo: perto da mira conta mais; parede no meio atrapalha pouco
  lock(a) {
    let best = null, bs = 1.9;
    a.eye(_v);
    _w.subVectors(a.aimPoint, _v).normalize();
    const to = new THREE.Vector3();
    for (const o of this.game.alvos) {
      if (o.team === a.team || !o.alive || (o.mode !== 'ground' && o.mode !== 'drive' && o.mode !== 'fly') || o.locked || o.invisT > 0) continue;
      to.set(o.pos.x, o.pos.y + 1, o.pos.z).sub(_v);
      const d = to.length();
      if (d > 75) continue;
      to.divideScalar(d || 1);
      const ang = Math.acos(clamp(to.dot(_w), -1, 1)), see = rayWorld(this.game.world, _v, to, d).t >= d - (o.raio ? 2.5 : 0.6);
      const s = ang * (d < 9 ? 0.35 : 1) + d / 90 + (see ? 0 : 0.5) + (o.down ? 0.5 : 0);
      if (s < bs) { bs = s; best = o; }
    }
    return best;
  }

  throwShoe(a, m, from, target) {
    const g = this.game, dir = new THREE.Vector3();
    this.add(m);
    m.position.copy(from);
    m.scale.setScalar(1.9);
    a.eye(_v);
    if (a.remote || !a.isPlayer) dir.set(Math.sin(a.yaw), 0.06, Math.cos(a.yaw)); else dir.subVectors(a.aimPoint, _v).normalize();
    const s = { a, m, target, dir, t: 0, hits: 0, puff: 0, back: false, spin: 0, mark: null };
    if (target && a.isPlayer) s.mark = this.add(new THREE.Mesh(geo('alvo', () => new THREE.RingGeometry(0.3, 0.4, 4)), (M.alvo ||= new THREE.MeshBasicMaterial({ color: '#ff86ae', side: THREE.DoubleSide, depthTest: false, transparent: true, fog: false }))));
    this.shoes.push(s);
    g.audio.swing(a.pos, a.isPlayer);
    if (target?.isPlayer) { g.hud.banner('CHINELO TELEGUIADO!', `${a.name} mirou em você: corra e use parede`, '#ffb3cb', 1.8); g.audio.warn(); }
  }

  updateShoes(dt) {
    const g = this.game, pos = _p1, want = _p2, end = (s) => { this.root.remove(s.m); if (s.mark) this.root.remove(s.mark); };
    for (let i = this.shoes.length - 1; i >= 0; i--) {
      const s = this.shoes[i], a = s.a;
      pos.copy(s.m.position);
      s.t += dt;
      s.spin += dt * 17;
      let sp = Math.min(25, 12 + s.t * 7);
      if (s.back) { // missão cumprida: volta para o pé
        want.set(a.pos.x, a.pos.y + 0.3, a.pos.z).sub(pos);
        const d = want.length();
        sp = 27;
        if (d < sp * dt + 0.35 || s.t > 3 || !a.alive) { end(s); this.shoes.splice(i, 1); continue; }
        pos.addScaledVector(want.divideScalar(d), sp * dt);
      } else {
        let t = s.target;
        if (t && (!t.alive || t.invisT > 0 || t.mode === 'plane' || t.mode === 'heli')) t = s.target = null;
        if (t) want.set(t.pos.x, t.pos.y + (t.down ? 0.45 : 1.0), t.pos.z).sub(pos); else want.copy(s.dir).multiplyScalar(6);
        const d = want.length();
        want.divideScalar(d || 1);
        // caminho fechado: tenta os lados e por cima, do desvio menor para o maior
        const L = Math.min(d, 5), free = (v) => rayWorld(g.world, pos, v, L).t >= L - 0.35;
        if (t && !free(want)) {
          const yaw = Math.atan2(want.x, want.z), up = Math.asin(clamp(want.y, -1, 1));
          s.side ||= Math.random() < 0.5 ? 1 : -1;
          for (const [q, e] of [[0.6, 0.1], [-0.6, 0.1], [0, 0.75], [1.2, 0.15], [-1.2, 0.15], [0.7, 0.9], [-0.7, 0.9], [0, 1.35], [1.9, 0.4], [-1.9, 0.4]]) {
            const y = yaw + q * s.side, p = clamp(up + e, -1.4, 1.45);
            _p3.set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p));
            if (free(_p3)) { want.copy(_p3); if (q) s.side = Math.sign(q * s.side); break; }
          }
        }
        // faz a curva aos poucos; quanto mais tempo no ar, mais fechada
        const ang = s.dir.angleTo(want), max = (4.2 + s.t * 1.6) * dt;
        if (ang > 0.001) s.dir.lerp(want, Math.min(1, max / ang)).normalize();
        const go = sp * dt, wh = rayWorld(g.world, pos, s.dir, go + 0.12);
        if (wh.t < go + 0.1 && wh.normal) {
          _p3.fromArray(wh.normal);
          s.dir.addScaledVector(_p3, -1.6 * s.dir.dot(_p3)).normalize();
          pos.addScaledVector(_p3, 0.12);
          if (wh.box?.wall && !a.remote) this.hitWall(wh.box.wall, 90);
          s.hits++;
        } else pos.addScaledVector(s.dir, go);
        let hit = null;
        for (const o of g.alvos) {
          if (o.team === a.team || !o.alive || o.locked || o.mode === 'plane' || o.mode === 'heli') continue;
          if (o.raio) { if (o.toca(pos, 0.3)) { hit = o; break; } continue; }
          const top = o.down ? 0.8 : 1.7, y = clamp(pos.y, o.pos.y + 0.15, o.pos.y + top);
          if (Math.hypot(o.pos.x - pos.x, y - pos.y, o.pos.z - pos.z) < 0.62) { hit = o; break; }
        }
        if (hit) {
          g.audio.slap(pos, a.isPlayer || hit.isPlayer);
          g.effects.burst(pos, 22, ['#ffc9d9', '#ff86ae', '#ffffff'], { speed: 4.5, up: 2.2, size: 0.1, life: 0.6, g: 7 });
          this.zap(a, hit, 55, false, 'Chinelo', _v.copy(pos), 1.3);
          if (hit.isPlayer) this.toast(hit, 'CHINELADA! Você ficou lento', '#ffb3cb');
        }
        if (hit || s.hits > 5 || s.t > (t ? 7 : 1.1) || g.over) { s.back = true; s.t = 0; if (s.mark) { this.root.remove(s.mark); s.mark = null; } }
      }
      s.m.position.copy(pos);
      s.m.rotation.set(0.35, s.spin, 0.25);
      if (s.mark && s.target) { s.mark.position.set(s.target.pos.x, s.target.pos.y + 2.15, s.target.pos.z); s.mark.quaternion.copy(g.camera.quaternion); s.mark.rotateZ(s.t * 3); s.mark.scale.setScalar(1 + g.camDist(s.target.pos) * 0.03); }
      s.puff -= dt;
      if (s.puff <= 0) { s.puff = 0.035; g.effects.burst(pos, 1, ['#ffc9d9', '#ff86ae'], { speed: 0.2, up: 0.1, size: 0.13, life: 0.45, g: 0 }); }
    }
  }

  // Tomate Math: canta e os adversários próximos se ajoelham até a música acabar
  tomate(a, target, x) {
    const list = x ? x.l.map((i) => this.game.actors[i]).filter((o) => o?.alive) : this.opponents(a, 16);
    this.extra = { l: list.map((o) => o.id) };
    if (!list.length) { this.toast(a, 'Ninguém perto para ouvir', '#ffd1d1'); return false; }
    const me = list.some((o) => o.isPlayer);
    const clip = this.game.audio.clip('tomate', a.pos, a.isPlayer || me, 70);
    const mic = new THREE.Group();
    part(mic, cyl(0.022, 0.018, 0.17, 8), '#2b2a33');
    part(mic, ball(0.047, 10), '#c7cbd1', 0, 0.11, 0);
    a.char.bones.handL.add(mic);
    for (const o of list) {
      o.stunT = 27.6;
      o.vel.set(0, 0, 0);
      o.healing = null; o.reloadT = null; o.emote = null;
      o.intent.x = o.intent.z = 0;
      o.intent.fire = o.intent.aim = o.intent.sprint = o.intent.crouch = o.crouching = false;
      o.pose = kneel;
    }
    this.songs.push({ a, list, mic, clip, t: 0, note: 0 });
    if (me) this.game.hud.banner('DE JOELHOS!', `${a.name} está cantando`, '#ff6b5b', 3);
    this.toast(a, `${list.length} de joelhos até a música acabar`, '#ff8a7a');
    return true;
  }

  updateSongs(dt) {
    for (let i = this.songs.length - 1; i >= 0; i--) {
      const s = this.songs[i], a = s.a;
      s.t += dt;
      s.note -= dt;
      const end = !a.alive || s.t > 27.6 || this.game.over;
      for (const o of s.list) {
        if (end || !o.alive) { o.stunT = 0; if (o.alive) { o.pose = null; o.char.bones.root.position.y = 0; } }
        else o.stunT = 27.6 - s.t;
      }
      if (end) {
        s.clip.stop();
        s.mic.parent?.remove(s.mic);
        this.songs.splice(i, 1);
        continue;
      }
      if (s.note <= 0 && this.near(a)) {
        s.note = 0.35;
        this.game.effects.burst(_v.set(a.pos.x + rnd(-0.6, 0.6), a.pos.y + 2.1, a.pos.z + rnd(-0.6, 0.6)), 2, ['#ff6b5b', '#ffd23f', '#8ff0ff', '#b79bff'], { speed: 0.5, up: 1.2, size: 0.13, life: 1.1, g: -0.5 });
      }
    }
  }

  // Break: clone azul do Oliver que cura
  break(a) {
    const char = createCharacter('oliver', this.game.decals, { quality: 0.4, lod: false });
    const blue = char.mesh.material.clone();
    blue.onBeforeCompile = char.mesh.material.onBeforeCompile;
    blue.color.set('#4fa9ff');
    blue.emissive.set('#0b3a7a');
    char.mesh.material = blue;
    if (char.lens) char.lens.visible = false;
    this.add(char.group);
    char.group.position.set(a.pos.x - Math.cos(a.yaw) * 1.3, a.pos.y, a.pos.z + Math.sin(a.yaw) * 1.3);
    this.game.effects.burst(_v.copy(char.group.position).setY(a.pos.y + 1), 26, ['#4fa9ff', '#bfe4ff', '#fff'], { speed: 4, up: 3, size: 0.12, life: 0.7, g: 5 });
    this.clones.push({ owner: a, char, anim: new Animator(char), mat: blue, t: 0, next: 3 });
    this.toast(a, 'Clone azul: +25 de vida a cada 3s', '#7fc4ff');
    return true;
  }

  updateClones(dt) {
    for (let i = this.clones.length - 1; i >= 0; i--) {
      const c = this.clones[i], a = c.owner, p = c.char.group.position;
      c.t += dt;
      const tx = a.pos.x - Math.cos(a.yaw) * 1.2 - Math.sin(a.yaw) * 0.4, tz = a.pos.z + Math.sin(a.yaw) * 1.2 - Math.cos(a.yaw) * 0.4;
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
      let speed = 0;
      if (d > 14) p.set(tx, a.pos.y, tz);
      else if (d > 0.25) {
        speed = Math.min(8, d * 4);
        p.x += (dx / d) * Math.min(d, speed * dt);
        p.z += (dz / d) * Math.min(d, speed * dt);
      }
      p.y = a.mode === 'ground' ? this.groundY(p.x, p.z, a.pos.y) : a.pos.y;
      c.char.group.visible = a.mode === 'ground';
      c.char.group.rotation.y = speed > 1 ? Math.atan2(dx, dz) : a.yaw;
      c.anim.update(dt, { mode: 'ground', speed, dirX: 0, dirZ: 1, onGround: true, vy: 0 });
      if (c.t >= c.next && a.alive) {
        c.next += 3;
        if (!a.remote) a.hp = Math.min(100, a.hp + (a.down ? 0 : 25));
        this.game.effects.sparkle(a.pos, '#4fa9ff');
        if (a.isPlayer) this.game.audio.heal(true);
        this.toast(a, '+25 de vida', '#7fc4ff');
      }
      if (c.t > 12.2 || !a.alive) {
        this.game.effects.burst(_v.set(p.x, p.y + 1, p.z), 20, ['#4fa9ff', '#fff'], { speed: 3, up: 2, size: 0.1, life: 0.6, g: 4 });
        this.root.remove(c.char.group);
        c.char.skeleton.dispose();
        c.mat.dispose();
        this.clones.splice(i, 1);
      }
    }
  }

  // Juliano Ghost: inverte os controles de quem está no alcance
  juliano(a, target, x) {
    const R = 14;
    const ring = this.add(new THREE.Mesh(geo('ring', () => new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2)),
      new THREE.MeshBasicMaterial({ color: '#a98bff', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })));
    ring.position.set(a.pos.x, a.pos.y + 0.12, a.pos.z);
    this.tween(0.7, (t, k) => { ring.scale.setScalar(0.5 + k * R); ring.material.opacity = 0.85 * (1 - k * k); }, () => { this.root.remove(ring); ring.material.dispose(); });
    const hit = x ? x.l.map((i) => this.game.actors[i]).filter((o) => o?.alive) : this.opponents(a, R);
    this.extra = { l: hit.map((o) => o.id) };
    for (const o of hit) {
      o.invertT = 6;
      const ghost = this.add(makeGhost());
      this.tween(6, (t) => {
        ghost.visible = o.alive && o.invisT <= 0 && !o.isPlayer;
        ghost.position.set(o.pos.x + Math.cos(t * 4) * 0.35, o.pos.y + 2.15 + Math.sin(t * 6) * 0.08, o.pos.z + Math.sin(t * 4) * 0.35);
        ghost.rotation.y = -t * 4;
      }, () => this.root.remove(ghost));
      if (o.isPlayer) this.game.hud.banner('CONTROLES INVERTIDOS!', `${a.name} virou você do avesso`, '#b79bff', 2.2);
    }
    this.game.audio.warn();
    this.toast(a, hit.length ? `${hit.length} com o controle invertido!` : 'Ninguém no alcance', '#b79bff');
    return true;
  }

  // Menino Príncipe: bandeira, invisível por 5s e depois a caneta
  principe(a) {
    const flag = new THREE.Group();
    part(flag, cyl(0.018, 0.018, 1.25, 8), '#e8d9a0', 0, 0, 0);
    part(flag, ball(0.04, 8), '#ffd312', 0, 0.64, 0);
    const cloth = part(flag, geo('flag', () => new THREE.PlaneGeometry(0.56, 0.4, 8, 1)), flagMat(), -0.29, 0.38, 0);
    cloth.rotation.y = 0;
    a.char.bones.chest.add(flag);
    a.flag = flag;
    this.tween(0.7, (t, k) => {
      // sai do bolso e vai para as costas, como uma espada
      flag.position.set(0.22 * (1 - k), -0.45 * (1 - k) + 0.02 * k, 0.12 * (1 - k) - 0.2 * k);
      flag.rotation.z = -0.62 * k;
      flag.scale.setScalar(0.35 + 0.65 * k);
    }, () => {
      if (!a.alive) return this.endFlag(a);
      a.invisT = 5;
      this.fx.add(a);
      this.toast(a, 'Invisível por 5 segundos!', '#8ff0ff');
    });
    a.cineWait = true;
    return true;
  }

  endFlag(a) {
    if (a.flag) a.flag.parent?.remove(a.flag);
    a.flag = null;
    a.cineWait = false;
  }

  startCine(a) {
    if (a.remote) return; // quem usou é que escolhe o alvo
    const list = this.opponents(a, 45).sort((p, q) => a.pos.distanceToSquared(p.pos) - a.pos.distanceToSquared(q.pos));
    const b = list[0], ok = b && a.mode === 'ground' && !a.locked && !a.down && !this.game.over;
    this.game.manda('c', a.id, ok ? b.id : -1);
    this.beginCine(a, ok ? b : null);
  }
  beginCine(a, b) {
    a.cineWait = false;
    a.invisT = 0;
    if (!b || !b.alive || b.locked || b.mode !== 'ground') {
      this.toast(a, 'Nenhum adversário por perto para a caneta', '#ffd1d1');
      return this.endFlag(a);
    }
    for (const o of [a, b]) {
      o.locked = true;
      o.vel.set(0, 0, 0);
      o.healing = null; o.reloadT = null; o.emote = null;
      o.intent.x = o.intent.z = 0;
      o.intent.fire = o.intent.aim = o.intent.crouch = o.intent.sprint = false;
      o.crouching = false;
    }
    const sphere = this.add(new THREE.Mesh(ball(0.15, 16), ballMat()));
    const cine = { a, b, ball: sphere, t: 0, phase: 0, mark: 0, u: 0, roll: new THREE.Vector3(1, 0, 0) };
    a.cineHold = b.cineHold = cine;
    this.cines.push(cine);
    if (a.isPlayer || b.isPlayer) this.game.cine = cine;
    this.game.audio.crowd?.(a.pos, a.isPlayer || b.isPlayer, 0.5);
    if (a.isPlayer || b.isPlayer) this.game.hud.banner('LÁ VEM O MENINO PRÍNCIPE', '', '#ffd312', 1.8);
  }

  endCine(c, hit) {
    const i = this.cines.indexOf(c);
    if (i < 0) return;
    this.cines.splice(i, 1);
    if (this.game.cine === c) this.game.cine = null;
    c.a.cineHold = c.b.cineHold = null;
    this.root.remove(c.ball);
    c.a.pose = c.b.pose = null;
    c.a.emote = null;
    c.a.locked = c.b.locked = false;
    c.a.vel.set(0, 0, 0);
    this.endFlag(c.a);
    if (hit && c.b.alive && !c.a.remote) {
      c.b.damage(40, c.a, { weapon: 'Caneta', direct: true, force: true });
      this.game.onHit(c.a, c.b, { dmg: 40, head: false, point: new THREE.Vector3(c.b.pos.x, c.b.pos.y + 1.4, c.b.pos.z) });
    }
  }

  updateCine(c, dt) {
    const { a, b, ball: s } = c, g = this.game;
    if (!a.alive || !b.alive || g.over) return this.endCine(c, false);
    if (c.phase === 4 && c.u > 0.3 && c.u < 0.52) dt *= 0.32; // câmera lenta na hora da caneta
    c.t += dt;
    const show = a.isPlayer || b.isPlayer;
    const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 1;
    if (c.phase < 4) { a.yaw = Math.atan2(dx, dz); b.yaw = Math.atan2(-dx, -dz); }
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), lx = fz, lz = -fx;
    const next = () => { c.phase++; c.mark = c.t; c.u = 0; };
    const k = (dur) => (c.u = Math.min(1, (c.t - c.mark) / dur));
    // posição da bola relativa ao Príncipe: lado (x+ esquerda), altura e frente; gira conforme rola
    const put = (x, y, z) => {
      const nx = a.pos.x + lx * x + fx * z, nz = a.pos.z + lz * x + fz * z;
      this.spinBall(s, nx, a.pos.y + y, nz);
    };
    const N = a.anim, NB = b.anim, ph = c.phase, T = c.t;
    // marcador: pernas dobradas, braços abertos, o corpo balança atrás da bola
    const guard = (sway, open = 0, low = 0.09) => (q) => {
      q.hips.position.y -= low;
      q.hips.position.x += sway * 0.1;
      q.root.rotation.z = -sway * 0.16;
      NB.foot('L', Math.max(0, -sway) * 0.05, 0.08, 0, 0.14 + open); NB.foot('R', Math.max(0, sway) * 0.05, -0.04, 0, 0.14 + open);
      q.spine.rotation.x = 0.28; q.head.rotation.set(0.32, sway * 0.4, 0);
      arm(q, 'L', 0.85, -0.45, 0.35, 0.6, -0.15, 0.8); arm(q, 'R', -0.85, -0.45, 0.35, -0.6, -0.15, 0.8);
    };

    if (ph === 0) { // olha pra cima e mata a bola no peito
      const u = k(1.05), hit = easeIO(span(u, 0.62, 0.95));
      put(0, 1.12 + (1 - u * u) * 12, 0.3);
      b.pose = guard(Math.sin(T * 2.2) * 0.35);
      a.pose = (q) => {
        q.hips.position.y -= 0.05 * hit;
        N.foot('L', 0, 0.1, 0, 0.08); N.foot('R', 0, -0.1, 0.25, 0.08);
        q.spine.rotation.x = -0.2 * hit; q.chest.rotation.x = -0.28 * hit; q.head.rotation.x = -0.5 * (1 - hit) + 0.35 * hit;
        arm(q, 'L', mix(0.5, 1, hit), mix(-0.8, 0.05, hit), 0.15, 0.8, -0.1, 0.45); arm(q, 'R', -mix(0.5, 1, hit), mix(-0.8, 0.05, hit), 0.15, -0.8, -0.1, 0.45);
      };
      if (u >= 1) { next(); g.audio.kick(a.pos, show); }
    } else if (ph === 1) { // embaixadinhas: pé, pé, coxa, e pisa na bola
      const L = JUGGLE, t = c.t - c.mark;
      k(L[L.length - 1].t);
      let i = 0;
      while (i < L.length - 2 && t >= L[i + 1].t) i++;
      if (c.touch !== i) { c.touch = i; if (i) g.audio.kick(a.pos, show); }
      const p = L[i], n = L[i + 1], D = n.t - p.t, u = clamp((t - p.t) / D, 0, 1);
      put(mix(p.x, n.x, u), mix(p.y, n.y, u) + 4 * u * (1 - u) * 9.8 * D * D / 8, mix(p.z, n.z, u));
      b.pose = guard(Math.sin(T * 2.2) * 0.35);
      a.pose = (q) => {
        const bounce = Math.sin(t * 6.2) * 0.012;
        q.hips.position.y -= 0.035 - bounce;
        const w = (S) => Math.max(0, ...L.filter((x) => x.S === S).map((x) => Math.exp(-(((t - x.t) / 0.15) ** 2))));
        const r = w('R'), l = w('L'), kn = w('K'), end = easeIO(span(t, 1.95, 2.15));
        q.hips.position.x += 0.035 * (r + kn) - 0.035 * l;
        N.foot('L', 0.24 * l, 0.02 + 0.36 * l, -0.25 * l, 0.05);
        N.foot('R', 0.24 * r + 0.22 * end, -0.02 + 0.36 * r + 0.32 * end, -0.25 * r, 0.05);
        if (kn > 0.02) { q.thighR.rotation.x = mix(q.thighR.rotation.x, -1.5, kn); q.shinR.rotation.x = mix(q.shinR.rotation.x, 1.35, kn); }
        q.spine.rotation.x = 0.06 - 0.1 * kn; q.chest.rotation.y = 0.2 * (r - l);
        q.head.rotation.x = 0.42 - 0.25 * Math.min(1, s.position.y - a.pos.y - 0.2);
        const o = Math.sin(t * 5) * 0.1;
        arm(q, 'L', 0.85, -0.5 + o + 0.3 * r, 0.1 + 0.2 * r, 0.8, -0.1 + o, 0.3); arm(q, 'R', -0.85, -0.5 - o + 0.3 * l, 0.1 + 0.2 * l, -0.8, -0.1 - o, 0.3);
      };
      if (c.u >= 1) next();
    } else if (ph === 2) { // conduz com toques curtos, um a cada passada
      const speed = Math.max(6.6, c.run ||= d / 1.7), step = Math.min(speed * dt, Math.max(0, d - 2.3));
      a.pos.x += (dx / d) * step;
      a.pos.z += (dz / d) * step;
      a.pos.y = this.groundY(a.pos.x, a.pos.z, a.pos.y);
      a.vel.set((dx / d) * speed, 0, (dz / d) * speed);
      const beat = N.phase / Math.PI, f = beat - Math.floor(beat), foot = Math.floor(beat) % 2 ? 1 : -1;
      if (c.stepN !== Math.floor(beat)) { c.stepN = Math.floor(beat); g.audio.kick(a.pos, show, 0.5); }
      put(foot * 0.06, 0.15, 0.42 + Math.sin(f * Math.PI) * 0.34);
      a.pose = (q) => { q.head.rotation.x += 0.22; q.spine.rotation.x += 0.05; };
      b.pose = guard(Math.sin(T * 5) * 0.4, 0, 0.12);
      if (d <= 2.35) { a.vel.set(0, 0, 0); next(); }
    } else if (ph === 3) { // pedaladas: o pé dá a volta por cima da bola e o corpo finge que vai
      const t = c.t - c.mark, dur = 0.4, i = Math.min(3, Math.floor(t / dur)), v = clamp((t - i * dur) / dur, 0, 1), S = i % 2 ? 'L' : 'R', sd = S === 'L' ? 1 : -1;
      k(dur * 4);
      if (c.pedal !== i) { c.pedal = i; g.audio.swing(a.pos, show); }
      const creep = Math.min(0.35 * dt, Math.max(0, d - 1.75));
      a.pos.x += (dx / d) * creep; a.pos.z += (dz / d) * creep;
      put(0, 0.15, 0.44);
      const arc = Math.sin(v * Math.PI), fake = sd * arc;
      c.lag = (c.lag || 0) + (fake - (c.lag || 0)) * Math.min(1, dt * 7);
      a.pose = (q) => {
        q.hips.position.y -= 0.075 + 0.03 * arc;
        q.hips.position.x += fake * 0.09;
        q.hips.rotation.y = -fake * 0.35; q.root.rotation.z = -fake * 0.13;
        for (const Z of ['L', 'R']) {
          if (Z === S) N.foot(Z, 0.05 + 0.24 * arc, 0.02 + 0.52 * Math.sin(Math.min(1, v * 1.25) * Math.PI), 0.15, 0.02 + 0.42 * Math.sin(v * Math.PI * 0.95 + 0.15) * v);
          else N.foot(Z, 0, -0.05, 0.12, 0.08);
        }
        q.spine.rotation.set(0.2, fake * 0.3, 0); q.chest.rotation.y = fake * 0.25; q.head.rotation.set(0.12, -fake * 0.15, 0);
        arm(q, 'L', 0.9, -0.35 + 0.35 * fake, 0.1, 0.8, 0, 0.35); arm(q, 'R', -0.9, -0.35 - 0.35 * fake, 0.1, -0.8, 0, 0.35);
      };
      // o marcador cai em cada finta, sempre atrasado e cada vez mais aberto
      b.pose = guard(-c.lag * 1.1, 0.05 + 0.1 * c.u, 0.12);
      if (c.u >= 1) {
        next();
        c.from = a.pos.clone(); c.dir = new THREE.Vector3(dx / d, 0, dz / d); c.d = d;
        if (show) g.hud.banner('CANETA!', `${a.name} passou por ${b.name}`, '#ffd312', 2.2);
      }
    } else if (ph === 4) { // toca entre as pernas e sai pelo outro lado
      const u = k(1.25), dir = c.dir, D = c.d;
      const poke = easeIO(span(u, 0.06, 0.2)), go = span(u, 0.17, 0.72);
      if (u > 0.17 && !c.poked) { c.poked = true; g.audio.kick(a.pos, show, 1.2); g.audio.crowd?.(b.pos, show, 1); }
      const bx = 0.44 + (1 - (1 - go) ** 1.7) * (D + 1.25);
      this.spinBall(s, c.from.x + dir.x * bx, a.pos.y + 0.15, c.from.z + dir.z * bx);
      const r = easeIO(span(u, 0.26, 1)), along = r * (D + 1.15), side = Math.sin(clamp(along / (D + 1.15), 0, 1) * Math.PI) * 0.95;
      const nx = c.from.x + dir.x * along + dir.z * side, nz = c.from.z + dir.z * along - dir.x * side;
      a.vel.set((nx - a.pos.x) / Math.max(dt, 0.001), 0, (nz - a.pos.z) / Math.max(dt, 0.001));
      if (r > 0.02 && a.vel.lengthSq() > 0.5) a.yaw = Math.atan2(a.vel.x, a.vel.z);
      a.pos.x = nx; a.pos.z = nz;
      a.pos.y = this.groundY(nx, nz, a.pos.y);
      a.pose = r < 0.03 ? (q) => {
        q.hips.position.y -= 0.05;
        N.foot('L', 0, -0.06, 0.1, 0.05); N.foot('R', 0.05, -0.12 + 0.6 * poke, 0.35 - 0.5 * poke, 0.03);
        q.spine.rotation.x = 0.14; q.head.rotation.x = 0.25; q.chest.rotation.y = 0.3 * poke;
        arm(q, 'L', 0.85, -0.3, 0.4, 0.6, 0, 0.7); arm(q, 'R', -0.85, -0.4, -0.35, -0.8, -0.2, 0.1);
      } : null;
      // pernas abertas; quando percebe, fecha os joelhos tarde demais e olha para trás por entre elas
      const open = easeIO(span(u, 0.02, 0.16)), late = easeIO(span(u, 0.5, 0.66));
      b.pose = (q) => {
        guard(0, 0.3 * open * (1 - late), 0.13 + 0.03 * late)(q);
        q.head.rotation.set(0.4 + 0.45 * late, 0, 0); q.spine.rotation.x = 0.3 + 0.4 * late;
        if (late > 0) { q.thighL.rotation.z = mix(q.thighL.rotation.z, -0.1, late); q.thighR.rotation.z = mix(q.thighR.rotation.z, 0.1, late); }
      };
      if (u >= 1) { a.vel.set(0, 0, 0); next(); c.end = s.position.clone(); }
    } else { // pisa na bola, vira e comemora; o marcador perde o equilíbrio e senta
      const u = k(1.9), fall = easeIO(span(u, 0.05, 0.34)), wob = Math.sin(span(u, 0, 0.12) * Math.PI);
      a.yaw += Math.atan2(Math.sin(Math.atan2(dx, dz) - a.yaw), Math.cos(Math.atan2(dx, dz) - a.yaw)) * Math.min(1, dt * 7);
      if (u > 0.2 && !a.emote) { a.pose = null; a.emote = 'samba'; a.emoteTime = 0; g.effects.confetti(_v.set(a.pos.x, a.pos.y + 1.6, a.pos.z), 36); }
      const drop = 1 - (1 - Math.min(1, fall)) ** 2;
      if (fall > 0.9 && !c.sat) { c.sat = true; g.audio.land(true); g.effects.dust(_v.set(b.pos.x, b.pos.y + 0.05, b.pos.z), 10); }
      b.pose = (q) => {
        const e = drop;
        q.root.position.y = -0.47 * e; q.root.position.z = -0.12 * e; q.root.rotation.set(-0.16 * e, 0, 0.2 * wob);
        q.thighL.rotation.set(mix(-0.3, -1.42, e), 0, 0.28); q.thighR.rotation.set(mix(-0.3, -1.38, e), 0, -0.28);
        q.shinL.rotation.set(mix(0.5, 0.25, e), 0, 0); q.shinR.rotation.set(mix(0.5, 0.5, e), 0, 0); q.footL.rotation.x = q.footR.rotation.x = 0;
        q.spine.rotation.x = 0.1; q.head.rotation.set(0.1, Math.sin(T * 7) * 0.35 * e, Math.sin(T * 5) * 0.12 * e);
        arm(q, 'L', mix(1, 0.55, e), mix(0.6, -0.75, e), -0.45, 0.5, mix(0.8, -0.85, e), -0.3); arm(q, 'R', -mix(1, 0.55, e), mix(0.6, -0.75, e), -0.45, -0.5, mix(0.8, -0.85, e), -0.3);
      };
      if (u >= 1) { b.char.bones.root.position.set(0, 0, 0); this.endCine(c, true); }
    }
  }

  // move a bola girando na direção em que rola
  spinBall(s, x, y, z) {
    const dx = x - s.position.x, dz = z - s.position.z, l = Math.hypot(dx, dz);
    if (l > 0.0005 && l < 3) s.rotateOnWorldAxis(_w.set(dz / l, 0, -dx / l), l / 0.15);
    s.position.set(x, y, z);
  }

  // Oto Chef: bolo de caneca para si ou acarajé para o inimigo
  otto(a, target, x) {
    if (x) {
      if (x.w === 'cake') this.cake(a, !!x.b);
      else if (x.w === 'hold') this.hold(a);
      else { const q = x.t === this.game.chefe.id ? this.game.chefe : this.game.actors[x.t]; if (q) { if (!a.acaraje) this.hold(a); this.throwAcaraje(a, q); } }
      return true;
    }
    this.extra = false; // o aviso sai quando ele escolher
    if (a.isPlayer) {
      this.chefOpen = true;
      this.game.frozen = !this.game.net;
      this.game.input.unlock();
      this.game.input.reset();
      $('chef').classList.remove('hidden');
      return true;
    }
    if (a.hp < 60) this.cake(a);
    else if (target) { this.hold(a); this.throwAcaraje(a, target); }
    else return false;
    return true;
  }

  choose(what) {
    if (!this.chefOpen) return;
    this.chefOpen = false;
    this.game.frozen = false;
    $('chef').classList.add('hidden');
    this.game.input.reset();
    this.game.input.lock();
    const a = this.game.player;
    if (!a.alive) return;
    if (what === 'cake') this.cake(a);
    else { this.hold(a); a.abCd = 0; this.toast(a, 'Mire em um adversário e toque em LANÇAR', '#ffb26b'); }
  }

  cake(a, burnt = Math.random() < 0.25) {
    const mug = this.add(makeMug()), cake = mug.userData.cake, m = cake.children[0].material;
    if (!a.remote) this.game.manda('p', a.id, { w: 'cake', b: burnt ? 1 : 0 });
    let puff = 1.1;
    this.tween(2, (t, k) => {
      const c = Math.cos(a.yaw), s = Math.sin(a.yaw);
      mug.position.set(a.pos.x + s * 0.5, a.pos.y + 1.15, a.pos.z + c * 0.5);
      mug.rotation.y = a.yaw;
      const rise = burnt ? 1 + Math.min(1, k * 1.5) * 1.3 : 1 + Math.min(1, k * 1.6) * 0.45;
      cake.scale.set(1, rise * 0.85, 1);
      if (burnt && t > 0.9) {
        m.color.set('#2a1d18');
        if (t > puff) { puff = t + 0.15; this.game.effects.burst(_v.copy(mug.position).setY(mug.position.y + 0.4), 4, ['#55535c', '#8a8791'], { speed: 0.6, up: 1.6, size: 0.14, life: 0.8, g: -1 }); }
      }
    }, () => {
      this.root.remove(mug);
      m.dispose();
      if (!a.alive) return;
      if (!a.remote && !a.down) a.hp = Math.min(100, a.hp + (burnt ? 25 : 50));
      this.game.effects.sparkle(a.pos, '#62f08a');
      this.toast(a, burnt ? 'O bolo subiu demais e queimou: +25 de vida' : 'Bolo de caneca: +50 de vida', burnt ? '#ffb26b' : '#62f08a');
    });
    this.toast(a, 'Fazendo bolo de caneca…');
  }

  hold(a) {
    if (!a.remote) this.game.manda('p', a.id, { w: 'hold' });
    const food = makeAcaraje();
    food.position.set(0, -0.06, 0.16);
    food.scale.setScalar(0.9);
    a.char.bones.handL.add(food);
    a.acaraje = food;
  }

  throwAcaraje(a, target) {
    if (!target) {
      a.eye(_v);
      _w.subVectors(a.aimPoint, _v).normalize();
      let best = 0.9;
      for (const o of this.opponents(a, 40)) {
        const to = new THREE.Vector3(o.pos.x, o.pos.y + 1.2, o.pos.z).sub(_v);
        const len = to.length();
        to.divideScalar(len || 1);
        const dot = to.dot(_w);
        if (dot > best && rayWorld(this.game.world, _v, to, len).t >= len - 0.5) { best = dot; target = o; }
      }
    }
    if (!target) { this.toast(a, 'Mire em um adversário', '#ffd1d1'); return false; }
    if (!a.remote) this.game.manda('p', a.id, { w: 'throw', t: target.id });
    const food = a.acaraje;
    a.acaraje = null;
    a.char.bones.handL.remove(food);
    this.add(food);
    food.scale.setScalar(1.3);
    const from = new THREE.Vector3(a.pos.x, a.pos.y + 1.4, a.pos.z);
    const dur = 0.45 + from.distanceTo(target.pos) * 0.016;
    a.anim.punch();
    this.game.audio.swing(a.pos, a.isPlayer);
    a.abCd = POWERS.otto.cd;
    this.tween(dur, (t, k) => {
      food.position.lerpVectors(from, _w.set(target.pos.x, target.pos.y + 1.35, target.pos.z), k);
      food.position.y += Math.sin(k * Math.PI) * 1.6;
      food.rotation.x += 0.25;
    }, () => {
      this.root.remove(food);
      if (target.alive) this.swallow(a, target);
    });
    return true;
  }

  swallow(a, target) {
    if (!target.char) { // o Capivarão engole de uma vez
      this.game.effects.burst(_v.set(target.pos.x, target.pos.y + 2.4, target.pos.z), 20, ['#ff6b5b', '#ffb26b', '#ffd23f'], { speed: 3.4, up: 2.5, size: 0.12, life: 0.7, g: 7 });
      if (!a.remote) target.damage(60, a, { weapon: 'Acarajé' });
      return;
    }
    const mouth = new THREE.Mesh(ball(0.06, 10), mat('#3a0d10'));
    mouth.scale.set(1.2, 1.35, 0.5);
    mouth.position.set(0, 0.04, 0.215);
    target.char.bones.head.add(mouth);
    const bite = makeAcaraje();
    bite.scale.setScalar(0.45);
    bite.position.set(0, 0.04, 0.3);
    target.char.bones.head.add(bite);
    this.tween(0.55, (t, k) => { bite.position.z = 0.34 - k * 0.14; bite.scale.setScalar(0.45 * (1 - k * 0.8)); },
      () => {
        mouth.parent?.remove(mouth);
        bite.parent?.remove(bite);
        if (!target.alive) return;
        target.burnT = 5.05;
        target.burnBy = a;
        target.burnTick = 1;
        this.fx.add(target);
        this.toast(target, 'Acarajé apimentado! -5 de vida por segundo', '#ff6b5b');
        this.toast(a, `${target.name} engoliu o acarajé!`, '#ffb26b');
      });
  }

  // ---------- parede de concreto ----------
  wall(a) {
    if (a.nada || a.sobe) return;
    if (this.game.largada?.ativa) { this.toast(a, 'Guarde a parede para a partida', '#8ff0ff'); return; }
    if (!a.alive || a.down || a.mode !== 'ground' || a.locked || a.stunT > 0 || this.game.over) return false;
    if (a.walls < 1) { this.toast(a, `Parede recarregando: ${Math.ceil(WALL.refill - a.wallT)}s`, '#ffd1d1'); return false; }
    a.walls--;
    if (a.isPlayer) this.game.feito('paredes');
    const s = Math.sin(a.yaw), c = Math.cos(a.yaw), cx = a.pos.x + s * 1.5, cz = a.pos.z + c * 1.5, y = this.groundY(cx, cz, a.pos.y), id = a.id * 1000 + a.built++;
    this.buildWall(a, id, cx, y, cz, a.yaw);
    this.game.manda('w', a.id, id, +cx.toFixed(2), +y.toFixed(2), +cz.toFixed(2), +a.yaw.toFixed(3));
    return true;
  }
  buildWall(a, id, cx, y, cz, yaw) {
    const s = Math.sin(yaw), c = Math.cos(yaw), w = { id, hp: WALL.hp, t: 0, boxes: [], x: cx, y, z: cz };
    const col = this.game.world.colliders;
    for (let i = 0; i < 8; i++) {
      const off = (i - 3.5) * (WALL.width / 8), x = cx + c * off, z = cz - s * off;
      w.boxes.push(col.add(x - 0.22, y - 1, z - 0.22, x + 0.22, y + WALL.height, z + 0.22, { wall: w }));
    }
    const mesh = this.add(new THREE.Mesh(geo('wall', () => new THREE.BoxGeometry(WALL.width, WALL.height, 0.34).translate(0, WALL.height / 2, 0)), concrete()));
    mesh.position.set(cx, y, cz);
    mesh.rotation.y = yaw;
    mesh.scale.y = 0.03;
    w.mesh = mesh;
    this.walls.push(w);
    const crew = [];
    for (const [off, side] of [[-1.25, -1], [-0.45, 1], [0.35, -1], [1.15, 1], [1.75, -1], [-1.75, 1]]) {
      const m = this.add(makeBuilder());
      crew.push({ m, off, side });
    }
    this.tween(0.85, (t) => {
      const u = Math.min(1, t / 0.5);
      if (w.mesh) w.mesh.scale.y = Math.max(0.03, u);
      crew.forEach((b, i) => {
        const gone = Math.max(0, (t - 0.6) / 0.25);
        const dist = 0.42 + gone * 0.5;
        const x = cx + c * b.off + s * b.side * dist, z = cz - s * b.off + c * b.side * dist;
        b.m.position.set(x, y + Math.abs(Math.sin(t * 24 + i * 1.7)) * 0.16 + (i % 2) * u * 0.5, z);
        b.m.rotation.y = yaw + (b.side > 0 ? Math.PI : 0);
        b.m.userData.arm.rotation.x = Math.sin(t * 42 + i) * 0.9;
        b.m.scale.setScalar(1.25 * (1 - gone));
      });
    }, () => {
      for (const b of crew) this.root.remove(b.m);
      if (w.mesh) this.game.effects.dust(_v.set(cx, y + 0.05, cz), 10);
    });
    if (this.near(a)) { this.game.audio.land(false); this.game.audio.reload(true); }
  }

  hitWall(w, dmg, far = false) {
    if (!far) this.game.manda('h', w.id, Math.round(dmg));
    w.hp -= dmg;
    if (w.hp <= 0) this.breakWall(w);
  }

  removeBoxes(w) {
    const col = this.game.world.colliders;
    for (const b of w.boxes) {
      b.dead = true;
      const i = col.boxes.indexOf(b);
      if (i >= 0) col.boxes.splice(i, 1);
      for (const list of col.grid.values()) { const j = list.indexOf(b); if (j >= 0) list.splice(j, 1); }
    }
    w.boxes.length = 0;
  }

  breakWall(w) {
    const i = this.walls.indexOf(w);
    if (i < 0) return;
    this.walls.splice(i, 1);
    this.removeBoxes(w);
    this.root.remove(w.mesh);
    w.mesh = null;
    this.game.effects.burst(_v.set(w.x, w.y + 1.1, w.z), 34, ['#b9bdc2', '#8a8e94', '#d8dbdf'], { speed: 5, up: 4, size: 0.2, life: 0.9, g: 12 });
  }

  // ---------- quadro a quadro ----------
  updateBots() {
    const g = this.game;
    for (const [a, brain] of g.brains) {
      if (!a.alive || a.remote || a.down || a.reviving || a.mode !== 'ground' || a.locked || a.stunT > 0 || g.time < (g.x4 ? 9 : 25)) continue;
      const t = brain.target, seen = t && brain.visible, d = t ? a.pos.distanceTo(t.pos) : 1e9;
      if (seen && a.walls > 0 && g.time - a.lastHurt < 1 && Math.random() < 0.3) { a.yaw = Math.atan2(t.pos.x - a.pos.x, t.pos.z - a.pos.z); this.wall(a); }
      if (a.abCd > 0) continue;
      const hurt = g.time - a.lastHurt < 4;
      const want = {
        oliver: a.hp < 45 && hurt,
        yuri22: a.hp > 30 && a.hp < 75,
        enaldinho: seen && d < 30,
        elgato: seen && d < 35 && Math.random() < 0.6,
        sapazana: false,
        tomate: seen && d < 13 && !a.sang,
        choraxx: seen && d > 5 && d < 45,
        break: a.hp < 65,
        pegueogato: (seen || hurt) && !g.gatos.m.has(a),
        juliano: seen && d < 13,
        principe: seen && d < 26 && Math.random() < 0.5,
        otto: a.hp < 60 || (seen && d < 28),
        lia: (seen && d < 8) || (a.hp < 50 && hurt),
        rojao: seen && d > 7 && d < 42,
      }[a.skin];
      if (want && Math.random() < 0.55 && this.use(a, (a.skin === 'otto' || a.skin === 'choraxx') && seen ? t : null) && a.skin === 'tomate') a.sang = true;
    }
  }

  update(dt) {
    const g = this.game, p = g.player;
    for (const a of g.actors) {
      if (!a.alive) continue;
      a.abCd = Math.max(0, a.abCd - dt);
      if (a.walls < WALL.max) { a.wallT += dt; if (a.wallT >= WALL.refill) { a.wallT = 0; a.walls++; } }
      if (a.boostT > 0) {
        a.boostT -= dt;
        if (this.near(a) && Math.hypot(a.vel.x, a.vel.z) > 3 && Math.random() < dt * 14) g.effects.burst(_v.set(a.pos.x, a.pos.y + rnd(0.2, 1.2), a.pos.z), 1, ['#ffd23f', '#fff275'], { speed: 0.3, up: 0.4, size: 0.1, life: 0.4, g: 0 });
      }
      if (a.invertT > 0) a.invertT -= dt;
      if (a.invisT > 0) {
        a.invisT -= dt;
        if (a.invisT <= 0 && a.cineWait) this.startCine(a);
      }
      if (a.burnT > 0) {
        a.burnT -= dt;
        a.burnTick -= dt;
        if (a.burnTick <= 0) {
          a.burnTick += 1;
          const by = a.burnBy && a.burnBy !== a ? a.burnBy : null;
          if (!a.locked) {
            if (!a.remote) a.damage(5, by, { weapon: 'Acarajé', direct: true, net: true, fogo: true });
            if (by === p) g.hud.number(_v.set(a.pos.x, a.pos.y + 1.7, a.pos.z), 5, false, false);
            if (a === p) g.audio.hurt();
          }
        }
      }
    }
    // visual de invisível / vermelho
    for (const a of this.fx) {
      const mesh = a.char.mesh;
      a.baseMat ||= mesh.material;
      let want = a.baseMat;
      if (a.alive && a.invisT > 0) want = this.ghostMat;
      else if (a.alive && a.burnT > 0) {
        want = this.mats.get(a.baseMat);
        if (!want) {
          want = a.baseMat.clone();
          want.onBeforeCompile = a.baseMat.onBeforeCompile;
          want.color.set('#ff5445');
          want.emissive?.set('#5a0800');
          this.mats.set(a.baseMat, want);
        }
      }
      if (mesh.material !== want) {
        mesh.material = want;
        if (a.char.meshLow) a.char.meshLow.material = want;
      }
    }
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const w = this.tweens[i];
      w.t += dt;
      w.step(Math.min(w.t, w.dur), Math.min(1, w.t / w.dur));
      if (w.t >= w.dur) { this.tweens.splice(i, 1); w.end?.(); }
    }
    for (const c of [...this.cines]) this.updateCine(c, dt);
    this.updateShoes(dt); this.festa(dt);
    this.updateClones(dt);
    this.updateShooters(dt);
    this.updateFlyers(dt);
    this.updateSongs(dt);
    for (let i = this.clips.length - 1; i >= 0; i--) {
      const c = this.clips[i];
      if ((c.t -= dt) <= 0 || !c.a.alive || g.over) { if (c.t > 0) c.clip.stop(); this.clips.splice(i, 1); }
    }
    for (let i = this.walls.length - 1; i >= 0; i--) {
      const w = this.walls[i];
      w.t += dt;
      if (w.t > WALL.life) this.breakWall(w);
    }
    this.botT -= dt;
    if (this.botT <= 0) { this.botT = 0.6; if (!g.over) this.updateBots(); }
    this.paint();
  }

  paint(force = false) {
    const p = this.game.player, u = this.ui;
    const cd = p.acaraje ? 0 : Math.ceil(p.abCd);
    const label = p.acaraje ? 'LANÇAR' : POWERS[p.skin].label;
    if (force || u.cd !== cd || u.label !== label) {
      u.cd = cd; u.label = label;
      $('abName').textContent = label;
      $('abCd').textContent = cd ? cd : '';
      $('bAbility').classList.toggle('wait', cd > 0);
    }
    if (force || u.walls !== p.walls) {
      u.walls = p.walls;
      $('wallN').textContent = p.walls;
      $('bWall').classList.toggle('wait', p.walls < 1);
    }
    const inv = p.alive && p.invertT > 0;
    if (force || u.inv !== inv) { u.inv = inv; $('invfx').classList.toggle('hidden', !inv); }
  }
}

maisPoderes(Powers, { part, cyl, arm, keys });
