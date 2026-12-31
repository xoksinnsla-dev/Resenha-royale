// Inteligência dos bots: enxergar, ouvir, saquear, fugir da tempestade, lutar e se curar.
import * as THREE from 'three';
import { rayWorld } from './actor.js';
import { WEAPONS, AMMO } from './config.js';
import { POIS } from './layout.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3();
const rnd = (a, b) => a + Math.random() * (b - a);
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const RANGE_PREF = { soqueira: 1.2, faca: 1.3, taco: 1.8, espada: 2, marreta: 1.9, shotgun: 6, smg: 13, pistol: 14, rifle: 24, sniper: 48 };

export class BotBrain {
  constructor(game, actor) {
    this.game = game;
    this.a = actor;
    this.skill = rnd(0.75, 1.25);
    this.think = Math.random() * 0.3;
    this.state = 'drop';
    this.target = null;
    this.visible = false;
    this.seenAt = -10;
    this.react = 0;
    this.lastSeen = null;
    this.path = null;
    this.pathI = 0;
    this.goal = null;
    this.goalItem = null;
    this.stuckT = 0;
    this.stuckN = 0;
    this.lx = 0;
    this.lz = 0;
    this.strafe = Math.random() < 0.5 ? 1 : -1;
    this.strafeT = 0;
    this.burstT = 0;
    this.pauseT = 0;
    this.err = new THREE.Vector3();
    this.errT = 0;
    this.track = 0;
    this.ignore = new Set();
    const poi = POIS[(Math.random() * POIS.length) | 0];
    this.drop = { x: poi.x + rnd(-poi.r, poi.r) * 0.75, z: poi.z + rnd(-poi.r, poi.r) * 0.75 };
  }

  canSee(o) {
    const a = this.a, dx = o.pos.x - a.pos.x, dz = o.pos.z - a.pos.z, d = Math.hypot(dx, dz);
    if (o.invisT > 0) return false;
    const C = this.game.clima.e, max = this.game.diff.range * (1 - 0.22 * C.noite - 0.16 * C.chuva) * (o.crouching ? 0.65 : 1) * (this.game.time - o.lastShot < 1.5 ? 1.35 : 1);
    if (d > max) return false;
    if (d > 9 && this.target !== o && Math.abs(angleDiff(Math.atan2(dx, dz), a.yaw)) > 1.15) return false;
    a.eye(_a);
    _b.set(o.pos.x, o.pos.y + (o.crouching ? 0.75 : 1.15), o.pos.z).sub(_a);
    const len = _b.length();
    if (len < 0.5) return true;
    _b.divideScalar(len);
    if (rayWorld(this.game.world, _a, _b, len).t >= len - 0.4) return true;
    // a cabeça pode estar à mostra
    _b.set(o.pos.x, o.pos.y + (o.crouching ? 1.05 : 1.55), o.pos.z).sub(_a);
    const l2 = _b.length();
    _b.divideScalar(l2);
    return rayWorld(this.game.world, _a, _b, l2).t >= l2 - 0.4;
  }

