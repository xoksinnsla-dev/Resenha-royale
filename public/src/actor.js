// Personagem em jogo (jogador ou bot): física, inventário, armas, cura, dano e animação.
import { skinMesh } from './armas.js';
import * as THREE from 'three';
import { createCharacter } from './characters.js';
import { Animator } from './animator.js';
import { weaponMesh, weaponMeta } from './weapons.js';
import { engatinha, poseVitima, desliza, BOTE } from './caido.js';
import { TOMATE } from './powers.js';
import { NADO, fisicaNado, entraNaAgua, pintaNado, poseNado, rasa, mergulho } from './agua.js';
import { acha, comecaSubir, passoSubir, poseSubir, sobeDeLonge } from './escala.js';
import { come, larga, COMIDAS } from './comer.js';
import { golpeia, andaGolpe, poseBranca, rastro, tiraFita } from './brancas.js';
import { PARTES, WEAPONS, FISTS, RARITY, ITEMS, MOVE, DOWN } from './config.js';

const _a = new THREE.Vector3(), _d = new THREE.Vector3(), _u = new THREE.Vector3(), _v = new THREE.Vector3(), _end = new THREE.Vector3(), _m = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const clamp = THREE.MathUtils.clamp;
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export class Actor {
  constructor(game, { id, name, skin, isPlayer = false, human = isPlayer, team = id }) {
    this.game = game;
    this.id = id;
    this.name = name;
    this.skin = skin;
    this.isPlayer = isPlayer; // sou eu, neste aparelho
    this.human = human; // é gente (aqui ou em outro aparelho)
    this.team = team;
    this.remote = false; // quem manda neste personagem é outro aparelho
    this.down = false; // caído, esperando alguém do time
    this.downBy = null;
    this.reviving = null;
    this.char = createCharacter(skin, game.decals, { quality: (isPlayer ? 1 : 0.6) * (window.__gfx?.lite ? 0.7 : 1), lowQuality: 0.35 });
    this.anim = new Animator(this.char);
    game.root.add(this.char.group);
    this.pos = this.char.group.position;
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.hp = 100;
    this.shield = 0;
    this.alive = true;
    this.kills = 0;
    this.damageDealt = 0;
    this.slots = [null, null, null, null];
    this.cur = -1;
    this.ammo = { light: 0, medium: 0, shell: 0, heavy: 0 };
    this.items = { coxinha: 0, marmita: 0, guarana: 0, choco: 0 };
    this.healSel = null; // cura escolhida pelo jogador
    this.face = this.feet = 0; this.lastYaw = 0; this.pvx = this.pvz = 0; this.idleT = 0; this.turning = false; this.slowT = 0;
    this.mode = 'ground';
    this.nada = false; this.sobe = null; this.comida = null;
    this.heli = null; this.hseat = 0; this.sobeHeli = null; this.corda = null;
    this.vehicle = null; this.seat = 0; this.entra = null; this.rumo = null; this.passo = 0;
    this.intent = { x: 0, z: 0, sprint: false, jump: false, crouch: false, aim: false, fire: false, reload: false };
    this.aimPoint = new THREE.Vector3(0, 1.4, 10);
    this.reloadT = null;
    this.cd = 0;
    this.switchCd = 0;
    this.healing = null;
    this.onGround = true;
    this.crouching = false;
    this.deadTime = 0;
    this.emote = null;
    this.emoteTime = 0;
    this.stepDist = 0;
    this.lastShot = -10;
    this.lastHurt = -10;
    this.hurtBy = null;
    this.meshes = new Map();
    this.armas = {}; // skin escolhida para cada tipo de arma
    this.wmesh = null;
    this.meta = null;
    this.frame = (Math.random() * 3) | 0;
  }

  get weapon() { return this.cur >= 0 ? this.slots[this.cur] : null; }
  // carona sentado: pode mirar, atirar e se curar
  get carona() { return (this.mode === 'drive' && this.seat > 0 && !this.entra) || (this.mode === 'heli' && (this.hseat > 0 || !!this.corda) && !this.sobeHeli); }
  get piloto() { return this.mode === 'heli' && !this.hseat && !this.corda; }
  get def() { const w = this.weapon; return w ? WEAPONS[w.type] : null; }
  eye(out) { return out.set(this.pos.x, this.pos.y + (this.crouching ? 1.02 : 1.42), this.pos.z); }

  refreshMesh() {
    this.wmesh?.removeFromParent();
    this.wmesh = null;
    this.meta = null;
    const w = this.weapon;
    if (!w) return;
    const pele = this.armas[w.type], key = pele || w.type + w.rarity;
    let m = this.meshes.get(key);
    if (!m) {
      m = pele ? skinMesh(this.game.models, pele) : weaponMesh(this.game.models, w.type, w.rarity);
      // o Sapazana é criança: com ele toda arma é de brinquedo, de água
      if (this.skin === 'sapazana' && !pele && !WEAPONS[w.type].melee) m.material = (this.game.toyMat ||= new THREE.MeshLambertMaterial({ color: '#19c6ee', emissive: '#0a4a63' }));
      this.meshes.set(key, m);
    }
    this.wmesh = m;
    this.meta = weaponMeta(this.game.models, w.type);
    if (WEAPONS[w.type].melee) { m.position.set(-0.066, -0.012, 0); this.char.bones.handR.add(m); } else this.anim.holder.add(m);
  }

  equip(i) {
    if (i === this.cur || i >= this.slots.length) return false;
    if (i >= 0 && !this.slots[i]) return false;
    this.cur = i;
    this.reloadT = null;
    this.healing = null;
    this.anim.draw();
    this.switchCd = 0.28;
    this.refreshMesh();
    if (this.isPlayer) this.game.audio.reload(true);
    return true;
  }

  // devolve a arma que saiu (para cair no chão) ou false se não pegou
  give(weapon, force = false) {
    let i = this.slots.findIndex((s) => s && s.type === weapon.type);
    if (i >= 0 && this.slots[i].rarity >= weapon.rarity && !force) return false;
    if (i < 0) i = this.slots.findIndex((s) => !s);
    if (i < 0) {
      if (!force) return false;
      i = this.cur >= 0 ? this.cur : 0;
    }
    const old = this.slots[i];
    this.slots[i] = weapon;
    if (this.cur === i) { this.reloadT = null; this.anim.draw(); this.refreshMesh(); }
    else if (this.cur < 0 || !this.weapon || (force && this.isPlayer)) this.equip(i);
    return old || null;
  }

  startReload() {
    const w = this.weapon, def = this.def;
    if (!w || def.melee || this.reloadT != null || w.mag >= def.mag || this.ammo[def.ammo] <= 0 || this.healing) return;
    this.reloadT = 0;
    if (this.isPlayer) this.game.audio.reload(false);
  }

  bestHeal() {
    const it = this.items;
    if (it.marmita && this.hp <= 45) return 'marmita';
    if (it.coxinha && this.hp <= 70) return 'coxinha';
    if (this.shield <= 50 && (it.guarana || it.choco)) return it.guarana ? 'guarana' : 'choco';
    if (it.coxinha && this.hp < 100) return 'coxinha';
    if (it.marmita && this.hp < 80) return 'marmita';
    if (this.shield < 100 && (it.guarana || it.choco)) return it.guarana ? 'guarana' : 'choco';
    return null;
  }

  // cura que o botão vai usar: a escolhida, ou a melhor para o momento
  healKind() {
    if (this.healSel && !this.items[this.healSel]) this.healSel = null;
    return this.healSel || this.bestHeal() || Object.keys(ITEMS).find((k) => this.items[k]) || null;
  }
  nextHeal() {
    const list = Object.keys(ITEMS).filter((k) => this.items[k]);
    if (!list.length) return null;
    return (this.healSel = list[(list.indexOf(this.healKind()) + 1) % list.length]);
  }

  startHeal(kind = this.bestHeal()) {
    if (!kind || !this.items[kind] || this.healing || (this.mode !== 'ground' && !this.carona) || !this.alive || this.down || this.nada || this.sobe) return false;
    this.healing = { kind, t: 0, dur: ITEMS[kind].time * (this.isPlayer ? this.game.pets?.cura || 1 : 1) };
    this.reloadT = null;
    this.game.manda('H', this.id, COMIDAS.indexOf(kind), Math.round(this.healing.dur * 10));
    return true;
  }

  groundAt() {
    const w = this.game.world, p = this.pos;
    return w.colliders.supportY(p.x, p.z, MOVE.radius * 0.7, p.y, MOVE.step, w.fundo(p.x, p.z));
  }
  // tenta escalar o que estiver naquela direção
  trepa(dx, dz, max) {
    if (this.down || this.sobe || this.locked) return false;
    const s = acha(this, dx, dz, max);
    if (!s) return false;
    comecaSubir(this, s);
    return true;
  }

  physics(dt) {
    if (this.sobe) return passoSubir(this, dt);
    if (this.nada) return fisicaNado(this, dt);
    const M = this.game.ev.mod(this), it = this.intent, w = this.game.world, p = this.pos, v = this.vel;
    this.crouching = (it.crouch || this.down) && this.onGround;
    const desl = this.isPlayer ? desliza(this, dt) : 0;
    const mult = this.isPlayer && !this.down ? this.game.pets?.corre || 1 : 1;
    let speed = this.down ? DOWN.speed * (this.carga > 0 ? BOTE.forca : 1) : this.crouching || it.aim ? MOVE.walk : it.sprint ? MOVE.sprint : MOVE.run;
    if (this.healing) speed = MOVE.walk;
    speed *= mult;
    if (it.sprint && this.def?.melee) speed *= 1.07; // sem o peso da arma de fogo
    speed *= M.vel;
    if (this.boostT > 0) speed *= 1.2;
    if (this.slowT > 0) { this.slowT -= dt; speed *= 0.6; } // peso da queda
    const fd = this.onGround ? this.game.clima.fundura(p.x, p.z) : 0;
    if (fd > 0.12) speed *= 1 - Math.min(0.3, fd * 0.55); // água na canela atrasa
    const linha = w.agua(p.x, p.z), raso = linha != null && this.onGround ? linha - p.y : 0;
    if (raso > 0.15) speed *= 1 - Math.min(0.55, raso * 0.52);
    let dx = it.x, dz = it.z;
    if (this.invertT > 0) { dx = -dx; dz = -dz; }
    const l = Math.hypot(dx, dz);
    if (l > 1) { dx /= l; dz /= l; }
    const cur = Math.hypot(v.x, v.z);
    if (l > 0.1) {
      // de costas e de lado anda-se mais devagar; ladeira cansa
      const f = (dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) / Math.min(1, l);
      if (this.weapon || it.aim) speed *= f < -0.3 ? 0.76 : f < 0.4 ? 0.9 : 1;
      if (this.onGround && cur > 1) {
        const T = w.terrain, h0 = T.heightAt(p.x, p.z);
        if (Math.abs(p.y - h0) < 0.12) speed *= clamp(1 - ((T.heightAt(p.x + dx * 0.7, p.z + dz * 0.7) - h0) / 0.7) * 0.42, 0.62, 1.06);
      }
    }
    // arranca com força, ganha o pique aos poucos e freia com o próprio peso
    const rate = !this.onGround ? 2.4 : l < 0.1 ? 11 : cur > 4.6 && speed > cur ? 5 : 10;
    const k = 1 - Math.exp(-rate * dt);
    if (desl) { v.x = this.desl.x * desl * M.vel; v.z = this.desl.z * desl * M.vel; }
    else if (this.barriga > 0 && this.down && this.onGround) { this.barriga -= dt; const q = Math.exp(-3.2 * dt); v.x *= q; v.z *= q; if (Math.random() < dt * 16) this.game.effects.dust(_a.set(p.x, p.y + 0.05, p.z), 2); }
    else { v.x += (dx * speed - v.x) * k; v.z += (dz * speed - v.z) * k; }
    // pular de frente para um muro escala; no ar, empurrando contra a beirada, ele agarra sozinho
    if (this.isPlayer && !this.down && (it.jump || (!this.onGround && l > 0.35 && v.y < 2.2)) && this.trepa(l > 0.1 ? dx : Math.sin(this.yaw), l > 0.1 ? dz : Math.cos(this.yaw), it.jump ? undefined : 2.1)) return;
    if (it.jump && this.onGround && !it.crouch && !this.down) {
      v.y = MOVE.jump * M.pulo;
      this.onGround = false;
      this.healing = null;
      if (this.isPlayer) this.game.audio.jump();
    }
    v.y -= MOVE.gravity * M.grav * dt;
    const h = this.crouching ? MOVE.crouchHeight : MOVE.height;
    const px = p.x, pz = p.z;
    w.colliders.moveXZ(p, v.x * dt, v.z * dt, MOVE.radius, h, this.onGround ? MOVE.step : 0.25);
    if (!this.human && w.terrain.heightAt(p.x, p.z) < -0.85 && w.terrain.heightAt(px, pz) >= -0.85) { p.x = px; p.z = pz; } // bot não entra no mar à toa
    let ny = p.y + v.y * dt;
    if (v.y > 0) {
      const c = w.colliders.ceilingY(p.x, p.z, MOVE.radius * 0.7, p.y + 0.9);
      if (ny + h > c) { ny = Math.max(p.y, c - h); v.y = 0; }
    }
    const g = this.groundAt(), sup = w.agua(p.x, p.z);
    if (sup != null && g < sup - NADO.fundo && ny <= sup - NADO.fundo + 0.03) { p.y = ny; entraNaAgua(this, v.y); return; }
    if (ny <= g || (this.onGround && v.y <= 0 && ny - g < 0.45)) {
      if (this.down && !this.onGround) { v.x *= 0.8; v.z *= 0.8; this.game.effects.dust(_a.set(p.x, g + 0.05, p.z), 5); } // fim do bote: escorrega de barriga
      if (!this.onGround && v.y < -7.5) this.slowT = Math.min(0.5, -v.y * 0.035);
      if (!this.onGround && v.y < -5) {
        if (this.isPlayer) this.game.audio.land(v.y < -10);
        if (v.y < -9) this.game.effects.dust(_a.set(p.x, g + 0.05, p.z), 8);
      }
      ny = g;
      v.y = 0;
      this.onGround = true;
    } else this.onGround = false;
    p.y = ny;

    const sp = Math.hypot(v.x, v.z);
    if (this.onGround && sp > 1.5) {
      this.stepDist += sp * dt;
      if (this.stepDist > this.anim.stride / 2) {
        this.stepDist = 0;
        const molhou = this.game.clima.pisa(this, sp > 5);
        if (sup != null && rasa(this, sup, sp > 4)) { /* respingou */ } else if (molhou) this.game.audio.poca(p, this.isPlayer, molhou > 1);
        else {
          this.game.audio.step(p, this.isPlayer, this.crouching || it.aim);
          if (sp > 6 && this.isPlayer) this.game.effects.dust(_a.set(p.x, p.y + 0.05, p.z), 2);
        }
      }
    }
  }

  updateWeapon(dt) {
    andaGolpe(this, dt);
    if (this.numsT > 0 || this.stunT > 0) return;
    if (this.down) return;
    if (this.nada || this.sobe) { if (this.nada && this.isPlayer && this.intent.fire && !(this.avisoTiro > this.game.time)) { this.avisoTiro = this.game.time + 4; this.game.hud.toast('Nadando não dá para atirar', '#8ff0ff'); } return; }
    this.cd = Math.max(0, this.cd - dt);
    this.switchCd = Math.max(0, this.switchCd - dt);
    const w = this.weapon, def = this.def;
    if (this.reloadT != null) {
      this.reloadT += dt;
      if (this.reloadT >= def.reload) {
        const take = Math.min(def.mag - w.mag, this.ammo[def.ammo]);
        w.mag += take;
        this.ammo[def.ammo] -= take;
        this.reloadT = null;
        if (this.isPlayer) this.game.audio.reload(true);
      }
    }
    if (this.healing) {
      const hl = this.healing;
      hl.t += dt;
      if (hl.t >= hl.dur) {
        const it = ITEMS[hl.kind];
        this.items[hl.kind]--;
        this.hp = Math.min(100, this.hp + it.heal);
        this.shield = Math.min(100, this.shield + it.shield);
        this.healing = null; larga(this, true);
        this.game.effects.sparkle(this.pos, it.shield ? '#54c8ff' : '#62f08a');
        if (this.isPlayer) { this.game.audio.heal(true); this.game.feito('curas'); }
      }
    }
    if (this.intent.reload) this.startReload();
    if (this.intent.fire) this.fire();
  }

  fire() {
    const w = this.weapon;
    if (this.healing) this.healing = null;
    if (this.protT > 0) this.protT = 0;
    if (!w) {
      if (this.cd > 0) return;
      this.cd = 1 / FISTS.rate;
      this.anim.punch();
      if (!this.remote) this.game.manda('j', this.id);
      this.game.audio.swing(this.pos, this.isPlayer);
      melee(this.game, this);
      return;
    }
    const def = this.def;
    if (def.melee) { if (this.cd > 0 || this.switchCd > 0) return; this.cd = 1 / def.rate; golpeia(this, w.type); return; }
    if (this.reloadT != null || this.cd > 0 || this.switchCd > 0) return;
    if (w.mag <= 0) {
      if (this.ammo[def.ammo] > 0) this.startReload();
      else if (this.isPlayer) { this.game.audio.empty(); this.cd = 0.3; }
      return;
    }
    this.cd = 1 / def.rate;
    w.mag--;
    if (this.game.ev.semFim(this)) w.mag = def.mag;
    this.anim.fire(def.kick);
    this.lastShot = this.game.time;
    shoot(this.game, this, w, def);
    if (w.mag === 0) this.startReload();
  }

  damage(amount, from, info = {}) {
    if (this.game.largada?.ativa) return 0; // na ilha de espera ninguém se machuca
    if (this.game.x1 && !this.game.x1.vale && !this.remote) return 0; // entre um round e outro ninguém se machuca
    if (this.protT > 0 && !info.zone && !this.remote) return 0; // acabou de voltar no 4x4
    if (!this.alive || this.mode === 'plane' || (this.mode === 'heli' && !this.corda) || (this.locked && !info.force && this.suitT == null) || this.game.ev.imortal(this)) return 0;
    if (from && from !== this && from.team === this.team && !info.zone) return 0; // sem fogo amigo
    const net = this.game.net;
    if (net && !info.net) {
      // cada aparelho só machuca com os seus; quem leva é que faz a conta
      if (this.remote) { if (from && !from.remote) net.hit(this, from, amount, info); return amount; }
      if (from?.remote) return 0;
    }
    if (this.mode === 'drive' && this.vehicle?.kind === 'car' && !info.zone) amount *= 0.65; // a lataria protege do peito para baixo
    // armadura do Claude segura 40%, só depois de fechar; enquanto as peças encaixam, ele leva dano normal
    if (this.armor && !info.zone && (this.suitT == null || this.suitT > 5)) { amount *= 0.6; this.game.powers.clang(this); }
    if (this.isPlayer && this.game.pets) amount *= this.game.pets.segura(info);
    if (info.mata) amount = Math.max(amount, this.hp + this.shield + 1);
    if (this.cantado && from) amount = Math.min(amount, TOMATE.teto); // de joelhos na música: ninguém leva tudo de uma vez
    let a = amount;
    const real = Math.min(amount, this.hp + (info.zone ? 0 : this.shield));
    if (!info.zone && !info.direct && this.shield > 0) {
      const s = Math.min(this.shield, a);
      this.shield -= s;
      a -= s;
      info.shield = true;
    }
    this.hp -= a;
    if (!info.zone) { this.anim.hurt(); this.lastHurt = this.game.time; }
    if (info.slow) this.slowT = Math.max(this.slowT, info.slow);
    if (info.empurra && from && this.mode === 'ground' && !this.locked && !this.sobe) { const dx = this.pos.x - from.pos.x, dz = this.pos.z - from.pos.z, l = Math.hypot(dx, dz) || 1; this.vel.x += (dx / l) * info.empurra; this.vel.z += (dz / l) * info.empurra; if (info.empurra > 5 && this.onGround && !this.nada) { this.vel.y = 3.4; this.onGround = false; } }
    if (from) { this.hurtBy = from; from.damageDealt += real; this.game.powers.apanhou(this, real); }
    if (this.hp <= 0.5 && !this.down && this.isPlayer && this.game.pets?.rescue()) return amount;
    if (this.hp <= 0.5) {
      if (!this.down && this.game.partnerUp(this)) this.knock(from, info);
      else { this.hp = 0; this.die(from || this.downBy, from ? info : { ...info, weapon: this.downBy ? 'eliminou' : info.weapon }); }
    }
    return amount;
  }

  // em time: cai de joelhos e vai perdendo a vida até alguém levantar
  knock(from, info) {
    if (this.heli) { this.game.helis.solta(this); this.mode = 'ground'; this.onGround = false; } // estava na corda: cai
    this.setDown(true);
    this.downBy = from;
    this.hp = 100;
    this.shield = 0;
    this.game.onDown(this, from, info);
  }
  setDown(on) {
    this.down = on;
    this.reviving = null;
    this.carga = 0;
    if (!on) { this.downBy = null; this.pose = null; this.char.bones.root.position.y = 0; return; }
    if (this.vehicle && !this.remote) this.game.vehicles.exit(this);
    if (this.heli) this.game.helis.solta(this);
    this.healing = this.reloadT = this.emote = null; this.sobe = null;
    this.numsT = this.invertT = this.burnT = 0;
    this.intent.fire = this.intent.aim = false;
  }
  getUp() {
    if (!this.alive || !this.down) return;
    this.setDown(false);
    this.hp = DOWN.hp;
    this.game.effects.sparkle(this.pos, '#62f08a');
    this.game.onRevive(this);
  }

  die(killer, info) {
    this.alive = false;
    this.mode = 'dead';
    this.deadTime = 0;
    this.healing = null; this.sobe = null; this.nada = false; larga(this);
    this.reloadT = null;
    this.emote = null;
    this.intent.fire = false;
    this.pose = null;
    this.deJoelho = this.pego?.t > 1.5;
    this.down = false;
    this.reviving = null;
    this.game.vehicles.solta(this);
    if (killer && killer !== this) {
      const d = angleDiff(Math.atan2(killer.pos.x - this.pos.x, killer.pos.z - this.pos.z), this.face);
      this.fall = Math.abs(d) > 2.1 ? 1 : Math.abs(d) < 0.8 ? 0 : d > 0 ? 3 : 2;
    } else this.fall = (Math.random() * 4) | 0;
    this.yaw = this.face;
    this.numsT = this.stunT = 0;
    this.char.bones.root.position.y = 0;
    if (this.skin === 'sapazana') this.deadTime = 2.79; // não fica caído: some numa nuvem de confete
    this.invertT = this.invisT = this.burnT = 0;
    if (this.acaraje) { this.acaraje.parent?.remove(this.acaraje); this.acaraje = null; }
    if (this.flag) { this.flag.parent?.remove(this.flag); this.flag = null; }
    this.vel.set(0, 0, 0);
    info.drops ||= this.game.x4 ? [] : this.game.loot.inventory(this);
    if (!this.remote && !info.far) this.game.manda('k', this.id, killer ? killer.id : -1, info.weapon || 0, info.head ? 1 : 0, info.drops, killer && killer !== this ? [Math.round(this.game.agora() * 100) / 100, Math.round(killer.pos.distanceTo(this.pos)), Math.ceil(killer.hp || 0), killer.mode === 'skydive' || killer.mode === 'launch' || (killer.mode === 'ground' && !killer.onGround) ? 1 : 0] : 0);
    this.game.onDeath(this, killer, info);
  }

  // corpo e pés não giram colados na câmera: a cabeça vai primeiro, os pés dão passinhos depois
  turnBody(dt) {
    if ((this.mode === 'drive' || this.mode === 'heli') && this.rumo != null) { this.lastYaw = this.yaw; this.yawRate = 0; this.lookYaw = 0; this.turning = false; this.face = this.feet = this.rumo; return; }
    const rate = angleDiff(this.yaw, this.lastYaw) / Math.max(dt, 0.004);
    this.lastYaw = this.yaw;
    this.yawRate = rate;
    this.lookYaw = 0;
    if (this.mode === 'dead') return;
    if (this.sobe) { this.face = this.feet = this.sobe.yaw; this.turning = false; return; }
    if (this.nada && Math.hypot(this.vel.x, this.vel.z) > 0.6) { this.face += angleDiff(Math.atan2(this.vel.x, this.vel.z), this.face) * (1 - Math.exp(-dt * 7)); this.feet = this.face; this.turning = false; return; }
    const sp = Math.hypot(this.vel.x, this.vel.z), it = this.intent;
    if (this.mode !== 'ground' || this.locked || this.emote || this.pose || this.game.victory) {
      this.face = this.feet = this.yaw; this.turning = false; return;
    }
    const busy = (this.weapon && !this.healing) || it.aim || it.fire || this.numsT > 0 || this.acaraje || this.anim.punchT < 1;
    this.idleT = sp > 0.5 || Math.abs(rate) > 0.4 ? 0 : this.idleT + dt;
    if (sp > 0.5) {
      // de mãos livres corre virado para onde vai; armado, de frente para a mira
      const want = busy ? this.yaw : Math.atan2(this.vel.x, this.vel.z);
      this.face += angleDiff(want, this.face) * (1 - Math.exp(-dt * (busy ? 26 : 11)));
      this.feet = this.face;
      this.turning = false;
      if (!busy) this.lookYaw = clamp(angleDiff(this.yaw, this.face), -0.8, 0.8) * 0.5;
      return;
    }
    const d = angleDiff(this.yaw, this.feet), ad = Math.abs(d);
    if (ad > 0.95 || (this.idleT > 0.7 && ad > 0.3)) this.turning = true;
    if (this.turning) {
      const st = Math.min(ad, dt * (ad > 1.2 ? 9 : 5));
      this.feet += Math.sign(d) * st;
      if (ad - st < 0.05) this.turning = false;
    }
    if (busy) this.face += angleDiff(this.yaw, this.face) * (1 - Math.exp(-dt * 26));
    else {
      this.face += angleDiff(this.feet, this.face) * (1 - Math.exp(-dt * 12));
      this.lookYaw = clamp(angleDiff(this.yaw, this.face), -1.1, 1.1);
    }
  }

  animate(dt, camDist, view) {
    const g = this.char.group;
    this.turnBody(dt);
    g.rotation.y = this.face;
    const low = camDist > 17 && !this.isPlayer;
    if (this.char.meshLow) { this.char.mesh.visible = !low; this.char.meshLow.visible = low; }
    if (this.char.lens) this.char.lens.visible = camDist < 30;
    const dead = this.mode === 'dead';
    g.visible = this.mode !== 'plane' && !(this.invisT > 0 && this.team !== this.game.player.team) && (this.isPlayer || camDist < view) && !(dead && this.deadTime > 2.8);
    if (dead) {
      const before = this.deadTime;
      this.deadTime += dt;
      if (before <= 2.8 && this.deadTime > 2.8) this.game.effects.confetti(_a.set(this.pos.x, this.pos.y + 0.2, this.pos.z), 40);
      // corpo assenta no chão se morreu no ar
      const gy = Math.max(this.groundAt(), (this.game.world.agua(this.pos.x, this.pos.z) ?? -99) - 0.3); // na água, boia
      if (this.pos.y < gy && gy - this.pos.y > 0.1) this.pos.y = Math.min(gy, this.pos.y + 1.6 * dt);
      if (this.pos.y > gy) this.pos.y = Math.max(gy, this.pos.y - 9 * dt);
    }
    if (!g.visible) return;
    this.char.mesh.castShadow = camDist < 40;
    if (this.char.meshLow) this.char.meshLow.castShadow = camDist < 40;
    this.frame++;
    if (camDist > 55 && this.frame % 3) return;
    if (camDist > 55) dt *= 3;
    const step = Math.max(dt, 0.004);
    const w = this.weapon, def = this.def;
    const c = Math.cos(this.face), s = Math.sin(this.face);
    const sp = Math.hypot(this.vel.x, this.vel.z);
    const lx = this.vel.x * c - this.vel.z * s, lz = this.vel.x * s + this.vel.z * c;
    const comGato = this.gatoT != null && this.gatoT < 2.1; // mãos ocupadas só enquanto ele pega o gato
    const agua = this.nada && this.mode === 'ground' && !this.pego && !this.fin, subindo = this.sobe && !agua;
    const armed = w && !agua && !subindo && !this.healing && !this.emote && !this.down && !this.reviving && !this.fin && !comGato && ((this.mode !== 'drive' && this.mode !== 'heli') || this.carona);
    const ax = (this.vel.x - this.pvx) / step, az = (this.vel.z - this.pvz) / step;
    this.pvx = this.vel.x; this.pvz = this.vel.z;
    const walk = this.mode === 'ground' && !this.locked;
    // chão embaixo de cada pé: em ladeira e escada um joelho dobra mais que o outro
    let gl = 0, gr = 0;
    if (walk && camDist < 16 && this.onGround && !agua && !subindo) {
      const W = this.game.world, y = this.pos.y, h = (sx) => clamp(W.colliders.supportY(this.pos.x + c * sx, this.pos.z - s * sx, 0.05, y, 0.3, W.terrain.heightAt(this.pos.x + c * sx, this.pos.z - s * sx)) - y, -0.18, 0.2);
      gl = h(0.17); gr = h(-0.17);
    }
    this.anim.update(dt, {
      mode: this.mode === 'drive' || this.mode === 'fly' || this.mode === 'launch' || this.mode === 'heli' ? 'ground' : this.mode,
      speed: agua || subindo ? 0 : this.mode === 'drive' ? this.passo : this.mode === 'fly' || this.mode === 'launch' || this.mode === 'heli' ? 0 : sp,
      dirX: sp > 0.1 && this.mode !== 'drive' && this.mode !== 'heli' ? lx / sp : 0,
      dirZ: sp > 0.1 && this.mode !== 'drive' && this.mode !== 'heli' ? lz / sp : 1,
      onGround: this.onGround || agua || subindo || this.mode === 'drive' || this.mode === 'fly' || this.mode === 'launch' || this.mode === 'heli',
      vy: this.vel.y,
      umaMao: !!this.corda, crouching: this.crouching, slide: this.crouching && this.onGround && !this.down && this.mode === 'ground' && !agua && !subindo && sp > (this.desl ? 3.4 : 5.2),
      sprint: this.intent.sprint && !this.crouching && sp > 5.8 && this.game.time - this.lastShot > 0.6,
      weapon: armed && !def.melee ? { hold: def.hold, kick: def.kick, left: this.meta.left } : null,
      aiming: this.intent.aim,
      aimPitch: this.pitch,
      reload: armed && this.reloadT != null ? this.reloadT / def.reload : null,
      deadTime: this.deadTime,
      fall: this.fall,
      ax: walk ? ax * c - az * s : 0, az: walk ? ax * s + az * c : 0, gl, gr,
      feet: angleDiff(this.feet, this.face), turning: this.turning, look: this.lookYaw, yawRate: this.yawRate,
      emote: this.emote,
      emoteTime: this.emoteTime,
    });
    if (this.wmesh) this.wmesh.visible = !!(armed && (this.mode === 'ground' || this.carona) && !this.locked && !this.fin && !comGato && !this.acaraje && !(this.invisT > 0) && !(this.numsT > 0) && !(this.stunT > 0));
    if (dead && this.deJoelho) { // caiu de joelhos: não levanta para tombar
      const B = this.char.bones, w = 1 - THREE.MathUtils.smoothstep(this.deadTime, 0.1, 0.7);
      B.root.position.y -= 0.33 * w; B.root.position.z += 0.1 * w; for (const S of ['L', 'R']) { B['thigh' + S].rotation.x += 0.1 * w; B['shin' + S].rotation.x += 1.4 * w; }
    }
    if (this.remote) andaGolpe(this, dt);
    if (armed && def.melee && this.wmesh?.visible && !this.pose && !dead) poseBranca(this, dt);
    if (this.golpe || this.fita?.n) rastro(this);
    if (agua) pintaNado(this, dt, camDist < 45);
    if (this.pego && this.alive) poseVitima(this.char.bones, this);
    else if (this.down) engatinha(this.char.bones, this, this.game.time, sp);
    else if (this.reviving) kneelHelp(this.char.bones, this.game.time);
    else if (subindo) poseSubir(this.char.bones, this);
    else if (agua) poseNado(this.char.bones, this);
    else this.pose?.(this.char.bones);
    if (this.healing && this.alive && !this.down && !agua && !subindo) { if (this.remote) this.healing.t += dt; come(this, dt); } else if (this.comida) larga(this, this.remote && this.alive);
    if (this.emote) this.emoteTime += dt;
  }

  dispose() {
    larga(this); tiraFita(this);
    this.game.root.remove(this.char.group);
    this.char.skeleton.dispose();
  }
}

