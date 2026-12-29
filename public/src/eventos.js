// Eventos ao vivo do ADM (Admin Abuse), presentes e poderes: o que muda na partida enquanto estão valendo.
import * as THREE from 'three';
import { EVENTOS, ARMAS, BRANCAS, CURAS, PODERES, MIMOS } from './regras.js';
import { WEAPONS, AMMO, ITEMS, RARITY } from './config.js';

const $ = (id) => document.getElementById(id);
const _p = new THREE.Vector3();
const NORMAL = { vel: 1, pulo: 1, grav: 1 };
const RAIO = 4.6, QUEDA = 1.5;

export class Eventos {
  constructor(audio) {
    this.audio = audio;
    this.ate = new Map();      // evento -> quando acaba (performance.now)
    this.poderes = new Set();  // só deste jogador, até o fim da partida
    this.guardados = [];       // presentes que chegaram fora da partida
    this.rel = 0;
    this.meteoros = [];
  }
  on(k) { return (this.ate.get(k) || 0) > performance.now(); }
  resta(k) { return Math.max(0, Math.ceil(((this.ate.get(k) || 0) - performance.now()) / 1000)); }

  // m: { k, s, x, de, fim, volta }
  recebe(m) {
    if (m.k === 'msg') { this.aviso(m.x, '#ffd23f', 'RECADO DO ADM', 7); this.audio.horn(); return; }
    if (m.k === 'presente') { this.aviso(m.x, '#62f08a', 'PRESENTE DO ADM', 4); this.audio.pickup(); return; }
    const e = m.k === 'dobro' ? { nome: 'R.P. em dobro', txt: 'Vencer agora vale o dobro de R.P.', cor: '#ffd23f' } : EVENTOS[m.k];
    if (!e) return;
    if (m.fim) { if (this.on(m.k)) { this.ate.delete(m.k); this.pinta(); } return; }
    if (m.s) this.ate.set(m.k, performance.now() + m.s * 1000);
    if (!m.volta) { this.aviso(e.txt, e.cor, e.nome.toUpperCase(), 5); this.audio.horn(); }
    if (m.k === 'cura') this.cura();
    if (m.k === 'chefe') this.chefe();
    this.pinta();
  }

  // ---------- faixa que aparece por cima de tudo, no lobby e na partida ----------
  aviso(txt, cor, titulo, seg) {
    const e = $('admAviso');
    e.style.setProperty('--c', cor);
    e.querySelector('b').textContent = titulo;
    e.querySelector('span').textContent = txt;
    e.classList.remove('hidden', 'entra');
    void e.offsetWidth;
    e.classList.add('entra');
    clearTimeout(this.avisoT);
    this.avisoT = setTimeout(() => e.classList.add('hidden'), seg * 1000);
  }
  pinta() {
    const vivos = [...this.ate.keys()].filter((k) => this.on(k)), box = $('admOn');
    const chave = vivos.map((k) => k + this.resta(k)).join();
    if (chave === this.chave) return;
    this.chave = chave;
    box.classList.toggle('hidden', !vivos.length);
    box.replaceChildren(...vivos.map((k) => { const i = document.createElement('i'), s = this.resta(k); i.style.setProperty('--c', EVENTOS[k]?.cor || '#ffd23f'); i.textContent = `${k === 'dobro' ? 'R.P. em dobro' : EVENTOS[k].nome} ${s >= 60 ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : s + 's'}`; return i; }));
    $('app').classList.toggle('ev-festa', vivos.includes('festa'));
    $('app').classList.toggle('ev-apagao', vivos.includes('apagao'));
  }

  // ---------- regras que mudam ----------
  mod(a) {
    const lua = this.on('lua'), eu = a.isPlayer, turbo = this.on('turbo') || (eu && this.poderes.has('turbo')), pulao = eu && this.poderes.has('pulao');
    if (!lua && !turbo && !pulao) return NORMAL;
    return { vel: turbo ? 1.6 : 1, pulo: lua ? 1.25 : pulao ? 1.75 : 1, grav: lua ? 0.3 : pulao ? 0.8 : 1 };
  }
  imortal(a) { return a.isPlayer && this.poderes.has('imortal'); }
  semFim(a) { return this.on('infinita') || (a.isPlayer && this.poderes.has('infinita')); }

