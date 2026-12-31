// Liga a partida à rede: manda o que é deste aparelho e mostra, sem tranco, o que vem dos outros.
// Cada pessoa manda no próprio personagem; os bots são de um aparelho só (o "dono"), escolhido pelo servidor.
import { HELI } from './heli.js';
import * as THREE from 'three';
import { WEAPONS, ITEMS, AMMO, BRANCAS, RARITY } from './config.js';
import { golpeia } from './brancas.js';
import { ghostShot } from './actor.js';
import { mergulho } from './agua.js';
import { sobeDeLonge } from './escala.js';
import { COMIDAS } from './comer.js';

export const TYPES = Object.keys(WEAPONS);
const WEAPONS_NOME = new Set(Object.values(WEAPONS).map((w) => w.name));
const MODES = ['ground', 'plane', 'skydive', 'parachute', 'drive', 'fly', 'heli', 'launch'];
const EMOTES = [null, 'passinho', 'samba', 'dab', 'vitoria', 'aceno', 'pose', 'robo', 'frevo', 'onda', 'giro', 'polichinelo', 'jamal'];
export const TAM = 19;
const TICK = 1 / 15;
const ANTES = 200; // o relógio da partida é negativo na ilha de espera: soma para caber no pacote
const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _o = {};
const r1 = (x) => Math.round(x * 10) / 10;