// levantando o parceiro: um joelho no chão, mãos trabalhando
function kneelHelp(b, t) {
  const w = Math.sin(t * 9) * 0.12;
  b.root.position.y = -0.24;
  b.spine.rotation.x = 0.5; b.head.rotation.x = 0.35;
  b.thighL.rotation.set(-1.5, 0, 0.1); b.shinL.rotation.set(1.55, 0, 0);
  b.thighR.rotation.set(0.05, 0, -0.08); b.shinR.rotation.set(1.6, 0, 0);
  b.armL.rotation.set(0, -1.2 + w, -0.55); b.armR.rotation.set(0, 1.2 + w, 0.55);
  b.foreL.rotation.set(0, -0.5, 0); b.foreR.rotation.set(0, 0.5, 0);
}

// ------------------------------------------------------------------ tiros
// interseção do raio com a cabeça (esfera) e o corpo (cilindro) de um personagem
export function rayActor(o, d, a, max) {
  if (a.raio) return a.raio(o, d, max); // chefão
  const cr = a.down ? 0.62 : a.crouching ? 0.72 : 1;
  const x = a.pos.x, z = a.pos.z, y = a.pos.y;
  if (a.mode === 'dead' || (a.mode === 'heli' && !a.corda)) return null; // dentro do helicóptero a lataria protege; na corda, não
  let best = null;
  const nk = a.nada ? a.nadaK || 0 : 0, hx = Math.sin(a.face) * 0.62 * nk, hz = Math.cos(a.face) * 0.62 * nk;
  {
    const ox = o.x - x - hx, oy = o.y - (y + 1.47 * cr - 0.27 * nk), oz = o.z - z - hz;
    const b = ox * d.x + oy * d.y + oz * d.z;
    const c = ox * ox + oy * oy + oz * oz - 0.29 * 0.29;
    const disc = b * b - c;
    if (disc >= 0) {
      const t = -b - Math.sqrt(disc);
      if (t > 0 && t < max) best = { t, head: true };
    }
  }
  {
    const heart = a.skin === 'choraxx'; // coração largo: os lados também contam como corpo
    const ox = o.x - x, oz = o.z - z, r = heart ? 0.44 : 0.34;
    const A = d.x * d.x + d.z * d.z, B = 2 * (ox * d.x + oz * d.z), C = ox * ox + oz * oz - r * r;
    const disc = B * B - 4 * A * C;
    if (A > 1e-6 && disc >= 0) {
      const t = (-B - Math.sqrt(disc)) / (2 * A);
      const hy = o.y + d.y * t;
      if (t > 0 && t < max && hy > y + (heart ? 0.72 * cr : -0.05) && hy < y + (heart ? 1.68 : 1.24) * cr && (!best || (!heart && t < best.t))) { const h = a.down || nk ? 1 : (hy - y) / cr; best = { t, head: false, parte: h < 0.15 ? 2 : h < 0.64 ? 1 : 0 }; }
    }
    if (heart && !best && A > 1e-6) { // pernas
      const c2 = ox * ox + oz * oz - 0.0676, q = B * B - 4 * A * c2, t = q >= 0 ? (-B - Math.sqrt(q)) / (2 * A) : -1, hy = o.y + d.y * t;
      if (t > 0 && t < max && hy > y - 0.05 && hy < y + 0.75 * cr) best = { t, head: false, parte: hy < y + 0.15 ? 2 : 1 };
    }
  }
  return best;
}

