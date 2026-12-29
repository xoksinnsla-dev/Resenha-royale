// Carros, motos (inclusive a motinha de recicláveis do Sapazana) e o caminhão-canhão que lança gente.
import * as THREE from 'three';
import { part, box, ball, cyl, mat, arm } from './powers.js';
import { rayWorld } from './actor.js';
import { ROADS } from './layout.js';
import { fazCarro, BANCOS } from './carros.js';

const clamp = THREE.MathUtils.clamp;
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3(), _m = new THREE.Matrix4();
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const KIND = {
  car: { label: 'CARRO', max: 13.5, rev: 5, accel: 6, turn: 1.7, r: 1.15, h: 1.5, ram: 4, seat: -0.03, raio: 0.36, bancos: BANCOS },
  moto: { label: 'MOTO', max: 15.5, rev: 4, accel: 7.5, turn: 2.2, r: 0.55, h: 1.6, ram: 2.6, seat: 0.21, raio: 0.33, bancos: [{ x: 0, z: -0.2 }, { x: 0, z: -0.62 }] },
  lanca: { label: 'LANÇADOR', max: 10, rev: 4, accel: 5, turn: 1.5, r: 1.2, h: 1.9, ram: 3.2, seat: 0, raio: 0.36, bancos: [{ x: 0, z: 0 }] },
  recy: { label: 'MOTINHA', max: 12.5, rev: 4, accel: 6.5, turn: 2.5, r: 0.5, h: 1.5, ram: 2.1, seat: 0.16, raio: 0.3, bancos: [{ x: 0, z: -0.2 }, { x: 0, z: -0.6 }] },
};
// onde os veículos nascem (o ponto é puxado para a beira da estrada mais próxima)
const SPOTS = [
  ['car', -30, 24], ['moto', 2, 2], ['car', 108, 82], ['moto', 140, 100], ['car', -190, 16], ['moto', -96, 24],
  ['car', 212, -14], ['moto', 180, 62], ['car', -6, -180], ['moto', -60, -166], ['car', -106, 118], ['moto', -90, 98],
  ['car', 24, 214], ['moto', 116, 166], ['moto', -128, -96], ['car', 146, -20],
  ['lanca', 44, 34], ['lanca', -140, 44], ['lanca', 168, 20], ['lanca', -30, -110], ['lanca', 70, 176], ['lanca', -110, -40],
];
// lançador: altura em graus e força de 0 a 1
export const LANCA = { min: 12, max: 82, v0: 14, v1: 46, g: 17, cool: 2.5 };
const EIXO = { y: 1.28, z: -0.62, len: 1.95 }; // onde o cano gira e o comprimento dele
const ESTILOS = ['conv', 'jipe'];
const TEMPO = { car: [1.5, 0.95], moto: [0.95, 0.6], recy: [0.95, 0.6], lanca: [0.95, 0] }; // entrar e sair, em segundos
const liso = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = THREE.MathUtils.lerp;
const TINTS = ['#e63946', '#3b5bff', '#ffd23f', '#1fa87c', '#8d6bff', '#f4f1ea'];

function roadSpot(x, z) {
  let best = null, bd = 1e9;
  for (const r of ROADS) for (let i = 0; i + 1 < r.length; i++) {
    const [ax, az] = r[i], [bx, bz] = r[i + 1], dx = bx - ax, dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(px - x, pz - z);
    if (d < bd) { const l = Math.hypot(dx, dz); bd = d; best = { x: px - (dz / l) * 2.1, z: pz + (dx / l) * 2.1, yaw: Math.atan2(dx, dz) }; }
  }
  return best;
}

const torus = {};
function wheel(parent, x, y, z, r, tire = '#1d1c22') {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  torus[r] ||= new THREE.TorusGeometry(r, r * 0.34, 8, 18).rotateY(Math.PI / 2);
  part(g, torus[r], tire);
  part(g, box(0.05, r * 1.7, 0.05), '#b9bec6');
  part(g, box(0.05, 0.05, r * 1.7), '#b9bec6');
  parent.add(g);
  return g;
}

function makeMoto(color) {
  const g = new THREE.Group();
  const wheels = [wheel(g, 0, 0.33, 0.68, 0.25), wheel(g, 0, 0.33, -0.78, 0.25)];
  part(g, box(0.24, 0.24, 0.74), '#2b2a33', 0, 0.45, -0.06);
  part(g, ball(0.2, 14), color, 0, 0.68, 0.18).scale.set(0.95, 0.8, 1.5);
  part(g, box(0.24, 0.1, 0.5), '#18171c', 0, 0.68, -0.2); part(g, box(0.22, 0.12, 0.46), '#18171c', 0, 0.71, -0.66);
  part(g, box(0.2, 0.14, 0.5), color, 0, 0.58, -0.78); part(g, box(0.16, 0.05, 0.03), '#c4161c', 0, 0.62, -1.04);
  for (const s of [-1, 1]) part(g, box(0.12, 0.03, 0.05), '#18171c', s * 0.19, 0.36, -0.5);
  for (const s of [-0.09, 0.09]) part(g, box(0.05, 0.68, 0.05), '#c7cbd1', s, 0.64, 0.6).rotation.x = -0.38;
  part(g, box(0.66, 0.05, 0.05), '#c7cbd1', 0, 1.0, 0.35); part(g, box(0.16, 0.045, 0.16), '#c7cbd1', 0, 0.985, 0.42);
  for (const s of [-0.33, 0.33]) part(g, box(0.1, 0.075, 0.075), '#18171c', s, 1.0, 0.35);
  part(g, ball(0.11, 10), '#fff6c8', 0, 0.82, 0.62, { emissive: '#8a7430' });
  part(g, cyl(0.055, 0.07, 0.7, 8), '#9aa0a8', 0.17, 0.34, -0.62).rotation.x = Math.PI / 2;
  return { g, wheels };
}

