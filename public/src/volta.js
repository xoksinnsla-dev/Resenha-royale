// Voltar depois de morrer: a ficha cai no chão, alguém do time pega e liga do Orelhão da Resenha para trazer a pessoa de volta.
import * as THREE from 'three';
import { WEAPONS, AMMO } from './config.js';
import { ORELHOES } from './orelhoes.js';

const $ = (id) => document.getElementById(id);
const _v = new THREE.Vector3();
export const VOLTA = { liga: 5, some: 100, fase: 4, vida: 100, altura: 58 };

export class Volta {
  constructor(game) {
    this.game = game;
    this.on = game.duo && !game.x4;
    this.fichas = new Map(); // quem morreu -> { a, x, y, z, ate, com }
    this.usos = 0;
    this.root = new THREE.Group();
    game.root.add(this.root);
    this.marcas = new Map();
    this.ligando = new Map();
  }
  // o orelhão funciona até a quarta zona
  get aberto() { return this.on && !this.game.over && this.game.zone.phase < VOLTA.fase; }

  // ---------- fichas ----------
  morreu(a) {
    this.ligando.delete(a);
    if (!this.on) return;
    // quem morre carregando ficha deixa ela cair
    for (const f of this.fichas.values()) if (f.com === a) { f.com = null; f.x = a.pos.x; f.z = a.pos.z; f.y = this.chao(a); f.ate = this.game.time + VOLTA.some; }
    const g = this.game;
    if (!this.aberto || !g.mates(a).some((m) => m.alive)) { this.limpaTime(a.team); return; }
    this.fichas.set(a, { a, x: a.pos.x, y: this.chao(a), z: a.pos.z, ate: g.time + VOLTA.some, com: null });
    if (a === g.player) this.aviso = 2.6;
    else if (a.team === g.player.team && g.player.alive) g.hud.toast(`Pegue a ficha de ${a.name} e leve a um orelhão`, '#ffd23f');
  }
  chao(a) { return this.game.loot.floorAt(a.pos.x, a.pos.y + 0.3, a.pos.z); }
  limpaTime(t) { for (const [a] of this.fichas) if (a.team === t) this.fichas.delete(a); }
  doTime(t) { return [...this.fichas.values()].filter((f) => f.a.team === t); }
  comigo(a) { return [...this.fichas.values()].filter((f) => f.com === a); }

  pega(a, morto, longe = false) {
    const f = this.fichas.get(morto), g = this.game;
    if (!f || f.com || a.team !== morto.team) return;
    f.com = a;
    if (!longe) g.manda('g', a.id, morto.id);
    if (a === g.player) { g.audio.pickup(); g.hud.banner('FICHA DE ' + morto.name.toUpperCase(), 'Leve até um orelhão no mapa e ligue', '#ffd23f', 3); g.feito('fichas'); }
    else if (a.team === g.player.team) g.hud.toast(morto === g.player ? `${a.name} pegou sua ficha!` : `${a.name} pegou a ficha de ${morto.name}`, '#ffd23f');
  }

  // ---------- orelhão ----------
  perto(a, r = 2.3) {
    if (!this.aberto) return null;
    return ORELHOES.find((o) => Math.hypot(o.x - a.pos.x, o.z - a.pos.z) < r && Math.abs((o.y || 0) - a.pos.y) < 2.5) || null;
  }
  // o que dá para fazer aqui: ligar (com ficha na mão)
  pode(a) { return a.alive && !a.down && a.mode === 'ground' && this.comigo(a).length ? this.perto(a) : null; }
  liga(a) {
    if (this.ligando.has(a)) { this.ligando.delete(a); return; }
    const o = this.pode(a);
    if (!o) return;
    this.ligando.set(a, { o, t: 0 });
    a.healing = a.reloadT = a.emote = a.reviving = null;
    a.vel.set(0, 0, 0);
    a.yaw = Math.atan2(o.x - a.pos.x, o.z - a.pos.z);
    this.game.audio.ui();
  }
  andaLigacao(a, l, dt) {
    const it = a.intent, g = this.game;
    if (!a.alive || a.down || a.mode !== 'ground' || a.locked || a.stunT > 0 || !this.perto(a, 3) || !this.comigo(a).length || it.jump || it.fire || Math.hypot(it.x, it.z) > 0.35) { this.ligando.delete(a); return; }
    const antes = l.t; l.t += dt;
    if (Math.floor(antes / 1.1) !== Math.floor(l.t / 1.1)) this.toca(l.o);
    if (l.t < VOLTA.liga) return;
    this.ligando.delete(a);
    for (const f of this.comigo(a)) {
      const k = Math.random() * 6.283, x = l.o.x + Math.cos(k) * 5, z = l.o.z + Math.sin(k) * 5;
      g.manda('v', a.id, f.a.id, +x.toFixed(1), +z.toFixed(1));
      this.renasce(f.a, x, z, a);
    }
    if (a === g.player) g.feito('voltas');
  }
  toca(o) {
    const A = this.game.audio, out = A.fx(o, false, 0.5, 40);
    if (out) for (const t of [0, 0.42]) for (const f of [425, 480]) A.tone(out, { t, dur: 0.34, f0: f, type: 'triangle', vol: 0.45, attack: 0.02 });
  }

