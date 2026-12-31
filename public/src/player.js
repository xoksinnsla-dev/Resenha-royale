// Controle do jogador e câmera em terceira pessoa.
import * as THREE from 'three';
import { rayActor, rayWorld } from './actor.js';
import { WEAPONS, ITEMS } from './config.js';
import { LANCA } from './vehicles.js';
import { impulso, PLANOS } from './caido.js';

const _f = new THREE.Vector3(), _p = new THREE.Vector3(), _d = new THREE.Vector3(), _t = new THREE.Vector3(), _o = new THREE.Vector3();
const clamp = THREE.MathUtils.clamp;
const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// planos da transformação do El Gato: [lado (x+ esquerda), altura, frente]
const SUIT = [
  { end: 0.95, pos: [0.95, 0.85, 2.9], pos2: [0.6, 0.8, 2.4], look: [-0.1, 1.35, 0], fov: 46 },
  { end: 1.75, pos: [1.7, 0.4, 4.6], pos2: [1.35, 0.5, 4.1], look: [0, 1.5, -0.8], look2: [0, 1.0, -0.6], fov: 50 },
  { end: 2.36, pos: [-2.7, 1.5, 2.8], pos2: [-1.9, 1.3, 3.3], look: [0, 1.0, 0], fov: 50 },
  { end: 3.12, pos: [1.1, 0.3, 1.5], pos2: [0.75, 0.55, 1.65], look: [0, 0.3, 0], look2: [0, 0.5, 0], fov: 44 },
  { end: 4.08, pos: [-1.3, 0.95, 2.1], pos2: [0.95, 1.2, 2.05], look: [0, 0.95, 0], look2: [0, 1.08, 0], fov: 44 },
  { end: 4.74, pos: [-1.0, 1.35, 1.55], pos2: [-0.75, 1.3, 1.35], look: [-0.3, 1.1, 0.25], look2: [-0.28, 1.2, 0.25], fov: 40 },
  { end: 5.5, pos: [0.6, 1.45, 1.6], pos2: [0.12, 1.46, 1.25], look: [0, 1.45, 0], fov: 40 },
  { end: 6.3, pos: [1.1, 0.28, 2.9], pos2: [1.4, 0.3, 3.6], look: [0, 0.95, 0], look2: [0, 1.5, 0], fov: 54 },
].map((s, i, l) => ({ ...s, from: i ? l[i - 1].end : 0 }));
// planos do drible: chegada da bola, embaixadinhas, condução, pedaladas, caneta (rente ao chão) e comemoração
const DRIBBLE = [
  { pos: [1.1, 0.7, 3.1], pos2: [0.9, 0.9, 2.5], look: [0, 1.7, 0], look2: [0, 1.15, 0], fov: 50 },
  { pos: [1.9, 0.95, 2.2], pos2: [0.5, 0.8, 2.8], look: [0, 0.85, 0.1], fov: 46 },
  { pos: [3.1, 0.6, 1.2], look: [0, 0.75, 0.5], fov: 54 },
  { pos: [1.35, 0.75, -1.5], pos2: [1.0, 0.6, -1.7], look: [0, 0.6, 1.0], fov: 50 },
  { pos: [0.8, 0.32, 2.7], pos2: [0.95, 0.4, 3.1], look: [0, 0.55, -0.4], look2: [0.1, 0.65, 0.2], fov: 48 },
  { pos: [3.4, 1.1, 0.9], pos2: [3.0, 1.0, 1.2], look: [0, 0.75, 0], fov: 52 },
];

export class PlayerCtl {
  constructor(game, actor) {
    this.game = game;
    this.a = actor;
    this.yaw = 0;
    this.pitch = -0.25;
    this.dist = 3.4;
    this.shake = 0;
    this.kickPitch = 0;
    this.lastShot = actor.lastShot;
    this.lastHurt = actor.lastHurt;
    this.spectate = null;
    this.scoped = false;
    this.victoryT = 0;
    this.slide = 0;
    this.roll = 0;
    this.camYawPrev = 0;
  }