  perceive() {
    const a = this.a, game = this.game;
    let best = null, bd = 1e9;
    const armado = this.power() > 0;
    for (const o of game.alvos) {
      if (o.raio && (!armado || a.hp < 45 || a.pos.distanceTo(o.pos) > 40)) continue; // só encara o chefão quem está inteiro
      if (o === a || o.team === a.team || !o.alive || (o.mode !== 'ground' && o.mode !== 'drive' && o.mode !== 'fly' && !o.corda)) continue;
      let d = a.pos.distanceTo(o.pos) * (o.down ? 2 : 1); // quem ainda está de pé é mais perigoso
      if (o === this.target) d *= 0.6;
      if (o.raio) d = d * 1.5 + 6; // gente é prioridade
      if (o.protT > 0) continue;
      if (!o.human && d > 45 && this.target !== o && game.alive > 8) continue; // poupa o começo da partida
      if (d < bd && this.canSee(o)) { best = o; bd = d; }
    }
    if (best) {
      if (best !== this.target) {
        this.react = game.diff.reaction * rnd(0.8, 1.35) / this.skill;
        this.track = 0;
      } else if (!this.visible) this.react = Math.max(this.react, game.diff.reaction * 0.4);
      this.target = best;
      this.visible = true;
      this.seenAt = game.time;
      this.lastSeen = { x: best.pos.x, z: best.pos.z };
      return;
    }
    this.visible = false;
    if (this.target && (!this.target.alive || this.target.invisT > 0 || game.time - this.seenAt > 5)) this.target = null;
    // levou tiro: vira pra quem atirou
    const h = a.hurtBy;
    if (h && h.alive && h.team !== a.team && !(h.invisT > 0) && game.time - a.lastHurt < 1.2 && !this.target) {
      this.target = h;
      this.react = game.diff.reaction * 1.4;
      this.seenAt = game.time;
      this.lastSeen = { x: h.pos.x + rnd(-3, 3), z: h.pos.z + rnd(-3, 3) };
      this.track = 0;
      return;
    }
    if (!this.target) {
      for (let i = game.noises.length - 1; i >= 0; i--) {
        const n = game.noises[i];
        if (n.who.team === a.team || game.time - n.t > 3) continue;
        const d = Math.hypot(n.x - a.pos.x, n.z - a.pos.z);
        if (d < 50 && d > 6) { this.lastSeen = { x: n.x + rnd(-4, 4), z: n.z + rnd(-4, 4) }; this.heard = game.time; break; }
      }
    }
  }

  power() {
    let p = 0;
    for (const s of this.a.slots) if (s && this.a.ammo[WEAPONS[s.type].ammo] + s.mag > 0) p++;
    return p;
  }

  chooseWeapon(d) {
    const a = this.a;
    let best = -1, bs = -1;
    a.slots.forEach((s, i) => {
      if (!s) return;
      const def = WEAPONS[s.type];
      if (def.melee) { const v = d < 3.8 || (d < 9 && !this.power()) ? 11 + def.dmg / 100 : -2; if (v > bs) { bs = v; best = i; } return; } // de perto, a lâmina
      if (s.mag + a.ammo[def.ammo] <= 0) return;
      let score = { rifle: 5, smg: 4, shotgun: 3.5, sniper: 3, pistol: 2 }[s.type] + s.rarity * 0.5;
      if (s.type === 'shotgun') score += d < 9 ? 4 : d > 20 ? -3 : 0;
      if (s.type === 'sniper') score += d > 45 ? 4 : d < 15 ? -3 : 0;
      if (s.type === 'smg' && d < 18) score += 1.5;
      if (s.mag === 0) score -= 2;
      if (i === a.cur) score += 0.6;
      if (score > bs) { bs = score; best = i; }
    });
    if (best !== a.cur && a.switchCd <= 0) a.equip(best);
  }

  lootScore(it) {
    const a = this.a;
    if (it.kind === 'weapon') {
      const has = a.slots.find((s) => s && s.type === it.type);
      if (has) return it.rarity > has.rarity ? 3 : 0;
      const free = a.slots.some((s) => !s);
      if (WEAPONS[it.type].melee) return free && !a.slots.some((s) => s && WEAPONS[s.type].melee) ? 6 : 0;
      if (this.power() === 0) return 40;
      return free ? 8 + it.rarity * 2 : it.rarity >= 2 ? 3 : 0;
    }
    if (it.kind === 'ammo') {
      const need = a.slots.some((s) => s && WEAPONS[s.type].ammo === it.type);
      return need && a.ammo[it.type] < AMMO[it.type].pack * 2 ? 7 : a.ammo[it.type] < AMMO[it.type].pack ? 1.5 : 0;
    }
    return a.items[it.type] < 2 ? 3 : 0.5;
  }

