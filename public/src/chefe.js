// Chefão da ilha: o Capivarão. Um aparelho (o que cuida dos bots) pensa por ele; todos mostram os mesmos ataques.
// Para tiros e habilidades ele se comporta como um personagem: tem pos, alive, damage() e raio().
import * as THREE from 'three';
import { capivarao, ALTO } from './capivara.js';
import { WEAPONS, AMMO, RARITY } from './config.js';

const $ = (id) => document.getElementById(id);
const clamp = THREE.MathUtils.clamp, PI = Math.PI;
const rnd = (a, b) => a + Math.random() * (b - a);
const giro = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const _p = new THREE.Vector3(), _q = new THREE.Vector3();
const E = 1.45; // tamanho
export const VIDA = 2600;
const ATOS = ['ocioso', 'chega', 'pisao', 'investida', 'melancia', 'salto', 'tonto', 'brabo'];
const DUR = { chega: 2.6, pisao: 1.55, investida: 3.2, melancia: 2.3, salto: 1.9, tonto: 2.8, brabo: 1.7 };
const QUEDA = 1.5, BATE = 0.78, CORRE = 1.0, VEL = 17, ONDA = 12, VOO = 0.95, PULA = 0.45, PULO = 1.25;
// onde o tiro acerta: x não muda, [altura, frente, raio, cabeça]
const BOLAS = [[1.5, -1.15, 1.12, 0], [1.55, -0.1, 1.2, 0], [1.75, 0.85, 1.02, 0], [2.2, 1.65, 0.84, 1], [2.02, 2.5, 0.68, 1]];

export class Chefe {
  constructor(game) {
    this.game = game;
    Object.assign(this, { id: -7, name: 'Capivarão', team: -1, mode: 'ground', human: true, shield: 0, onGround: true, crouching: false, down: false, locked: false, invisT: 0, lastShot: -10, skin: 'capivarao', meio: 2.2 });
    this.alive = false;
    this.nasceu = 0;
    this.hp = VIDA;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = 0; this.act = 'ocioso'; this.at = 0;
    this.raiva = new Map();
    this.ondas = []; this.melancias = []; this.soltos = []; this.rede = null;
    this.cd = 1; this.passo = 0; this.dor = 0; this.redeT = 0; this.bati = new Set();
    this.root = new THREE.Group();
    game.root.add(this.root);
    this.barra();
  }
  get dono() { return this.game.ev.dono; }

  // ---------- chegada ----------
  // chão aberto e plano para um bicho desse tamanho
  lugar(cx, cz, r, folga = 4.4) {
    const w = this.game.world, T = w.terrain;
    for (let i = 0; i < 260; i++) {
      const a = Math.random() * PI * 2, d = Math.sqrt(Math.random()) * r * (i > 160 ? 1.6 : 1), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, y = T.heightAt(x, z);
      if (y < 0.8 || Math.hypot(x, z) > 250) continue;
      let ok = true;
      for (let k = 0; k < 14 && ok; k++) { const e = k / 14 * PI * 2, s = k % 2 ? folga : folga * 0.55, px = x + Math.cos(e) * s, pz = z + Math.sin(e) * s; ok = w.nav.walkable(px, pz) && Math.abs(T.heightAt(px, pz) - y) < 1.1; }
      if (ok && w.colliders.query(x - 2, z - 2, x + 2, z + 2).every((b) => b.y1 < y + 0.5 || b.y0 > y + 7)) return { x, z };
    }
    return null;
  }
  // o dono da ilha escolhe onde; vale também quando o ADM chama
  chama(perto) {
    const g = this.game, z = g.zone;
    if (this.alive || g.x4 || g.over) return false;
    const q = perto ? this.lugar(perto.x, perto.z, 34) : this.lugar(z.nx, z.nz, Math.min(70, z.nr * 0.75));
    if (!q) return false;
    g.manda('Y', +q.x.toFixed(1), +q.z.toFixed(1));
    this.chega(q.x, q.z);
    return true;
  }
  chega(x, z) {
    const g = this.game;
    if (this.alive) return;
    this.nasceu++;
    this.morreu = false; this.alive = true; this.hp = VIDA; this.furia = false;
    if (!this.m) { this.m = capivarao(); this.m.scale.setScalar(E); this.root.add(this.m); }
    const U = this.m.userData;
    U.oculos.visible = true; U.bravo.visible = false; U.olho.color.set('#1a0f0a');
    this.m.visible = true; this.m.rotation.set(0, 0, 0);
    this.pos.set(x, g.world.terrain.heightAt(x, z), z); this.vel.set(0, 0, 0);
    this.casa = { x, z };
    this.yaw = Math.random() * 6.28;
    this.raiva.clear(); this.rede = null; this.path = null; this.preso = 0; this.cd = 1.4;
    this.faz('chega');
    this.aro(x, z, 6.5, QUEDA + 0.15);
    g.alvos = [...g.actors, this];
    g.hud.banner('O CAPIVARÃO CHEGOU!', 'Quem derrotar o chefão ganha uma arma lendária', '#ffb224', 4);
    g.audio.horn();
    this.desde = g.time;
  }
  faz(act, d = {}) { this.act = act; this.at = 0; this.atk = d; this.feitoJa = 0; this.bati.clear(); if (this.faixa) this.faixa.visible = false; }