  update(dt) {
    const { game, a } = this;
    const input = game.input;
    const look = input.look(dt);
    const scope = this.scoped ? 0.22 : a.intent.aim ? 0.6 : 1;
    this.yaw -= look.x * scope;
    this.pitch = clamp(this.pitch - look.y * scope, -1.35, 1.2);
    const it = a.intent;
    it.x = it.z = 0;
    it.jump = it.reload = false;

    if (!a.alive || game.over) {
      it.fire = it.aim = it.sprint = it.crouch = false;
      if (input.take('next') || input.take('use') || input.take('jump')) this.nextSpectate();
      return;
    }

    if (input.take('fala')) game.falas.abre();
    if (a.fin || a.pego) { it.fire = it.aim = it.sprint = it.crouch = false; for (const k of ['jump', 'use', 'ability', 'wall', 'reload', 'heal', 'dance']) input.take(k); return; }
    if (a.locked || a.stunT > 0) { it.fire = it.aim = it.sprint = it.crouch = false; input.take('jump'); input.take('use'); input.take('ability'); input.take('wall'); return; }
    const m = input.move();
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    it.x = sy * m.y - cy * m.x;
    it.z = cy * m.y + sy * m.x;
    const jump = input.take('jump');

    if (a.mode === 'heli') {
      if (!a.piloto) { // carona no helicóptero: mira, atira e pula quando quiser
        if (a.corda) a.corda.vai = m.y;
        else if (input.take('troca') && a.heli?.corda && !a.sobeHeli) { game.helis.agarra(a, a.heli, 1.6); return; }
        if (input.take('use')) { it.fire = it.aim = false; game.helis.sai(a); return; }
        if (a.sobeHeli) { it.fire = it.aim = false; return; }
        return this.carona(a, it, input, dt, false);
      }
      it.fire = it.aim = it.sprint = it.crouch = false; it.use = input.take('use'); it.sobe = input.sobe || input.keys.has('Space'); it.desce = input.desce || input.keys.has('KeyC'); it.corda = input.take('corda'); input.crouch = false;
      for (const k of ['ability', 'wall', 'reload', 'heal', 'dance', 'next', 'prev']) input.take(k);
      a.yaw += angleDiff(this.yaw, a.yaw) * Math.min(1, dt * 5); return;
    }
    if (a.mode === 'fly') {
      it.fire = input.fire; it.aim = it.sprint = it.crouch = false;
      a.yaw += angleDiff(this.yaw, a.yaw) * Math.min(1, dt * 14);
      a.pitch = this.pitch;
      return;
    }
    if (a.mode === 'drive') {
      const v = a.vehicle;
      if (a.entra) { it.fire = it.aim = it.sprint = it.crouch = false; for (const k of ['use', 'ability', 'wall', 'reload', 'heal', 'dance', 'next', 'prev']) input.take(k); game.vehicles.drive(a, 0, 0, false); return; }
      if (!v || input.take('use')) { it.fire = it.aim = false; game.vehicles.sair(a); return; }
      if (a.seat > 0) return this.carona(a, it, input, dt, jump);
      it.fire = it.aim = it.sprint = it.crouch = false;
      game.vehicles.drive(a, m.x, m.y, jump);
      if (jump) game.vehicles.drive(a, m.x, 0, true);
      if (v.kind === 'lanca') {
        const A = game.vehicles.aim, k = input.keys;
        A.alt = clamp(A.alt + ((k.has('KeyR') ? 1 : 0) - (k.has('KeyF') ? 1 : 0)) * dt * 40, LANCA.min, LANCA.max);
        A.forca = clamp(A.forca + ((k.has('KeyT') ? 1 : 0) - (k.has('KeyG') ? 1 : 0)) * dt * 0.7, 0, 1);
        for (const n of ['reload', 'ability', 'healnext']) input.take(n);
        if (input.take('launch') || (input.fire && !input.touch)) { input.fire = false; game.vehicles.launch(a); return; }
      }
      // a câmera volta para trás do veículo quando ninguém está arrastando
      if (!look.x && Math.abs(v.speed) > 2) this.yaw += angleDiff(v.speed > 0 ? v.yaw : v.yaw + Math.PI, this.yaw) * Math.min(1, dt * 2.6);
      return;
    }
    if (a.down) { // caído: engatinha, junta força e dá o bote
      const seg = input.impulso || input.keys.has('Space');
      if (seg && !m.x && !m.y) { it.x = sy; it.z = cy; } // sem o analógico, vai para onde olha
      impulso(a, seg, dt);
      it.fire = it.aim = it.sprint = it.crouch = false;
      for (const k of ['ability', 'wall', 'use', 'heal', 'reload', 'dance', 'next', 'prev']) input.take(k);
      a.yaw += angleDiff(this.yaw, a.yaw) * (1 - Math.exp(-dt * 10));
      a.pitch = this.pitch;
      return;
    }
    if (input.take('ability') && a.mode === 'ground') game.powers.use(a);
    if (input.take('wall') && a.mode === 'ground') game.powers.wall(a);
    if (a.mode === 'launch') { it.jump = jump || input.take('use'); it.fire = it.aim = it.sprint = it.crouch = false; a.yaw = this.yaw; return; }

    if (a.mode === 'plane') { it.jump = jump || input.take('use'); a.yaw = this.yaw; return; }
    if (a.mode === 'skydive' || a.mode === 'parachute') {
      it.jump = jump;
      a.yaw += angleDiff(this.yaw, a.yaw) * Math.min(1, dt * 6);
      return;
    }

    it.jump = jump;
    it.crouch = input.crouch;
    if (jump && input.crouch) { input.crouch = false; it.crouch = false; if (!a.desl) it.jump = false; else { a.desl = null; a.deslCd = 0.35; } game.hud.syncToggles(); }
    else if (this.deslizava && !a.desl && input.crouch && (m.x || m.y)) { input.crouch = it.crouch = false; game.hud.syncToggles(); } // acabou o embalo e continua andando: levanta
    this.deslizava = !!a.desl;
    it.aim = input.aim && !!a.weapon && !a.nada && !a.sobe;
    it.fire = input.fire;
    it.sprint = m.sprint && !it.aim && !it.fire && (m.y > 0.2 || input.touch);

    this.mochila(a, it, input);
    if (input.take('use')) {
      const hv = game.helis.perto(a);
      if (hv) { game.helis.entra(a, hv); return; }
      const hc = game.helis.pertoCorda(a);
      if (hc) { game.helis.agarra(a, hc.h, hc.d); return; }
      const v = !game.fallen(a) && !game.finaliza.alvo(a) && !game.volta.pode(a) && !game.loot.nearest(a.pos) && !game.caixas.perto(a) && game.vehicles.near(a);
      if (v) { game.vehicles.enter(a, v); return; }
      game.interact(a);
    }
    if (input.take('dance')) { if (a.emote) a.emote = null; else game.dancas.abre(); }
    if (a.emote && (m.x || m.y || it.fire || jump || a.healing || a.reloadT != null || a.locked || !a.onGround)) a.emote = null;

    // personagem olha para onde a câmera olha
    if (!a.emote) a.yaw += angleDiff(this.yaw, a.yaw) * (1 - Math.exp(-dt * 24));
    a.pitch = this.pitch;

    this.coice(a, it, input);
  }

