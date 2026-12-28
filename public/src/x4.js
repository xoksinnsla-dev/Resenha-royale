// Modo 4x4: dois times numa arena pequena, 3 minutos, quem morre volta. Vence o time com mais eliminações.
import * as THREE from 'three';
import { WEAPONS } from './config.js';
import { sorteio, X4 } from './regras.js';
import { vive } from './volta.js';

const $ = (id) => document.getElementById(id);
export const ARENAS = [
  { nome: 'Arena do Enaldinho', x: -118, z: 130, r: 34 },
  { nome: 'Parque da Resenha', x: -5, z: 125, r: 34 },
  { nome: 'Vila da Resenha', x: -15, z: 15, r: 32 },
  { nome: 'Quartel do Break', x: -212, z: 8, r: 33 },
  { nome: 'Fazenda', x: -6, z: -192, r: 32 },
  { nome: 'Porto', x: 222, z: -24, r: 31 },
];
const relogio = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

export class Quatro {
  constructor(game) {
    this.game = game;
    const R = sorteio(game.seed ^ 0x4a4a);
    this.l = ARENAS[(R() * ARENAS.length) | 0];
    this.ang = R() * Math.PI * 2;
    this.placar = [0, 0];
    this.espera = new Map();
    this.bolhas = [];
    this.fim = this.valendo = this.subita = false;
    this.ui = {};
  }
  zona(z) { const { x, z: zz, r } = this.l; Object.assign(z, { cx: x, cz: zz, r, nx: x, nz: zz, nr: r, done: true, shrinking: false, phase: 5 }); z.apply(); }
  resta() { return X4.ini + X4.seg - this.game.agora(); }

  // ---------- lugares ----------
  chao(ang, d) {
    const w = this.game.world, q = w.nav.nearestFree(this.l.x + Math.cos(ang) * d, this.l.z + Math.sin(ang) * d, 9) || [this.l.x, this.l.z];
    return { x: q[0], z: q[1] };
  }
  // o canto mais longe dos rivais, de preferência no lado do próprio time
  ponto(t) {
    const g = this.game, ruins = g.actors.filter((a) => a.team !== t && a.alive), casa = this.ang + Math.PI * t;
    let best = null, bs = -1e9;
    for (let i = 0; i < 14; i++) {
      const an = (i / 14) * Math.PI * 2 + Math.random() * 0.25, q = this.chao(an, this.l.r * 0.8);
      const s = Math.min(34, ...ruins.map((a) => Math.hypot(a.pos.x - q.x, a.pos.z - q.z))) + Math.cos(an - casa) * 9 + Math.random() * 3;
      if (s > bs) { bs = s; best = q; }
    }
    return best;
  }
  poe(a, x, z) {
    const w = this.game.world, y = w.terrain.heightAt(x, z);
    a.pos.set(x, w.colliders.supportY(x, z, 0.25, y + 0.6, 0.6, y), z);
    a.mode = 'ground'; a.onGround = true; a.vel.set(0, 0, 0);
    a.yaw = a.face = a.feet = a.lastYaw = Math.atan2(this.l.x - x, this.l.z - z);
    if (a.isPlayer) { this.game.ctl.yaw = a.yaw; this.game.ctl.pitch = -0.08; this.game.ctl.follow = null; }
  }
  equipa(a) {
    a.slots = ['rifle', 'shotgun', 'smg', 'sniper'].map((type) => ({ type, rarity: 1, mag: WEAPONS[type].mag }));
    Object.assign(a.ammo, { light: 150, medium: 150, shell: 30, heavy: 20 });
    Object.assign(a.items, { coxinha: 2, marmita: 0, guarana: 1, choco: 0 });
    a.shield = 50; a.cur = -1; a.equip(0); a.switchCd = 0;
    a.walls = 3;
  }