  // ---------- ataques: começam igual em todos os aparelhos ----------
  ataca(act, x = 0, z = 0, yaw = this.yaw, extra = 0) {
    if (!this.alive) return;
    this.game.manda('A', act, +x.toFixed(1), +z.toFixed(1), +yaw.toFixed(3), extra);
    this.ataque(act, x, z, yaw, extra);
  }
  ataque(act, x, z, yaw, extra) {
    if (!this.alive || !DUR[act]) return;
    this.faz(act, { x, z, yaw, extra, de: this.pos.clone() });
    if (act !== 'tonto' && act !== 'brabo') this.yaw = yaw;
    if (act === 'investida') this.pinta(yaw);
    if (act === 'salto') this.aro(x, z, 6, PULA + PULO);
    if (act === 'brabo') this.enfurece();
    if (act !== 'tonto') this.ronco(act === 'brabo' ? 1.5 : 0.8);
  }
  enfurece() {
    if (this.furia) return;
    this.furia = true;
    const U = this.m.userData, o = U.oculos;
    U.bravo.visible = true; U.olho.color.set('#ff2a1a');
    // os óculos voam da cara
    o.updateWorldMatrix(true, false);
    const c = o.clone(); c.applyMatrix4(o.matrixWorld); o.visible = false;
    this.root.add(c);
    this.soltos.push({ m: c, vx: Math.sin(this.yaw) * 4 + rnd(-2, 2), vy: 7, vz: Math.cos(this.yaw) * 4 + rnd(-2, 2), t: 0 });
    if (this.perto(60)) this.game.hud.banner('O CAPIVARÃO FICOU BRABO!', '', '#ff5a36', 2);
  }