  // ---------- a volta (igual em todos os aparelhos) ----------
  renasce(a, x, z, quem) {
    const g = this.game, p = g.player;
    this.fichas.delete(a);
    if (a.alive) return;
    vive(g, a);
    a.shield = 0;
    a.items.coxinha = 1;
    a.slots[0] = { type: 'pistol', rarity: 1, mag: WEAPONS.pistol.mag }; a.ammo.light = AMMO.light.pack; a.cur = 0; a.refreshMesh();
    a.pos.set(x, Math.max(0, g.world.terrain.heightAt(x, z)) + VOLTA.altura, z);
    a.vel.set(0, -8, 0);
    a.mode = 'skydive'; a.onGround = false;
    if (!a.remote) g.deploy.open(a); else { a.mode = 'parachute'; g.deploy.chute(a); }
    g.effects.confetti(_v.set(a.pos.x, a.pos.y, a.pos.z), 40);
    g.hud.feed(quem?.name, a.name, 'trouxe de volta', a.team === p.team);
    g.count();
    if (a === p && !g.replay) {
      g.fechaCena();
      g.viveu = undefined;
      g.ctl.spectate = null; g.ctl.pitch = -0.55;
      g.input.reset(); g.input.enabled = true;
      if (!g.input.touch) g.input.lock();
      g.audio.victory();
      g.hud.banner('VOCÊ VOLTOU!', `${quem ? quem.name + ' te trouxe de volta' : ''}`, '#62f08a', 3);
    } else if (a.team === p.team) { g.audio.heal(true); g.hud.banner(a.name.toUpperCase() + ' VOLTOU!', 'Chegando de paraquedas', '#62f08a', 2.4); }
    else if (g.camDist(a.pos) < 130) g.hud.toast(`${a.name} voltou para a partida`, '#ffd1d1');
  }

  // ---------- bots: buscam a ficha e correm para o orelhão ----------
  plano(a) {
    if (!this.aberto) return null;
    const g = this.game, z = g.zone, longe = (o) => Math.hypot(o.x - a.pos.x, o.z - a.pos.z);
    if (this.comigo(a).length) {
      const l = ORELHOES.filter((o) => !z.outside(o)).sort((m, n) => longe(m) - longe(n));
      const o = l[0];
      if (!o || longe(o) > 190) return null;
      if (longe(o) < 2) { if (!this.ligando.has(a)) this.liga(a); return { x: a.pos.x, z: a.pos.z, parado: true }; }
      // para do lado de fora da concha
      return { x: o.x + Math.sin(o.yaw) * 1.1, z: o.z + Math.cos(o.yaw) * 1.1 };
    }
    let best = null, bd = 95;
    for (const f of this.fichas.values()) {
      if (f.com || f.a.team !== a.team || z.outside(f)) continue;
      const d = longe(f);
      if (d < bd && !g.mates(a).some((m) => m.alive && !m.human && !m.down && Math.hypot(m.pos.x - f.x, m.pos.z - f.z) < d - 0.1)) { bd = d; best = f; }
    }
    return best ? { x: best.x, z: best.z } : null;
  }

