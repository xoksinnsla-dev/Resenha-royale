// Os cachorros que acompanham o jogador: o dog do ADM e o Orelha.
import * as THREE from 'three';
import { part, box, ball, cyl, mat } from './powers.js';

const _v = new THREE.Vector3();

// kind: 'adm' (pequeno, caramelo, gravata vermelha) ou 'orelha' (grande, preto e caramelo)
export function makeDog(kind) {
  const adm = kind === 'adm';
  const fur = adm ? '#c4843f' : '#3a2a22', light = adm ? '#e0ab66' : '#c98a4a', dark = adm ? '#2a1a14' : '#171010';
  const g = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), legs = [];
  g.add(body);
  part(body, ball(0.2, 14), fur, 0, 0.37, -0.02).scale.set(0.95, 0.92, 1.4);
  part(body, ball(0.17, 12), light, 0, 0.36, 0.14).scale.set(0.95, 1.05, 0.9);
  head.position.set(0, 0.6, 0.25);
  body.add(head);
  part(head, ball(0.17, 16), fur).scale.set(1.04, 0.96, 0.95);
  part(head, ball(0.09, 12), adm ? '#8a5530' : '#9c9288', 0, -0.05, 0.14).scale.set(1.05, 0.8, 1);
  part(head, ball(0.035, 8), dark, 0, -0.02, 0.23);
  part(head, box(0.06, 0.018, 0.07), '#f0798a', 0.005, -0.11, 0.17).rotation.x = 0.35;
  for (const s of [-1, 1]) {
    part(head, ball(adm ? 0.033 : 0.025, 8), '#1a100c', s * 0.068, 0.035, 0.145);
    part(head, ball(0.009, 6), '#ffffff', s * 0.062, 0.047, 0.176);
    if (!adm) part(head, ball(0.022, 6), light, s * 0.065, 0.085, 0.14);
    const ear = part(head, cyl(0.005, adm ? 0.085 : 0.075, adm ? 0.2 : 0.14, 8), fur, s * 0.15, adm ? 0.14 : 0.1, -0.01);
    ear.rotation.z = -s * (adm ? 0.75 : 1.9);
    ear.scale.z = 0.4;
  }
  for (const [x, z] of [[-0.11, 0.17], [0.11, 0.17], [-0.11, -0.2], [0.11, -0.2]]) {
    const leg = new THREE.Group();
    leg.position.set(x, 0.3, z);
    part(leg, cyl(0.05, 0.042, 0.27, 8), adm ? fur : light, 0, -0.13, 0);
    part(leg, ball(0.05, 8), adm ? light : '#d99a55', 0, -0.265, 0.015).scale.set(1, 0.65, 1.25);
    body.add(leg);
    legs.push(leg);
  }
  const tail = new THREE.Group();
  tail.position.set(0, 0.45, -0.27);
  part(tail, cyl(0.02, 0.05, 0.3, 8), fur, 0, 0.13, 0);
  tail.rotation.x = -0.75;
  body.add(tail);
  if (adm) {
    part(body, box(0.11, 0.06, 0.04), '#d9202a', 0, 0.45, 0.3);
    part(body, box(0.085, 0.19, 0.022), '#d9202a', 0, 0.33, 0.315).rotation.x = -0.12;
    for (const [x, y] of [[-0.02, 0.37], [0.022, 0.32], [-0.012, 0.27]]) part(body, ball(0.014, 6), '#ffffff', x, y, 0.325);
  }
  g.scale.setScalar(adm ? 1.02 : 1.3);
  g.userData = { body, head, legs, tail };
  return g;
}

export function animateDog(dog, t, speed) {
  const { body, head, legs, tail } = dog.userData;
  const run = Math.min(1, speed / 4);
  legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 15 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.8 * run; });
  body.position.y = run ? Math.abs(Math.sin(t * 15)) * 0.05 * run : Math.sin(t * 2.4) * 0.006;
  tail.rotation.z = Math.sin(t * (run ? 14 : 9)) * 0.55;
  head.rotation.z = run ? 0 : Math.sin(t * 0.9) * 0.14;
}

function angelParts() {
  const g = new THREE.Group();
  const glow = mat('#ffffff', { emissive: '#bfb7a0' });
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(s * 0.12, 0.55, -0.02);
    for (let i = 0; i < 4; i++) {
      const f = part(w, ball(0.1, 10), glow, s * (0.1 + i * 0.08), 0.06 + i * 0.045 - i * i * 0.008, -i * 0.012);
      f.scale.set(1.3 - i * 0.12, 0.45, 0.22);
      f.rotation.z = s * (0.35 + i * 0.12);
    }
    g.add(w);
    wings.push(w);
  }
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.022, 8, 24), mat('#ffe36b', { emissive: '#c99a00' }));
  halo.position.set(0, 0.92, 0.25);
  halo.rotation.x = Math.PI / 2;
  g.add(halo);
  g.userData = { wings, halo };
  return g;
}

export class Pets {
  constructor(game, actor) {
    this.game = game;
    this.a = actor;
    this.root = new THREE.Group();
    game.root.add(this.root);
    this.list = [];
    if (actor.petBits & 1) this.spawn('adm', -1);
    if (actor.petBits & 2) this.spawn('orelha', 1);
    this.angel = null;
    this.orelhaUsed = false;
    this.boost = false;
    this.ui = null;
  }

  spawn(kind, side) {
    const dog = makeDog(kind);
    dog.visible = false;
    this.root.add(dog);
    this.list.push({ kind, side, dog, t: Math.random() * 9, placed: false });
  }