  comeca() {
    const g = this.game, n = [0, 0];
    for (const a of g.actors) {
      const k = n[a.team]++, q = this.chao(this.ang + Math.PI * a.team + (k - 1.5) * 0.16, this.l.r * 0.8);
      this.poe(a, q.x, q.z);
      this.equipa(a);
      a.locked = true;
    }
    document.body.classList.add('x4');
    g.hud.banner('4x4 · ' + this.l.nome.toUpperCase(), 'Quem morre volta em 4 segundos. Mais eliminações vence!', '#ffd23f', 3.4);
  }
  morreu(v) { if (!this.fim) this.placar[1 - v.team]++; }
  renasce(a, x, z) {
    const g = this.game;
    this.espera.delete(a);
    if (a.alive || this.fim) return;
    vive(g, a);
    this.poe(a, x, z);
    this.equipa(a);
    a.protT = X4.escudo;
    this.bolha(a);
    g.count();
    if (a === g.player) g.fechaCena();
    if (g.camDist(a.pos) < 60) g.effects.sparkle(a.pos, a.team === g.player.team ? '#8ff0ff' : '#ff8fab');
    if (a !== g.player || g.replay) return;
    g.viveu = undefined; g.ctl.spectate = null;
    g.input.reset(); g.input.enabled = true;
    if (!g.input.touch) g.input.lock();
    g.audio.heal(true);
  }
  // bolha de proteção de quem acabou de voltar
  bolha(a) {
    const m = this.livres?.pop() || new THREE.Mesh(new THREE.SphereGeometry(1.05, 20, 14), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    m.material.color.set(a.team === this.game.player.team ? '#8ff0ff' : '#ff9db6');
    this.game.root.add(m);
    this.bolhas.push({ a, m, t: X4.escudo });
  }

  // quem decide o fim: o servidor; na sala do Claude e sozinho, o aparelho que cuida dos bots
  get decide() { const l = this.game.net?.link; return l ? (l.juiz && !l.perdido ? false : this.game.ev.dono) : true; }
  acaba(a, b, longe = false) {
    const g = this.game;
    if (this.fim) return;
    if (!longe) g.manda('E', a, b); else g.rec?.push(['E', a, b]);
    this.placar = [a, b]; this.fim = true;
    const eu = g.player.team, meus = this.placar[eu], deles = this.placar[1 - eu];
    for (const x of g.actors) { x.intent.fire = x.intent.aim = false; x.intent.x = x.intent.z = 0; x.protT = 0; if (x.alive && !x.remote && this.placar[x.team] > this.placar[1 - x.team] && x.mode === 'ground') { x.emote = x === g.player ? 'vitoria' : 'samba'; x.emoteTime = 0; } }
    g.finish(meus > deles, meus > deles ? 1 : 2, '', { empate: meus === deles, placar: [meus, deles] });
  }

  update(dt) {
    const g = this.game, t = this.resta(), c = g.agora();
    if (!this.valendo) {
      const f = Math.ceil(X4.ini - c);
      if (f > 0 && f <= 3 && this.conta !== f) { this.conta = f; g.hud.banner(String(f), '', '#ffffff', 0.9); g.audio.ui(); }
      if (c >= X4.ini) { this.valendo = true; for (const a of g.actors) a.locked = false; g.hud.banner('VALENDO!', '', '#62f08a', 1.4); g.audio.horn(); }
    }
    for (const a of g.actors) if (a.protT > 0) a.protT -= dt;
    for (let i = this.bolhas.length - 1; i >= 0; i--) {
      const b = this.bolhas[i];
      b.t -= dt;
      b.m.position.set(b.a.pos.x, b.a.pos.y + 0.9, b.a.pos.z);
      b.m.material.opacity = 0.1 + 0.12 * Math.abs(Math.sin(b.t * 7));
      if (b.t > 0 && b.a.alive && !(b.a === g.player && !(b.a.protT > 0))) continue;
      g.root.remove(b.m); (this.livres ||= []).push(b.m); this.bolhas.splice(i, 1);
    }
    if (!this.fim) {
      for (const a of g.actors) {
        if (a.alive || a.remote) continue;
        if (!this.espera.has(a)) this.espera.set(a, g.time + X4.volta);
        else if (g.time >= this.espera.get(a)) { const q = this.ponto(a.team); g.manda('v', a.id, a.id, +q.x.toFixed(1), +q.z.toFixed(1)); this.renasce(a, q.x, q.z); }
      }
      const [a, b] = this.placar;
      if (t <= 0 && a === b && !this.subita) { this.subita = true; g.hud.banner('MORTE SÚBITA!', 'A próxima eliminação vence', '#ff5d7a', 3); g.audio.warn(); }
      if (t <= 30 && t > 0 && !this.avisou) { this.avisou = true; g.hud.toast('Faltam 30 segundos!', '#ffd23f'); g.audio.warn(); }
      if (this.decide && ((t <= 0 && a !== b) || t <= -X4.extra)) this.acaba(a, b);
    }
    this.pinta(t);
  }
  pinta(t) {
    const g = this.game, eu = g.player.team, u = this.ui, meus = this.placar[eu], deles = this.placar[1 - eu], rel = !this.valendo ? relogio(X4.seg) : t > 0 ? relogio(Math.ceil(t)) : this.subita ? 'SÚBITA' : '0:00', v = !g.player.alive && !this.fim && this.espera.has(g.player) ? Math.max(1, Math.ceil(this.espera.get(g.player) - g.time)) : 0, k = meus + '|' + deles + '|' + rel + '|' + v;
    if (u.k === k) return;
    const e = $('placar');
    if (u.m !== meus) { u.m = meus; e.children[0].lastChild.textContent = meus; }
    if (u.d !== deles) { u.d = deles; e.children[2].lastChild.textContent = deles; }
    e.children[1].textContent = rel;
    e.classList.toggle('fim', t < 15 && this.valendo);
    $('voltando').classList.toggle('hidden', !v);
    if (v) $('voltando').textContent = `Voltando em ${v}…`;
    u.k = k;
  }
  dispose() {
    document.body.classList.remove('x4');
    $('voltando').classList.add('hidden');
    for (const m of [...this.bolhas.map((b) => b.m), ...(this.livres || [])]) { m.geometry.dispose(); m.material.dispose(); }
  }
}