  // ---------- presentes ----------
  da(x) {
    const g = this.game, p = g?.player;
    if (x.k === 'poder') {
      if (x.on) this.poderes.add(x.t); else this.poderes.delete(x.t);
      this.aviso(PODERES[x.t], '#ffd23f', x.on ? 'PODER DO ADM LIGADO' : 'PODER DO ADM DESLIGADO', 3);
      return;
    }
    if (!g?.running || !p.alive || g.over) {
      if (x.k === 'levanta') return;
      if (this.guardados.length < 20) this.guardados.push(x);
      this.aviso(`${this.nome(x)}: chega na sua próxima partida`, '#62f08a', 'PRESENTE DO ADM', 4);
      return;
    }
    this.aplica(p, x); if (g.largada?.ativa) g.presentes.push(x);
    this.aviso(this.nome(x), '#62f08a', 'PRESENTE DO ADM', 3);
    this.audio.pickup();
    g.effects.sparkle(p.pos, '#ffd23f');
  }
  nome(x) { return x.k === 'arma' ? `${WEAPONS[x.t].name} ${RARITY[x.r].name.toLowerCase()}` : x.k === 'cura' ? ITEMS[x.t].name : MIMOS[x.k] || 'Surpresa'; }
  aplica(p, x) {
    const g = this.game, arma = (t, r) => { g.loot.pocket(p, { kind: 'weapon', type: t, rarity: r, mag: WEAPONS[t].mag, alive: true }, true); if (WEAPONS[t].melee) return; const m = AMMO[WEAPONS[t].ammo]; p.ammo[WEAPONS[t].ammo] = Math.min(m.max, p.ammo[WEAPONS[t].ammo] + m.pack * 3); };
    const municao = () => { for (const k in AMMO) p.ammo[k] = AMMO[k].max; for (const s of p.slots) if (s) s.mag = WEAPONS[s.type].mag; };
    const curas = () => { for (const k of CURAS) p.items[k] = ITEMS[k].max; };
    if (x.k === 'arma') arma(x.t, x.r);
    else if (x.k === 'cura') p.items[x.t] = ITEMS[x.t].max;
    else if (x.k === 'municao') municao();
    else if (x.k === 'curas') curas();
    else if (x.k === 'vida') p.hp = 100;
    else if (x.k === 'escudo') p.shield = 100;
    else if (x.k === 'hab') p.abCd = 0;
    else if (x.k === 'parede') p.walls = Math.min(9, (p.walls || 0) + 3);
    else if (x.k === 'levanta') { if (p.down) p.getUp(); }
    else if (x.k === 'kit') { for (const t of ['shotgun', 'smg', 'sniper', 'rifle']) if (!p.slots.some((s) => s?.type === t && s.rarity === 3)) arma(t, 3); municao(); curas(); p.hp = p.shield = 100; p.abCd = 0; p.walls = Math.max(p.walls || 0, 6); }
  }
  cura() {
    const g = this.game;
    if (!g?.running) return;
    for (const a of g.actors) if (a.alive && !a.remote && a.mode !== 'plane') { if (a.down) a.getUp(); a.hp = a.shield = 100; if (g.camDist(a.pos) < 60) g.effects.sparkle(a.pos, '#7dffb2'); }
  }

  // o ADM chamou o chefão: cai perto de alguém
  chefe() {
    const g = this.game;
    if (!g?.running || g.over || !this.dono) return;
    const l = g.actors.filter((a) => a.alive && a.mode !== 'plane'), gente = l.filter((a) => a.human), a = (gente.length ? gente : l)[(Math.random() * (gente.length || l.length)) | 0];
    if (a) g.chefe.chama({ x: a.pos.x, z: a.pos.z });
  }