  // no banco do carona: olha para todo lado, mira, atira, recarrega e se cura
  carona(a, it, input, dt, jump) {
    const game = this.game;
    it.x = it.z = 0; it.jump = it.sprint = it.crouch = false;
    for (const k of ['ability', 'wall', 'dance']) input.take(k);
    if ((input.take('troca') || jump) && a.vehicle && !a.vehicle.seats[0]) { it.fire = it.aim = false; game.vehicles.assume(a); return; }
    it.aim = input.aim && !!a.weapon && !a.nada && !a.sobe;
    it.fire = input.fire && !!a.weapon;
    this.mochila(a, it, input);
    a.yaw += angleDiff(this.yaw, a.yaw) * (1 - Math.exp(-dt * 24));
    a.pitch = this.pitch;
    this.coice(a, it, input);
  }

  // recarregar, curar e trocar de arma
  mochila(a, it, input) {
    const game = this.game;
    if (input.take('reload')) it.reload = true;
    if (input.take('healnext')) {
      const kind = a.nextHeal();
      if (kind) { a.healing = null; game.hud.tellHeal(kind); game.audio.ui(); }
      else game.hud.toast('Sem itens de cura', '#ffd1d1');
    }
    if (input.take('heal')) {
      const kind = a.healKind(), d = kind && ITEMS[kind];
      if (a.healing) a.healing = null;
      else if (!kind) game.hud.toast('Sem itens de cura', '#ffd1d1');
      else if (d.shield ? a.shield >= 100 : a.hp >= 100) game.hud.toast(d.shield ? 'Escudo já está cheio' : 'Vida já está cheia', '#ffd1d1');
      else a.startHeal(kind);
    }
    for (let i = -1; i < 4; i++) if (input.take('s' + i)) a.equip(i);
    const nx = input.take('next'), pv = input.take('prev');
    if (nx || pv) {
      const order = [-1, ...a.slots.map((s, i) => (s ? i : null)).filter((i) => i != null)];
      const k = order.indexOf(a.cur);
      a.equip(order[(k + (nx ? 1 : -1) + order.length) % order.length]);
    }
  }