  findLoot(maxD) {
    const a = this.a, loot = this.game.loot;
    let best = null, bs = 0;
    const needGun = this.power() === 0;
    for (const c of loot.chests) {
      if (c.opened || c.roxo != null || this.ignore.has(c)) continue; // o baú roxo é para gente
      const d = Math.hypot(c.x - a.pos.x, c.z - a.pos.z);
      if (d > maxD || Math.abs(c.y - a.pos.y) > 3) continue;
      const s = (needGun ? 45 : 14) / (d + 6);
      if (s > bs) { bs = s; best = { chest: c, x: c.x, z: c.z }; }
    }
    for (const it of loot.items) {
      if (!it.alive || it.air || this.ignore.has(it)) continue;
      const d = Math.hypot(it.x - a.pos.x, it.z - a.pos.z);
      if (d > maxD || Math.abs(it.y - a.pos.y) > 3) continue;
      const v = this.lootScore(it);
      if (v <= 0) continue;
      const s = v / (d + 6);
      if (s > bs) { bs = s; best = { item: it, x: it.x, z: it.z }; }
    }
    return best;
  }

  setGoal(x, z, state) {
    if (this.goal && this.state === state && Math.hypot(this.goal.x - x, this.goal.z - z) < 4 && this.path) return;
    this.goal = { x, z };
    this.state = state;
    this.path = null;
  }