  has(kind) { return this.list.some((p) => p.kind === kind); }

  // +25% de dano com menos de metade da vida (dog do ADM)
  damageBoost(actor) {
    return actor === this.a && actor.hp < 50 && this.has('adm') ? 1.25 : 1;
  }

  // o Orelha vira anjo quando a vida passa de 75% para baixo; salva até de um golpe fatal
  rescue() {
    const p = this.a;
    const pet = this.list.find((q) => q.kind === 'orelha');
    if (!pet || this.orelhaUsed) return false;
    this.orelhaUsed = true;
    if (p.isPlayer) { p.hp = 100; p.burnT = 0; this.game.net?.send('a', p.id); }
    this.list.splice(this.list.indexOf(pet), 1);
    const wings = angelParts();
    pet.dog.add(wings);
    pet.dog.visible = true;
    pet.dog.position.set(p.pos.x + Math.cos(p.yaw) * 0.9, p.pos.y, p.pos.z - Math.sin(p.yaw) * 0.9);
    this.angel = { dog: pet.dog, wings, t: 0, puff: 0, y: p.pos.y };
    this.game.effects.sparkle(p.pos, '#fff3b0');
    if (!p.isPlayer) return true;
    this.game.hud.banner('ORELHA VIROU ANJO', 'Sua vida voltou toda. Obrigado, Orelha!', '#fff3b0', 3);
    this.game.audio.heal(true);
    return true;
  }

  updateAngel(dt) {
    const a = this.angel;
    if (!a) return;
    a.t += dt;
    const p = this.a;
    a.dog.position.y = a.y + Math.min(1.2, a.t * 0.8) + Math.max(0, a.t - 2.2) * 2.6;
    a.dog.rotation.y = Math.atan2(p.pos.x - a.dog.position.x, p.pos.z - a.dog.position.z);
    a.wings.userData.wings.forEach((w, i) => { w.rotation.y = Math.sin(a.t * 9) * 0.45 * (i ? 1 : -1); });
    a.wings.userData.halo.position.y = 0.92 + Math.sin(a.t * 5) * 0.025;
    animateDog(a.dog, a.t, 0);
    a.puff -= dt;
    if (a.puff <= 0) {
      a.puff = 0.1;
      this.game.effects.burst(_v.copy(a.dog.position).setY(a.dog.position.y + 0.4), 3, ['#ffffff', '#ffe36b'], { speed: 1.2, up: 0.3, size: 0.09, life: 0.8, g: 2 });
    }
    if (a.t > 4) { this.root.remove(a.dog); a.wings.userData.halo.geometry.dispose(); this.angel = null; }
  }

  update(dt) {
    const g = this.game, p = this.a;
    if (p.isPlayer && p.alive && p.mode === 'ground' && !p.down && p.hp < 75) this.rescue();
    this.updateAngel(dt);
    const scene = p.suitT != null || (g.cine && (g.cine.a === p || g.cine.b === p)); // fora da frente da câmera nas cenas
    for (const q of this.list) if (scene) q.dog.visible = false;
    if (scene) return;
    const far = !p.isPlayer && (g.camDist(p.pos) > 28 || p.invisT > 0); // dos outros, só de perto
    const show = !far && p.mode === 'ground' || p.isPlayer && (!p.alive && this.list.some((q) => q.placed));
    for (const pet of this.list) {
      pet.dog.visible = show;
      if (!show) { pet.placed = false; continue; }
      pet.t += dt;
      const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
      const tx = p.pos.x - c * pet.side * 0.95 - s * 0.55, tz = p.pos.z + s * pet.side * 0.95 - c * 0.55;
      const pos = pet.dog.position;
      let dx = tx - pos.x, dz = tz - pos.z, d = Math.hypot(dx, dz), speed = 0;
      if (!pet.placed || d > 14) { pos.set(tx, p.pos.y, tz); pet.placed = true; d = 0; }
      else if (d > 0.3 && p.alive) {
        speed = Math.min(10, d * 4.5);
        pos.x += (dx / d) * Math.min(d, speed * dt);
        pos.z += (dz / d) * Math.min(d, speed * dt);
      }
      const w = g.world;
      const gy = w.colliders.supportY(pos.x, pos.z, 0.2, p.pos.y, 0.8, Math.max(0, w.terrain.heightAt(pos.x, pos.z)));
      pos.y += (gy - pos.y) * Math.min(1, dt * 12);
      const want = speed > 1.2 ? Math.atan2(dx, dz) : p.yaw;
      pet.dog.rotation.y += Math.atan2(Math.sin(want - pet.dog.rotation.y), Math.cos(want - pet.dog.rotation.y)) * Math.min(1, dt * 8);
      animateDog(pet.dog, pet.t, speed > 1.2 ? speed : 0);
    }
    if (!p.isPlayer) return;
    const boost = p.alive && this.damageBoost(p) > 1;
    if (boost !== this.boost) {
      this.boost = boost;
      if (boost) g.hud.toast('Dog do ADM: +25% de dano!', '#ff8a4a');
    }
    document.getElementById('dmgfx').classList.toggle('hidden', !boost);
  }

  shadowSpots() { return this.list.filter((q) => q.dog.visible).map((q) => ({ x: q.dog.position.x, y: q.dog.position.y, z: q.dog.position.z, yaw: q.dog.rotation.y })); }

  dispose() {
    this.angel = null;
    if (!this.a.isPlayer) return;
    document.getElementById('dmgfx').classList.add('hidden');
  }
}