  // ---------- partida ----------
  comeca(game) {
    this.game = game;
    this.poderes.clear();
    this.meteoros = [];
    this.itemT = this.meteT = 1.5;
    this.festaT = 0;
    if (!game.replay) for (const x of this.guardados.splice(0)) { this.aplica(game.player, x); game.presentes.push(x); }
  }
  acaba() { this.poderes.clear(); this.meteoros = []; this.game = null; $('app').classList.remove('ev-escuro'); }
  // só um aparelho sorteia onde as coisas caem; os outros recebem pela partida
  get dono() { const n = this.game.net; return !n || Math.min(...n.link.owners.filter((x) => x >= 0)) === this.game.player.id; }

  // chão aberto perto de alguém (nem telhado, nem água)
  lugar(r) {
    const g = this.game, w = g.world, l = g.actors.filter((a) => a.alive && (a.mode === 'ground' || a.mode === 'drive')), gente = l.filter((a) => a.human);
    const de = gente.length && Math.random() < 0.8 ? gente : l;
    for (let i = 0; i < 12 && de.length; i++) {
      const a = de[(Math.random() * de.length) | 0], an = Math.random() * 6.283, d = 2 + Math.random() * r, x = a.pos.x + Math.cos(an) * d, z = a.pos.z + Math.sin(an) * d, y = w.terrain.heightAt(x, z);
      if (y > 0.4 && w.colliders.query(x - 0.4, z - 0.4, x + 0.4, z + 0.4).every((b) => b.y1 < y + 0.2)) return { x, y, z };
    }
    return null;
  }

  // depois do controle do jogador e antes da física
  antes() {
    const g = this.game;
    if (!this.on('danca') || g.over) return;
    for (const a of g.actors) {
      if (a.remote || !a.alive || a.down || a.locked || a.mode !== 'ground' || !a.onGround) continue;
      const it = a.intent;
      it.x = it.z = 0; it.fire = it.aim = it.jump = it.sprint = false;
      a.healing = a.reviving = null;
      if (!a.emote) { a.emote = ['samba', 'passinho', 'dab'][a.id % 3]; a.emoteTime = g.time; }
      this.dancou = true;
    }
  }
  update(dt) {
    this.rel += dt;
    if (this.rel > 0.25) { this.rel = 0; this.pinta(); }
    const g = this.game;
    if (!g?.running) return;
    const p = g.player;
    if (this.dancou && !this.on('danca')) { this.dancou = false; for (const a of g.actors) if (!a.remote && a.alive && !g.over) a.emote = null; }
    if (this.poderes.has('sempre') && p.abCd > 0) p.abCd = 0;
    const cab = this.on('cabecao') ? 1.9 : 1;
    if (cab > 1 || this.cab > 1) for (const a of g.actors) { const h = a.char.bones.head; if (h) h.scale.setScalar(cab); }
    this.cab = cab;
    if (this.on('festa')) {
      this.festaT -= dt;
      if (this.festaT <= 0) { this.festaT = 0.9; const c = g.camera.position, a = Math.random() * 6.283; g.effects.confetti(_p.set(c.x + Math.cos(a) * 5, c.y + 1.5, c.z + Math.sin(a) * 5), 26); }
    }
    if (this.dono && !g.over) {
      if (this.on('itens') && (this.itemT -= dt) <= 0) { this.itemT = 0.55; const q = this.lugar(11); if (q) this.soltaItem(q); }
      if (this.on('meteoro') && (this.meteT -= dt) <= 0) { this.meteT = 0.65; const q = this.lugar(13); if (q) { g.manda('m', +q.x.toFixed(1), +q.z.toFixed(1)); this.cai(q.x, q.z); } }
    }
    for (let i = this.meteoros.length - 1; i >= 0; i--) if (this.andaMeteoro(this.meteoros[i], dt)) this.meteoros.splice(i, 1);
  }