  decide() {
    const a = this.a, game = this.game, zone = game.zone;
    this.perceive();
    const armed = this.power() > 0;
    const t = this.target;
    const td = t ? a.pos.distanceTo(t.pos) : 1e9;
    const distNext = Math.hypot(a.pos.x - zone.nx, a.pos.z - zone.nz);
    const mustRotate = zone.outside(a.pos) || (!zone.done && (zone.shrinking || zone.timeLeft < 18) && distNext > zone.nr * 0.85);

    if (a.healing) {
      if (t && this.visible && td < 9) a.healing = null;
      else { this.state = 'heal'; return; }
    }
    // 4x4: sem saque e sem tempestade, é só caçar
    if (game.x4 && !(t && this.visible)) {
      if ((a.hp < 60 || a.shield < 30) && a.bestHeal() && game.time - a.lastHurt > 2 && a.startHeal()) { this.state = 'heal'; return; }
      if (a.reloadT == null && a.weapon && a.weapon.mag < WEAPONS[a.weapon.type].mag * 0.5) a.startReload();
      if (game.time > (this.caca || 0) || !this.goal) {
        const e = game.actors.filter((o) => o.team !== a.team && o.alive && !(o.protT > 0)).sort((m, n) => m.pos.distanceToSquared(a.pos) - n.pos.distanceToSquared(a.pos))[0], q = e ? e.pos : { x: zone.cx, z: zone.cz };
        this.caca = game.time + rnd(1.6, 3.4);
        this.setGoal(q.x + rnd(-7, 7), q.z + rnd(-7, 7), 'hunt');
      }
      return;
    }
    // em time: levantar quem caiu vem antes de quase tudo (só um vai: o mais perto)
    const caido = game.duo ? game.mates(a).filter((o) => o.alive && o.down && !game.mates(o).some((m) => m !== a && m.alive && !m.down && !m.human && m.pos.distanceToSquared(o.pos) < a.pos.distanceToSquared(o.pos))) : [];
    const mate = caido[0] || (game.duo ? game.mates(a).find((o) => o.alive && o.human) || game.mates(a).find((o) => o.alive) : null), md = mate ? Math.hypot(mate.pos.x - a.pos.x, mate.pos.z - a.pos.z) : 0;
    if (mate?.down && !(t && this.visible && td < 16)) {
      if (md < 1.7) { if (!a.reviving) game.help(a, mate); this.state = 'revive'; this.goal = null; }
      else this.setGoal(mate.pos.x, mate.pos.z, 'revive');
      return;
    }
    // helicóptero do time esperando no chão: corre e entra
    const hq = game.duo && !(t && this.visible && td < 12) ? game.helis.l.find((h) => h.fase !== 'cai' && h.baixo && h.dono.team === a.team && h.dono !== a && h.seats.slice(1).includes(null) && Math.hypot(h.pouso.x - a.pos.x, h.pouso.z - a.pos.z) < 42) : null;
    if (hq) { if (game.helis.perto(a) === hq) { this.voou = false; game.helis.entra(a, hq); this.goal = null; this.state = 'idle'; } else { const q = hq.fase === 'voa' ? hq.ps[0] : hq.pouso; this.setGoal(q.x, q.z, 'ordem'); } return; }
    // corda solta perto do chão: agarra e sobe
    const hc = game.duo && !(t && this.visible && td < 12) ? game.helis.l.find((h) => h.fase === 'voa' && h.corda && h.fio.len > 9 && h.dono.team === a.team && h.dono !== a && h.dono.human && Math.hypot(h.dono.vel.x, h.dono.vel.z) < 5 && Math.hypot(h.fio.p[8].x - a.pos.x, h.fio.p[8].z - a.pos.z) < 32 && h.fio.p[8].y < a.pos.y + 3.2 && game.helis.naCorda(h).length + h.seats.slice(1).filter(Boolean).length < 3) : null;
    if (hc) { const q = game.helis.pertoCorda(a); if (q) { this.voou = true; game.helis.agarra(a, q.h, q.d); this.goal = null; this.state = 'idle'; } else this.setGoal(hc.fio.p[8].x, hc.fio.p[8].z, 'ordem'); return; }
    // alguém do time no volante com banco livre: corre e sobe junto
    const chofer = game.duo && !(t && this.visible && td < 18) ? game.mates(a).find((o) => o.alive && o.human && o.mode === 'drive' && o.seat === 0 && !o.entra?.sai && o.vehicle?.seats.length > 1 && o.vehicle.seats.includes(null) && Math.abs(o.vehicle.speed) < 4 && o.pos.distanceTo(a.pos) < 28) : null;
    if (chofer) {
      const v = chofer.vehicle, s = game.vehicles.lugar(v, a);
      if (s > 0) {
        if (Math.hypot(v.pos.x - a.pos.x, v.pos.z - a.pos.z) < v.k.r + 1.9) { game.vehicles.enter(a, v, false, game.agora(), s); this.goal = null; this.state = 'idle'; return; }
        this.setGoal(v.pos.x, v.pos.z, 'ordem'); return;
      }
    }
    // ficha de quem morreu: pega e corre para o orelhão
    const vt = !(t && this.visible && td < 45) && game.time - a.lastHurt > 1.5 ? game.volta.plano(a) : null;
    if (vt) { if (vt.parado) { this.state = 'liga'; this.goal = null; } else this.setGoal(vt.x, vt.z, 'ordem'); return; }
    // pedido de alguém do time pelas falas rápidas
    const od = this.ordem;
    if (od && !(t && this.visible && td < 40)) {
      const dd = Math.hypot(od.x - a.pos.x, od.z - a.pos.z);
      if (game.time > od.ate || dd < 2.2) {
        this.ordem = null;
        if (od.cura && dd < 3) { const it = ['coxinha', 'guarana', 'choco', 'marmita'].find((k) => a.items[k] > 0); if (it) { a.items[it]--; const q = game.loot.add('item', it, a.pos.x, game.loot.floorAt(a.pos.x, a.pos.y, a.pos.z), a.pos.z, { toss: [(od.x - a.pos.x) || 0.5, od.z - a.pos.z, 3] }); game.manda('i', q.id, it, 0, 0, +q.x.toFixed(2), +q.floor.toFixed(2), +q.z.toFixed(2), +q.vx.toFixed(2), +q.vz.toFixed(2), 'item'); } }
      } else { this.setGoal(od.x, od.z, 'ordem'); return; }
    }
    if (t && this.visible) {
      if (!armed && td > 7) { this.state = 'flee'; }
      else {
        if (armed) this.chooseWeapon(td);
        if (a.hp < 38 && a.bestHeal() && td > 10 && Math.random() < 0.55) { this.state = 'flee'; return; }
        this.state = 'engage';
        return;
      }
    }
    if (this.state === 'flee' && t) {
      if (game.time - this.seenAt > 1.2 && a.startHeal()) { this.state = 'heal'; return; }
      if (game.time - this.seenAt < 4) {
        const dx = a.pos.x - t.pos.x, dz = a.pos.z - t.pos.z, l = Math.hypot(dx, dz) || 1;
        this.setGoal(a.pos.x + (dx / l) * 18 + rnd(-6, 6), a.pos.z + (dz / l) * 18 + rnd(-6, 6), 'flee');
        return;
      }
      this.target = null;
    }
    if (mustRotate && !(t && td < 14)) {
      if (this.state !== 'rotate' || !this.goal || Math.hypot(this.goal.x - zone.nx, this.goal.z - zone.nz) > zone.nr * 0.8) {
        const ang = Math.random() * 6.3, r = Math.sqrt(Math.random()) * zone.nr * 0.65;
        this.setGoal(zone.nx + Math.cos(ang) * r, zone.nz + Math.sin(ang) * r, 'rotate');
      }
      return;
    }
    const az = !(t && td < 30) && game.azul.chama(a);
    if (az) { this.setGoal(az.x + ((a.id * 7) % 13) - 6, az.z + ((a.id * 11) % 13) - 6, 'azul'); return; }
    if (t && armed && this.lastSeen) { this.setGoal(this.lastSeen.x, this.lastSeen.z, 'hunt'); return; }
    if ((a.hp < 75 || a.shield < 50) && a.bestHeal() && game.time - a.lastHurt > 3) { if (a.startHeal()) { this.state = 'heal'; return; } }
    if (armed && a.reloadT == null && a.weapon && a.weapon.mag < WEAPONS[a.weapon.type].mag * 0.5) a.startReload();

    if (mate && (mate.human || mate.id < a.id) && md > (armed ? 16 : 34) && mate.mode !== 'plane') { this.setGoal(mate.pos.x + rnd(-3, 3), mate.pos.z + rnd(-3, 3), 'mate'); return; }
    const loot = this.findLoot(armed ? 24 : 60);
    if (loot) {
      this.goalItem = loot;
      this.setGoal(loot.x, loot.z, 'loot');
      return;
    }
    if (armed && this.heard && game.time - this.heard < 6 && this.lastSeen && game.alive < 16 && Math.random() < 0.7) { this.setGoal(this.lastSeen.x, this.lastSeen.z, 'hunt'); return; }
    if (this.state !== 'wander' || !this.goal || Math.hypot(this.goal.x - a.pos.x, this.goal.z - a.pos.z) < 3) {
      let x, z;
      for (let i = 0; i < 12; i++) {
        const ang = Math.random() * 6.3, r = rnd(12, 45);
        x = a.pos.x + Math.cos(ang) * r;
        z = a.pos.z + Math.sin(ang) * r;
        // no fim da partida todo mundo converge para o centro
        if (game.alive <= 6) { x = zone.cx + rnd(-10, 10); z = zone.cz + rnd(-10, 10); }
        if (game.world.nav.walkable(x, z) && Math.hypot(x - zone.cx, z - zone.cz) < zone.r * 0.85) break;
      }
      this.setGoal(x, z, 'wander');
    }
  }