  // coice da arma na câmera
  coice(a, it, input) {
    if (a.lastShot !== this.lastShot) {
      this.lastShot = a.lastShot;
      const def = a.def;
      if (def) {
        const k = (a.crouching ? 0.6 : 1) * (it.aim ? 0.7 : 1);
        this.pitch += def.recoil * k * 0.75;
        this.kickPitch += def.recoil * k * 0.9;
        this.yaw += (Math.random() - 0.5) * def.recoil * 0.7;
        this.shake = Math.min(0.09, this.shake + def.kick * 0.016);
        if (input.touch && navigator.vibrate) { try { navigator.vibrate(def.kick > 1.3 ? 28 : 10); } catch { /* sem vibração */ } }
      }
    }
    if (a.lastHurt !== this.lastHurt) { this.lastHurt = a.lastHurt; this.shake = Math.min(0.12, this.shake + 0.05); }
  }

  nextSpectate() {
    let list = this.game.actors.filter((o) => o.alive && o !== this.a);
    if (!this.game.over && list.some((o) => o.team === this.a.team)) list = list.filter((o) => o.team === this.a.team); // em time, acompanha quem sobrou
    if (!list.length) return;
    const i = list.indexOf(this.spectate);
    this.spectate = list[(i + 1) % list.length];
  }

  // ajuda na mira para telas de toque
  assist(dt, origin, fwd) {
    const a = this.a;
    let best = null, bs = a.mode === 'fly' ? 0.32 : 0.13; // voando, a mira puxa de mais longe
    for (const o of this.game.alvos) {
      if (o.team === a.team || !o.alive || (o.mode !== 'ground' && o.mode !== 'drive' && o.mode !== 'fly' && !o.corda) || o.invisT > 0) continue;
      _t.set(o.pos.x, o.pos.y + (o.meio || (o.crouching ? 0.75 : 1.1)), o.pos.z).sub(origin);
      const d = _t.length();
      if (d > 70 || d < 1) continue;
      _t.divideScalar(d);
      const ang = Math.acos(clamp(_t.dot(fwd), -1, 1)) - 0.25 / d;
      if (ang < bs && rayWorld(this.game.world, origin, _t, d).t >= d - (o.raio ? 2 : 0.4)) { bs = ang; best = o; }
    }
    if (best && (a.intent.fire || a.intent.aim || a.mode === 'fly')) {
      _t.set(best.pos.x, best.pos.y + (best.meio || 1.05), best.pos.z).sub(a.eye(_o));
      const yaw = Math.atan2(_t.x, _t.z), pitch = Math.atan2(_t.y, Math.hypot(_t.x, _t.z));
      const k = Math.min(1, dt * 4.5);
      this.yaw += angleDiff(yaw, this.yaw) * k;
      this.pitch += (pitch - this.pitch) * k * 0.7;
    }
    return best && bs < (a.mode === 'fly' ? 0.12 : 0.05) ? best : null;
  }