// primeira coisa sólida no caminho (casas, terreno, água)
export function rayWorld(world, o, d, max) {
  let t = max, normal = null, kind = null;
  const b = world.colliders.raycast(o.x, o.y, o.z, d.x, d.y, d.z, max);
  let box = null;
  if (b) { t = b.t; normal = b.normal; kind = 'wall'; box = b.box; }
  const g = world.terrain.raycast(o.x, o.y, o.z, d.x, d.y, d.z, t);
  if (g != null && g < t) { t = g; normal = [0, 1, 0]; kind = 'ground'; }
  if (d.y < -0.001 && o.y > 0) {
    const w = o.y / -d.y;
    if (w < t) { t = w; normal = [0, 1, 0]; kind = 'water'; }
  }
  return { t, normal, kind, box: kind === 'wall' ? box : null };
}

const _n = new THREE.Vector3();

function shoot(game, actor, w, def) {
  const origin = actor.eye(new THREE.Vector3());
  const base = _d.subVectors(actor.aimPoint, origin).normalize().clone();
  let spread = actor.intent.aim ? def.aimSpread : def.spread;
  const sp = Math.hypot(actor.vel.x, actor.vel.z);
  if (sp > 1) spread *= 1 + Math.min(1, sp / 6) * (def.scope ? 2.5 : 0.6);
  if (!actor.onGround) spread *= 1.8;
  if (actor.crouching) spread *= 0.7;

  const from = new THREE.Vector3();
  const near = actor.isPlayer || game.camDist(actor.pos) < 70;
  if (actor.wmesh && actor.wmesh.visible && actor.char.group.visible) {
    actor.wmesh.updateWorldMatrix(true, false);
    from.copy(actor.meta.muzzle).applyMatrix4(actor.wmesh.matrixWorld);
    game.effects.flash(actor.wmesh, actor.meta.muzzle, def.kick > 1.3 ? 1.5 : 1, actor.isPlayer || game.camDist(actor.pos) < 30);
    if (near && w.type !== 'shotgun') {
      _m.copy(actor.meta.eject).applyMatrix4(actor.wmesh.matrixWorld);
      game.effects.casing(_m, -Math.cos(actor.yaw), Math.sin(actor.yaw), actor.pos.y + 0.02);
    }
  } else from.copy(origin);

  _u.crossVectors(base, UP).normalize();
  _v.crossVectors(_u, base).normalize();
  const hits = new Map();
  const others = game.alvos;
  const mult = RARITY[w.rarity].mult * (actor.human ? 1 : game.botDamage) * (game.pets?.damageBoost(actor) || 1);
  for (let p = 0; p < def.pellets; p++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
    const dir = base.clone().addScaledVector(_u, Math.cos(a) * r).addScaledVector(_v, Math.sin(a) * r).normalize();
    const wh = rayWorld(game.world, origin, dir, def.range);
    let best = null;
    for (const o of others) {
      if (o === actor || o.team === actor.team || !o.alive || o.mode === 'plane') continue;
      const res = rayActor(origin, dir, o, best ? best.t : wh.t);
      if (res) best = { t: res.t, head: res.head, parte: res.parte || 0, actor: o };
    }
    const t = best ? best.t : wh.t;
    _end.copy(origin).addScaledVector(dir, t);
    if (best) {
      const fall = best.t <= def.falloff ? 1 : THREE.MathUtils.lerp(1, 0.55, Math.min(1, (best.t - def.falloff) / Math.max(1, def.range - def.falloff)));
      let dmg = def.dmg * mult * fall * (best.head ? def.head : PARTES[best.parte]);
      if (!actor.human && !best.actor.human) dmg *= game.x4 ? 1.15 : 0.65;
      let h = hits.get(best.actor);
      if (!h) hits.set(best.actor, (h = { dmg: 0, head: false, point: _end.clone() }));
      h.dmg += dmg;
      h.head = h.head || best.head; if (best.head) { h.caps = (h.caps || 0) + 1; h.longe = best.t; }
    } else if (wh.box?.wall) {
      game.powers.hitWall(wh.box.wall, def.dmg * mult);
    } else if (wh.box?.caixa != null) {
      game.caixas.tiro(actor, wh.box.caixa, def.dmg * mult);
    }
    if (!best && wh.kind && near) {
      _n.fromArray(wh.normal);
      game.effects.impact(_end, _n, wh.kind, game.camDist(_end) < 40);
    }
    if (near && (def.pellets === 1 || p < 4)) game.effects.tracer(from, _end, actor.isPlayer ? '#ffe08a' : '#ffb26b', def.scope ? 0.05 : 0.026);
  }
  game.audio.shot(w.type, actor.pos, actor.isPlayer);
  game.noise(actor);
  game.tirou(actor);
  for (const [victim, h] of hits) {
    const had = victim.shield;
    // cabeça com doze (de perto) ou sniper: cai na hora. Bots só no difícil
    let mata = !!(h.caps && def.mata && h.longe <= def.mata && !victim.raio && (actor.human || game.diff.mata));
    if (mata && def.pellets > 1 && h.caps < 3) { const c = rayActor(origin, base, victim, def.range); mata = !!c?.head; }
    if (mata) h.dmg = Math.min(200, Math.max(h.dmg, victim.hp + victim.shield));
    const pegou = victim.damage(h.dmg, actor, { head: h.head, weapon: def.name, mata });
    if (!pegou) { game.effects.impact(h.point, null, 'shield'); continue; } // imune: nada de número de dano que não valeu
    if (game.camDist(h.point) < 60) game.effects.impact(h.point, null, had > 0 ? 'shield' : 'body');
    game.onHit(actor, victim, h);
  }
}

