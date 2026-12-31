// Saque no chão e baús: visual instanciado, coleta, queda de itens.
import * as THREE from 'three';
import { itemGeometry, chestGeometry } from './weapons.js';
import { propMaterial } from './assets.js';
import { WEAPONS, AMMO, ITEMS, RARITY } from './config.js';
import { sorteio } from './regras.js';

const CAP = 220;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _m2 = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);

const weighted = (list, rand) => {
  let t = 0;
  for (const [, w] of list) t += w;
  let r = rand() * t;
  for (const [v, w] of list) if ((r -= w) <= 0) return v;
  return list[0][0];
};
const GROUND_W = [['pistol', 22], ['smg', 24], ['rifle', 28], ['shotgun', 18], ['sniper', 8], ['soqueira', 2.4], ['faca', 2.4], ['taco', 1.8], ['espada', 1.1], ['marreta', 0.8]]; // brancas: umas 8 em cada 100
const CHEST_W = [['rifle', 34], ['shotgun', 20], ['smg', 18], ['sniper', 20], ['pistol', 8], ['soqueira', 1.5], ['faca', 2], ['taco', 2.5], ['espada', 3], ['marreta', 2]];
const GROUND_R = [[0, 56], [1, 28], [2, 12], [3, 4]];
const CHEST_R = [[1, 42], [2, 38], [3, 20]];
const ITEM_W = [['coxinha', 55], ['guarana', 19], ['choco', 19], ['marmita', 12]];

