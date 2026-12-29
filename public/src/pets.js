// Os cachorros que acompanham cada jogador e o que cada um faz para ajudar o dono.
import * as THREE from 'three';
import { part, ball, mat } from './powers.js';
import { fazCao, mexeCao, CAES } from './caes.js';
import { listaCaes } from './matilha.js';
import { espirra } from './agua.js';
import { onda } from './ondas.js';
import { AMMO, ITEMS, WEAPONS } from './config.js';

const _v = new THREE.Vector3();
const giro = (d) => Math.atan2(Math.sin(d), Math.cos(d));
export const CAO = { busca: 30, cava: 40, late: 12, faro: 28, marca: 4, morde: 9, perto: 5, mordida: 6, colo: 75 };

function angelParts(alto) {
  const g = new THREE.Group();
  const glow = mat('#ffffff', { emissive: '#bfb7a0' });
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(s * 0.1, 0.42, 0);
    for (let i = 0; i < 4; i++) {
      const f = part(w, ball(0.1, 10), glow, s * (0.1 + i * 0.08), 0.06 + i * 0.045 - i * i * 0.008, -i * 0.012);
      f.scale.set(1.3 - i * 0.12, 0.45, 0.22);
      f.rotation.z = s * (0.35 + i * 0.12);
    }
    g.add(w);
    wings.push(w);
  }
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 8, 24), mat('#ffe36b', { emissive: '#c99a00' }));
  halo.position.set(0, alto, 0.28);
  halo.rotation.x = Math.PI / 2;
  g.add(halo);
  g.userData = { wings, halo, alto };
  return g;
}

export class Pets {
  constructor(game, actor) {
    this.game = game;
    this.a = actor;
    this.root = new THREE.Group();
    game.root.add(this.root);
    this.list = [];
    const l = listaCaes(actor.petBits).slice(0, 2);
    l.forEach((kind, i) => this.spawn(kind, l.length > 1 ? (i ? 1 : -1) : 1));
    this.angel = null;
    this.orelhaUsed = false;
    this.boost = false;
    this.marcados = [];
  }

  spawn(kind, side) {
    // os dos outros jogadores usam a versão leve
    const dog = fazCao(kind, { leve: !this.a.isPlayer || !!window.__gfx?.lite });
    dog.visible = false;
    this.root.add(dog);
    this.list.push({ kind, side, dog, t: Math.random() * 9, placed: false, faz: null, fazT: 0, cd: { caramelo: 14, salsicha: 18, pastor: 5, pitbull: 2 }[kind] || 0, alvo: null, vel: 0 });
  }

  tem(kind) { return this.list.some((p) => p.kind === kind); }
  has(kind) { return this.tem(kind); }

  // ---------- ajudas que valem o tempo todo ----------
  // +25% de dano com menos de metade da vida (dog do ADM)
  damageBoost(actor) { return actor === this.a && actor.hp < 50 && this.tem('adm') ? 1.25 : 1; }
  get corre() { return this.tem('husky') ? 1.08 : 1; }
  get cura() { return this.tem('golden') ? 0.7 : 1; }
  get levanta() { return this.tem('golden') ? 2 : 1; }
  segura(info) { return (info.zone || info.fogo) && this.tem('dalmata') ? 0.5 : 1; }

  // o Orelha vira anjo quando a vida passa de 75% para baixo; salva até de um golpe fatal
  rescue() {
    const p = this.a;
    const pet = this.list.find((q) => q.kind === 'orelha');
    if (!pet || this.orelhaUsed) return false;
    this.orelhaUsed = true;
    if (p.isPlayer) { p.hp = 100; p.burnT = 0; this.game.manda('a', p.id); }
    this.list.splice(this.list.indexOf(pet), 1);
    const wings = angelParts(0.83);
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
    a.wings.userData.halo.position.y = a.wings.userData.alto + Math.sin(a.t * 5) * 0.025;
    mexeCao(a.dog, a.t, 0);
    a.puff -= dt;
    if (a.puff <= 0) {
      a.puff = 0.1;
      this.game.effects.burst(_v.copy(a.dog.position).setY(a.dog.position.y + 0.4), 3, ['#ffffff', '#ffe36b'], { speed: 1.2, up: 0.3, size: 0.09, life: 0.8, g: 2 });
    }
    if (a.t > 4) { this.root.remove(a.dog); a.wings.userData.halo.geometry.dispose(); this.angel = null; }
  }