  soltaItem({ x, y, z }) {
    const g = this.game, r = Math.random(), sort = (l) => l[(Math.random() * l.length) | 0];
    const arma = r < 0.4, kind = arma ? 'weapon' : r < 0.8 ? 'item' : 'ammo', type = arma ? sort(Math.random() < 0.15 ? BRANCAS : ARMAS) : kind === 'item' ? sort(CURAS) : sort(Object.keys(AMMO));
    const rar = arma ? (Math.random() < 0.4 ? 3 : 2) : 0, mag = arma ? WEAPONS[type].mag : 0;
    const it = g.loot.add(kind, type, x, y, z, { rarity: rar, mag, queda: 24 });
    g.manda('i', it.id, type, rar, mag, +x.toFixed(2), +y.toFixed(2), +z.toFixed(2), 0, 0, kind, 24);
  }

  // ---------- meteoro: círculo no chão avisa, 1,5 s depois ele chega ----------
  cai(x, z) {
    const g = this.game;
    if (!g?.running || this.meteoros.length > 14) return;
    const y = g.world.colliders.supportY(x, z, 0.3, 80, 0, g.world.terrain.heightAt(x, z));
    const m = this.pool?.pop() || this.faz();
    m.t = 0; m.x = x; m.y = y; m.z = z;
    m.aro.position.set(x, y + 0.12, z);
    g.root.add(m.pedra, m.aro);
    this.meteoros.push(m);
  }
  faz() {
    const pedra = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 0), new THREE.MeshBasicMaterial({ color: '#ff7a2e' }));
    const casca = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8, 0), new THREE.MeshLambertMaterial({ color: '#4a2f2a', transparent: true, opacity: 0.8, flatShading: true }));
    const cauda = new THREE.Mesh(new THREE.ConeGeometry(0.7, 5, 9, 1, true).translate(0, 2.9, 0), new THREE.MeshBasicMaterial({ color: '#ffae3d', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    pedra.add(casca, cauda);
    const aro = new THREE.Mesh(new THREE.RingGeometry(RAIO - 0.35, RAIO, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff2f3d', transparent: true, opacity: 0.9, depthTest: false, depthWrite: false }));
    aro.renderOrder = 5;
    return { pedra, aro };
  }
  andaMeteoro(m, dt) {
    const g = this.game;
    m.t += dt;
    const u = m.t / QUEDA, h = Math.max(0, 1 - u) * 46;
    m.pedra.position.set(m.x + h * 0.35, m.y + h, m.z);
    m.pedra.rotation.set(0, 0, -0.337);
    m.aro.scale.setScalar(1.25 - 0.25 * Math.min(1, u));
    m.aro.material.opacity = 0.45 + 0.45 * Math.abs(Math.sin(m.t * 9));
    if (u < 1) return false;
    g.root.remove(m.pedra, m.aro);
    (this.pool ||= []).push(m);
    _p.set(m.x, m.y + 0.4, m.z);
    if (g.camDist(_p) < 110) {
      g.effects.burst(_p, 34, ['#ff5a1f', '#ffb224', '#4a2f2a', '#ffe08a'], { speed: 8, up: 5, size: 0.16, life: 0.9, g: 12 });
      g.effects.dust(_p, 10);
      this.audio.blast(_p, false);
      const d = _p.distanceTo(g.player.pos);
      if (d < 22) g.ctl.shake = Math.min(0.12, g.ctl.shake + 0.1 * (1 - d / 22));
    }
    for (const a of g.actors) {
      if (!a.alive || a.remote || (a.mode !== 'ground' && a.mode !== 'drive' && a.mode !== 'fly')) continue;
      const d = Math.hypot(a.pos.x - m.x, a.pos.z - m.z);
      if (d < RAIO && Math.abs(a.pos.y - m.y) < 3) { a.damage(48 * (1 - (d / RAIO) * 0.6), null, { weapon: 'levou um meteoro' }); if (a.isPlayer) this.audio.hurt(); }
    }
    return true;
  }
}