  // bot no banco do carona: olha em volta, atira e desce quando quem dirige desce
  carona(dt) {
    const a = this.a, it = a.intent, g = this.game, hl = a.mode === 'heli' ? a.heli : null, v = hl || a.vehicle;
    it.x = it.z = 0; it.jump = it.fire = it.sprint = it.aim = it.crouch = it.reload = false;
    if (!v || a.entra) return;
    const d = v.seats[0];
    if (hl && a.corda) { a.corda.vai = 1; if (hl.dono.pos.y - a.pos.y < 0) a.corda.vai = 0; } // na corda: sobe até a cabine
    else if (hl) { if (!hl.baixo) this.voou = true; else if (this.voou && hl.mexeu && d?.human) { this.voou = false; g.helis.sai(a); return; } } // pousou: desce junto
    else if (!d || d.entra?.sai || d.team !== a.team || !d.human) { this.desceT = (this.desceT ?? 0.25 + a.seat * 0.2) - dt; if (this.desceT <= 0) { this.desceT = null; g.vehicles.sair(a); } return; }
    this.desceT = null;
    this.think -= dt;
    if (this.think <= 0) { this.think = rnd(0.2, 0.35); this.perceive(); if (this.target && this.visible) this.chooseWeapon(a.pos.distanceTo(this.target.pos)); }
    const t = this.target, w = a.weapon;
    if (t?.alive && this.visible && w) {
      const { d: longe, off } = this.aim(dt), def = WEAPONS[w.type];
      this.react -= dt;
      if (this.react <= 0 && !def.melee && longe < def.range * 0.9 && off < 0.3) {
        if (this.pauseT > 0) this.pauseT -= dt;
        else { it.fire = true; this.burstT += dt; if (this.burstT > (def.rate > 3 ? 0.7 : 0.05)) { this.burstT = 0; this.pauseT = rnd(0.35, 0.9); } }
      }
      if (w.mag === 0) a.startReload();
    } else {
      a.yaw += angleDiff(v.yaw + Math.sin(g.time * 0.6 + a.id) * 0.9 + (hl ? (a.rumo ?? v.yaw) - v.yaw : v.k.bancos[a.seat].x > 0 ? 0.4 : v.k.bancos[a.seat].x < 0 ? -0.4 : 0), a.yaw) * Math.min(1, dt * 2);
      a.pitch *= 0.95;
      if (w && a.reloadT == null && w.mag < WEAPONS[w.type].mag * 0.6) a.startReload();
    }
  }