// caminhãozinho de circo com um canhão de homem-bala na caçamba
function makeLauncher() {
  const g = new THREE.Group(), wheels = [];
  for (const s of [-1, 1]) for (const z of [1.2, -1.15]) wheels.push(wheel(g, s * 0.8, 0.36, z, 0.27));
  part(g, box(1.46, 0.26, 3.7), '#2b2a33', 0, 0.56, 0);
  part(g, box(1.5, 0.36, 3.74), '#e63946', 0, 0.78, 0);
  part(g, box(1.52, 0.09, 3.76), '#ffd23f', 0, 0.68, 0);
  part(g, box(1.42, 0.62, 0.95), '#e63946', 0, 1.24, 1.32);
  part(g, box(1.46, 0.36, 0.7), '#bfeaff', 0, 1.33, 1.46, { emissive: '#1c4a66' });
  part(g, box(1.5, 0.1, 1.02), '#fff6ec', 0, 1.59, 1.32);
  for (const s of [-1, 1]) {
    part(g, ball(0.12, 10), '#fff6c8', s * 0.52, 0.86, 1.87, { emissive: '#8a7430' });
    part(g, box(0.12, 0.3, 0.12), '#ffd23f', s * 0.66, 1.1, -1.72);
  }
  part(g, cyl(0.66, 0.74, 0.2, 20), '#3a3844', 0, 1.02, EIXO.z);
  for (const s of [-1, 1]) part(g, box(0.14, 0.5, 0.52), '#3b5bff', s * 0.56, 1.2, EIXO.z);
  const barrel = new THREE.Group();
  barrel.position.set(0, EIXO.y, EIXO.z);
  const tube = (r1, r2, h, c, z, s = 20) => { const m = part(barrel, cyl(r1, r2, h, s), c, 0, 0, z); m.rotation.x = Math.PI / 2; return m; };
  part(barrel, ball(0.5, 18), '#3b5bff', 0, 0, -0.12);
  tube(0.44, 0.5, 1.9, '#3b5bff', 0.85);
  for (const z of [0.3, 0.8, 1.3]) tube(0.492 - z * 0.02, 0.498 - z * 0.02, 0.17, '#fff6ec', z);
  torus.boca ||= new THREE.TorusGeometry(0.45, 0.075, 10, 26);
  part(barrel, torus.boca, '#ffd23f', 0, 0, 1.82);
  part(barrel, cyl(0.4, 0.4, 0.02, 20), '#15141b', 0, 0, 1.76).rotation.x = Math.PI / 2;
  g.add(barrel);
  return { g, wheels, barrel };
}

// peças recicladas: cada uma é um grupo, para poderem voar até o lugar
export function recycledParts() {
  const list = [];
  const piece = (x, y, z, build) => { const p = new THREE.Group(); p.position.set(x, y, z); build(p); list.push(p); return p; };
  const bottle = (p, rz = 0, rx = 0, color = '#8fd6f2') => {
    const b = new THREE.Group();
    part(b, cyl(0.085, 0.085, 0.3, 10), color, 0, 0, 0, { emissive: '#14465a' });
    part(b, cyl(0.035, 0.085, 0.09, 10), color, 0, 0.195, 0, { emissive: '#14465a' });
    part(b, cyl(0.04, 0.04, 0.045, 8), '#e2402a', 0, 0.26, 0);
    b.rotation.set(rx, 0, rz);
    p.add(b);
  };
  const can = (p, color) => { part(p, cyl(0.075, 0.075, 0.16, 12), '#c7cbd1'); part(p, cyl(0.078, 0.078, 0.07, 12), color); };
  for (const z of [0.6, -0.56]) piece(0, 0.3, z, (p) => { p.userData.wheel = wheel(p, 0, 0, 0, 0.22, '#2e2b2b'); });
  piece(0, 0.42, 0.05, (p) => bottle(p, 0, Math.PI / 2));
  for (const s of [-0.12, 0.12]) piece(s, 0.42, -0.28, (p) => bottle(p, 0, Math.PI / 2, '#7fe0a0'));
  piece(0, 0.62, -0.4, (p) => { part(p, box(0.3, 0.13, 0.82), '#b98a54'); part(p, box(0.31, 0.135, 0.07), '#e8d2a8'); });
  piece(0, 0.62, 0.2, (p) => can(p, '#e2402a'));
  piece(0, 0.78, 0.22, (p) => can(p, '#3b5bff'));
  for (const s of [-0.09, 0.09]) piece(s, 0.6, 0.52, (p) => { part(p, box(0.045, 0.62, 0.045), '#8a5a36').rotation.x = -0.34; });
  piece(0, 0.94, 0.33, (p) => { part(p, cyl(0.028, 0.028, 0.66, 8), '#9aa0a8').rotation.z = Math.PI / 2; });
  for (const s of [-0.33, 0.33]) piece(s, 0.94, 0.33, (p) => { part(p, cyl(0.045, 0.045, 0.1, 8), s < 0 ? '#e2402a' : '#ffd23f').rotation.z = Math.PI / 2; });
  piece(0, 0.76, 0.56, (p) => { part(p, cyl(0.12, 0.07, 0.13, 12), '#ffd23f').rotation.x = Math.PI / 2; part(p, ball(0.07, 10), '#fff6c8', 0, 0, 0.06, { emissive: '#8a7430' }); });
  return list;
}