// um personagem em 19 bytes: vai pela rede e também para a gravação da partida
export function empacota(d, o, a) {
  const w = a.weapon, it = a.intent;
  d.setUint8(o, a.id);
  d.setInt16(o + 1, clamp(Math.round(a.pos.x * 100), -32767, 32767), true);
  d.setInt16(o + 3, clamp(Math.round(a.pos.y * 100), -32767, 32767), true);
  d.setInt16(o + 5, clamp(Math.round(a.pos.z * 100), -32767, 32767), true);
  d.setUint16(o + 7, Math.round((((a.yaw % TAU) + TAU) % TAU) / TAU * 65535), true);
  d.setInt8(o + 9, clamp(Math.round(a.pitch * 80), -127, 127));
  d.setInt8(o + 10, clamp(Math.round(a.vel.x * 2.5), -127, 127));
  d.setInt8(o + 11, clamp(Math.round(a.vel.z * 2.5), -127, 127));
  d.setUint8(o + 12, Math.max(0, MODES.indexOf(a.mode)) | (a.crouching ? 8 : 0) | (it.aim ? 16 : 0) | (a.onGround ? 32 : 0) | (it.sprint ? 64 : 0) | (a.down ? 128 : 0));
  const tw = w ? TYPES.indexOf(w.type) : -1; // as brancas vêm depois das cinco de fogo: um bit no byte da dança diz qual é o grupo
  d.setUint8(o + 13, (w ? (tw % 5) + 1 | w.rarity << 3 : 0) | (a.reloadT != null ? 32 : 0) | (a.healing ? 64 : 0) | (a.reviving ? 128 : 0));
  d.setUint8(o + 14, clamp(Math.ceil(a.hp), 0, 255));
  d.setUint8(o + 15, clamp(Math.ceil(a.shield), 0, 255));
  d.setUint8(o + 16, (a.piloto && a.heli ? Math.ceil((a.heli.hp / HELI.vida) * 100) : Math.max(0, EMOTES.indexOf(a.emote))) | (tw > 4 ? 128 : 0)); // pilotando: vida da lataria no lugar da dança
  d.setUint16(o + 17, (a.mode === 'heli' && a.heli ? (a.heli.dono.id + 1) | (a.hseat << 12) : a.vehicle ? (a.vehicle.id + 1) | (a.seat << 12) : 0) | (a.nada ? 0x4000 : 0) | (a.sobe || (a.mode === 'heli' && (a.corda || (a.piloto && a.heli?.corda))) ? 0x8000 : 0), true); // veículo, banco, nadando, escalando
}
export function abrePacote(d, o, t) {
  const f = d.getUint8(o + 12), e = d.getUint8(o + 16), w = d.getUint8(o + 13) | (e & 128 ? 256 : 0), vb = d.getUint16(o + 17, true);
  return {
    t, x: d.getInt16(o + 1, true) / 100, y: d.getInt16(o + 3, true) / 100, z: d.getInt16(o + 5, true) / 100,
    yaw: d.getUint16(o + 7, true) / 65535 * TAU, pitch: d.getInt8(o + 9) / 80, vx: d.getInt8(o + 10) / 2.5, vz: d.getInt8(o + 11) / 2.5,
    f, w, mode: MODES[f & 7], hp: d.getUint8(o + 14), sh: d.getUint8(o + 15), em: e & 127, v: (vb & 4095) - 1, lug: (vb >> 12) & 3, nada: !!(vb & 0x4000), sobe: !!(vb & 0x8000) && MODES[f & 7] !== 'heli', fio: !!(vb & 0x8000) && MODES[f & 7] === 'heli',
  };
}
// guarda um estado já aberto (c) com o lugar de m
export function fechaPacote(d, o, i, m, c) {
  const pos = (k, v) => d.setInt16(o + k, clamp(Math.round(v * 100), -32767, 32767), true), curto = (k, v) => d.setInt8(o + k, clamp(Math.round(v), -127, 127));
  d.setUint8(o, i); pos(1, m.x); pos(3, m.y); pos(5, m.z);
  d.setUint16(o + 7, Math.round((((m.yaw % TAU) + TAU) % TAU) / TAU * 65535), true);
  curto(9, m.pitch * 80); curto(10, m.vx * 2.5); curto(11, m.vz * 2.5);
  d.setUint8(o + 12, c.f); d.setUint8(o + 13, c.w & 255); d.setUint8(o + 14, c.hp); d.setUint8(o + 15, c.sh); d.setUint8(o + 16, c.em | (c.w & 256 ? 128 : 0)); d.setUint16(o + 17, (c.v + 1) | (c.lug << 12) | (c.nada ? 0x4000 : 0) | (c.sobe || c.fio ? 0x8000 : 0), true);
}
// entre dois momentos p e q: curva suave que respeita a velocidade nas pontas
export function meio(p, q, rt, out) {
  let x, y, z, yaw = p.yaw, pitch = p.pitch, vx = p.vx, vz = p.vz, vy = 0;
  if (q && rt >= p.t) {
    const D = q.t - p.t, u = clamp((rt - p.t) / D, 0, 1), far = Math.hypot(q.x - p.x, q.z - p.z) > 6 + D * 55;
    if (far) { x = q.x; y = q.y; z = q.z; } else {
      const u2 = u * u, u3 = u2 * u, h1 = 2 * u3 - 3 * u2 + 1, h2 = u3 - 2 * u2 + u, h3 = 3 * u2 - 2 * u3, h4 = u3 - u2;
      x = h1 * p.x + h2 * D * p.vx + h3 * q.x + h4 * D * q.vx;
      z = h1 * p.z + h2 * D * p.vz + h3 * q.z + h4 * D * q.vz;
      y = p.y + (q.y - p.y) * u;
    }
    yaw = p.yaw + Math.atan2(Math.sin(q.yaw - p.yaw), Math.cos(q.yaw - p.yaw)) * u;
    pitch = p.pitch + (q.pitch - p.pitch) * u;
    vx += (q.vx - p.vx) * u; vz += (q.vz - p.vz) * u; vy = (q.y - p.y) / D;
  } else {
    const e = clamp(rt - p.t, 0, 0.25);
    x = p.x + p.vx * e; y = p.y; z = p.z + p.vz * e;
    if (rt - p.t > 0.4) vx = vz = 0;
  }
  return Object.assign(out, { x, y, z, vx, vy, vz, yaw, pitch });
}