  follow(dt) {
    const a = this.a, nav = this.game.world.nav, it = a.intent;
    if (!this.goal) return false;
    if (!this.path) {
      if (this.game.pathBudget <= 0) return false;
      this.game.pathBudget--;
      this.path = nav.find(a.pos.x, a.pos.z, this.goal.x, this.goal.z) || [[this.goal.x, this.goal.z]];
      this.pathI = 0;
    }
    let p = this.path[this.pathI];
    while (p && Math.hypot(p[0] - a.pos.x, p[1] - a.pos.z) < 0.75) p = this.path[++this.pathI];
    if (!p) {
      const d = Math.hypot(this.goal.x - a.pos.x, this.goal.z - a.pos.z);
      if (d > 2.5 && this.pathI > 0) this.path = null;
      else if (d > 0.5) { it.x = (this.goal.x - a.pos.x) / d; it.z = (this.goal.z - a.pos.z) / d; return true; }
      return false;
    }
    const d = Math.hypot(p[0] - a.pos.x, p[1] - a.pos.z) || 1;
    it.x = (p[0] - a.pos.x) / d;
    it.z = (p[1] - a.pos.z) / d;
    this.stuckT += dt;
    if (this.stuckT > 0.9) {
      this.stuckT = 0;
      if (Math.hypot(a.pos.x - this.lx, a.pos.z - this.lz) < 0.5) {
        this.stuckN++;
        it.jump = true;
        if (this.stuckN > 1) { this.path = null; a.pos.x += rnd(-0.25, 0.25); a.pos.z += rnd(-0.25, 0.25); }
        if (this.stuckN > 3) {
          if (this.goalItem) this.ignore.add(this.goalItem.item || this.goalItem.chest);
          this.goal = null;
          this.state = 'idle';
          this.stuckN = 0;
        }
      } else this.stuckN = 0;
      this.lx = a.pos.x;
      this.lz = a.pos.z;
    }
    return true;
  }