  camera(dt, camera) {
    const { game, a } = this;
    const portrait = camera.aspect < 1;
    const wide = a.skin === 'choraxx'; // corpo largo: a câmera abre mais para o lado
    let fov = portrait ? 82 : 66, dist = wide ? 3.5 : 3.1, shoulder = wide ? 1.02 : 0.82, height = wide ? 1.7 : 1.6;
    this.scoped = false;
    this.kickPitch *= Math.exp(-dt * 10);
    this.shake *= Math.exp(-dt * 9);

    if (game.victory) {
      this.victoryT += dt;
      const st = a.alive ? a : game.actors.find((o) => o.alive && o.team === a.team) || a; // o time pode ter vencido por você
      const ang = st.yaw + Math.sin(this.victoryT * 0.35) * 0.9;
      _p.set(st.pos.x + Math.sin(ang) * 3.4, st.pos.y + 1.55, st.pos.z + Math.cos(ang) * 3.4);
      camera.position.lerp(_p, Math.min(1, dt * 3));
      camera.lookAt(st.pos.x, st.pos.y + 0.95, st.pos.z);
      this.setFov(camera, portrait ? 62 : 48, dt);
      if (game.endT <= 0) {
        this.slide += (1 - this.slide) * Math.min(1, dt * 3);
        const w = camera.aspect * 1000;
        camera.setViewOffset(w, 1000, portrait ? 0 : w * 0.24 * this.slide, portrait ? 210 * this.slide : 0, w, 1000);
      }
      st.char.group.visible = true;
      return;
    }

    let target = a;
    if (!a.alive) {
      if (!this.spectate || !this.spectate.alive) { this.spectate = a.hurtBy && a.hurtBy.alive ? a.hurtBy : null; if (!this.spectate) this.nextSpectate(); }
      target = a.deadTime < 2.2 || !this.spectate ? a : this.spectate;
    }

    if (a.suitT != null && a.alive) {
      const t = a.suitT, i = SUIT.findIndex((x) => t < x.end), sh = SUIT[i < 0 ? SUIT.length - 1 : i];
      const u = clamp((t - sh.from) / (sh.end - sh.from), 0, 1);
      this.shot(camera, dt, a.pos, a.yaw, sh, u, 'suit' + sh.from, portrait);
      a.char.group.visible = true;
      return;
    }
    const cine = game.cine;
    if (cine && (cine.a === a || cine.b === a)) {
      const A = cine.a, B = cine.b, i = Math.min(cine.phase, 5);
      const dir = cine.dir ? Math.atan2(cine.dir.x, cine.dir.z) : Math.atan2(B.pos.x - A.pos.x, B.pos.z - A.pos.z);
      if (cine.side == null) {
        // filma pelo lado mais livre
        const l = (s) => rayWorld(game.world, _o.set(A.pos.x, A.pos.y + 1.4, A.pos.z), _d.set(Math.cos(dir) * s, 0, -Math.sin(dir) * s), 6).t;
        cine.side = l(1) >= l(-1) ? 1 : -1;
      }
      const at = i === 4 ? B.pos : i === 5 ? _o.copy(A.pos).add(B.pos).multiplyScalar(0.5) : A.pos;
      this.shot(camera, dt, at, dir, DRIBBLE[i], cine.u || 0, 'cine' + i, portrait, cine.side);
      a.char.group.visible = true;
      return;
    }
    const fin = a.fin || (a.alive && a.pego);
    if (fin) {
      const t = fin.t, i = Math.max(0, PLANOS.findIndex((x) => t < x.end)), sh = PLANOS[i];
      this.shot(camera, dt, fin.solo || fin.v.pos, fin.yaw, sh, clamp((t - sh.from) / (sh.end - sh.from), 0, 1), 'fin' + i, portrait);
      a.char.group.visible = true;
      return;
    }
    this.shotKey = null;
    if (a.mode === 'plane' && game.deploy) {
      _p.copy(game.deploy.pos);
      dist = portrait ? 34 : 27;
      shoulder = 0;
      height = -2;
    } else {
      // a câmera segue com um tiquinho de atraso: dá peso à arrancada e alisa degraus
      const fp = (this.follow ||= target.pos.clone()), on = target.mode === 'ground' && target.alive;
      if (!on || fp.distanceToSquared(target.pos) > 9) fp.copy(target.pos);
      const kf = 1 - Math.exp(-dt * 17), ky = 1 - Math.exp(-dt * 12);
      fp.x += (target.pos.x - fp.x) * kf; fp.z += (target.pos.z - fp.z) * kf; fp.y += (target.pos.y - fp.y) * ky;
      _p.copy(this.scoped ? target.pos : fp);
      if (a.mode === 'heli' && !a.carona) { dist = 13; shoulder = 0; height = 3; fov += 6; }
      else if (a.mode === 'launch') { dist = 6; shoulder = 0; height = 1.5; fov += 12; }
      else if (a.mode === 'drive' && a.vehicle?.kind === 'lanca') { dist = 7.4; shoulder = 0; height = 2.4; fov += 5; _p.copy(a.vehicle.pos); }
      else if (a.carona) { // carona: câmera de tiro por cima do ombro
        const def = a.def, two = a.vehicle?.kind !== 'car' && a.mode !== 'heli';
        if (a.intent.aim && def?.scope) { this.scoped = true; fov = portrait ? 30 : 17; dist = 0.02; shoulder = 0.02; height = 1.46; }
        else if (a.corda) { if (a.intent.aim) { fov *= 0.76; dist = 2.6; shoulder = 0.75; height = 1.7; } else { dist = 5.2; shoulder = 0.9; height = 1.9; } }
        else if (a.intent.aim && a.mode === 'heli') { fov *= 0.72; dist = 0.05; shoulder = 0; height = 1.3; } // da porta, olhando para fora
        else if (a.intent.aim) { fov *= 0.76; dist = 2.5; shoulder = 0.7; height = 1.75; }
        else { dist = a.mode === 'heli' ? 9 : two ? 4 : 4.8; shoulder = a.mode === 'heli' ? 1.6 : 0.75; height = a.mode === 'heli' ? 4.2 : two ? 1.75 : 2.05; }
      } else if (a.mode === 'drive') { const two = a.vehicle?.kind !== 'car'; dist = two ? 4.2 : 6.4; shoulder = 0; height = two ? 1.55 : 1.9; fov += 4 + Math.abs(a.vehicle?.speed || 0) * 0.35; }
      else if (a.mode === 'fly') { dist = 4.6; shoulder = 0.9; height = 1.7; }
      else if (a.mode === 'skydive') { dist = 6.5; shoulder = 0; height = 1.2; fov += 6; }
      else if (a.mode === 'parachute') { dist = 6.5; shoulder = 0; height = 2; }
      else if (!a.alive) { dist = 4.6; shoulder = 0; height = 1.4; }
      else if (a.intent.aim) {
        const def = a.def;
        if (def && def.scope) { this.scoped = true; fov = portrait ? 30 : 17; dist = 0.02; shoulder = 0.02; height = 1.46; }
        else { fov *= 0.74; dist = wide ? 2.5 : 2.0; shoulder = wide ? 0.95 : 0.66; }
      }
      if (a.emote) { dist = 3.8; shoulder = 0; height = 1.2; }
    }
    if (a.nada && a.alive && a.mode === 'ground') { height += 0.45; dist = Math.max(dist, 4.3); shoulder *= 0.4; }
    else if (a.sobe && a.alive) { height += 0.25; dist = Math.max(dist, 4.4); shoulder *= 0.5; }
    if (a.down && a.alive) height -= 0.6;
    else if (a.crouching && a.alive) height -= 0.38;
    if (a.intent.sprint && Math.hypot(a.vel.x, a.vel.z) > 6 && !this.scoped) fov += 5;

    const cp = Math.cos(this.pitch + this.kickPitch);
    _f.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch + this.kickPitch), Math.cos(this.yaw) * cp);
    const rx = -Math.cos(this.yaw), rz = Math.sin(this.yaw);
    _p.y += height;
    const col = game.world.colliders;
    if (shoulder > 0) {
      const h = col.raycast(_p.x, _p.y, _p.z, rx, 0, rz, shoulder + 0.2);
      const s = h ? Math.max(0, h.t - 0.2) : shoulder;
      _p.x += rx * s;
      _p.z += rz * s;
    }
    // não atravessar paredes nem o chão
    if (dist > 0.1) {
      _d.copy(_f).negate();
      const h = col.raycast(_p.x, _p.y, _p.z, _d.x, _d.y, _d.z, dist + 0.3);
      let want = h ? Math.max(0.35, h.t - 0.25) : dist;
      const g = game.world.terrain.raycast(_p.x, _p.y - 0.2, _p.z, _d.x, _d.y, _d.z, dist + 0.3);
      if (g != null) want = Math.min(want, Math.max(0.35, g - 0.3));
      want = Math.min(want, dist);
      this.dist = want < this.dist ? want : this.dist + (want - this.dist) * Math.min(1, dt * 8);
    } else this.dist = dist;
    camera.position.copy(_p).addScaledVector(_f, -this.dist);
    const an = a.anim, pace = a.mode === 'ground' && a.alive && !this.scoped ? an.move * (1 - an.air) * (a.intent.aim ? 0.35 : 1) : 0;
    camera.position.y += Math.cos(an.phase * 2) * 0.012 * pace * (0.4 + an.run) - an.land * 0.05 * (a.mode === 'ground' ? 1 : 0);
    if (dist > 1.5 && a.mode === 'ground') camera.position.y += clamp(1 - this.dist / dist, 0, 1) * 0.55;
    const linha = game.world.agua(camera.position.x, camera.position.z); // a câmera não mergulha
    if (linha != null && camera.position.y < linha + 0.28 && camera.position.y > linha - 3) camera.position.y = linha + 0.28;
    if (this.shake > 0.001) {
      camera.position.x += (Math.random() - 0.5) * this.shake;
      camera.position.y += (Math.random() - 0.5) * this.shake;
      camera.position.z += (Math.random() - 0.5) * this.shake;
    }
    _t.copy(camera.position).add(_f);
    camera.lookAt(_t);
    const side = a.vel.x * rx + a.vel.z * rz;
    this.roll += ((a.mode === 'ground' ? side * 0.0032 : a.mode === 'fly' ? side * 0.007 : 0) - this.roll) * Math.min(1, dt * 5);
    camera.rotateZ(-this.roll + Math.sin(an.phase) * 0.0022 * pace * an.run);
    this.setFov(camera, fov, dt);

    // ponto de mira: o que está no centro da tela
    if (a.alive && (a.mode === 'ground' || a.mode === 'fly' || a.carona) && !game.over) {
      _o.copy(camera.position).addScaledVector(_f, this.dist + 0.4);
      const snap = game.input.touch ? this.assist(dt, _o, _f) : null;
      if (snap) a.aimPoint.set(snap.pos.x, snap.pos.y + (snap.meio || 1.05), snap.pos.z);
      else {
        let t = rayWorld(game.world, _o, _f, 400).t;
        for (const o of game.alvos) {
          if (o.team === a.team || !o.alive || (o.mode !== 'ground' && o.mode !== 'drive' && !o.corda)) continue;
          const r = rayActor(_o, _f, o, t);
          if (r) t = r.t;
        }
        a.aimPoint.copy(_o).addScaledVector(_f, Math.max(1.5, t));
        this.onEnemy = false;
        for (const o of game.alvos) if (o.team !== a.team && o.alive && (o.mode === 'ground' || o.mode === 'drive' || o.corda) && rayActor(_o, _f, o, t + 0.5)) this.onEnemy = true;
      }
      if (snap) this.onEnemy = true;
    }
    // o próprio boneco some quando a câmera entra nele
    a.char.group.visible = a.mode !== 'plane' && !this.scoped && this.dist > 0.75 && !(a.mode === 'dead' && a.deadTime > 2.8);
  }

  // enquadramento de cena: posição e alvo no espaço do personagem; troca de plano é corte seco
  shot(camera, dt, at, yaw, sh, u, key, portrait, mirror = 1) {
    const c = Math.cos(yaw), s = Math.sin(yaw), e = u * u * (3 - 2 * u);
    const local = (out, p, q) => {
      const x = (p[0] + (q[0] - p[0]) * e) * mirror, y = p[1] + (q[1] - p[1]) * e, z = p[2] + (q[2] - p[2]) * e;
      return out.set(at.x + c * x + s * z, at.y + y, at.z - s * x + c * z);
    };
    local(_t, sh.look, sh.look2 || sh.look);
    local(_p, sh.pos, sh.pos2 || sh.pos);
    _d.subVectors(_p, _t);
    const want = _d.length();
    _d.divideScalar(want);
    const free = rayWorld(this.game.world, _t, _d, want + 0.3).t;
    _p.copy(_t).addScaledVector(_d, Math.max(Math.min(want, 0.9), Math.min(want, free - 0.2)));
    if (this.shotKey !== key) { this.shotKey = key; camera.position.copy(_p); camera.fov = sh.fov * (portrait ? 1.35 : 1); camera.updateProjectionMatrix(); }
    else camera.position.lerp(_p, Math.min(1, dt * 14));
    if (this.shake > 0.001) for (const k of ['x', 'y', 'z']) camera.position[k] += (Math.random() - 0.5) * this.shake;
    camera.lookAt(_t);
    this.setFov(camera, sh.fov * (portrait ? 1.35 : 1), dt);
  }

  setFov(camera, fov, dt) {
    const f = camera.fov + (fov - camera.fov) * Math.min(1, dt * 12);
    if (Math.abs(f - camera.fov) > 0.01) { camera.fov = f; camera.updateProjectionMatrix(); }
  }
}

export function spreadFor(a) {
  const w = a.weapon;
  if (!w) return 0.012;
  const def = WEAPONS[w.type];
  let s = a.intent.aim ? def.aimSpread : def.spread;
  const sp = Math.hypot(a.vel.x, a.vel.z);
  if (sp > 1) s *= 1 + Math.min(1, sp / 6) * (def.scope ? 2.5 : 0.6);
  if (!a.onGround) s *= 1.8;
  if (a.crouching) s *= 0.7;
  return s;
}