function melee(game, actor) {
  const fx = Math.sin(actor.yaw), fz = Math.cos(actor.yaw);
  let best = null, bd = FISTS.range;
  for (const o of game.alvos) {
    if (o === actor || o.team === actor.team || !o.alive || o.mode !== 'ground') continue;
    const dx = o.pos.x - actor.pos.x, dz = o.pos.z - actor.pos.z, d = Math.max(0.1, Math.hypot(dx, dz) - (o.raio ? 3 : 0));
    if (d < bd && Math.abs(o.pos.y - actor.pos.y) < 1.3 && (dx * fx + dz * fz) / (Math.hypot(dx, dz) || 1) > 0.35) { bd = d; best = o; }
  }
  if (!best) return;
  const point = new THREE.Vector3(best.pos.x, best.pos.y + 1.2, best.pos.z);
  const dmg = FISTS.dmg * (actor.human ? 1 : game.botDamage) * (game.pets?.damageBoost(actor) || 1);
  best.damage(dmg, actor, { weapon: FISTS.name });
  game.effects.impact(point, null, 'body');
  game.onHit(actor, best, { dmg, head: false, point });
}

// tiro de quem está em outro aparelho: clarão, rastro, marca na parede e som, sem dano
export function ghostShot(game, actor, type, aim) {
  const def = WEAPONS[type], near = game.camDist(actor.pos) < 90, origin = actor.eye(new THREE.Vector3()), from = new THREE.Vector3();
  actor.anim.fire(def.kick);
  actor.lastShot = game.time;
  game.audio.shot(type, actor.pos, false);
  game.noise(actor);
  if (!near) return;
  if (actor.wmesh?.visible && actor.char.group.visible) {
    actor.wmesh.updateWorldMatrix(true, false);
    from.copy(actor.meta.muzzle).applyMatrix4(actor.wmesh.matrixWorld);
    game.effects.flash(actor.wmesh, actor.meta.muzzle, def.kick > 1.3 ? 1.5 : 1, game.camDist(actor.pos) < 30);
  } else from.copy(origin);
  const base = _d.subVectors(aim, origin).normalize().clone();
  _u.crossVectors(base, UP).normalize();
  _v.crossVectors(_u, base).normalize();
  for (let p = 0; p < Math.min(4, def.pellets); p++) {
    const a = Math.random() * 6.3, r = def.pellets > 1 ? Math.random() * def.aimSpread : 0;
    const dir = base.clone().addScaledVector(_u, Math.cos(a) * r).addScaledVector(_v, Math.sin(a) * r).normalize();
    const wh = rayWorld(game.world, origin, dir, Math.min(def.range, origin.distanceTo(aim) + 1.5));
    _end.copy(origin).addScaledVector(dir, wh.t);
    if (wh.kind) { _n.fromArray(wh.normal); game.effects.impact(_end, _n, wh.kind, game.camDist(_end) < 40); }
    game.effects.tracer(from, _end, '#ffb26b', def.scope ? 0.05 : 0.026);
  }
}