  aim(dt) {
    const a = this.a, t = this.target, game = this.game;
    const d = a.pos.distanceTo(t.pos);
    this.track += dt;
    this.errT -= dt;
    if (this.errT <= 0) {
      this.errT = rnd(0.2, 0.45);
      const moving = Math.hypot(t.vel.x, t.vel.z) > 2 ? 1.5 : 1;
      const e = (game.diff.error / this.skill) * moving * (1 + Math.max(0, 1.6 - this.track) * 1.4) * (t.onGround ? 1 : 1.6) * (game.x4 ? 0.6 : 1); // no 4x4 a briga é mais rápida
      this.err.set(rnd(-1, 1), rnd(-0.7, 0.7), rnd(-1, 1)).multiplyScalar(e * Math.max(4, d));
    }
    const head = game.diff.error < 0.04 && Math.sin(this.skill * 40 + game.time * 0.7) > 0.6;
    _a.set(t.pos.x, t.pos.y + (t.meio || (t.crouching ? 0.7 : head ? 1.45 : 1.0)), t.pos.z).add(this.err);
    a.aimPoint.lerp(_a, Math.min(1, dt * 12));
    const dx = t.pos.x - a.pos.x, dz = t.pos.z - a.pos.z;
    const want = Math.atan2(dx, dz);
    a.yaw += angleDiff(want, a.yaw) * Math.min(1, dt * 10);
    a.pitch = Math.atan2(t.pos.y - a.pos.y, Math.hypot(dx, dz) || 1);
    return { d, off: Math.abs(angleDiff(want, a.yaw)) };
  }