  inimigos(r) {
    const g = this.game, p = this.a, o = [];
    for (const a of g.actors) if (a !== p && a.alive && a.team !== p.team && a.mode !== 'plane' && !(a.invisT > 0) && !(a.protT > 0) && Math.abs(a.pos.y - p.pos.y) < 9) { const d = Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z); if (d < r) o.push([d, a]); }
    return o.sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  }

  // o que falta para o dono: munição da arma que ele usa ou comida
  acha() {
    const p = this.a, w = p.weapon || p.slots.find(Boolean), comida = p.items.coxinha + p.items.marmita;
    if (p.hp < 60 && comida < 1) return ['item', 'coxinha', 1];
    if (w && !WEAPONS[w.type].melee) { const t = WEAPONS[w.type].ammo, k = AMMO[t]; if (p.ammo[t] < k.max * 0.7) return ['ammo', t, k.pack]; }
    if (p.items.coxinha < ITEMS.coxinha.max) return ['item', 'coxinha', 1];
    return null;
  }

  // ---------- as tarefas: cada cachorro sai, faz e volta ----------
  tarefa(q, dt) {
    const g = this.game, p = this.a, own = p.isPlayer, pos = q.dog.position, pode = p.alive && !p.down && p.mode === 'ground' && !g.over && !(p.stunT > 0 && q.kind !== 'pitbull');
    q.cd -= dt;
    if (q.faz) q.fazT += dt;
    if (!pode) { q.faz = q.alvo = null; return null; }
    if (q.kind === 'caramelo') {
      if (!q.faz && q.cd <= 0 && p.onGround) {
        q.cd = CAO.busca; const o = own ? this.acha() : ['ver'];
        if (o) { const a = p.yaw + (Math.random() - 0.5) * 1.6, r = 4 + Math.random() * 3; q.traz = o; q.faz = 'vai'; q.fazT = 0; q.alvo = { x: p.pos.x + Math.sin(a) * r, z: p.pos.z + Math.cos(a) * r }; }
      }
      if (q.faz === 'vai' && (Math.hypot(q.alvo.x - pos.x, q.alvo.z - pos.z) < 0.5 || q.fazT > 2.5)) { q.faz = 'cava'; q.fazT = 0; }
      if (q.faz === 'cava') { this.terra(q, dt); if (q.fazT > 1.3) { q.faz = 'volta'; q.fazT = 0; q.alvo = null; } }
      if (q.faz === 'volta' && (Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z) < 1.5 || q.fazT > 4)) {
        q.faz = null;
        if (own) { const [tipo, qual, n] = q.traz, it = { kind: tipo, type: qual, amount: n, alive: true }, r = g.loot.pocket(p, it, true); if (r) { g.hud.toast(`Caramelo trouxe ${tipo === 'ammo' ? n + ' de ' + AMMO[qual].name.toLowerCase() : ITEMS[qual].name}!`, '#ffcf8a'); g.audio.pickup(); g.audio.latido(pos, true, 1.15); } }
      }
      return q.faz === 'vai' ? q.alvo : q.faz === 'cava' ? 'cava' : null;
    }
    if (q.kind === 'salsicha') {
      if (!q.faz && q.cd <= 0 && (own ? p.shield <= 75 : true) && p.onGround) { q.faz = 'cava'; q.fazT = 0; q.cd = CAO.cava; }
      if (q.faz === 'cava') {
        this.terra(q, dt);
        if (q.fazT > 1.7) { q.faz = null; if (own) { p.shield = Math.min(100, p.shield + 25); g.hud.toast('Linguiça cavou um guaraná: +25 de escudo!', '#8ff0ff'); g.audio.heal(true); g.effects.sparkle(p.pos, '#54c8ff'); } }
        return 'cava';
      }
      return null;
    }
    if (q.kind === 'pastor') {
      if (!q.faz && q.cd <= 0) {
        q.cd = 1; // sem ninguém por perto, tenta de novo logo
        const l = this.inimigos(CAO.faro);
        if (l.length) {
          q.cd = CAO.late; q.faz = 'late'; q.fazT = 0; g.audio.latido(pos, own, 0.8, 3);
          if (own) { this.marcados = l.slice(0, 6).map((a) => ({ a, ate: g.time + CAO.marca })); g.hud.toast(l.length > 1 ? `K9 farejou ${l.length} inimigos!` : 'K9 farejou um inimigo!', '#ff8a7a'); }
        }
      }
      if (q.faz === 'late') { const o = this.marcados[0]?.a; if (o && own) q.olha = Math.atan2(o.pos.x - pos.x, o.pos.z - pos.z); if (q.fazT > 1.2) { q.faz = null; q.olha = null; } return 'late'; }
      return null;
    }
    if (q.kind === 'pitbull') {
      if (!q.faz && q.cd <= 0) {
        q.cd = 0.3; const l = this.inimigos(CAO.perto), c = g.chefe;
        const o = l[0] || (c?.alive && c.pos && Math.hypot(c.pos.x - p.pos.x, c.pos.z - p.pos.z) < CAO.perto + 2 ? c : null);
        if (o) { q.faz = 'corre'; q.fazT = 0; q.alvo = o; q.tique = 0; g.audio.latido(pos, own || o.isPlayer, 0.7, 2); }
      }
      const o = q.alvo;
      if (q.faz) {
        if (!o?.alive || o.mode === 'plane' || o.invisT > 0 || Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z) > 13 || q.fazT > 5) { q.faz = q.alvo = null; q.cd = 3; return null; }
        const d = Math.hypot(o.pos.x - pos.x, o.pos.z - pos.z), r = o.raio ? 2 : 0.75;
        if (q.faz === 'corre' && d < r + 0.15) { q.faz = 'morde'; q.fazT = 0; q.tique = 0.1; }
        if (q.faz === 'morde') {
          if (d > r + 1.2) { q.faz = 'corre'; q.fazT = 0; }
          else if ((q.tique -= dt) <= 0) {
            q.tique = 0.6; g.audio.swing(pos, own || o.isPlayer);
            _v.set(o.pos.x, pos.y + 0.45, o.pos.z); g.effects.burst(_v, 4, ['#ffffff', '#ffd23f'], { speed: 2.2, up: 1, size: 0.06, life: 0.3, g: 5 });
            if (own) g.powers.zap(p, o, CAO.mordida, false, 'Marrento', _v, 0.5);
          }
          if (q.fazT > 2.4) { q.faz = q.alvo = null; q.cd = CAO.morde; return null; }
        }
        const k = Math.atan2(pos.x - o.pos.x, pos.z - o.pos.z);
        return { x: o.pos.x + Math.sin(k) * r, z: o.pos.z + Math.cos(k) * r, v: 11, faz: q.faz === 'morde' ? 'morde' : null, olha: k + Math.PI };
      }
      return null;
    }
    if (q.kind === 'pug' && own && p.hp < CAO.colo && !p.pego && g.time - (p.lastHurt ?? -99) > 5 && !(p.burnT > 0) && !g.zone.outside(p.pos)) {
      p.hp = Math.min(CAO.colo, p.hp + 2 * dt);
      if ((q.cor = (q.cor || 0) - dt) <= 0) { q.cor = 1.6; g.effects.burst(_v.set(pos.x, pos.y + 0.5, pos.z), 3, ['#ff7aa8', '#ffd1e0'], { speed: 0.7, up: 1.4, size: 0.08, life: 0.9, g: -0.4 }); }
    }
    return null;
  }
  terra(q, dt) {
    if ((q.po = (q.po || 0) - dt) > 0) return;
    q.po = 0.09; const d = q.dog, s = Math.sin(d.rotation.y), c = Math.cos(d.rotation.y);
    this.game.effects.burst(_v.set(d.position.x + s * 0.3, d.position.y + 0.08, d.position.z + c * 0.3), 3, ['#a5713f', '#7d5430', '#d6b07a'], { speed: 2.2, up: 2.4, size: 0.07, life: 0.5, g: 8 });
  }

  update(dt) {
    const g = this.game, p = this.a;
    if (p.isPlayer && p.alive && p.mode === 'ground' && !p.down && p.hp < 75) this.rescue();
    this.updateAngel(dt);
    const scene = p.suitT != null || (g.cine && (g.cine.a === p || g.cine.b === p)); // fora da frente da câmera nas cenas
    for (const q of this.list) if (scene) q.dog.visible = false;
    if (scene) return;
    const far = !p.isPlayer && (g.camDist(p.pos) > 34 || p.invisT > 0); // dos outros, só de perto
    const show = !far && p.mode === 'ground' || p.isPlayer && (!p.alive && this.list.some((q) => q.placed));
    for (const pet of this.list) {
      pet.dog.visible = show;
      if (!show) { pet.placed = false; pet.faz = pet.alvo = null; continue; }
      pet.t += dt;
      const s = Math.sin(p.yaw), c = Math.cos(p.yaw), manda = this.tarefa(pet, dt), parado = typeof manda === 'string', alvo = manda && !parado ? manda : null;
      const tx = parado ? pet.dog.position.x : alvo ? alvo.x : p.pos.x - c * pet.side * 0.95 - s * 0.55, tz = parado ? pet.dog.position.z : alvo ? alvo.z : p.pos.z + s * pet.side * 0.95 - c * 0.55;
      const pos = pet.dog.position;
      let dx = tx - pos.x, dz = tz - pos.z, d = Math.hypot(dx, dz), speed = 0;
      if (!pet.placed || (d > 14 && !alvo)) { pos.set(p.pos.x - c * pet.side * 0.95 - s * 0.55, p.pos.y, p.pos.z + s * pet.side * 0.95 - c * 0.55); pet.placed = true; d = 0; }
      else if (d > (alvo ? 0.08 : 0.3) && p.alive) {
        speed = Math.min(alvo?.v || (pet.faz ? 9 : 10), d * (alvo ? 9 : 4.5));
        pos.x += (dx / d) * Math.min(d, speed * dt);
        pos.z += (dz / d) * Math.min(d, speed * dt);
      }
      const w = g.world;
      const gy = w.colliders.supportY(pos.x, pos.z, 0.2, Math.max(pos.y, p.pos.y - (d < 2.4 && p.alive && !p.sobe ? 0.1 : 3)) + 0.4, 0.8, w.fundo(pos.x, pos.z)), agua = w.agua(pos.x, pos.z), alt = CAES[pet.kind].esc;
      // na água funda o cachorro nada com a cabeça para fora
      pet.nada = agua != null && agua - gy > 0.4 * alt;
      const vai = pet.nada ? agua - 0.4 * alt + Math.sin(pet.t * 3) * 0.02 : gy;
      pos.y += (vai - pos.y) * Math.min(1, dt * (Math.abs(vai - pos.y) > 1.2 ? 5 : 12));
      if (pet.nada && (pet.rastro = (pet.rastro || 0) - dt) <= 0) { pet.rastro = 0.4; onda(pos.x, pos.z, 0.4); if (speed > 1) espirra(g, pos.x, agua, pos.z, 3, 0.6); }
      const want = alvo?.olha != null && d < 1 ? alvo.olha : pet.olha != null ? pet.olha : speed > 1.2 ? Math.atan2(dx, dz) : parado ? pet.dog.rotation.y : p.yaw;
      pet.dog.rotation.y += giro(want - pet.dog.rotation.y) * Math.min(1, dt * 9);
      pet.vel += ((speed > 1.2 ? speed : 0) - pet.vel) * Math.min(1, dt * 10);
      // dono parado há um tempo: ele senta e espera
      pet.quieto = speed > 0.4 || manda ? 0 : (pet.quieto || 0) + dt;
      mexeCao(pet.dog, pet.t, pet.nada ? Math.max(2.6, Math.min(3.4, pet.vel)) : pet.vel < 0.3 ? 0 : pet.vel, pet.nada ? null : parado ? manda : alvo?.faz || (pet.quieto > 4 ? 'senta' : null));
    }
    if (!p.isPlayer) return;
    const boost = p.alive && this.damageBoost(p) > 1;
    if (boost !== this.boost) {
      this.boost = boost;
      if (boost) g.hud.toast('Dog do ADM: +25% de dano!', '#ff8a4a');
    }
    document.getElementById('dmgfx').classList.toggle('hidden', !boost);
    if (this.marcados.length) this.marcados = this.marcados.filter((m) => m.ate > g.time && m.a.alive && !g.over);
  }

  shadowSpots() { return this.list.filter((q) => q.dog.visible).map((q) => ({ x: q.dog.position.x, y: q.dog.position.y, z: q.dog.position.z, yaw: q.dog.rotation.y, k: CAES[q.kind].esc })); }

  dispose() {
    this.angel = null;
    if (!this.a.isPlayer) return;
    document.getElementById('dmgfx').classList.add('hidden');
  }
}