export class Vehicles {
  constructor(game) {
    this.game = game;
    this.root = new THREE.Group();
    game.root.add(this.root);
    this.list = [];
    this.byId = new Map();
    this.shots = 0;
    let n = 0;
    for (const [kind, x, z] of game.x4 ? [] : SPOTS) {
      const s = roadSpot(x, z);
      const q = s && this.livre(kind, s.x, s.z, s.yaw);
      if (q) this.add(kind, q[0], q[1], s.yaw, n);
      n++;
    }
    // mira do lançador deste jogador e o arco que mostra onde vai cair
    this.aim = { alt: 45, forca: 0.6 };
    const dot = new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.95, depthTest: false, fog: false });
    this.arc = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 8, 6), dot, 44);
    this.arc.frustumCulled = false; this.arc.renderOrder = 6; this.arc.visible = false;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.25, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3d73', transparent: true, opacity: 0.95, depthTest: false, fog: false, side: THREE.DoubleSide }));
    this.ring.renderOrder = 6; this.ring.visible = false;
    // coluna de luz: dá para ver de longe onde vai cair
    const luz = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.9, 12, 14, 1, true).translate(0, 6, 0), new THREE.MeshBasicMaterial({ color: '#ff3d73', transparent: true, opacity: 0.42, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    luz.renderOrder = 5;
    this.ring.add(luz);
    this.root.add(this.arc, this.ring);
  }

  add(kind, x, z, yaw, n = 0, parts = null, id = n) {
    let g, wheels = [], barrel = null, extra = {};
    if (kind === 'car') {
      const c = fazCarro(ESTILOS[(n >> 1) % 2], ['#e63946', '#5f7d3a', '#3b5bff', '#d9a441', '#1fa87c', '#8d6bff'][n % 6]);
      ({ g, wheels } = c); extra = { frente: c.frente, portas: c.portas, volante: c.volante, y0: c.y0 };
    } else if (kind === 'moto') {
      ({ g, wheels } = makeMoto(TINTS[(n * 5 + 1) % TINTS.length]));
    } else if (kind === 'lanca') {
      ({ g, wheels, barrel } = makeLauncher());
    } else {
      g = new THREE.Group();
      for (const p of parts || recycledParts()) { g.add(p); if (p.userData.wheel) wheels.push(p.userData.wheel); }
    }
    g.rotation.order = 'YXZ';
    const pos = new THREE.Vector3(x, 0, z);
    pos.y = this.ground(x, z, 80);
    g.position.copy(pos);
    g.rotation.y = yaw;
    this.root.add(g);
    const v = { id, kind, k: KIND[kind], g, wheels, barrel, alt: 0.5, cool: 0, kick: 0, pos, yaw, speed: 0, vy: 0, hit: new Map(), y0: 0, esterco: 0, slope: 0, lean: 0, yawR: 0, abre: [0, 0, 0, 0], ...extra,
      seats: KIND[kind].bancos.map(() => null), desde: KIND[kind].bancos.map(() => 0), get driver() { return this.seats[0]; } };
    if (barrel) barrel.rotation.x = -0.5;
    this.list.push(v);
    this.byId.set(id, v);
    return v;
  }

  // vaga de verdade: no chão, sem contêiner, muro nem árvore embaixo ou em cima do veículo
  livre(kind, x, z, yaw) {
    const w = this.game.world, g = kind === 'car' || kind === 'lanca', L = g ? 2.5 : 1.25, W = g ? 1.35 : 0.7, s = Math.sin(yaw), c = Math.cos(yaw), cabe = (x, z) => {
      const h = w.terrain.heightAt(x, z); if (h < 0.5) return false;
      for (let i = -4; i <= 4; i++) for (let j = -2; j <= 2; j++) {
        const px = x + (s * L * i) / 4 + (c * W * j) / 2, pz = z + (c * L * i) / 4 - (s * W * j) / 2, q = w.terrain.heightAt(px, pz);
        if (Math.abs(q - h) > 1.1 || w.colliders.query(px - 0.2, pz - 0.2, px + 0.2, pz + 0.2, []).some((b) => b.y1 > q + 0.3 && b.y0 < q + 2.4)) return false;
      }
      return true;
    };
    for (let r = 0; r <= 26; r++) for (let k = 0, n = r ? 6 + r * 3 : 1; k < n; k++) { const a = yaw + (k / n) * Math.PI * 2, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (cabe(X, Z)) return [X, Z]; }
    return null;
  }
  ground(x, z, y) {
    const w = this.game.world;
    return w.colliders.supportY(x, z, 0.4, y, 0.7, w.terrain.heightAt(x, z));
  }

  // veículo ao alcance com lugar para mim; o lugar fica em this.vaga
  near(a) {
    if (a.down || a.nada || a.sobe) return null;
    let best = null, bd = 1e9;
    for (const v of this.list) {
      const d = Math.hypot(v.pos.x - a.pos.x, v.pos.z - a.pos.z);
      if (d >= v.k.r + 1.7 || d >= bd || Math.abs(v.pos.y - a.pos.y) > 1.8 || Math.abs(v.speed) > 5) continue;
      const s = this.lugar(v, a);
      if (s >= 0) { best = v; bd = d; this.vaga = s; }
    }
    return best;
  }
  // volante livre, ou o banco vazio mais perto quando quem está dentro é do meu time
  lugar(v, a) {
    if (v.seats.some((o) => o && o.team !== a.team)) return -1;
    if (!v.seats[0]) return 0;
    let m = -1, md = 1e9;
    v.k.bancos.forEach((b, i) => { if (v.seats[i]) return; this.ponto(v, b.x * 2, 0, b.z, _o); const d = _o.distanceToSquared(a.pos); if (d < md) { md = d; m = i; } });
    return m;
  }
  // ponto do veículo (x para a esquerda, z para a frente) no mundo
  ponto(v, x, y, z, out) {
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw);
    return out.set(v.pos.x + c * x + s * z, v.pos.y + y + Math.tan(v.slope) * z, v.pos.z - s * x + c * z);
  }

  // far: aconteceu em outro aparelho; seco: já estava dentro (sem animação)
  enter(a, v, far = false, when = this.game.agora(), seat = v.seats[0] ? this.lugar(v, a) : 0, seco = false) {
    if (seat < 0 || seat >= v.seats.length) return;
    const o = v.seats[seat];
    if (o && o !== a) {
      // dois no mesmo banco: fica quem chegou primeiro
      if (v.desde[seat] < when || (v.desde[seat] === when && o.id < a.id)) return;
      this.exit(o, true);
    }
    const troca = a.vehicle === v;
    if (a.vehicle) this.solta(a);
    v.seats[seat] = a; v.desde[seat] = when;
    a.vehicle = v; a.seat = seat;
    // de onde ele vem, medido a partir do veículo
    const dx = a.pos.x - v.pos.x, dz = a.pos.z - v.pos.z, s = Math.sin(v.yaw), c = Math.cos(v.yaw);
    a.entra = seco || troca ? null : { t: 0, dur: TEMPO[v.kind][0], x: dx * c - dz * s, z: dx * s + dz * c, y: a.pos.y - v.pos.y, yaw: angle(a.yaw - v.yaw) };
    a.mode = 'drive';
    a.healing = null; a.reloadT = null; a.emote = null; a.reviving = null;
    a.crouching = false; a.intent.fire = a.intent.aim = false;
    a.vel.set(0, 0, 0);
    a.pose = (b) => this.pose(b, a);
    if (a.isPlayer) { if (!seat) this.game.ctl.yaw = v.yaw; this.game.input.aim = false; this.game.audio.reload(true); }
    if (!far) this.game.manda('e', a.id, v.id, when, seat);
  }

  // larga o banco sem avisar ninguém
  solta(a) {
    const v = a.vehicle;
    if (!v) return;
    if (v.seats?.[a.seat] === a) v.seats[a.seat] = null;
    a.vehicle = null; a.seat = 0; a.entra = null; a.rumo = null; a.pose = null; a.passo = 0;
  }

  // sai com calma: abre a porta, levanta e fecha; em movimento, pula fora
  sair(a) {
    const v = a.vehicle;
    if (!v) { a.mode = 'ground'; return; }
    if (a.entra?.sai) return;
    if (a.entra || Math.abs(v.speed) > 4 || !TEMPO[v.kind][1]) { this.exit(a); return; }
    this.levanta(a);
    this.game.manda('e', a.id, v.id, this.game.agora(), 9);
  }
  levanta(a) { const v = a.vehicle; if (v && !a.entra) { const b = v.k.bancos[a.seat], l = v.kind === 'car' ? Math.sign(b.x) : 1; a.entra = { sai: true, t: 0, dur: TEMPO[v.kind][1] || 0.1, x: l * (v.k.r + 0.6), z: b.z + 0.1, y: 0, yaw: l * 0.6 }; } }

  exit(a, far = false) {
    const v = a.vehicle, seat = a.seat;
    if (!v) return;
    this.solta(a);
    if (!far) this.game.manda('x', a.id, v.id, +v.pos.x.toFixed(2), +v.pos.y.toFixed(2), +v.pos.z.toFixed(2), +v.yaw.toFixed(3), +this.game.agora().toFixed(3), seat);
    if (!a.alive || a.remote) return;
    a.mode = 'ground';
    const b = v.k.bancos[seat], l = v.kind === 'car' ? Math.sign(b.x) : 1, car = v.kind === 'car', side = car ? 1.42 : v.k.r + 0.25, z = b.z + (car ? 0.32 : 0), s = Math.sin(v.yaw), c = Math.cos(v.yaw);
    a.pos.set(v.pos.x + s * z, v.pos.y + 0.1, v.pos.z + c * z);
    this.game.world.colliders.moveXZ(a.pos, c * side * l, -s * side * l, 0.34, 1.7, 0.55);
    a.vel.set(s * v.speed * 0.5, 0, c * v.speed * 0.5);
  }
  // alguém de outro aparelho largou o veículo aqui
  leave(id, x, y, z, yaw) {
    const v = this.byId.get(id);
    if (!v || (v.driver && !v.driver.remote)) return;
    if (v.driver) this.exit(v.driver, true);
    v.desde[0] = 0;
    v.pos.set(x, y, z); v.yaw = yaw; v.speed = 0;
  }

  // ponto do cano a uma distância do eixo
  bore(v, d, out = new THREE.Vector3()) {
    const s = Math.sin(v.yaw), c = Math.cos(v.yaw), f = EIXO.z + Math.cos(v.alt) * d;
    return out.set(v.pos.x + s * f, v.pos.y + EIXO.y + Math.sin(v.alt) * d, v.pos.z + c * f);
  }
  muzzleVel(v, forca, out = new THREE.Vector3()) {
    const sp = LANCA.v0 + (LANCA.v1 - LANCA.v0) * forca, h = Math.cos(v.alt) * sp;
    return out.set(Math.sin(v.yaw) * h, Math.sin(v.alt) * sp, Math.cos(v.yaw) * h);
  }

  // BUM: joga quem está no cano na altura e na força escolhidas
  launch(a, forca = this.aim.forca) {
    const v = a.vehicle, g = this.game;
    if (!v || v.kind !== 'lanca' || v.cool > 0 || a.entra) return false;
    const from = this.bore(v, 0.9), vel = this.muzzleVel(v, forca);
    this.exit(a);
    a.mode = 'launch';
    a.pos.copy(from);
    a.vel.copy(vel);
    a.yaw = a.face = v.yaw;
    a.onGround = false;
    a.airT = 0;
    this.superman(a);
    this.boom(v, a.isPlayer);
    g.manda('l', a.id, v.id, +g.agora().toFixed(3));
    if (a.isPlayer) { g.feito('lancador'); g.ctl.shake = 0.14; g.hud.toast(g.input.touch ? 'VOOU! PULAR abre o paraquedas' : 'VOOU! Espaço abre o paraquedas', '#ffd23f'); }
    return true;
  }
  boom(v, own) {
    v.cool = LANCA.cool; v.kick = 1;
    const m = this.bore(v, EIXO.len);
    this.game.audio.blast(v.pos, own); this.game.audio.impact(v.pos, own);
    this.game.effects.burst(m, 26, ['#fff1d8', '#ffb224', '#cfc8c0'], { speed: 7, up: 3, size: 0.3, life: 0.8, g: 2 });
    this.game.effects.confetti(m, 40);
  }
  superman(a) {
    a.pose = (b) => {
      const sp = Math.hypot(a.vel.x, a.vel.z), tilt = Math.PI / 2 - Math.atan2(a.vel.y, sp), w = Math.sin(this.game.time * 16) * 0.07;
      b.root.rotation.x = Math.min(2.5, tilt) * Math.min(1, sp / 5 + 0.35);
      arm(b, 'L', 0.3, 1, 0.1 + w, 0.12, 1, 0.1); arm(b, 'R', -0.3, 1, 0.1 - w, -0.12, 1, 0.1);
      b.thighL.rotation.set(0.12 + w, 0, 0.07); b.thighR.rotation.set(0.12 - w, 0, -0.07); b.shinL.rotation.set(0.12, 0, 0); b.shinR.rotation.set(0.12, 0, 0);
      b.head.rotation.x = -0.75;
    };
  }

  flight(a, dt) {
    const g = this.game, w = g.world, it = a.intent;
    a.airT = (a.airT || 0) + dt;
    if (it.jump && a.airT > 0.35 && g.deploy.altitude(a) > 5) { a.pose = null; a.mode = 'skydive'; g.deploy.open(a); return; }
    a.vel.x += it.x * 7 * dt; a.vel.z += it.z * 7 * dt;
    a.vel.y -= LANCA.g * dt;
    const d = _d.copy(a.vel).multiplyScalar(dt), len = d.length();
    _o.set(a.pos.x, a.pos.y + 0.9, a.pos.z);
    const h = len > 0.001 ? rayWorld(w, _o, _n.copy(d).divideScalar(len), len + 0.45) : { t: 9 };
    if (h.kind === 'wall' && h.t < len + 0.45 && h.normal[1] < 0.5) {
      // bateu na parede: perde a força e cai
      if (Math.hypot(a.vel.x, a.vel.z) > 6) { g.audio.impact(a.pos, a.isPlayer); g.effects.dust(_o, 10); if (a.isPlayer) g.ctl.shake = 0.1; }
      if (h.normal[0]) a.vel.x = h.normal[0] * Math.abs(a.vel.x) * 0.2; if (h.normal[2]) a.vel.z = h.normal[2] * Math.abs(a.vel.z) * 0.2;
      a.pos.y += a.vel.y * dt;
    } else a.pos.add(d);
    const r = Math.hypot(a.pos.x, a.pos.z);
    if (r > 285) { a.pos.x *= 285 / r; a.pos.z *= 285 / r; }
    if (Math.hypot(a.vel.x, a.vel.z) > 1) a.yaw = a.isPlayer ? a.yaw : Math.atan2(a.vel.x, a.vel.z);
    if (a.vel.y > 0) return;
    const floor = Math.max(-0.3, w.colliders.supportY(a.pos.x, a.pos.z, 0.25, a.pos.y - a.vel.y * dt, 0.3, w.terrain.heightAt(a.pos.x, a.pos.z)));
    if (a.pos.y > floor + 0.02) return;
    const hard = a.vel.y < -14;
    a.pose = null;
    g.deploy.land(a);
    a.slowT = hard ? 0.5 : 0.2;
    if (hard && a.isPlayer) g.ctl.shake = 0.12;
  }

  // entrando ou saindo: anda até a porta, abre, senta e fecha (na moto, passa a perna por cima)
  passo(v, a, i, dt) {
    const e = a.entra, k = v.k, b = k.bancos[i], g = this.game, car = v.kind === 'car', l = car ? Math.sign(b.x) : e.x < 0 && !e.sai ? -1 : 1;
    e.t += dt; e.lado = l;
    const u = Math.min(1, e.t / e.dur), w = e.sai ? 1 - u : u, som = (n, q, fn) => { if (!e[n] && u >= q) { e[n] = true; if (g.camDist(v.pos) < 40) fn(); } };
    let x, z, y, yaw;
    if (v.kind === 'lanca') { // sobe na caçamba e escorrega para dentro do cano
      const p1 = liso(u, 0, 0.55), p2 = liso(u, 0.55, 1);
      this.bore(v, mix(EIXO.len + 0.25, 0.9, p2), _o);
      const s = Math.sin(v.yaw), c = Math.cos(v.yaw), X = v.pos.x + c * e.x + s * e.z, Z = v.pos.z - s * e.x + c * e.z;
      a.pos.set(mix(X, _o.x, p1), mix(v.pos.y + e.y, _o.y, p1) + Math.sin(p1 * Math.PI) * 1.1, mix(Z, _o.z, p1));
      a.rumo = v.yaw + e.yaw * (1 - p1); a.pitch = v.alt; if (!a.isPlayer) a.yaw = v.yaw; e.senta = p1; a.passo = 0;
      som('s1', 0.05, () => g.audio.swing(a.pos, a.isPlayer)); som('s2', 0.9, () => g.audio.clank(v.pos, a.isPlayer, 0.7));
      if (u >= 1) a.entra = null;
      return;
    }
    const fora = l * (car ? 1.42 : 0.62), pz = car ? b.z + 0.42 : b.z; // onde ele para, do lado de fora
    if (car) {
      const anda = e.sai ? 1 : liso(u, 0, 0.24), senta = liso(w, 0.42, 0.78);
      x = mix(mix(e.sai ? fora : e.x, fora, anda), b.x, senta); z = mix(mix(e.sai ? pz - 0.1 : e.z, pz, anda), b.z, liso(w, 0.36, 0.74)); y = mix(mix(e.y, 0, anda), k.seat + v.y0, senta) + Math.sin(senta * Math.PI) * 0.1;
      yaw = mix(mix(e.sai ? l * -0.9 : e.yaw, -l * 2.0, anda), 0, liso(w, 0.44, 0.82)) * (e.sai ? 0.8 : 1); // de lado para a porta e depois vira para a frente
      e.porta = e.sai ? liso(u, 0, 0.25) * (1 - liso(u, 0.72, 0.98)) : liso(u, 0.2, 0.42) * (1 - liso(u, 0.74, 0.94));
      e.senta = senta; e.mao = e.sai ? 0 : liso(u, 0.12, 0.24) * (1 - liso(u, 0.36, 0.5)) + liso(u, 0.7, 0.8) * (1 - liso(u, 0.93, 1));
      a.passo = !e.sai && u < 0.22 ? 3 : 0;
      som('s1', e.sai ? 0.03 : 0.2, () => g.audio.clank(v.pos, a.isPlayer, 1.5)); som('s2', e.sai ? 0.95 : 0.92, () => { g.audio.clank(v.pos, a.isPlayer, 0.55); v.sus = -3; });
    } else {
      const anda = e.sai ? 1 : liso(u, 0, 0.28), sobe = liso(w, 0.34, 0.84);
      x = mix(mix(e.sai ? fora : e.x, fora, anda), b.x, sobe); z = mix(e.sai ? b.z : e.z, b.z, anda); y = mix(mix(e.y, 0, anda), k.seat, sobe) + Math.sin(sobe * Math.PI) * 0.12;
      yaw = mix(e.sai ? 0 : e.yaw, 0, liso(u, 0, 0.35));
      e.perna = Math.sin(clamp((w - 0.3) / 0.55, 0, 1) * Math.PI); e.senta = sobe; e.mao = 0;
      a.passo = !e.sai && u < 0.26 ? 3 : 0;
      som('s1', 0.8, () => { if (!e.sai) { g.audio.clank(v.pos, a.isPlayer, 0.8); v.sus = -5; } });
    }
    this.ponto(v, x, y, z, a.pos);
    a.rumo = v.yaw + yaw;
    if (!a.isPlayer) a.yaw = a.rumo;
    if (u < 1) return;
    if (!e.sai) a.entra = null;
    else if (!a.remote) { this.exit(a); a.saiuT = g.time + 0.8; }
    else e.t = e.dur;
  }

  // corpo no banco: pernas dobradas, mãos no volante ou no guidão; o carona gira o tronco para mirar
  pose(b, a) {
    const v = a.vehicle, e = a.entra, kind = v?.kind, i = a.seat;
    if (!v) return;
    if (kind === 'lanca') {
      const s = e ? e.senta : 1, alt = v.alt ?? 0.5;
      b.root.rotation.x = (Math.PI / 2 - alt) * s;
      arm(b, 'L', 0.75, -0.45 + (1 - s) * 1.2, 0.45, 0.35, 0.2 + (1 - s), 0.9); arm(b, 'R', -0.75, -0.45 + (1 - s) * 1.2, 0.45, -0.35, 0.2 + (1 - s), 0.9);
      b.head.rotation.x = (alt - Math.PI / 2 + 0.25) * s;
      if (s < 1) { b.thighL.rotation.x = -1.1 * Math.sin(s * Math.PI); b.shinL.rotation.x = 1.3 * Math.sin(s * Math.PI); }
      return;
    }
    const s = e ? e.senta : 1, car = kind === 'car', L = (r, x, y, z) => r.set(mix(r.x, x, s), mix(r.y, y, s), mix(r.z, z, s)), st = v.esterco || 0;
    b.root.rotation.x += -(v.slope || 0) * s; b.root.rotation.z += (car ? v.lean || 0 : v.lean || 0) * s;
    if (car) {
      L(b.thighL.rotation, -1.4, 0, 0.1); L(b.thighR.rotation, -1.4, 0, -0.1); L(b.shinL.rotation, 0.95, 0, 0); L(b.shinR.rotation, 0.88, 0, 0); L(b.footL.rotation, 0.1, 0, 0); L(b.footR.rotation, 0.2, 0, 0);
      b.spine.rotation.x += -0.06 * s;
      if (e && s < 1) { // a perna de dentro entra primeiro
        const q = Math.sin(s * Math.PI), D = e.lado > 0 ? 'R' : 'L', O = e.lado > 0 ? 'L' : 'R';
        b['thigh' + D].rotation.x -= 0.7 * q; b['shin' + D].rotation.x += 0.6 * q; b['thigh' + O].rotation.x += 0.35 * q; b.spine.rotation.x += 0.45 * q; b.head.rotation.x -= 0.2 * q;
      }
    } else {
      L(b.thighL.rotation, -1.35, 0, 0.24); L(b.thighR.rotation, -1.35, 0, -0.24); L(b.shinL.rotation, 1.3, 0, 0); L(b.shinR.rotation, 1.3, 0, 0);
      b.spine.rotation.x += (i ? 0.06 : 0.3) * s; b.chest.rotation.x += (i ? 0 : 0.1) * s; b.head.rotation.x -= (i ? 0 : 0.28) * s;
      if (e) { const S = e.lado > 0 ? 'R' : 'L', q = e.perna; b['thigh' + S].rotation.x += 1.5 * q; b['thigh' + S].rotation.z += (S === 'R' ? 1 : -1) * 0.9 * q; b['shin' + S].rotation.x += 0.3 * q; b.spine.rotation.x += 0.35 * q; b.head.rotation.x -= 0.3 * q; }
    }
    // mão na maçaneta e na porta
    if (e?.mao > 0.02) { const S = e.lado > 0 ? (e.senta > 0.5 ? 'L' : 'R') : (e.senta > 0.5 ? 'R' : 'L'), q = S === 'L' ? 1 : -1, m = e.mao; if (e.senta > 0.5) arm(b, S, q * 0.9, -0.25 * m, 0.5, q * 0.7, -0.1, 0.8); else arm(b, S, q * 0.3, -0.5, 0.8, q * -0.1, -0.05, 1); }
    if (!i && s > 0.7 && !(e?.mao > 0.02)) {
      if (car) { arm(b, 'L', 0.12, -0.5, 0.85, -0.2, 0.22 - st * 0.35, 0.95); arm(b, 'R', -0.12, -0.5, 0.85, 0.2, 0.22 + st * 0.35, 0.95); }
      else { arm(b, 'L', 0.5, -0.22, 0.85, 0.05, 0.12 - st * 0.1, 1); arm(b, 'R', -0.5, -0.22, 0.85, -0.05, 0.12 + st * 0.1, 1); }
      b.head.rotation.y += -st * 0.35;
    } else if (i && s > 0.7) {
      const d = angle(a.yaw - (a.rumo ?? a.yaw));
      if (a.wmesh?.visible) { b.spine.rotation.y += d * 0.45; b.chest.rotation.y += d * 0.55; }
      else {
        b.head.rotation.y += clamp(d, -1.2, 1.2) * 0.8; b.chest.rotation.y += clamp(d, -1, 1) * 0.2;
        if (a.healing) { /* braços livres para comer */ }
        else if (car) { arm(b, 'L', 0.35, -0.85, 0.3, -0.15, -0.45, 0.9); arm(b, 'R', -0.35, -0.85, 0.3, 0.15, -0.45, 0.9); }
        else { arm(b, 'L', 0.3, -0.45, 0.8, -0.35, -0.1, 0.9); arm(b, 'R', -0.3, -0.45, 0.8, 0.35, -0.1, 0.9); }
      }
    }
  }

  // pontinhos do caminho e o alvo no chão
  preview() {
    const p = this.game.player, v = p.vehicle, on = !!(p.alive && p.mode === 'drive' && !p.entra && v?.kind === 'lanca' && v.cool <= 0 && !this.game.over);
    this.arc.visible = this.ring.visible = on;
    if (!on) return;
    const pos = this.bore(v, 0.9, _o), vel = this.muzzleVel(v, this.aim.forca, _n), w = this.game.world, dt = 0.075;
    let n = 0;
    for (let i = 0; i < 130 && n < 44; i++) {
      vel.y -= LANCA.g * dt;
      _d.copy(vel).multiplyScalar(dt);
      const len = _d.length(), h = rayWorld(w, pos, _d.divideScalar(len), len);
      pos.addScaledVector(_d, Math.min(len, h.t));
      if (i % 2) { const s = 0.55 + this.game.camDist(pos) * 0.035; this.arc.setMatrixAt(n++, _m.makeScale(s, s, s).setPosition(pos)); }
      if (h.t < len - 0.001) break;
    }
    this.arc.count = n;
    this.arc.instanceMatrix.needsUpdate = true;
    this.ring.position.set(pos.x, pos.y + 0.12, pos.z);
    this.ring.scale.setScalar(1 + Math.sin(this.game.time * 6) * 0.12 + Math.min(1.5, this.game.camDist(pos) * 0.015));
    this.dist = Math.round(Math.hypot(pos.x - v.pos.x, pos.z - v.pos.z));
  }

  // entrada do jogador: y acelera/freia, x vira
  // o volante ficou livre: o carona passa para o banco da frente
  assume(a) { const v = a.vehicle; if (v && a.seat > 0 && !v.seats[0] && !a.entra) this.enter(a, v, false, this.game.agora(), 0); }

  drive(a, mx, my, brake) {
    const inv = a.invertT > 0 ? -1 : 1;
    a.vehicle.input = { x: mx * inv, y: my * inv, brake };
  }

  update(dt) {
    const g = this.game, col = g.world.colliders, terrain = g.world.terrain;
    for (const v of this.list) {
      const k = v.k;
      let a = v.driver;
      for (const o of v.seats) if (o && (!o.alive || (o.mode !== 'drive' && !o.remote))) { const m = o.mode; this.solta(o); o.mode = m; }
      a = v.driver;
      const indo = a?.entra; // ainda entrando ou já saindo: ninguém no volante
      if (v.cool > 0) v.cool -= dt;
      const far = a && a.remote; // dirigido em outro aparelho: só acompanha
      const inp = (a && !far && !indo && v.input) || { x: 0, y: 0, brake: !!indo };
      if (!a) v.input = null;
      const boost = a && a.boostT > 0 ? 1.2 : 1;
      const v0 = v.speed, yaw0 = v.yaw;
      if (far && !indo) { v.speed = Math.hypot(a.vel.x, a.vel.z) * (a.vel.x * Math.sin(a.yaw) + a.vel.z * Math.cos(a.yaw) < 0 ? -1 : 1); }
      else if (inp.brake) v.speed -= Math.sign(v.speed) * Math.min(Math.abs(v.speed), 24 * dt);
      else if (inp.y > 0.12) v.speed += (v.speed < 0 ? 24 : k.accel) * inp.y * dt;
      else if (inp.y < -0.12) v.speed += (v.speed > 0 ? 24 : k.accel * 0.6) * inp.y * dt;
      else v.speed -= Math.sign(v.speed) * Math.min(Math.abs(v.speed), (a ? 5 : 9) * dt);
      const fd = Math.abs(v.speed) > 2 ? g.clima.fundura(v.pos.x, v.pos.z) : 0;
      v.speed = clamp(v.speed, -k.rev, k.max * boost * (1 - Math.min(0.4, fd * 0.7)));
      if (Math.abs(v.speed) > 8 && g.camDist(v.pos) < 50 && Math.random() < 0.6 && (fd > 0.05 || g.clima.e.molha > 0.5)) g.effects.burst(_o.set(v.pos.x - Math.sin(v.yaw) * 1.2, v.pos.y + fd + 0.1, v.pos.z - Math.cos(v.yaw) * 1.2), fd > 0.1 ? 6 : 2, ['#dbe8f2', '#a9bccb', '#8a7a66'], { speed: 3, up: 2, size: 0.09, life: 0.5, g: 9 });
      const grip = clamp(v.speed / 6, -1, 1);
      v.yaw -= inp.x * k.turn * grip * dt;
      if (far && !indo) {
        v.yaw = a.yaw;
        if (v.kind === 'lanca') { v.alt = a.pitch; this.bore(v, 0.9, _o); v.pos.set(v.pos.x + a.pos.x - _o.x, v.pos.y + a.pos.y - _o.y, v.pos.z + a.pos.z - _o.z); }
        else { const b = k.bancos[0], s = Math.sin(v.yaw), c = Math.cos(v.yaw); v.pos.set(a.pos.x - c * b.x - s * b.z, a.pos.y - k.seat - v.y0 - Math.tan(v.slope) * b.z, a.pos.z + s * b.x - c * b.z); }
      }

      const moving = (!far || indo) && Math.abs(v.speed) > 0.05;
      if (moving) {
        const dx = Math.sin(v.yaw) * v.speed * dt, dz = Math.cos(v.yaw) * v.speed * dt;
        const x0 = v.pos.x, z0 = v.pos.z;
        col.moveXZ(v.pos, dx, dz, k.r, k.h, 0.5);
        const done = Math.hypot(v.pos.x - x0, v.pos.z - z0), want = Math.hypot(dx, dz);
        if (terrain.heightAt(v.pos.x, v.pos.z) < 0.2) { v.pos.x = x0; v.pos.z = z0; v.speed = 0; }
        else if (done < want * 0.55) v.speed *= -0.2; // bateu
      }
      const gy = this.ground(v.pos.x, v.pos.z, v.pos.y + 0.3);
      if (far && !indo) v.vy = 0;
      else if (v.pos.y > gy + 0.12) { v.vy -= 22 * dt; v.pos.y = Math.max(gy, v.pos.y + v.vy * dt); }
      else { v.pos.y = gy; v.vy = 0; }
      v.g.position.copy(v.pos);
      v.g.visible = v.seats.includes(g.player) || g.camDist(v.pos) < g.view + 30; // longe, dentro da névoa, não precisa desenhar
      const s = Math.sin(v.yaw), c = Math.cos(v.yaw);
      const slope = Math.atan2(terrain.heightAt(v.pos.x + s, v.pos.z + c) - terrain.heightAt(v.pos.x - s, v.pos.z - c), 2);
      v.slope += (slope - v.slope) * Math.min(1, dt * 12);
      // direção, curva e suspensão: o carro mergulha na freada e aderna na curva
      const giro = angle(v.yaw - yaw0) / Math.max(dt, 0.004), sus = clamp((v.speed - v0) / Math.max(dt, 0.004), -14, 9);
      v.yawR += (giro - v.yawR) * Math.min(1, dt * 8);
      v.esterco += ((far ? clamp(-v.yawR * 2.4 / Math.max(3, Math.abs(v.speed)), -1, 1) : inp.x) - v.esterco) * Math.min(1, dt * 9);
      v.sus = (v.sus || 0) + (sus - (v.sus || 0)) * Math.min(1, dt * 6);
      const duas = v.kind === 'moto' || v.kind === 'recy';
      v.lean = duas ? v.esterco * clamp(Math.abs(v.speed) / k.max, 0, 1) * 0.4 : -v.yawR * v.speed * 0.0035;
      v.g.rotation.set(-v.slope - v.sus * (duas ? 0.004 : 0.0045), v.yaw, v.lean);
      for (const w of v.wheels) w.rotation.x += (v.speed * dt) / (k.raio || 0.33);
      if (v.frente) for (const w of v.frente) w.rotation.y = -v.esterco * 0.48;
      if (v.volante) v.volante.rotation.z = v.esterco * 1.5;
      if (v.barrel) {
        // o cano acompanha a altura escolhida e dá um coice no tiro
        const want = a ? (far ? a.pitch : (this.aim.alt * Math.PI) / 180) : 0.5;
        if (!far) v.alt += clamp(want - v.alt, -dt * 1.6, dt * 1.6);
        v.kick *= Math.exp(-dt * 5);
        v.barrel.rotation.x = -v.alt + slope;
        v.barrel.scale.z = 1 - v.kick * 0.28;
      }
      if (a && !far && !indo && v.kind === 'lanca') {
        this.bore(v, 0.9, a.pos);
        a.yaw = v.yaw; a.pitch = v.alt;
        a.vel.set(s * v.speed, 0, c * v.speed);
      } else v.seats.forEach((o, i) => {
        if (!o || (v.kind === 'lanca' && !o.entra)) return;
        if (o.entra) this.passo(v, o, i, dt);
        else {
          const b = k.bancos[i];
          this.ponto(v, b.x, k.seat + v.y0, b.z, o.pos);
          o.rumo = v.yaw; o.passo = 0;
          if (!i) o.yaw = v.yaw;
          o.vel.set(s * v.speed, 0, c * v.speed);
        }
      });
      if (v.portas) v.portas.forEach((p, i) => { const o = v.seats[i]; v.abre[i] += ((o?.entra?.porta || 0) - v.abre[i]) * Math.min(1, dt * 16); p.rotation.y = -p.userData.lado * v.abre[i] * 1.15; });
      // atropelamento e gente encostando no veículo parado
      for (const o of g.actors) {
        if (o === a || !o.alive || o.mode !== 'ground' || (!a && v.kind === 'car' && o.saiuT > g.time) || o.locked || (o.remote && (!a || far))) continue;
        const ox = o.pos.x - v.pos.x, oz = o.pos.z - v.pos.z, d = Math.hypot(ox, oz), min = k.r + 0.34;
        if (d >= min || Math.abs(o.pos.y - v.pos.y) > 1.5) continue;
        const nx = ox / (d || 1), nz = oz / (d || 1);
        if (!o.remote) col.moveXZ(o.pos, nx * (min - d), nz * (min - d), 0.32, 1.7, 0.45);
        if (a && !far && o.team !== a.team && Math.abs(v.speed) > 5 && g.time - (v.hit.get(o) ?? -9) > 1) {
          v.hit.set(o, g.time);
          const dmg = Math.round(Math.abs(v.speed) * k.ram * (a.human ? 1 : g.botDamage));
          if (!o.remote) col.moveXZ(o.pos, nx * 1.4, nz * 1.4, 0.32, 1.7, 0.45);
          o.damage(dmg, a, { weapon: 'Atropelamento' });
          g.onHit(a, o, { dmg, head: false, point: new THREE.Vector3(o.pos.x, o.pos.y + 1.1, o.pos.z) });
          v.speed *= 0.75;
        }
      }
    }
    for (const o of g.actors) if (o.mode === 'launch' && o.alive && !o.remote) this.flight(o, dt);
    this.preview();
    const p = g.player;
    g.audio.engine(p.alive && p.vehicle && !g.over ? 0.15 + Math.abs(p.vehicle.speed) / p.vehicle.k.max : 0);
  }

  dispose() {
    this.game.audio.engine(0);
    this.arc.geometry.dispose(); this.arc.material.dispose(); this.arc.dispose(); this.ring.geometry.dispose(); this.ring.material.dispose(); this.ring.children[0].geometry.dispose(); this.ring.children[0].material.dispose();
    this.list.length = 0;
  }
}
