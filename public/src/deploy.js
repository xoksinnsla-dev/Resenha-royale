// Entrada na partida: dirigível, queda livre e paraquedas.
import { FESTA } from './temporada.js';
import { NADO, entraNaAgua } from './agua.js';
import * as THREE from 'three';
import { SKINS } from './characters.js';
import { sorteio } from './regras.js';

const ALT = 135, SPEED = 34;

function banner(text) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 192;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#1b1530';
  g.fillRect(0, 0, 1024, 192);
  g.fillStyle = '#ffd23f';
  g.fillRect(0, 0, 1024, 14);
  g.fillRect(0, 178, 1024, 14);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 112px "Lilita One", "Arial Black", sans-serif';
  g.fillStyle = '#ff3d73';
  g.fillText(text, 518, 104);
  g.fillStyle = '#ffffff';
  g.fillText(text, 512, 98);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function makeAirship() {
  const g = new THREE.Group();
  const hull = new THREE.SphereGeometry(1, 40, 24);
  const col = new Float32Array(hull.attributes.position.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < hull.attributes.position.count; i++) {
    const y = hull.attributes.position.getY(i);
    c.set(Math.abs(y) < 0.16 ? '#ffd23f' : y > 0 ? '#ff3d73' : '#f4f1ea');
    col.set([c.r, c.g, c.b], i * 3);
  }
  hull.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const body = new THREE.Mesh(hull, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
  body.scale.set(5, 4.6, 13);
  g.add(body);
  const finMat = new THREE.MeshStandardMaterial({ color: '#6a3fe0', roughness: 0.6 });
  for (const [x, y, sx, sy] of [[0, 4.2, 0.4, 4], [0, -3.2, 0.4, 2.4], [4.4, 0, 4, 0.4], [-4.4, 0, 4, 0.4]]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, 3.6), finMat);
    f.position.set(x, y, -10.5);
    g.add(f);
  }
  const wood = new THREE.MeshStandardMaterial({ color: '#8a5a36', roughness: 0.8 });
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 6), wood);
  cabin.position.set(0, -5.4, 0.5);
  g.add(cabin);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(2.66, 0.55, 5.4), new THREE.MeshStandardMaterial({ color: '#9fe8ff', roughness: 0.2, metalness: 0.3 }));
  glass.position.set(0, -5.15, 0.5);
  g.add(glass);
  const props = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.15, 0.3), wood);
    arm.position.set(s * 1.9, -5.4, -2);
    const prop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.08), new THREE.MeshStandardMaterial({ color: '#2b2f36' }));
    prop.position.set(s * 2.6, -5.4, -2.3);
    props.push(prop);
    g.add(arm, prop);
  }
  const tex = banner(FESTA ? 'FELIZ 2027!' : 'RESENHA ROYALE');
  const bm = new THREE.MeshBasicMaterial({ map: tex });
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(13, 2.45), bm);
    p.position.set(s * 5.12, -0.1, 0);
    p.rotation.y = (s * Math.PI) / 2;
    g.add(p);
  }
  g.userData.props = props;
  return g;
}

function makeChute(color) {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(1.5, 16, 5, 0, Math.PI * 2, 0, Math.PI * 0.36);
  const flat = geo.toNonIndexed();
  const n = flat.attributes.position.count;
  const col = new Float32Array(n * 3);
  const a = new THREE.Color(color), w = new THREE.Color('#fff6e8');
  for (let i = 0; i < n; i += 3) {
    let x = 0, z = 0;
    for (let k = 0; k < 3; k++) { x += flat.attributes.position.getX(i + k); z += flat.attributes.position.getZ(i + k); }
    const seg = Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 16 - 1e-3);
    const c = seg % 2 ? a : w;
    for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3);
  }
  flat.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dome = new THREE.Mesh(flat, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  dome.position.y = 2.6;
  dome.scale.set(1, 0.75, 0.82);
  g.add(dome);
  const pts = [];
  const rimY = 2.6 + 1.5 * Math.cos(Math.PI * 0.36) * 0.75, rimR = 1.5 * Math.sin(Math.PI * 0.36);
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(t) * rimR, rimY, Math.sin(t) * rimR * 0.82), new THREE.Vector3(Math.cos(t) > 0 ? 0.2 : -0.2, 1.15, 0));
  }
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#4a4650' })));
  return g;
}