export class Loot {
  constructor(game) {
    this.game = game;
    this.items = [];
    this.byId = new Map();
    this.count = 0;
    this.group = new THREE.Group();
    game.root.add(this.group);
    this.meshes = new Map();

    const ring = new THREE.RingGeometry(0.3, 0.4, 24);
    ring.rotateX(-Math.PI / 2);
    this.rings = new THREE.InstancedMesh(ring, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), 500);
    const beam = new THREE.CylinderGeometry(0.05, 0.16, 2.4, 10, 1, true);
    beam.translate(0, 1.2, 0);
    this.beams = new THREE.InstancedMesh(beam, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), 300);
    for (const m of [this.rings, this.beams]) {
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.count * 3), 3);
      m.count = 0;
      m.frustumCulled = false;
      this.group.add(m);
    }

    const world = game.world;
    const cg = chestGeometry();
    this.chests = game.x4 ? [] : world.chests.map((c, i) => ({ ...c, i, opened: false, t: 0 })); // no 4x4 todo mundo já nasce armado
    this.chestBase = new THREE.InstancedMesh(cg.base, propMaterial(), world.chests.length);
    this.chestLid = new THREE.InstancedMesh(cg.lid, propMaterial(), world.chests.length);
    this.chestBase.count = this.chestLid.count = this.chests.length;
    for (const m of [this.chestBase, this.chestLid]) {
      m.frustumCulled = false;
      m.receiveShadow = true;
      this.group.add(m);
    }
    this.chests.forEach((c, i) => this.setChest(c, i));

    const R = sorteio(game.seed ^ 0x10a7);
    if (!game.x4) world.loots.forEach((l, i) => {
      if (R() < 0.12) return;
      const r = R(), id = 'g' + i;
      if (r < 0.56) this.spawnWeapon(l.x, l.y, l.z, weighted(GROUND_W, R), weighted(GROUND_R, R), id);
      else if (r < 0.74) this.add('ammo', weighted([['light', 3], ['medium', 3], ['shell', 2], ['heavy', 1]], R), l.x, l.y, l.z, { id });
      else this.add('item', weighted(ITEM_W, R), l.x, l.y, l.z, { id });
    });
  }

  setChest(c, i) {
    const open = Math.min(1, c.t * 2.6);
    const e = 1 - Math.pow(1 - open, 3);
    _q.setFromAxisAngle(UP, c.ry);
    _m.compose(_p.set(c.x, c.y, c.z), _q, c.roxo != null ? _s.set(0, 0, 0) : _s.set(1, 1, 1)); // o roxo tem desenho próprio
    this.chestBase.setMatrixAt(i, _m);
    _m2.makeRotationX(-1.95 * e);
    _m2.setPosition(0, 0.45, -0.3);
    _m.multiply(_m2);
    this.chestLid.setMatrixAt(i, _m);
    this.chestBase.instanceMatrix.needsUpdate = true;
    this.chestLid.instanceMatrix.needsUpdate = true;
  }

  add(kind, type, x, y, z, { rarity = 0, amount, mag, toss, id, queda } = {}) {
    if (amount == null) amount = kind === 'ammo' ? AMMO[type].pack : 1;
    const it = { id: id || `p${this.game.player?.id ?? 0}-${this.count++}`, kind, type, rarity, amount, mag, x, y, z, alive: true, spin: Math.random() * 6, vx: 0, vy: 0, vz: 0, floor: y, air: false };
    if (toss) {
      it.vx = toss[0]; it.vz = toss[1]; it.vy = toss[2]; it.air = true;
      it.y = y + 0.4;
      it.pickAt = this.game.time + 0.45;
    }
    if (queda) { it.air = true; it.y = y + queda; it.vy = -3; it.pickAt = this.game.time + 0.5; } // chuva de itens
    this.items.push(it);
    this.byId.set(it.id, it);
    if (this.antes?.has(it.id)) this.taken(it.id, this.antes.get(it.id));
    return it;
  }

  spawnWeapon(x, y, z, type, rarity, id, toss) {
    const def = WEAPONS[type];
    this.add('weapon', type, x, y, z, { id, rarity, mag: def.mag, toss });
    if (!def.ammo) return; // arma branca não leva munição
    const ox = toss ? [toss[0] * 0.6 + 0.35, toss[1] * 0.6 - 0.35, toss[2]] : null;
    this.add('ammo', def.ammo, x + (toss ? 0 : 0.55), y, z + (toss ? 0 : 0.25), { id: id + 'm', toss: ox });
  }

  openChest(c, far = false, quem = null) {
    if (c.opened) return false;
    c.opened = true;
    if (!far) this.game.manda('o', c.i);
    const R = sorteio(this.game.seed ^ ((c.i + 1) * 7919)), id = 'c' + c.i;
    const fx = Math.sin(c.ry), fz = Math.cos(c.ry);
    const toss = (side) => [fx * 1.7 - fz * side * 1.3, fz * 1.7 + fx * side * 1.3, 4.2];
    this.spawnWeapon(c.x, c.y, c.z, weighted(CHEST_W, R), c.roxo != null ? 2 + (R() < 0.5 ? 1 : 0) : weighted(CHEST_R, R), id, toss(0));
    this.add('item', weighted(ITEM_W, R), c.x, c.y, c.z, { id: id + 'a', toss: toss(1) });
    this.add('item', ['coxinha', 'coxinha', 'guarana', 'choco'][(R() * 4) | 0], c.x, c.y, c.z, { id: id + 'b', toss: toss(-1) });
    this.game.audio.chest(c);
    if (c.roxo != null) this.game.roxos?.abriu(c, quem);
    this.game.effects.sparkle(_p.set(c.x, c.y, c.z), '#ffd34d');
    this.game.effects.burst(_p.set(c.x, c.y + 0.6, c.z), 24, ['#ffd34d', '#fff3b0', '#ffffff'], { speed: 3, up: 2.5, size: 0.06, life: 0.8, g: 7 });
    return true;
  }

  // o que o personagem consegue alcançar agora (baú ou item)
  nearest(pos, r = 1.9) {
    let best = null, bd = r;
    for (const c of this.chests) {
      if (c.opened) continue;
      const d = Math.hypot(c.x - pos.x, c.z - pos.z);
      if (d < bd && Math.abs(c.y - pos.y) < 1.5) { bd = d; best = { chest: c }; }
    }
    for (const it of this.items) {
      if (!it.alive || it.air) continue;
      const d = Math.hypot(it.x - pos.x, it.z - pos.z) + (it.kind === 'weapon' ? -0.25 : 0.25);
      if (d < bd && Math.abs(it.y - pos.y) < 1.5) { bd = d; best = { item: it }; }
    }
    return best;
  }

  // tenta colocar o item no inventário; devolve um texto quando pega
  take(actor, it, force = false) {
    if (!it.alive) return null;
    const r = this.pocket(actor, it, force);
    if (r) this.game.manda('t', actor.id, it.id, it.alive ? it.amount : 0);
    return r;
  }
  taken(id, left) {
    const it = this.byId.get(id);
    if (!it) { (this.antes ||= new Map()).set(id, left); return; } // pegaram antes de ele aparecer aqui
    if (!it.alive) return;
    it.amount = left;
    if (!left) it.alive = false;
  }

  pocket(actor, it, force) {
    if (it.kind === 'ammo') {
      const max = AMMO[it.type].max, n = Math.min(it.amount, max - actor.ammo[it.type]);
      if (n <= 0) return null;
      actor.ammo[it.type] += n;
      it.amount -= n;
      if (it.amount <= 0) it.alive = false;
      return { text: '+' + n + ' ' + AMMO[it.type].name, color: AMMO[it.type].color };
    }
    if (it.kind === 'item') {
      const def = ITEMS[it.type], n = Math.min(it.amount, def.max - actor.items[it.type]);
      if (n <= 0) return null;
      actor.items[it.type] += n;
      it.amount -= n;
      if (it.amount <= 0) it.alive = false;
      return { text: '+' + n + ' ' + def.name, color: '#8dffb0' };
    }
    const old = actor.give({ type: it.type, rarity: it.rarity, mag: it.mag }, force);
    if (old === false) return null;
    it.alive = false;
    if (old) {
      const a = Math.random() * 6.3;
      const d = this.add('weapon', old.type, actor.pos.x, this.floorAt(actor.pos.x, actor.pos.y, actor.pos.z), actor.pos.z, { rarity: old.rarity, mag: old.mag, toss: [Math.cos(a) * 1.6, Math.sin(a) * 1.6, 3] });
      this.game.manda('i', d.id, d.type, d.rarity, d.mag, +d.x.toFixed(2), +d.floor.toFixed(2), +d.z.toFixed(2), +d.vx.toFixed(2), +d.vz.toFixed(2));
    }
    return { text: WEAPONS[it.type].name + ' ' + RARITY[it.rarity].name.toLowerCase(), color: RARITY[it.rarity].color };
  }

  autoPickup(actor) {
    let msg = null;
    for (const it of this.items) {
      if (!it.alive || it.air || (it.pickAt || 0) > this.game.time || (it.de === actor && it.volta > this.game.time)) continue;
      const dx = it.x - actor.pos.x, dz = it.z - actor.pos.z;
      if (dx * dx + dz * dz > 1.3 || Math.abs(it.y - actor.pos.y) > 1.2) continue;
      if (it.kind === 'weapon' && actor.slots.every(Boolean)) continue;
      const r = this.take(actor, it);
      if (r) msg = r;
    }
    return msg;
  }

  floorAt(x, y, z) {
    const w = this.game.world;
    return w.colliders.supportY(x, z, 0.1, y, 0.7, w.terrain.heightAt(x, z));
  }

  // o que sobra no chão quando alguém é eliminado: [tipo, qual, quantidade ou raridade, pente]
  inventory(actor) {
    const out = [];
    for (const s of actor.slots) if (s) out.push(['weapon', s.type, s.rarity, s.mag]);
    for (const [k, n] of Object.entries(actor.ammo)) if (n > 0) out.push(['ammo', k, n]);
    for (const [k, n] of Object.entries(actor.items)) if (n > 0) out.push(['item', k, n]);
    return out;
  }
  dropAll(actor, list = this.inventory(actor)) {
    const { x, z } = actor.pos;
    const y = this.floorAt(x, actor.pos.y, z);
    list.forEach(([kind, type, n, mag], i) => {
      const a = (i / list.length) * Math.PI * 2, o = kind === 'weapon' ? { rarity: n, mag } : { amount: n };
      this.add(kind, type, x, y, z, { ...o, id: `d${actor.id}-${i}`, toss: [Math.cos(a) * 1.8, Math.sin(a) * 1.8, 3.6] });
    });
    actor.slots = [null, null, null, null];
    actor.cur = -1;
    actor.refreshMesh();
  }

  mesh(key, kind, type) {
    let m = this.meshes.get(key);
    if (!m) {
      m = new THREE.InstancedMesh(itemGeometry(this.game.models, kind, type), propMaterial(), CAP);
      m.frustumCulled = false;
      m.count = 0;
      this.meshes.set(key, m);
      this.group.add(m);
    }
    return m;
  }

  update(dt, t, focus, range) {
    for (const [i, c] of this.chests.entries()) {
      if (c.opened && c.t < 0.5) { c.t += dt; this.setChest(c, i); }
    }
    const w = this.game.world;
    for (const m of this.meshes.values()) m.count = 0;
    let nr = 0, nb = 0;
    const rc = this.rings.instanceColor, bc = this.beams.instanceColor;
    let dead = 0;
    for (const it of this.items) {
      if (!it.alive) { dead++; continue; }
      if (it.air) {
        it.vy -= 14 * dt;
        const px = it.x, pz = it.z;
        it.x += it.vx * dt; it.z += it.vz * dt; it.y += it.vy * dt;
        if (w.colliders.raycast(px, it.y + 0.2, pz, Math.sign(it.vx) || 1, 0, 0, 0.3) || w.colliders.raycast(px, it.y + 0.2, pz, 0, 0, Math.sign(it.vz) || 1, 0.3)) {
          it.x = px; it.z = pz; it.vx = 0; it.vz = 0;
        }
        const floor = this.floorAt(it.x, Math.max(it.y, it.floor), it.z);
        if (it.vy < 0 && it.y <= floor) { it.y = floor; it.air = false; }
        if (it.y < -3) { it.y = Math.max(0, floor); it.air = false; }
      }
      const dx = it.x - focus.x, dz = it.z - focus.z;
      if (dx * dx + dz * dz > range * range) continue;
      const m = this.mesh(it.kind + it.type, it.kind, it.type);
      if (m.count >= CAP) continue;
      const bob = Math.sin(t * 2.6 + it.spin) * 0.05;
      _q.setFromAxisAngle(UP, t * 1.4 + it.spin);
      const s = it.kind === 'weapon' ? 1.2 : 1.1;
      _m.compose(_p.set(it.x, it.y + 0.22 + bob + (it.kind === 'weapon' ? 0.18 : 0), it.z), _q, _s.set(s, s, s));
      if (it.kind === 'weapon') { _m2.makeTranslation(0, 0, -0.22); _m.multiply(_m2); }
      m.setMatrixAt(m.count++, _m);
      if (it.air) continue;
      const color = it.kind === 'weapon' ? RARITY[it.rarity].color : it.kind === 'ammo' ? AMMO[it.type].color : '#62f08a';
      _c.set(color);
      if (nr < 500) {
        _m.makeTranslation(it.x, it.y + 0.04, it.z);
        this.rings.setMatrixAt(nr, _m);
        rc.setXYZ(nr++, _c.r, _c.g, _c.b);
      }
      if (it.kind === 'weapon' && it.rarity > 0 && nb < 300) {
        _m.makeScale(1, 0.55 + it.rarity * 0.22, 1).setPosition(it.x, it.y, it.z);
        this.beams.setMatrixAt(nb, _m);
        bc.setXYZ(nb++, _c.r, _c.g, _c.b);
      }
    }
    _c.set('#ffc933');
    for (const c of this.chests) {
      if (c.opened || c.roxo != null || nb >= 300) continue;
      const dx = c.x - focus.x, dz = c.z - focus.z;
      if (dx * dx + dz * dz > range * range) continue;
      const pulse = 0.55 + Math.sin(t * 3 + c.x) * 0.08;
      _m.makeScale(3.2, pulse, 3.2).setPosition(c.x, c.y, c.z);
      this.beams.setMatrixAt(nb, _m);
      bc.setXYZ(nb++, _c.r * 0.55, _c.g * 0.55, _c.b * 0.55);
    }
    this.rings.count = nr;
    this.beams.count = nb;
    this.rings.instanceMatrix.needsUpdate = this.beams.instanceMatrix.needsUpdate = true;
    rc.needsUpdate = bc.needsUpdate = true;
    for (const m of this.meshes.values()) m.instanceMatrix.needsUpdate = true;
    if (dead > 60) { for (const i of this.items) if (!i.alive) this.byId.delete(i.id); this.items = this.items.filter((i) => i.alive); }
  }

  dispose() {
    this.game.root.remove(this.group);
    for (const m of [this.rings, this.beams]) { m.geometry.dispose(); m.material.dispose(); m.dispose(); }
    for (const m of [this.chestBase, this.chestLid, ...this.meshes.values()]) { m.geometry.dispose(); m.dispose(); }
  }
}