export class Sync {
  constructor(game, link) {
    this.game = game;
    this.link = link;
    this.out = [];
    this.clock = 0;
    this.acc = 0;
    this.n = 0;
    link.onState = (u8) => this.readState(u8);
    link.onEvents = (list) => { for (const ev of list) try { this.apply(ev); } catch (e) { console.warn('evento', ev?.[0], e); } };
    link.onOwners = (o) => this.setOwners(o);
    link.onAviso = (t, c) => game.hud.toast(t, c);
    link.onFim = (p) => game.x4?.acaba(p[0], p[1], true);
    link.onPlacar = (p) => { if (game.x4 && !game.x4.fim) game.x4.placar = p; };
    this.setOwners(link.owners);
    link.pega();
  }

  now() { return this.link.now(); }
  send(...ev) { this.out.push(ev); }
  close() { this.link.onOwners = this.link.onState = this.link.onEvents = null; this.link.close(); }

  // ---------- quem manda em quem ----------
  setOwners(owners) {
    for (const a of this.game.actors) {
      const mine = owners[a.id] === this.game.player.id;
      if (a.remote && mine) this.adopt(a);
      a.remote = !mine;
      a.sync = null;
    }
  }
  // este aparelho passou a cuidar deste personagem (o dono saiu ou caiu da rede)
  adopt(a) {
    const g = this.game;
    if (a === g.player || !a.alive) return;
    if (a.human) { a.human = false; g.hud.toast(a.name + ' caiu da rede: um bot assumiu', '#ffd1d1'); }
    const brain = g.brains.get(a) || g.giveBrain(a);
    brain.path = brain.goal = brain.target = null;
    brain.state = 'idle';
    if (a.mode === 'plane') brain.jumpAt = 0;
    if (a.vehicle) { a.remote = false; g.vehicles.exit(a); }
    a.healing = a.reloadT = a.emote = null;
    a.onGround = false;
    const w = a.weapon;
    if (w) { w.mag ||= WEAPONS[w.type].mag; if (WEAPONS[w.type].ammo) a.ammo[WEAPONS[w.type].ammo] += WEAPONS[w.type].mag * 3; }
    a.items.coxinha = Math.max(a.items.coxinha, 1);
  }

  // ---------- envio ----------
  // tem gente de outro aparelho perto o bastante para ver?
  watched(a, r = 120) {
    return this.game.actors.some((o) => o.human && o.remote && (Math.abs(o.pos.x - a.pos.x) < r && Math.abs(o.pos.z - a.pos.z) < r));
  }
  shot(a) {
    if (!a.isPlayer && !this.watched(a)) return;
    this.send('s', a.id, TYPES.indexOf(a.weapon.type), r1(a.aimPoint.x), r1(a.aimPoint.y), r1(a.aimPoint.z));
  }
  hit(victim, from, amount, info) {
    victim.anim.hurt();
    victim.lastHurt = this.game.time;
    from.damageDealt += amount;
    this.send('d', victim.id, from.id, r1(amount), (info.head ? 1 : 0) | (info.direct ? 2 : 0) | (info.force ? 4 : 0) | (info.mata ? 8 : 0), info.weapon || 0, info.slow || 0, info.empurra || 0);
  }

  flush(dt) {
    this.acc += dt;
    if (this.acc < TICK) return;
    this.acc = Math.min(this.acc - TICK, TICK);
    this.n++;
    if (this.out.length) { this.link.sendEvents(this.out); this.out = []; }
    if (!this.link.others) return; // sozinho com bots: não gasta internet
    const list = [];
    for (const a of this.game.actors) {
      if (a.remote || !a.alive) continue;
      if (a.isPlayer || this.n % (this.watched(a, 90) ? 2 : 5) === a.id % (this.watched(a, 90) ? 2 : 5)) list.push(a);
    }
    if (!list.length) { if (this.n % 15 === 0) this.link.vivo?.(); return; } // caído, mas ainda aqui
    const b = new Uint8Array(5 + list.length * TAM), d = new DataView(b.buffer);
    b[0] = 1;
    d.setUint32(1, Math.max(0, Math.round((this.now() + ANTES) * 1000)), true);
    list.forEach((a, i) => this.pack(d, 5 + i * TAM, a));
    this.link.sendState(b);
  }