export class Deploy {
  constructor(game) {
    this.game = game;
    const R = sorteio(game.seed ^ 0xb1b0), ang = R() * Math.PI * 2;
    this.dir = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang));
    const off = (R() - 0.5) * 140;
    this.start = new THREE.Vector3(-this.dir.x * 270 + this.dir.z * off, ALT, -this.dir.z * 270 - this.dir.x * off);
    this.length = 540;
    this.t = 0;
    this.ship = makeAirship();
    this.ship.rotation.y = ang;
    this.pos = this.ship.position;
    this.pos.copy(this.start);
    game.root.add(this.ship);
    this.chutes = new Map();
    this.done = false;
  }

  get progress() { return Math.min(1, (this.t * SPEED) / this.length); }
  get canJump() { return this.progress > 0.05; }

  begin() {
    for (const a of this.game.actors) {
      a.mode = 'plane';
      a.char.group.visible = false;
      a.pos.copy(this.start);
    }
    // cada bot escolhe quando pular
    for (const b of this.game.bots) {
      const d = b.drop;
      const along = (d.x - this.start.x) * this.dir.x + (d.z - this.start.z) * this.dir.z;
      b.jumpAt = Math.min(0.95, Math.max(0.07, (along - 30 + (Math.random() - 0.5) * 60) / this.length));
    }
  }

  jump(a) {
    if (a.mode !== 'plane') return;
    a.mode = 'skydive';
    a.pos.set(this.pos.x + (Math.random() - 0.5) * 4, this.pos.y - 6.5, this.pos.z + (Math.random() - 0.5) * 4);
    a.vel.set(this.dir.x * 8, -6, this.dir.z * 8);
    a.yaw = Math.atan2(this.dir.x, this.dir.z);
    a.onGround = false;
    a.char.group.visible = true;
    if (a.isPlayer) this.game.audio.swing(null, true);
  }

  open(a) {
    if (a.mode !== 'skydive') return;
    a.mode = 'parachute';
    this.chute(a);
    if (a.isPlayer) this.game.audio.land(false);
  }
  chute(a) {
    if (this.chutes.has(a)) return;
    const c = makeChute(SKINS.find((s) => s.id === a.skin).ui);
    a.char.group.add(c);
    this.chutes.set(a, c);
  }
  pack(a) {
    const c = this.chutes.get(a);
    if (c) { a.char.group.remove(c); this.chutes.delete(a); }
  }

  altitude(a) {
    const w = this.game.world;
    return a.pos.y - Math.max(0, w.colliders.supportY(a.pos.x, a.pos.z, 0.3, a.pos.y, 0.2, w.terrain.heightAt(a.pos.x, a.pos.z)));
  }

  land(a) {
    const w = this.game.world;
    let x = a.pos.x, z = a.pos.z;
    // bot sempre desce em terra; gente pode cair no mar e sair nadando
    for (let i = 0; i < 300 && (a.human ? Math.max(Math.abs(x), Math.abs(z)) > 316 : w.terrain.heightAt(x, z) < 0.3); i++) {
      const d = Math.hypot(x, z) || 1;
      x -= (x / d) * 1.5;
      z -= (z / d) * 1.5;
    }
    a.pos.x = x;
    a.pos.z = z;
    a.pos.y = w.colliders.supportY(x, z, 0.25, a.pos.y + 0.5, 0.6, w.fundo(x, z));
    w.colliders.moveXZ(a.pos, 0, 0, 0.34, 1.7, 0.55);
    const sup = w.agua(a.pos.x, a.pos.z);
    if (sup != null && a.pos.y < sup - NADO.fundo) { a.pos.y = sup - NADO.fundo; a.mode = 'ground'; a.vel.set(0, 0, 0); this.pack(a); entraNaAgua(a, -8); return; }
    a.mode = 'ground';
    a.vel.set(0, 0, 0);
    a.onGround = true;
    this.pack(a);
    this.game.effects.dust(a.pos, 10);
    if (a.isPlayer) this.game.audio.land(true);
  }

  updateActor(a, dt) {
    const it = a.intent;
    let hx = it.x, hz = it.z;
    const l = Math.hypot(hx, hz);
    if (l > 1) { hx /= l; hz /= l; }
    const chute = a.mode === 'parachute';
    const hs = chute ? 11 : 17;
    const k = Math.min(1, dt * 2.5);
    a.vel.x += (hx * hs - a.vel.x) * k;
    a.vel.z += (hz * hs - a.vel.z) * k;
    const vy = chute ? -8.5 : -30;
    a.vel.y += (vy - a.vel.y) * Math.min(1, dt * (chute ? 4 : 1.6));
    a.pos.addScaledVector(a.vel, dt);
    const r = Math.hypot(a.pos.x, a.pos.z);
    if (r > 285) { a.pos.x *= 285 / r; a.pos.z *= 285 / r; }
    if (l > 0.1 && !a.isPlayer) a.yaw = Math.atan2(hx, hz);
    const alt = this.altitude(a);
    if (!chute && (alt < 42 || (it.jump && alt < 105))) this.open(a);
    else if (alt <= 0.05) this.land(a);
  }

  // dt anda com quem cai; ct é o relógio da partida, igual para todos
  update(dt, ct = dt) {
    this.t += ct;
    const p = this.progress;
    this.pos.copy(this.start).addScaledVector(this.dir, this.t * SPEED);
    this.pos.y = ALT + Math.sin(this.t * 0.7) * 0.6;
    for (const prop of this.ship.userData.props) prop.rotation.z += dt * 22;

    for (const a of this.game.actors) {
      if (a.mode === 'plane') {
        a.pos.set(this.pos.x, this.pos.y - 6, this.pos.z);
        if (a.remote) continue;
        if (!a.isPlayer) {
          // o parceiro bot pula junto com a pessoa e cai perto dela
          const b = this.game.brains.get(a), m = this.game.mates(a).find((o) => o.human);
          if (m && m.mode === 'plane' && p < 0.93) continue;
          if (m && m.mode !== 'plane') b.jumpAt = 0;
          if (p >= b.jumpAt) this.jump(a);
        } else if (p > 0.93 || (a.intent.jump && this.canJump)) this.jump(a);
      } else if (a.mode === 'skydive' || a.mode === 'parachute') {
        if (a.remote) continue;
        if (!a.isPlayer) {
          const b = this.game.brains.get(a), m = this.game.mates(a).find((o) => o.human && o.alive);
          if (m) { const k = (a.id % 4) * 1.7 + 0.5; b.drop.x = m.pos.x + Math.cos(k) * 6; b.drop.z = m.pos.z + Math.sin(k) * 6; }
          const dx = b.drop.x - a.pos.x, dz = b.drop.z - a.pos.z, d = Math.hypot(dx, dz);
          a.intent.x = d > 3 ? dx / d : 0;
          a.intent.z = d > 3 ? dz / d : 0;
          a.intent.jump = false;
        }
        this.updateActor(a, dt);
      }
    }
    if (p >= 1) this.ship.position.y = ALT;
    this.ship.visible = !this.game.x4 && this.t * SPEED < this.length + 260;
    this.done = p >= 1 && this.game.actors.every((a) => a.mode === 'ground' || a.mode === 'dead');
  }

  dispose() {
    this.ship.traverse((o) => {
      o.geometry?.dispose();
      if (o.material) { o.material.map?.dispose(); o.material.dispose(); }
    });
    for (const c of this.chutes.values()) c.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.game.root.remove(this.ship);
    for (const [a, c] of this.chutes) a.char.group.remove(c);
    this.chutes.clear();
  }
}