  // ---------- quadro a quadro ----------
  update(dt) {
    if (!this.on) return;
    const g = this.game, p = g.player;
    if (this.aviso > 0 && (this.aviso -= dt) <= 0 && !p.alive && this.fichas.has(p)) g.hud.toast('Seu time ainda pode te trazer de volta', '#ffd23f');
    if (!this.aberto) { if (this.fichas.size || this.ligando.size) { this.fichas.clear(); this.ligando.clear(); } }
    for (const [a, l] of this.ligando) if (!a.remote) this.andaLigacao(a, l, dt);
    for (const f of this.fichas.values()) {
      if (f.com) { if (!f.com.alive) f.com = null; continue; }
      if (g.time > f.ate) { this.fichas.delete(f.a); if (f.a.team === p.team) g.hud.toast(`A ficha de ${f.a.name} sumiu`, '#ffd1d1'); continue; }
      for (const m of g.mates(f.a)) if (!m.remote && m.alive && !m.down && m.mode === 'ground' && Math.hypot(m.pos.x - f.x, m.pos.z - f.z) < 1.5 && Math.abs(m.pos.y - f.y) < 1.8) { this.pega(m, f.a); break; }
    }
    this.desenha(dt);
  }
  // moeda girando com o rosto da pessoa; só o time vê
  desenha() {
    const g = this.game, p = g.player, minhas = this.doTime(p.team);
    for (const f of minhas) {
      if (!f.m) { f.m = moeda(g, f.a); this.root.add(f.m); (this.moedas ||= new Set()).add(f); }
      f.m.visible = !f.com && g.camDist(_v.set(f.x, f.y, f.z)) < 140;
      if (f.m.visible) { f.m.position.set(f.x, f.y + 0.95 + Math.sin(g.time * 2.6) * 0.09, f.z); f.m.children[0].rotation.y = g.time * 1.8; }
    }
    if (this.moedas) for (const f of this.moedas) if (!this.fichas.has(f.a) || this.fichas.get(f.a) !== f) { this.root.remove(f.m); this.moedas.delete(f); }
    // coluna de luz nos orelhões quando alguém do time tem ficha
    const leva = minhas.some((f) => f.com);
    if (leva && !this.luz) {
      const G = some(new THREE.CylinderGeometry(0.45, 0.7, 30, 14, 6, true).translate(0, 15, 0), 30);
      this.luz = ORELHOES.map((o) => { const m = new THREE.Mesh(G, (this.luzM ||= new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }))); m.position.set(o.x, o.y, o.z); this.root.add(m); return m; });
    }
    if (this.luz) for (const m of this.luz) m.visible = leva;
    if (this.luzM) this.luzM.opacity = 0.55 + Math.sin(g.time * 4) * 0.15;
  }

  // marcas na tela: ficha no chão e o orelhão mais perto
  marca(W, H, cam) {
    if (!this.on) return;
    const g = this.game, p = g.player, quer = new Map(), some = g.over || g.ctl.scoped || document.body.classList.contains('cine');
    if (!some && this.aberto) {
      for (const f of this.doTime(p.team)) if (!f.com && f.a !== p) quer.set('f' + f.a.id, { x: f.x, y: f.y + 1.9, z: f.z, cor: '#ffd23f', t: 'Ficha', s: Math.ceil(f.ate - g.time) });
      if (p.alive && this.comigo(p).length) { const o = [...ORELHOES].filter((q) => !g.zone.outside(q)).sort((a, b) => Math.hypot(a.x - p.pos.x, a.z - p.pos.z) - Math.hypot(b.x - p.pos.x, b.z - p.pos.z))[0]; if (o) quer.set('o', { x: o.x, y: o.y + 3.3, z: o.z, cor: '#37d6ff', t: 'Orelhão' }); }
    }
    for (const [k, m] of this.marcas) if (!quer.has(k)) { m.e.remove(); this.marcas.delete(k); }
    for (const [k, q] of quer) {
      let m = this.marcas.get(k);
      if (!m) {
        const e = document.createElement('div');
        e.className = 'marca'; e.style.setProperty('--c', q.cor);
        e.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${k === 'o' ? '<path d="M5 4h4l1.5 5-2.5 1.5a12 12 0 0 0 5.5 5.5L15 13.5l5 1.5v4c0 1-1 1.5-2 1.5C10.5 20.5 3.5 13.5 3.5 6c0-1 .5-2 1.5-2z"/>' : '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M9 10h4.5M9 14h6"/>'}</svg><span></span>`;
        $('tags').append(e);
        this.marcas.set(k, (m = { e }));
      }
      _v.set(q.x, q.y, q.z).project(cam);
      let x = _v.x, y = _v.y;
      if (_v.z > 1) { x = -x; y = -0.8; }
      x = THREE.MathUtils.clamp(x, -0.9, 0.9); y = THREE.MathUtils.clamp(y, -0.68, 0.8);
      m.e.style.transform = `translate(${((x + 1) / 2) * W}px, ${((1 - y) / 2) * H}px) translate(-50%,-50%)`;
      const t = `${q.t} ${Math.round(Math.hypot(q.x - p.pos.x, q.z - p.pos.z))} m`;
      if (m.t !== t) { m.t = t; m.e.lastChild.textContent = t; }
    }
  }
  // no mapa: orelhões (quando servem para alguma coisa) e fichas
  mapa(c, toX, toY, s, perto, sempre) {
    if (!this.aberto) return;
    const l = this.doTime(this.game.player.team);
    if (sempre || l.length) for (const o of ORELHOES) {
      if (!perto(o)) continue;
      const x = toX(o.x), y = toY(o.z);
      c.fillStyle = '#ffd23f'; c.strokeStyle = '#1b1530'; c.lineWidth = s * 0.45;
      c.beginPath(); c.arc(x, y - s * 0.2, s, Math.PI * 0.85, Math.PI * 2.15); c.closePath(); c.stroke(); c.fill();
      c.fillStyle = '#ff3d73'; c.fillRect(x - s * 0.18, y + s * 0.2, s * 0.36, s * 1.1);
    }
    for (const f of l) if (!f.com && perto(f)) { c.fillStyle = '#ffd23f'; c.strokeStyle = '#ff3d73'; c.lineWidth = s * 0.5; c.beginPath(); c.arc(toX(f.x), toY(f.z), s * 0.85, 0, 7); c.fill(); c.stroke(); }
  }
  dispose() {
    for (const m of this.marcas.values()) m.e.remove();
    this.marcas.clear(); this.fichas.clear();
    if (this.moedas) for (const f of this.moedas) f.m.traverse((o) => { if (o.material?.map) { o.material.map.dispose(); o.material.dispose(); } });
    if (this.luz) this.luz[0].geometry.dispose();
    this.luzM?.dispose();
  }
}

// tira a pessoa do estado de morta; serve para o orelhão e para o 4x4
export function vive(g, a) {
  a.alive = true; a.down = false; a.downBy = null; a.reviving = null;
  a.hp = VOLTA.vida; a.shield = 0;
  a.deadTime = 0; a.pose = null; a.emote = null; a.healing = null; a.reloadT = null; a.hurtBy = null;
  a.stunT = a.numsT = a.invertT = a.invisT = a.burnT = a.slowT = a.boostT = 0; a.zoneT = 0;
  a.locked = false; a.nada = false; a.sobe = null; a.acaraje = null; a.cineHold = null; a.suitT = null; a.vehicle = null;
  if (a.suit) g.powers.removeArmor(a);
  a.sync = null; a.downAt = -9; a.outT = -1;
  a.vel.set(0, 0, 0); a.intent.x = a.intent.z = 0; a.intent.fire = a.intent.aim = a.intent.jump = false;
  a.char.bones.root.position.y = 0; a.char.bones.root.rotation.set(0, 0, 0);
  a.slots = [null, null, null, null]; a.cur = -1; a.refreshMesh();
  for (const k in a.ammo) a.ammo[k] = 0;
  for (const k in a.items) a.items[k] = 0;
  // a pessoa saiu do jogo enquanto estava morta: um bot assume
  if (!a.remote && a !== g.player && !g.replay) {
    if (a.human && g.net) a.human = false;
    const b = g.brains.get(a) || g.giveBrain(a);
    b.path = b.goal = b.target = b.ordem = b.goalItem = null; b.visible = false; b.state = 'idle'; b.seenAt = b.heard = -10;
    b.drop = { x: a.pos.x, z: a.pos.z };
  }
}

// facho de luz dourado que some para cima
function some(g, h) {
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = Math.max(0, 1 - p.getY(i) / h) ** 1.6; c.set([0.62 * k, 0.4 * k, 0.07 * k], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
function moeda(g, a) {
  const G = (moeda.g ||= { aro: new THREE.CylinderGeometry(0.42, 0.42, 0.09, 28).rotateX(Math.PI / 2), face: new THREE.CircleGeometry(0.36, 28), raio: some(new THREE.CylinderGeometry(0.2, 0.42, 9, 12, 4, true).translate(0, 4.5, 0), 9) });
  const m = new THREE.Group(), giro = new THREE.Group();
  giro.add(new THREE.Mesh(G.aro, (moeda.ouro ||= new THREE.MeshLambertMaterial({ color: '#ffd23f', emissive: '#6b4700' }))));
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const c = cv.getContext('2d'); c.fillStyle = '#ff3d73'; c.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const im = new Image(); im.onload = () => { c.drawImage(im, 0, 0, 128, 128); tex.needsUpdate = true; }; im.src = g.portraits[a.skin] || '';
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  for (const s of [0, Math.PI]) { const f = new THREE.Mesh(G.face, mat); f.rotation.y = s; f.position.z = s ? -0.05 : 0.05; giro.add(f); }
  m.add(giro);
  const r = new THREE.Mesh(G.raio, (moeda.luz ||= new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
  r.position.y = -0.9; m.add(r);
  return m;
}