  // ---------- dano ----------
  raio(o, d, max) {
    if (!this.alive || (this.act === 'chega' && this.at < QUEDA)) return null;
    let best = null;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), alto = this.pos.y + this.sobe();
    for (const [y, z, r, head] of BOLAS) {
      const ox = o.x - (this.pos.x + s * z * E), oy = o.y - (alto + y * E), oz = o.z - (this.pos.z + c * z * E), R = r * E;
      const b = ox * d.x + oy * d.y + oz * d.z, q = b * b - (ox * ox + oy * oy + oz * oz - R * R);
      if (q < 0) continue;
      const t = -b - Math.sqrt(q);
      if (t > 0 && t < (best ? best.t : max)) best = { t, head: !!head };
    }
    return best;
  }
  toca(p, r) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), alto = this.pos.y + this.sobe();
    return BOLAS.some(([y, z, q]) => Math.hypot(this.pos.x + s * z * E - p.x, alto + y * E - p.y, this.pos.z + c * z * E - p.z) < q * E + r);
  }
  damage(n, from) {
    if (!this.alive) return 0;
    if (this.act === 'tonto') n *= 1.5;
    if (from && !from.human) n *= 0.55;
    this.dor = 1;
    if (from?.isPlayer) { this.game.feito('chefe', n); this.meu = (this.meu || 0) + n; this.meuT = this.game.time; }
    if (this.dono) this.perde(n, from); else if (from) this.game.manda('B', from.id, +n.toFixed(1));
    return n;
  }
  perde(n, from) {
    if (!this.alive || !(n > 0)) return;
    this.hp -= Math.min(260, n);
    if (from) this.raiva.set(from.id, (this.raiva.get(from.id) || 0) + n);
    if (this.hp > 0) return;
    this.game.manda('Z', from ? from.id : -1, +this.pos.x.toFixed(1), +this.pos.z.toFixed(1));
    this.cai(from);
  }
  cai(quem) {
    const g = this.game;
    if (!this.alive) return;
    const caixa = this.dono;
    this.alive = false; this.morreu = true; this.hp = 0;
    this.faz('morre');
    g.alvos = g.actors;
    if (this.faixa) this.faixa.visible = false;
    for (const m of this.melancias) this.root.remove(m.m);
    this.melancias.length = 0;
    g.hud.feed(quem?.name, 'Capivarão', quem ? 'derrotou o' : 'sumiu', quem === g.player);
    this.ronco(1.7);
    if (caixa) this.solta();
    if (quem && !quem.remote && quem.alive) this.premia(quem);
    else if (quem && this.perto(140)) g.hud.banner('CHEFÃO DERROTADO', `${quem.name} levou uma arma lendária. Ainda tem saque lá!`, '#ffb224', 3.2);
  }
  // quem deu o golpe final ganha uma lendária na mão
  premia(a) {
    const g = this.game, tipo = ['rifle', 'shotgun', 'smg', 'sniper'].find((t) => !a.slots.some((s) => s?.type === t && s.rarity === 3)) || 'rifle', d = WEAPONS[tipo], m = AMMO[d.ammo];
    g.loot.pocket(a, { kind: 'weapon', type: tipo, rarity: 3, mag: d.mag, alive: true }, true);
    a.ammo[d.ammo] = Math.min(m.max, a.ammo[d.ammo] + m.pack * 3);
    if (a !== g.player) return;
    g.feito('derrotou');
    g.hud.banner('VOCÊ DERROTOU O CHEFÃO!', `${d.name} ${RARITY[3].name.toLowerCase()} é sua. Pegue o resto do saque!`.replace('Fuzil lendário é sua', 'Fuzil lendário é seu'), '#ffb224', 4.5);
    g.audio.victory();
    g.effects.confetti(_p.set(a.pos.x, a.pos.y + 1.6, a.pos.z), 90);
  }
  solta() {
    const g = this.game, { x, z } = this.pos, y = g.world.terrain.heightAt(x, z);
    const l = [['weapon', 'rifle', 3], ['weapon', 'shotgun', 3], ['weapon', 'sniper', 3], ['item', 'marmita'], ['item', 'guarana'], ['item', 'choco'], ['item', 'marmita'], ['ammo', 'medium'], ['ammo', 'shell'], ['ammo', 'heavy']];
    l.forEach(([k, t, r = 0], i) => {
      const a = (i / l.length) * PI * 2, v = 2.6 + (i % 3) * 0.9, vx = Math.cos(a) * v, vz = Math.sin(a) * v, mag = k === 'weapon' ? WEAPONS[t].mag : 0;
      const it = g.loot.add(k, t, x, y, z, { rarity: r, mag, toss: [vx, vz, 5.5] });
      g.manda('i', it.id, t, r, mag, +x.toFixed(2), +y.toFixed(2), +z.toFixed(2), +vx.toFixed(2), +vz.toFixed(2), k);
    });
  }

  // machuca quem é deste aparelho
  fere(a, n, frase, ex = 0, ez = 0, sobe = 0) {
    if (a.remote || !a.alive || (a.mode !== 'ground' && a.mode !== 'drive' && a.mode !== 'fly')) return;
    a.damage(n * (a.human ? 1 : 0.8), null, { weapon: frase });
    if (a.isPlayer) { this.game.audio.hurt(); this.game.hud.damageFrom(this.pos); }
    if (a.mode === 'ground' && a.alive && !a.locked && sobe) { a.vel.x += ex; a.vel.z += ez; a.vel.y = sobe; a.onGround = false; }
  }
  impacto(x, z, r, n) {
    const g = this.game, y = g.world.terrain.heightAt(x, z);
    _p.set(x, y + 0.3, z);
    const d = g.camDist(_p);
    if (d < 120) {
      g.effects.burst(_p, 30, ['#c2b596', '#8d7a55', '#e8e1cf', '#6c5434'], { speed: 9, up: 5, size: 0.26, life: 0.9, g: 13 });
      g.audio.impact(_p, false); g.audio.blast(_p, false);
      if (d < 45) g.ctl.shake = Math.min(0.2, g.ctl.shake + 0.2 * (1 - d / 45));
    }
    for (const a of g.actors) { const e = Math.hypot(a.pos.x - x, a.pos.z - z); if (e < r && Math.abs(a.pos.y - y) < 3.5) this.fere(a, n * (1 - (e / r) * 0.4), 'foi pisado pelo Capivarão', ((a.pos.x - x) / (e || 1)) * 6, ((a.pos.z - z) / (e || 1)) * 6, 6); }
    // onda no chão: dá para pular por cima
    const m = this.anel?.pop() || new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { f: { value: 1 } }, vertexShader: 'varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float f;varying float h;void main(){float a=pow(1.-h,1.6);gl_FragColor=vec4(mix(vec3(1.,.45,.1),vec3(1.,.95,.7),a),a*.85*f);\n#include <colorspace_fragment>\n}' }));
    m.position.set(x, y, z); this.root.add(m);
    this.ondas.push({ m, x, y, z, r: 1.5, viu: new Set() });
  }
  cospe(x, z) {
    const g = this.game;
    this.m.updateMatrixWorld(true);
    const de = this.m.userData.queixo.localToWorld(new THREE.Vector3(0, 0.1, 1.0)), y = g.world.colliders.supportY(x, z, 0.3, 60, 0, g.world.terrain.heightAt(x, z));
    const m = melancia(); m.position.copy(de); this.root.add(m);
    this.melancias.push({ m, de, x, y, z, t: 0 });
    this.aro(x, z, 3.2, VOO);
    g.audio.kick(this.pos, false, 1.6); g.audio.splat(this.pos, false);
  }
  estoura(q) {
    const g = this.game;
    _p.set(q.x, q.y + 0.4, q.z);
    if (g.camDist(_p) < 100) { g.effects.burst(_p, 30, ['#ff3d5a', '#ff6b81', '#2e9e4f', '#1b1b1b', '#eafbe0'], { speed: 7, up: 4, size: 0.17, life: 0.8, g: 13 }); g.audio.splat(_p, false); g.audio.impact(_p, false); }
    for (const a of g.actors) { const e = Math.hypot(a.pos.x - q.x, a.pos.z - q.z); if (e < 3.3 && Math.abs(a.pos.y - q.y) < 2.6) this.fere(a, 30 * (1 - (e / 3.3) * 0.5), 'levou uma melancia', 0, 0, 3.5); }
  }
  aro(x, z, r, seg) {
    const y = this.game.world.terrain.heightAt(x, z), m = new THREE.Mesh((this.aroG ||= new THREE.RingGeometry(0.9, 1, 40).rotateX(-PI / 2)), new THREE.MeshBasicMaterial({ color: '#ff2f3d', transparent: true, depthTest: false, depthWrite: false }));
    m.position.set(x, y + 0.15, z); m.scale.setScalar(r); m.renderOrder = 5; this.root.add(m);
    this.soltos.push({ aro: m, r, t: 0, seg });
  }
  // faixa vermelha no caminho da investida
  pinta(yaw) {
    if (!this.faixa) {
      const g = new THREE.PlaneGeometry(1, 1, 1, 14).rotateX(-PI / 2);
      this.faixa = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ff2f3d', transparent: true, opacity: 0.4, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
      this.faixa.renderOrder = 4; this.faixa.frustumCulled = false; this.root.add(this.faixa);
    }
    const p = this.faixa.geometry.attributes.position, s = Math.sin(yaw), c = Math.cos(yaw), T = this.game.world.terrain;
    for (let i = 0; i < p.count; i++) { const l = i % 2 ? 1.9 : -1.9, f = (1 - Math.floor(i / 2) / 14) * VEL * 1.55 + 2.5, x = this.pos.x + s * f + c * l, z = this.pos.z + c * f - s * l; p.setXYZ(i, x, T.heightAt(x, z) + 0.15, z); }
    p.needsUpdate = true; this.faixa.visible = true;
  }
  perto(r) { return this.game.camDist(this.pos) < r; }
  ronco(k) {
    const A = this.game.audio, out = A.fx(this.pos, false, 0.75, 110);
    if (!out) return;
    A.tone(out, { dur: 0.7 * k, f0: 118 / k, f1: 58, type: 'sawtooth', vol: 0.55, attack: 0.05 });
    A.tone(out, { dur: 0.75 * k, f0: 84, f1: 46, type: 'square', vol: 0.32, attack: 0.08 });
    A.burst(out, { dur: 0.6 * k, type: 'bandpass', f0: 420, f1: 170, q: 1.1, vol: 0.9 });
  }

  // ---------- cabeça do chefe (só no aparelho dono da ilha) ----------
  alvo() {
    let best = null, bs = 0;
    for (const a of this.game.actors) {
      if (!a.alive || a.down || a.invisT > 0 || (a.mode !== 'ground' && a.mode !== 'drive' && a.mode !== 'fly')) continue;
      const d = Math.hypot(a.pos.x - this.pos.x, a.pos.z - this.pos.z), r = this.raiva.get(a.id) || 0;
      if (d > (r > 15 ? 75 : 42)) continue;
      const s = 260 / (d + 5) + Math.min(120, r) * 0.35 + (a === this.atual ? 8 : 0);
      if (s > bs) { bs = s; best = a; }
    }
    return (this.atual = best);
  }
  pensa(dt) {
    const g = this.game;
    for (const [k, v] of this.raiva) this.raiva.set(k, v * Math.exp(-dt * 0.12));
    if (DUR[this.act]) return;
    if (!this.furia && this.hp < VIDA * 0.42) return this.ataca('brabo', 0, 0, this.yaw);
    this.cd -= dt * (this.furia ? 1.5 : 1);
    const t = this.alvo();
    let vai = t ? t.pos : null, vel = this.furia ? 5.7 : 4.5;
    const fora = g.zone.outside(this.pos);
    if (!t) { if (fora) vai = { x: g.zone.nx, z: g.zone.nz }; else if (Math.hypot(this.pos.x - this.casa.x, this.pos.z - this.casa.z) > 6) { vai = this.casa; vel = 3; } }
    if (!vai) { this.vel.set(0, 0, 0); return; }
    const dx = vai.x - this.pos.x, dz = vai.z - this.pos.z, d = Math.hypot(dx, dz) || 1, rumo = Math.atan2(dx, dz);
    if (t && this.cd <= 0) {
      const R = Math.random(), mira = Math.abs(giro(rumo - this.yaw));
      this.cd = rnd(1.5, 2.5);
      if (this.preso > 1.2 && d > 7) { const q = this.lugar(t.pos.x, t.pos.z, 8, 3); this.preso = 0; if (q) return this.ataca('salto', q.x, q.z, Math.atan2(q.x - this.pos.x, q.z - this.pos.z)); }
      if (d < 7.5 && R < 0.72) return this.ataca('pisao', 0, 0, rumo);
      if (d < 27 && d > 6 && R < 0.5 && mira < 1.2) { const k = Math.min(1, d / 22) * 0.9; return this.ataca('investida', 0, 0, Math.atan2(dx + t.vel.x * k, dz + t.vel.z * k)); }
      if (d > 14 && d < 40 && R > 0.86) { const q = this.lugar(t.pos.x, t.pos.z, 6, 3); if (q) return this.ataca('salto', q.x, q.z, Math.atan2(q.x - this.pos.x, q.z - this.pos.z)); }
      if (d > 8 && d < 46) {
        const l = [];
        for (let i = 0; i < (this.furia ? 7 : 5); i++) { const k = 0.6 + i * 0.22, s = i ? 2.6 : 0.4; l.push(+(t.pos.x + t.vel.x * k + rnd(-s, s)).toFixed(1), +(t.pos.z + t.vel.z * k + rnd(-s, s)).toFixed(1)); }
        return this.ataca('melancia', 0, 0, rumo, l);
      }
    }
    if (d < 4.6 && t) { this.vel.set(0, 0, 0); this.yaw += clamp(giro(rumo - this.yaw), -dt * 2.6, dt * 2.6); return; }
    // caminho pelas mesmas trilhas dos bots
    this.pathT = (this.pathT || 0) - dt;
    if (!this.path || this.pathT <= 0) { this.pathT = 0.8; this.path = g.world.nav.find(this.pos.x, this.pos.z, vai.x, vai.z, 9000) || [[vai.x, vai.z]]; this.pi = 0; }
    let p = this.path[this.pi];
    while (p && this.pi < this.path.length - 1 && Math.hypot(p[0] - this.pos.x, p[1] - this.pos.z) < 2.4) p = this.path[++this.pi];
    const r2 = Math.atan2(p[0] - this.pos.x, p[1] - this.pos.z), dy = giro(r2 - this.yaw);
    this.yaw += clamp(dy, -dt * 2.8, dt * 2.8);
    const k = clamp(1.3 - Math.abs(dy), 0.15, 1) * vel;
    this.move(Math.sin(this.yaw) * k, Math.cos(this.yaw) * k, dt);
  }
  // anda sem entrar nas casas; devolve quanto conseguiu
  move(vx, vz, dt) {
    const w = this.game.world, x = this.pos.x, z = this.pos.z;
    this.pos.y = w.terrain.heightAt(x, z);
    w.colliders.moveXZ(this.pos, vx * dt, vz * dt, 1.55, 3.4, 0.9);
    if (w.terrain.heightAt(this.pos.x, this.pos.z) < 0.2) { this.pos.x = x; this.pos.z = z; }
    const foi = Math.hypot(this.pos.x - x, this.pos.z - z), quis = Math.hypot(vx, vz) * dt;
    this.vel.set((this.pos.x - x) / dt, 0, (this.pos.z - z) / dt);
    this.preso = foi < quis * 0.4 ? (this.preso || 0) + dt : Math.max(0, (this.preso || 0) - dt);
    this.pos.y = w.terrain.heightAt(this.pos.x, this.pos.z);
    return quis > 0 ? foi / quis : 1;
  }

  // ---------- estado que vem do dono ----------
  // [x, z, yaw, vida, ato, tempo do ato]
  chegou(x, z, yaw, hp, ato, at) {
    if (!this.alive) return;
    this.hp = hp;
    this.rede = { x, z, yaw, t: this.game.time };
    const act = ATOS[ato];
    if (act && act !== this.act && (DUR[act] ? at > 0.4 : this.at > 0.4)) { this.faz(act, { x, z, yaw, extra: [], de: this.pos.clone() }); this.at = at; if (act === 'brabo') this.enfurece(); }
    if (hp < VIDA * 0.4 && !this.furia && act !== 'brabo') this.enfurece();
  }
  segue(dt) {
    const r = this.rede;
    if (!r || this.act === 'salto' || this.act === 'chega') return;
    const dx = r.x - this.pos.x, dz = r.z - this.pos.z, d = Math.hypot(dx, dz), corre = this.act === 'investida' && this.at > CORRE;
    if (d > 14) { this.pos.x = r.x; this.pos.z = r.z; }
    else if (!corre) { const k = 1 - Math.exp(-dt * 6); this.pos.x += dx * k; this.pos.z += dz * k; this.vel.set((dx * k) / dt, 0, (dz * k) / dt); if (d < 0.05) this.vel.set(0, 0, 0); }
    else { this.pos.x += dx * dt * 1.5; this.pos.z += dz * dt * 1.5; }
    if (!DUR[this.act]) this.yaw += giro(r.yaw - this.yaw) * (1 - Math.exp(-dt * 7));
    this.pos.y = this.game.world.terrain.heightAt(this.pos.x, this.pos.z);
  }

  // ---------- quadro a quadro ----------
  update(dt) {
    const g = this.game, z = g.zone, dono = this.dono;
    if (!this.nasceu && !g.x4 && !g.over) {
      if (z.phase === 0 && z.shrinking && z.timeLeft < 7 && !this.tremeu) { this.tremeu = true; g.hud.banner('O CHÃO ESTÁ TREMENDO…', 'Alguma coisa gigante está chegando', '#ffb224', 3); g.audio.impact(null, true); g.ctl.shake = 0.1; }
      if (dono && z.phase >= 1 && !z.done) { this.tentou = (this.tentou || 0) - dt; if (this.tentou <= 0) { this.tentou = 2; this.chama(); } }
    }
    this.efeitos(dt);
    if (!this.m?.visible) return;
    this.at += dt;
    this.dor *= Math.exp(-dt * 8);
    if (this.alive) {
      if (dono) this.pensa(dt); else this.segue(dt);
      this.age(dt, dono);
      this.empurra(dt);
      if (dono && (this.redeT -= dt) <= 0) {
        this.redeT = 0.2;
        const e = ['b', +this.pos.x.toFixed(2), +this.pos.z.toFixed(2), +giro(this.yaw).toFixed(2), Math.ceil(this.hp), ATOS.indexOf(this.act), +this.at.toFixed(2)];
        if (g.net?.link.others) g.manda(...e); else g.rec?.push(e);
      }
    } else if (this.at > 3.2) { g.effects.confetti(_p.copy(this.pos).setY(this.pos.y + 1.5), 120); this.m.visible = false; }
    this.anima(dt);
    this.mostra();
  }
  // o que cada ataque faz com o passar do tempo
  age(dt, dono) {
    const k = this.act, t = this.at, g = this.game, A = this.atk || {};
    const uma = (n) => (this.feitoJa < n ? ((this.feitoJa = n), true) : false);
    if (k === 'chega') { if (t >= QUEDA && uma(1)) { this.impacto(this.pos.x, this.pos.z, 6.5, 60); this.ronco(1.6); } }
    else if (k === 'pisao') { this.vel.set(0, 0, 0); if (t >= BATE && uma(1)) { _p.set(this.pos.x + Math.sin(this.yaw) * 1.8, 0, this.pos.z + Math.cos(this.yaw) * 1.8); this.impacto(_p.x, _p.z, 5, 42); } }
    else if (k === 'melancia') { const n = A.extra?.length ? Math.floor((t - 0.45) / 0.2) : -1; if (n >= 0 && n * 2 + 1 < A.extra.length && uma(n + 1)) this.cospe(A.extra[n * 2], A.extra[n * 2 + 1]); this.vel.set(0, 0, 0); }
    else if (k === 'salto') {
      const u = clamp((t - PULA) / PULO, 0, 1);
      if (t > PULA && u < 1) { this.pos.x = A.de.x + (A.x - A.de.x) * u; this.pos.z = A.de.z + (A.z - A.de.z) * u; this.pos.y = g.world.terrain.heightAt(this.pos.x, this.pos.z); }
      if (u >= 1 && uma(1)) { this.pos.x = A.x; this.pos.z = A.z; this.pos.y = g.world.terrain.heightAt(A.x, A.z); this.impacto(A.x, A.z, 6, 46); }
    } else if (k === 'investida') {
      if (t < CORRE) this.vel.set(0, 0, 0);
      else if (this.faixa?.visible) this.faixa.visible = false;
      if (t >= CORRE && !this.feitoJa) {
        const livre = this.move(Math.sin(this.yaw) * VEL, Math.cos(this.yaw) * VEL, dt), fx = this.pos.x + Math.sin(this.yaw) * 2.2, fz = this.pos.z + Math.cos(this.yaw) * 2.2;
        if (g.effects && Math.random() < 0.7 && this.perto(70)) g.effects.dust(this.pos, 3);
        for (const a of g.actors) if (!this.bati.has(a) && a.alive && Math.hypot(a.pos.x - fx, a.pos.z - fz) < 2.5 && Math.abs(a.pos.y - this.pos.y) < 3) { this.bati.add(a); this.fere(a, 52, 'foi atropelado pelo Capivarão', Math.sin(this.yaw) * 11, Math.cos(this.yaw) * 11, 6.5); }
        for (const w of [...g.powers.walls]) if (Math.hypot(w.x - fx, w.z - fz) < 2.8 && dono) g.powers.hitWall(w, 999);
        if (livre < 0.35 && dono && t > CORRE + 0.1) return this.ataca('tonto', 0, 0, this.yaw);
        if (t > CORRE + 1.5) this.feitoJa = 1;
      } else if (this.feitoJa) this.vel.multiplyScalar(Math.exp(-dt * 6));
    } else if (k === 'tonto') { this.vel.set(0, 0, 0); if (uma(1)) { g.audio.impact(this.pos, false); if (this.perto(40)) g.ctl.shake = 0.1; } }
    if (DUR[k] && t > DUR[k] && !(k === 'investida' && !this.feitoJa && t < 4)) this.faz('ocioso');
  }
  // ninguém atravessa o bicho; carro que bate nele machuca os dois
  empurra(dt) {
    const g = this.game, s = Math.sin(this.yaw), c = Math.cos(this.yaw), col = g.world.colliders;
    if (this.sobe() > 1.5) return;
    for (const f of [-1.2, 1.1]) {
      const x = this.pos.x + s * f * E, z = this.pos.z + c * f * E, R = 1.18 * E;
      for (const a of g.actors) {
        if (a.remote || !a.alive || a.mode !== 'ground' || Math.abs(a.pos.y - this.pos.y) > 3) continue;
        const dx = a.pos.x - x, dz = a.pos.z - z, d = Math.hypot(dx, dz);
        if (d < R + 0.3) col.moveXZ(a.pos, (dx / (d || 1)) * (R + 0.3 - d), (dz / (d || 1)) * (R + 0.3 - d), 0.32, 1.7, 0.5);
      }
      for (const v of g.vehicles.list) {
        if (!v.driver || v.driver.remote) continue;
        const dx = v.pos.x - x, dz = v.pos.z - z, d = Math.hypot(dx, dz), m = R + v.k.r;
        if (d >= m) continue;
        col.moveXZ(v.pos, (dx / (d || 1)) * (m - d), (dz / (d || 1)) * (m - d), v.k.r, v.k.h, 0.5);
        if (Math.abs(v.speed) > 5 && g.time - (this.bateu || -9) > 0.8) { this.bateu = g.time; const n = Math.round(Math.abs(v.speed) * 11); this.damage(n, v.driver); g.onHit(v.driver, this, { dmg: n, head: false, point: new THREE.Vector3(x, this.pos.y + 2, z) }); g.audio.impact(v.pos, v.driver === g.player); v.speed *= -0.35; }
      }
    }
  }
  efeitos(dt) {
    const g = this.game;
    for (let i = this.ondas.length - 1; i >= 0; i--) {
      const o = this.ondas[i];
      o.r += dt * ONDA;
      const f = 1 - suave(6, 11, o.r);
      o.m.scale.set(o.r, 0.75 * f + 0.05, o.r); o.m.material.uniforms.f.value = f;
      for (const a of g.actors) {
        if (a.remote || !a.alive || o.viu.has(a) || (a.mode !== 'ground' && a.mode !== 'drive')) continue;
        const d = Math.hypot(a.pos.x - o.x, a.pos.z - o.z);
        if (Math.abs(d - o.r) > 0.8 || d < 4.4) continue;
        if (a.pos.y - Math.max(o.y, g.world.terrain.heightAt(a.pos.x, a.pos.z)) > 0.45 || Math.abs(a.pos.y - o.y) > 2.5) continue; // pulou
        o.viu.add(a);
        this.fere(a, 24, 'levou o tremor do Capivarão', ((a.pos.x - o.x) / d) * 5, ((a.pos.z - o.z) / d) * 5, 5.5);
      }
      if (o.r > 11) { this.root.remove(o.m); (this.anel ||= []).push(o.m); this.ondas.splice(i, 1); }
    }
    for (let i = this.melancias.length - 1; i >= 0; i--) {
      const q = this.melancias[i], u = Math.min(1, (q.t += dt) / VOO), h = 3 + Math.hypot(q.x - q.de.x, q.z - q.de.z) * 0.16;
      q.m.position.set(q.de.x + (q.x - q.de.x) * u, q.de.y + (q.y + 0.3 - q.de.y) * u + Math.sin(u * PI) * h, q.de.z + (q.z - q.de.z) * u);
      q.m.rotation.x += dt * 9; q.m.rotation.y += dt * 4;
      if (u >= 1) { this.estoura(q); this.root.remove(q.m); this.melancias.splice(i, 1); }
    }
    for (let i = this.soltos.length - 1; i >= 0; i--) {
      const s = this.soltos[i];
      s.t += dt;
      if (s.aro) {
        s.aro.material.opacity = 0.45 + 0.45 * Math.abs(Math.sin(s.t * 9));
        s.aro.scale.setScalar(s.r * (1.2 - 0.2 * Math.min(1, s.t / s.seg)));
        if (s.t < s.seg) continue;
        this.root.remove(s.aro); s.aro.material.dispose();
      } else {
        s.vy -= 16 * dt; s.m.position.x += s.vx * dt; s.m.position.y += s.vy * dt; s.m.position.z += s.vz * dt; s.m.rotation.x += dt * 7; s.m.rotation.z += dt * 4;
        const y = g.world.terrain.heightAt(s.m.position.x, s.m.position.z);
        if (s.m.position.y < y + 0.1) { s.m.position.y = y + 0.1; s.vy *= -0.3; s.vx *= 0.5; s.vz *= 0.5; }
        if (s.t < 4) continue;
        this.root.remove(s.m);
      }
      this.soltos.splice(i, 1);
    }
  }
  // altura fora do chão: caindo do céu ou no salto
  sobe() {
    if (this.act === 'chega') return Math.max(0, 1 - this.at / QUEDA) ** 1.4 * 95;
    if (this.act === 'salto') { const u = clamp((this.at - PULA) / PULO, 0, 1); return Math.sin(u * PI) * 9; }
    return 0;
  }

  anima(dt) {
    const g = this.game, U = this.m.userData, t = this.at, k = this.act, T = g.time;
    this.m.position.set(this.pos.x, this.pos.y + this.sobe(), this.pos.z);
    this.m.rotation.y = this.yaw;
    const sp = Math.hypot(this.vel.x, this.vel.z), anda = clamp(sp / 4, 0, 1), corre = clamp((sp - 7) / 7, 0, 1);
    this.passo += dt * (sp * 0.85 + (corre ? 4 : 0));
    const f = this.passo;
    if (anda > 0.4 && Math.floor(f / PI) !== this.pisou) { this.pisou = Math.floor(f / PI); if (this.perto(45)) { g.audio.land(false); if (this.perto(16)) g.ctl.shake = Math.max(g.ctl.shake, 0.02 + corre * 0.03); } }
    // valores de repouso
    let ap = 0, ay = Math.sin(T * 1.7) * 0.02, roll = Math.sin(f) * 0.05 * anda, hx = Math.sin(T * 1.1) * 0.04, hy = Math.sin(T * 0.6) * 0.18 * (1 - anda), hz = 0, boca = 0.05 + Math.max(0, Math.sin(T * 2.2)) * 0.05, frente = 0, tomba = 0;
    ay += Math.abs(Math.sin(f)) * 0.09 * anda;
    hx += Math.sin(f * 2) * 0.05 * anda;
    const L = U.pernas.map((p, i) => Math.sin(f + (i === 0 || i === 3 ? 0 : PI)) * 0.62 * anda);
    if (corre) { ap = Math.sin(f) * 0.13 * corre; ay += Math.max(0, Math.sin(f)) * 0.22 * corre; L[0] = L[1] = Math.sin(f) * 0.95; L[2] = L[3] = -Math.sin(f) * 0.95; }
    if (k === 'chega') {
      if (t < QUEDA) { L[0] = L[1] = -0.9; L[2] = L[3] = 0.9; boca = 0.5; hx = -0.3; }
      else { const u = clamp((t - QUEDA) / 0.5, 0, 1); ay -= Math.sin(u * PI) * 0.42; boca = t > QUEDA + 0.3 && t < QUEDA + 1 ? 0.55 : 0.1; hx = -0.35 * suave(QUEDA + 0.2, QUEDA + 0.5, t) * (1 - suave(QUEDA + 0.8, DUR.chega, t)); }
    } else if (k === 'pisao') {
      const up = suave(0, 0.55, t) * (1 - suave(BATE - 0.12, BATE, t)), baixa = suave(BATE, BATE + 0.08, t) * (1 - suave(BATE + 0.1, DUR.pisao, t));
      ap = -0.72 * up + 0.1 * baixa; ay -= baixa * 0.28; hx = 0.35 * up - 0.1 * baixa; frente = up; boca = 0.12 + 0.4 * up;
    } else if (k === 'investida' && t < CORRE) {
      const u = suave(0, 0.3, t); ap = 0.13 * u; hx = 0.42 * u; ay -= 0.12 * u; L[0] = Math.max(0, Math.sin(t * 15)) * 0.8 * u; boca = 0.05;
      if (Math.sin(t * 15) > 0.8 && this.perto(60)) g.effects.dust(_p.set(this.pos.x + Math.sin(this.yaw) * 1.6, this.pos.y + 0.1, this.pos.z + Math.cos(this.yaw) * 1.6), 2);
    } else if (k === 'investida') { hx = 0.45; boca = 0.1; }
    else if (k === 'melancia') {
      const n = (t - 0.45) / 0.2, dentro = n > -1 && n < (this.atk?.extra?.length || 10) / 2, q = dentro ? n - Math.floor(n) : 0;
      ap = -0.16 * suave(0, 0.35, t) * (1 - suave(1.8, 2.3, t)); hx = -0.32 * suave(0, 0.35, t) * (1 - suave(1.8, 2.3, t)) + (dentro ? Math.sin(q * PI) * 0.3 : 0); boca = dentro ? 0.62 - q * 0.3 : 0.2;
    } else if (k === 'salto') {
      if (t < PULA) { const u = suave(0, PULA, t); ay -= 0.34 * u; ap = -0.1 * u; }
      else if (t < PULA + PULO) { const u = (t - PULA) / PULO; ap = -0.4 + u * 0.6; L[0] = L[1] = -1; L[2] = L[3] = 1; hx = 0.2; boca = 0.45; }
      else ay -= Math.sin(clamp((t - PULA - PULO) / 0.3, 0, 1) * PI) * 0.4;
    } else if (k === 'tonto') { hz = Math.sin(T * 6) * 0.32; hx = 0.2 + Math.sin(T * 5) * 0.1; roll = Math.sin(T * 4) * 0.09; ay -= 0.1; boca = 0.3; }
    else if (k === 'brabo') { const u = suave(0, 0.3, t) * (1 - suave(1.3, 1.7, t)); hx = -0.5 * u; ap = -0.15 * u; boca = 0.05 + 0.65 * u; hy = Math.sin(t * 34) * 0.07 * u; if (u > 0.6 && this.perto(40)) g.ctl.shake = Math.max(g.ctl.shake, 0.05); }
    else if (k === 'morre') { tomba = suave(0.15, 0.85, t); hx = 0.3 * tomba; boca = 0.4; ay -= 0.45 * tomba; for (let i = 0; i < 4; i++) L[i] = Math.sin(T * 12 + i) * 0.25 * (1 - suave(1, 2, t)); }
    const C = U.corpo, s = Math.sin(-ap), piv = ap < 0 ? -1.25 : 0; // empina apoiado nas patas de trás
    C.rotation.set(ap, 0, roll + tomba * 1.45);
    C.position.set(tomba * -0.5, ALTO + ay - s * piv * (ap < 0 ? 1 : 0), piv - Math.cos(ap) * piv);
    C.scale.set(1 + this.dor * 0.02, 1 - this.dor * 0.02, 1);
    U.pernas.forEach((p, i) => { p.rotation.x = L[i] - (i > 1 ? ap : ap * 0.2 + frente * 0.9); p.rotation.z = -roll * 0.8; });
    U.cabeca.rotation.set(hx, hy, hz);
    U.queixo.rotation.x = boca;
    if (this.m) for (const e of this.estrelas || []) e.visible = false;
    if (k === 'tonto') this.gira(T);
  }
  // estrelinhas de tontura
  gira(T) {
    if (!this.estrelas) { const G = new THREE.OctahedronGeometry(0.16, 0), M = new THREE.MeshBasicMaterial({ color: '#ffe066' }); this.estrelas = [0, 1, 2, 3, 4].map(() => { const e = new THREE.Mesh(G, M); this.m.add(e); return e; }); }
    this.estrelas.forEach((e, i) => { const a = T * 4 + (i / 5) * PI * 2; e.visible = true; e.position.set(Math.cos(a) * 1.0, 3.3 + Math.sin(T * 5 + i) * 0.1, 1.6 + Math.sin(a) * 1.0); e.rotation.set(a, a, 0); });
  }

  // ---------- na tela ----------
  barra() { $('chefeBar').classList.add('hidden'); this.ui = {}; }
  mostra() {
    const g = this.game, foco = g.player.alive ? g.player.pos : g.camera.position, d = Math.hypot(foco.x - this.pos.x, foco.z - this.pos.z);
    const on = this.alive && !g.over && (d < 70 || (this.meu && g.time - (this.meuT || 0) < 10)) && g.time - this.desde > 4.4, u = this.ui;
    if (u.on !== on) { u.on = on; $('chefeBar').classList.toggle('hidden', !on); }
    if (!on) return;
    const p = Math.max(0, Math.ceil((this.hp / VIDA) * 100));
    if (u.p !== p) { u.p = p; $('chefeBar').querySelector('i').style.width = p + '%'; $('chefeBar').classList.toggle('brabo', this.furia); }
  }
  dispose() {
    $('chefeBar').classList.add('hidden');
    this.m?.userData.solta();
    this.faixa?.geometry.dispose(); this.faixa?.material.dispose(); this.aroG?.dispose();
    for (const o of [...this.ondas.map((x) => x.m), ...(this.anel || [])]) { o.geometry.dispose(); o.material.dispose(); }
    this.game.root?.remove(this.root);
  }
}

// melancia listrada
let mel = null;
function melancia() {
  if (!mel) {
    const g = new THREE.SphereGeometry(0.36, 14, 10), n = g.attributes.position.count, c = new Float32Array(n * 3), a = new THREE.Color('#1f7a3a'), b = new THREE.Color('#7fd36a');
    for (let i = 0; i < n; i++) { const p = g.attributes.position, v = Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 7) > 0 ? a : b; c.set([v.r, v.g, v.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    mel = [g, new THREE.MeshLambertMaterial({ vertexColors: true })];
  }
  const m = new THREE.Mesh(...mel); m.scale.set(1, 1, 1.25);
  return m;
}