  pack(d, o, a) { empacota(d, o, a); }

  // ---------- chegada ----------
  readState(u8) {
    if (u8.length < 5 + TAM || u8[0] !== 1) return;
    const d = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), t = d.getUint32(1, true) / 1000 - ANTES, late = this.now() - t;
    if (this.game.largada?.ativa && Math.abs(late) > 4) return; // o relógio acabou de ser adiantado: pacote da hora antiga
    for (let o = 5; o + TAM <= u8.length; o += TAM) {
      const a = this.game.actors[d.getUint8(o)];
      if (!a || !a.remote || !a.alive) continue;
      const p = abrePacote(d, o, t);
      const s = (a.sync ||= { buf: [], lag: late, gap: 0.1, delay: late + 0.14, fresh: true }), last = s.buf[s.buf.length - 1];
      if (last && t <= last.t) continue;
      if (last) s.gap += (Math.min(0.5, t - last.t) - s.gap) * 0.12;
      s.lag += (late - s.lag) * (late > s.lag ? 0.3 : 0.03); // atrasou, espera mais já; melhorou, volta aos poucos
      s.buf.push(p);
      if (s.buf.length > 24) s.buf.shift();
      // vida é informação: vale na hora
      if (p.hp + p.sh < a.hp + a.shield - 0.5 && !a.down) { if (this.game.time - a.lastHurt > 0.25) a.anim.hurt(); a.lastHurt = this.game.time; }
      a.hp = p.hp;
      a.shield = p.sh;
    }
  }

  // anda o relógio da partida e coloca cada personagem de fora no lugar certo
  tick(dt) {
    const now = this.now(), ct = Math.max(0, now - this.clock);
    this.clock += ct;
    for (const a of this.game.actors) if (a.remote && a.alive && a.sync) this.follow(a, a.sync, now, dt);
    return ct;
  }

  follow(a, s, now, dt) {
    const want = s.lag + Math.min(0.6, s.gap * 1.15) + 0.02; // relógios podem ter uma diferença fixa: o atraso medido já inclui
    s.delay += clamp(want - s.delay, -dt * 0.12, dt * 0.3);
    const rt = now - s.delay, b = s.buf;
    while (b.length > 2 && b[1].t <= rt) b.shift();
    this.coloca(a, b[0], b[1], rt, now, dt);
  }
  // põe o personagem no lugar e na pose daquele instante
  coloca(a, p, q, rt, now, dt) {
    const { x, y, z, vx, vy, vz, yaw, pitch } = meio(p, q, rt, _o);
    const c = q && rt >= q.t ? q : p;
    // já avisou que desceu do veículo: pacote velho não coloca de volta
    // e o contrário: já avisou que entrou, e este pacote ainda é de quando estava a pé
    if (a.vehicle && c.mode !== 'drive' && c.t <= a.vehicle.desde[a.seat] + 0.03) return;
    if (!a.cineHold) this.setMode(a, c.mode === 'drive' && c.t <= (a.outT ?? -1) ? 'ground' : c.mode, c.v, now, c.lug, c.fio);
    if (!a.cineHold && a.mode !== 'plane') {
      a.pos.set(x, y, z);
      a.vel.set(vx, vy, vz);
      a.yaw = yaw;
      a.pitch = pitch;
    }
    this.agua(a, c);
    const it = a.intent, down = !!(c.f & 128);
    a.crouching = !!(c.f & 8); it.aim = !!(c.f & 16); a.onGround = !!(c.f & 32); it.sprint = !!(c.f & 64);
    if (a.down !== down && now - (a.downAt ?? -9) > 1.2) a.setDown(down); // o aviso de queda chega antes da posição
    this.hold(a, c.w, dt);
    if (c.mode === 'heli' && c.v === a.id && a.heli) a.heli.hp = Math.min(a.heli.hp, (c.em / 100) * HELI.vida);
    const em = c.mode === 'heli' ? null : EMOTES[c.em] || null;
    if (a.emote !== em && !a.cineHold && !this.game.places.has(a.team)) { a.emote = em; a.emoteTime = 0; }
  }

  // entrou na água, saiu, começou ou terminou de escalar
  agua(a, c) {
    if (a.nada !== c.nada) { a.nada = c.nada; if (c.nada && a.game.effects) mergulho(a, a.game.world.agua(a.pos.x, a.pos.z) ?? a.pos.y + 1, 0.9); }
    if (!!a.sobe !== c.sobe) { if (c.sobe) sobeDeLonge(a); else a.sobe = null; }
  }
  hold(a, w, dt) {
    const k = w & 7, r = (w >> 3) & 3;
    if (k) {
      const type = TYPES[k - 1 + (w & 256 ? 5 : 0)], cur = a.slots[0];
      if (!cur || a.cur !== 0 || cur.type !== type || cur.rarity !== r) { a.slots[0] = { type, rarity: r, mag: WEAPONS[type].mag }; a.cur = 0; a.refreshMesh(); a.anim.draw(); }
    } else if (a.cur >= 0) { a.cur = -1; a.refreshMesh(); }
    if (w & 32 && a.weapon) a.reloadT = Math.min(a.def.reload, (a.reloadT ?? 0) + dt); else a.reloadT = null;
    a.healing = w & 64 ? a.healing || { kind: a.vaiComer?.[0] || 'coxinha', t: 0, dur: a.vaiComer?.[1] || 1.5 } : null;
    if (w & 128) { const who = this.game.mates(a).filter((m) => m.alive && m.down).sort((m, n) => m.pos.distanceToSquared(a.pos) - n.pos.distanceToSquared(a.pos))[0]; if (who) { a.reviving ||= { who, t: 0 }; a.reviving.t += dt; } } else a.reviving = null;
  }

  setMode(a, m, vid, now, lug = 0, fio = false) {
    const g = this.game;
    if (m === 'drive') {
      const v = g.vehicles.byId.get(vid);
      // o aviso de entrada ou de troca de banco pode ter chegado antes deste pacote
      if (v && (a.vehicle !== v || (a.seat !== lug && !a.entra && now - v.desde[a.seat] > 1.2))) { const o = v.seats[lug]; if (!o || o.remote) { if (o && o !== a) g.vehicles.exit(o, true); g.vehicles.enter(a, v, true, now, lug, true); } }
    } else if (a.vehicle) g.vehicles.exit(a, true);
    if (m === 'heli') g.helis.deLonge(a, vid, lug, fio); else if (a.heli && a.mode === 'heli') g.helis.solta(a);
    const old = a.mode;
    if (old === m) return;
    if (old === 'parachute') g.deploy.pack(a);
    if (m === 'parachute') g.deploy.chute(a);
    if (old === 'launch') a.pose = null;
    if (m === 'launch') g.vehicles.superman(a);
    a.mode = m;
    if (m === 'ground' && (old === 'parachute' || old === 'launch' || old === 'skydive') && g.camDist(a.pos) < 60) g.effects.dust(a.pos, 10);
  }

  apply(ev) {
    const g = this.game, A = g.actors, a = A[ev[1]], [k] = ev;
    g.x1?.emDia();
    if (g.rec && k !== 'd' && k !== 'r' && k !== 'B' && k !== 'f') g.rec.push(ev);
    if (k === 's') { if (a?.remote && a.alive) ghostShot(g, a, TYPES[ev[2]], _v.set(ev[3], ev[4], ev[5]).clone()); }
    else if (k === 'j') { if (a?.remote && BRANCAS[ev[2] - 1]) golpeia(a, BRANCAS[ev[2] - 1], ev[3] | 0); else if (a?.remote) { a.anim.punch(); g.audio.swing(a.pos, false); } }
    else if (k === 'd') {
      const from = A[ev[2]];
      if (!a || a.remote || !from || !a.alive || !(ev[3] > 0)) return;
      const head = !!(ev[4] & 1), dmg = Math.min(200, ev[3]);
      a.damage(dmg, from, { net: true, head, direct: !!(ev[4] & 2), force: !!(ev[4] & 4), mata: !!(ev[4] & 8), weapon: ev[5] || undefined, slow: Math.min(3, ev[6] || 0), empurra: Math.min(10, ev[7] || 0) });
      g.onHit(from, a, { dmg, head, point: _v.set(a.pos.x, a.pos.y + 1.2, a.pos.z) });
      if (ev[6] && a.isPlayer && !WEAPONS_NOME.has(ev[5])) g.hud.toast('CHINELADA! Você ficou lento', '#ffb3cb');
    } else if (k === 'k') {
      if (!a?.alive) return;
      const killer = A[ev[2]] || null;
      if (a.vehicle) g.vehicles.exit(a, true);
      g.deploy.pack(a);
      a.die(killer, { far: true, weapon: ev[3] || undefined, head: !!ev[4], drops: Array.isArray(ev[5]) ? ev[5] : [] });
    } else if (k === 'q') { if (a?.remote && a.alive) { a.downAt = this.now(); a.setDown(true); a.downBy = A[ev[2]] || null; a.hp = 100; g.onDown(a, a.downBy, { weapon: ev[3] }); } }
    else if (k === 'u') { if (a?.remote && a.alive) { a.downAt = this.now(); a.setDown(false); g.effects.sparkle(a.pos, '#62f08a'); g.onRevive(a); } }
    else if (k === 'r') { if (a && !a.remote) a.getUp(); }
    else if (k === 'o') { const c = g.loot.chests[ev[1]]; if (c) g.loot.openChest(c, true); }
    else if (k === 't') g.loot.taken(ev[2], ev[3]);
    else if (k === 'i') { 
      const kind = ev[10] || 'weapon';
      if (!g.loot.byId.has(ev[1]) && (kind === 'weapon' ? WEAPONS : kind === 'item' ? ITEMS : AMMO)[ev[2]]) g.loot.add(kind, ev[2], ev[5], ev[6], ev[7], { id: ev[1], rarity: ev[3] & 3, mag: ev[4], ...(ev[11] ? { queda: Math.min(40, ev[11]) } : { toss: [ev[8], ev[9], 3] }), ...(ev[12] > 0 ? { amount: Math.min(240, ev[12] | 0) } : {}) });
      const de = A[ev[13]]; if (de && de !== g.player && de.team === g.player.team && g.player.alive) { g.hud.toast(`${de.name} soltou ${kind === 'weapon' ? WEAPONS[ev[2]]?.name + ' ' + RARITY[ev[3] & 3].name.toLowerCase() : kind === 'item' ? ITEMS[ev[2]]?.name : AMMO[ev[2]]?.name.toLowerCase()} para o time`, '#8ff0ff'); g.audio.pickup(); }
    } else if (k === 'm') g.ev.cai(ev[1], ev[2]);
    else if (k === 'F') { const F = g.finaliza; if (!a?.remote) return; if (ev[2] < 0) { if (a.fin) F.larga(a.fin, true); } else if (A[ev[2]]?.down) F.comeca(a, A[ev[2]], true, Number(ev[3]) || 0); }
    else if (k === 'S') { const c = g.caixas.l[ev[2]]; if (c && a) { if (ev[3] < 0) g.caixas.desliga(c, a, true); else g.caixas.liga(a, c, ev[3], true); } }
    else if (k === 'g') { if (a?.remote && A[ev[2]]) g.volta.pega(a, A[ev[2]], true); }
    else if (k === 'v') { const m = A[ev[2]]; if (!m) return; if (g.x4) { if (m.remote) g.x4.renasce(m, ev[3], ev[4]); } else g.volta.renasce(m, ev[3], ev[4], a); }
    else if (k === 'Y') g.chefe.chega(ev[1], ev[2]);
    else if (k === 'A') g.chefe.ataque(ev[1], ev[2], ev[3], ev[4], ev[5]);
    else if (k === 'b') g.chefe.chegou(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6]);
    else if (k === 'B') { if (g.chefe.dono && a) g.chefe.perde(clamp(Number(ev[2]) || 0, 0, 260), a); }
    else if (k === 'Z') g.chefe.cai(a || null);
    else if (k === 'E') g.x4?.acaba(ev[1], ev[2], true);
    else if (k === 'H') { const c = COMIDAS[ev[2]]; if (a?.remote && c) { a.vaiComer = [c, clamp((Number(ev[3]) || 15) / 10, 0.5, 8)]; if (a.healing && a.healing.t < 0.5) Object.assign(a.healing, { kind: c, dur: a.vaiComer[1] }); } }
    else if (k === 'W') g.largada?.pronto(ev[1]);
    else if (k === 'R') g.x1?.marca(ev[1], ev[2], ev[3], ev[4]);
    else if (k === 'f') { if (a?.remote) g.falas.chega(a, ev[2], ev[3], ev[4], ev[5]); }
    else if (k === 'w') { if (a?.remote) g.powers.buildWall(a, ev[2], ev[3], ev[4], ev[5], ev[6]); }
    else if (k === 'h') { const w = g.powers.walls.find((x) => x.id === ev[1]); if (w) g.powers.hitWall(w, ev[2], true); }
    else if (k === 'p') { if (a?.remote) g.powers.replay(a, ev[2]); }
    else if (k === 'n') { if (a?.remote && a.alive) g.powers.number(a, ev[2], _v.set(ev[3], ev[4], ev[5]), new THREE.Vector3(ev[6], ev[7], ev[8])); }
    else if (k === 'G') { if (a?.remote && ev[2] > 0) g.hud.feed(a.name, `+${Math.min(9999, ev[2] | 0)} R.P.`, 'abriu um baú roxo:', false); }
    else if (k === 'V') g.helis.tiro(ev[1], ev[2], Number(ev[3]) || 0);
    else if (k === 'D') g.helis.derrubado(ev[1], ev[2]);
    else if (k === 'X') { if (a?.remote) { if (ev[2]) g.powers.calaCanto(a, true); else g.powers.soltaCanto(a, true); } }
    else if (k === 'c') { if (a?.remote) g.powers.beginCine(a, A[ev[2]] || null); }
    else if (k === 'e') { const v = g.vehicles.byId.get(ev[2]); if (a?.remote && a.alive && v) { if (ev[4] === 9) { if (a.vehicle === v) g.vehicles.levanta(a); } else g.vehicles.enter(a, v, true, ev[3], ev[4] || 0); } }
    else if (k === 'x') { if (a?.remote) { a.outT = ev[7] ?? this.now(); if (a.vehicle) g.vehicles.exit(a, true); } if (!ev[8]) g.vehicles.leave(ev[2], ev[3], ev[4], ev[5], ev[6]); }
    else if (k === 'l') { const v = g.vehicles.byId.get(ev[2]); if (a?.remote && v) { a.outT = ev[3] ?? this.now(); g.vehicles.exit(a, true); g.vehicles.boom(v, false); } }
    else if (k === 'a') { if (a?.remote) g.packs.find((x) => x.a === a)?.rescue(); }
  }
}