  update(dt) {
    const a = this.a, it = a.intent, game = this.game;
    it.x = it.z = 0;
    it.jump = it.fire = it.sprint = it.aim = it.crouch = it.reload = false;
    if (a.down) { // rasteja na direção do parceiro
      const m = game.mates(a).find((o) => o.alive && !o.down), dx = m ? m.pos.x - a.pos.x : 0, dz = m ? m.pos.z - a.pos.z : 0, d = Math.hypot(dx, dz);
      if (d > 1.6) { it.x = dx / d; it.z = dz / d; a.yaw += angleDiff(Math.atan2(dx, dz), a.yaw) * Math.min(1, dt * 4); }
      return;
    }
    if (game.volta.ligando.has(a) && game.time - a.lastHurt > 0.6) return; // no telefone
    if (a.reviving) {
      if (game.time - a.lastHurt < 0.6 && a.hp < 60) a.reviving = null;
      return;
    }
    this.think -= dt;
    if (this.think <= 0) {
      const far = game.camDist(a.pos) > 130;
      this.think = far ? rnd(0.4, 0.6) : rnd(0.14, 0.24);
      this.decide();
    }
    const t = this.target;
    if (a.sobe) return;
    // o alvo subiu num contêiner ou telhado: vai atrás dele
    if (t?.alive && a.onGround && !a.nada && t.pos.y - a.pos.y > 1.4 && (this.subirT = (this.subirT || 0) - dt) <= 0) {
      const dx = t.pos.x - a.pos.x, dz = t.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 1;
      this.subirT = 0.9;
      if (d < 9 && (a.trepa(dx / d, dz / d) || a.trepa(Math.abs(dx) > Math.abs(dz) ? Math.sign(dx) : 0, Math.abs(dx) > Math.abs(dz) ? 0 : Math.sign(dz)))) return;
    }
    let moving = false;

    if (this.state === 'engage' && t && t.alive) {
      const { d, off } = this.aim(dt);
      this.react -= dt;
      const w = a.weapon, type = w && w.type;
      const pref = (type ? RANGE_PREF[type] : 1.2) * (game.x4 ? 0.55 : 1);
      const dx = t.pos.x - a.pos.x, dz = t.pos.z - a.pos.z, l = Math.hypot(dx, dz) || 1;
      this.strafeT -= dt;
      if (this.strafeT <= 0) {
        this.strafeT = rnd(0.5, 1.5);
        this.strafe = Math.random() < 0.18 ? 0 : -this.strafe || 1;
        if (d < 14 && a.onGround && Math.random() < 0.18 * this.skill) it.jump = true;
        this.duck = d > 22 && Math.random() < 0.3;
      }
      // inimigo caído e perto: alguns vão até ele para finalizar
      const caca = t.down && d < 9 && this.skill > 0.85 && !game.actors.some((o) => o !== t && o.alive && !o.down && o.team !== a.team && o.mode === 'ground' && o.pos.distanceTo(a.pos) < 14);
      if (caca && game.finaliza.alvo(a) === t && this.react <= 0 && game.finaliza.comeca(a, t)) return;
      const fwd = caca ? 1 : d > pref * 1.35 ? 1 : d < pref * 0.6 ? -0.8 : 0;
      it.x = (dx / l) * fwd + (dz / l) * this.strafe * 0.8;
      it.z = (dz / l) * fwd - (dx / l) * this.strafe * 0.8;
      if (!game.world.nav.walkable(a.pos.x + it.x * 1.2, a.pos.z + it.z * 1.2)) { this.strafe *= -1; it.x *= 0.2; it.z *= 0.2; }
      it.crouch = !!this.duck && fwd === 0;
      it.aim = d > 18;
      if (caca) { it.x = dx / l; it.z = dz / l; it.crouch = it.aim = false; }
      if (this.react <= 0 && this.visible && !caca) {
        if (!w) { if (d < 1.9) it.fire = true; }
        else {
          const def = WEAPONS[type];
          if (def.melee) { if (d < def.range * 0.95 && off < 0.5) it.fire = true; }
          else if (d < def.range * 0.95 && off < 0.25) {
            if (this.pauseT > 0) this.pauseT -= dt;
            else {
              it.fire = true;
              this.burstT += dt;
              const burst = def.rate > 3 ? rnd(0.35, 1.1) : 0.05;
              if (this.burstT > burst) { this.burstT = 0; this.pauseT = def.rate > 3 ? rnd(0.2, 0.7) : rnd(0.15, 0.5) + 1 / def.rate; }
            }
          }
          if (w.mag === 0) a.startReload();
        }
      }
      moving = true;
    } else if (this.state === 'heal') {
      if (!a.healing) this.state = 'idle';
    } else {
      moving = this.follow(dt);
      if (moving) {
        const far = this.goal && Math.hypot(this.goal.x - a.pos.x, this.goal.z - a.pos.z) > 14;
        it.sprint = this.state === 'rotate' || this.state === 'flee' || this.state === 'revive' || this.state === 'ordem' || far;
        const want = Math.atan2(it.x, it.z);
        a.yaw += angleDiff(want, a.yaw) * Math.min(1, dt * 9);
        a.pitch *= 0.9;
        it.crouch = this.state === 'hunt' && !far && Math.sin(game.time * 0.5 + this.skill * 9) > 0.8;
      }
      // chegou no saque
      if (this.state === 'loot' && this.goalItem) {
        const g = this.goalItem, d = Math.hypot(g.x - a.pos.x, g.z - a.pos.z);
        if (g.chest && d < 1.8) { game.loot.openChest(g.chest); this.goalItem = null; this.goal = null; this.state = 'idle'; this.think = 0.6; }
        else if (g.item && (!g.item.alive || d < 1.2)) {
          if (g.item.alive && !game.loot.take(a, g.item, this.lootScore(g.item) > 2)) this.ignore.add(g.item);
          this.goalItem = null; this.goal = null; this.state = 'idle'; this.think = 0.15;
        }
      }
      if (t && t.alive && a.pos.distanceTo(t.pos) < 30) a.aimPoint.set(t.pos.x, t.pos.y + 1, t.pos.z);
      else a.aimPoint.set(a.pos.x + Math.sin(a.yaw) * 20, a.pos.y + 1.3, a.pos.z + Math.cos(a.yaw) * 20);
    }
  }
}
