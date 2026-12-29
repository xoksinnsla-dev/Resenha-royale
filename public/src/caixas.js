// Paredões de som em lugares fixos do mapa: quem liga toca a música, e os inimigos no alcance ficam de joelhos até ela acabar.
// Dá para desligar atirando na caixa.
import * as THREE from 'three';
import { Batch } from './assets.js';
import { distToRoad } from './layout.js';
import { kneel } from './powers.js';

export const CAIXAS = [[-33.1, 22.8], [105.2, 78.2], [-108.4, -106], [15.2, 209.6], [-102.9, 124.5], [-212.5, -7.5], [230.7, -10.9], [-26.8, -190.7], [59.7, -65.5], [-5.4, 140.9]].map(([x, z], i) => ({ x, z, i }));
export const SOM = { alcance: 18, dur: 27.6, espera: 60, vida: 160, perto: 2.6 };
const CORES = ['#ff3d73', '#37d6ff', '#ffd23f', '#62f08a', '#a45cff'];
const FALANTES = [[-0.62, 0.62, 0.42], [0.62, 0.62, 0.42], [-0.62, 1.52, 0.34], [0.62, 1.52, 0.34], [-0.78, 2.18, 0.15], [-0.42, 2.18, 0.15], [0.42, 2.18, 0.15], [0.78, 2.18, 0.15]];

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3();
const m4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
let modelo = null;
export const geometriaCaixa = () => geometria();
function geometria() {
  if (modelo) return modelo;
  const B = new Batch(), PI = Math.PI, cubo = new THREE.BoxGeometry(1, 1, 1), cil = (n) => new THREE.CylinderGeometry(1, 1, 1, n), aro = new THREE.TorusGeometry(1, 0.1, 8, 22), casca = '#23202c', quina = '#8e95a1';
  B.add(cubo, m4(0, 0.07, 0, 0, 0, 0, 2.9, 0.14, 1.25), '#5a4636');
  for (const s of [-1, 1]) {
    B.add(cubo, m4(s * 0.62, 1.24, -0.05, 0, 0, 0, 1.18, 2.24, 0.86), casca).add(cubo, m4(s * 0.62, 1.24, 0.385, 0, 0, 0, 1.08, 2.14, 0.02), '#322d3e');
    B.add(cubo, m4(s * 0.62, 1.05, 0.4, 0, 0, 0, 1.08, 0.035, 0.02), '#ff3d73').add(cubo, m4(s * 0.62, 1.93, 0.4, 0, 0, 0, 1.08, 0.035, 0.02), '#ffd23f');
    for (const x of [0.06, 1.18]) for (const y of [0.16, 2.32]) B.add(cubo, m4(s * x, y, 0.36, 0, 0, 0, 0.13, 0.13, 0.12), quina);
  }
  for (const [x, y, r] of FALANTES) {
    B.add(aro, m4(x, y, 0.41, 0, 0, 0, r), r > 0.3 ? quina : '#ffd23f').add(cil(22), m4(x, y, 0.39, PI / 2, 0, 0, r * 0.95, 0.03, r * 0.95), '#15131c');
    if (r > 0.3) for (let i = 0; i < 6; i++) B.add(cil(6), m4(x + Math.cos(i * PI / 3) * r, y + Math.sin(i * PI / 3) * r, 0.45, PI / 2, 0, 0, 0.022, 0.03, 0.022), '#d8dde4');
  }
  // corneta de cima, alça e a placa da resenha
  B.add(cubo, m4(0, 2.55, -0.05, 0, 0, 0, 1.9, 0.36, 0.5), '#ff3d73').add(cubo, m4(0, 2.55, 0.205, 0, 0, 0, 1.78, 0.26, 0.02), '#fff7ea');
  for (const s of [-1, 0, 1]) B.add(cubo, m4(s * 0.42, 2.55, 0.225, 0, 0, s * 0.2, 0.22, 0.08, 0.02), '#ff3d73');
  // mesinha com o botão
  B.add(cubo, m4(0, 0.55, 0.72, 0, 0, 0, 0.42, 0.9, 0.3), '#3b5bff').add(cubo, m4(0, 1.02, 0.72, 0.5, 0, 0, 0.44, 0.06, 0.36), '#2b2a4a');
  B.add(cil(16), m4(0, 1.07, 0.74, 0.5, 0, 0, 0.1, 0.06, 0.1), '#62f08a');
  for (let i = -1; i <= 1; i++) B.add(cil(8), m4(i * 0.12, 1.1, 0.62, 0.5, 0, 0, 0.022, 0.05, 0.022), '#ffd23f');
  return (modelo = B.build());
}

// chamado na montagem do mapa: vira parte do cenário, com colisor que sabe qual caixa é
export function poeCaixas(B) {
  for (const o of CAIXAS) {
    const dx = distToRoad(o.x + 1, o.z) - distToRoad(o.x - 1, o.z), dz = distToRoad(o.x, o.z + 1) - distToRoad(o.x, o.z - 1);
    o.yaw = Math.round(Math.atan2(-dx, -dz) / (Math.PI / 2)) * (Math.PI / 2); // reta com os eixos: o colisor encaixa certinho
    o.y = B.ground(o.x, o.z);
    B.batch(o.x, o.z).add(geometria(), m4(o.x, o.y, o.z, 0, o.yaw, 0));
    const s = Math.sin(o.yaw), c = Math.cos(o.yaw), cx = (x, z) => [o.x + c * x + s * z, o.z - s * x + c * z], caixa = (x0, z0, x1, z1, h) => { const [a, b] = cx(x0, z0), [d, e] = cx(x1, z1); B.col.add(Math.min(a, d), o.y - 0.5, Math.min(b, e), Math.max(a, d), o.y + h, Math.max(b, e), { caixa: o.i }); };
    caixa(-1.22, -0.5, 1.22, 0.42, 2.75); caixa(-0.22, 0.42, 0.22, 0.9, 1.05);
    B.reserve(o.x - 2.6, o.z - 2.6, o.x + 2.6, o.z + 2.6);
  }
}

export class Caixas {
  constructor(game) {
    this.game = game;
    this.root = new THREE.Group(); game.root.add(this.root);
    this.l = game.x4 ? [] : CAIXAS.map((o) => ({ ...o, ate: -1, livre: 0, quem: null, vida: SOM.vida, h: null, m: null }));
    this.presos = new Set();
  }
  agora() { return this.game.agora(); }

  // caixa ao alcance da mão, pronta para ligar
  perto(a) {
    if (!a.alive || a.down || a.mode !== 'ground') return null;
    const t = this.agora();
    return this.l.find((c) => t >= c.livre && t > c.ate && Math.hypot(c.x + Math.sin(c.yaw) * 0.9 - a.pos.x, c.z + Math.cos(c.yaw) * 0.9 - a.pos.z) < SOM.perto && Math.abs(c.y - a.pos.y) < 2) || null;
  }
  ativas() { const t = this.agora(); return this.l.filter((c) => c.quem && t < c.ate); }

  liga(a, c, when = this.agora(), far = false) {
    if (!c || !a || (c.quem && when < c.ate)) return false;
    Object.assign(c, { quem: a, desde: when, ate: when + SOM.dur, livre: when + SOM.dur + SOM.espera, vida: SOM.vida });
    const g = this.game, p = g.player, d = Math.hypot(c.x - p.pos.x, c.z - p.pos.z);
    if (!far) g.manda('S', a.id, c.i, +when.toFixed(2));
    this.monta(c);
    g.noise(a);
    if (p.alive && a.team !== p.team && d < SOM.alcance) g.hud.banner('DE JOELHOS!', `${a === p ? 'Você' : a.name} ligou o paredão`, '#ff6b5b', 3);
    else if (a === p) g.hud.banner('PAREDÃO LIGADO!', 'Inimigos perto ficam parados até a música acabar', '#62f08a', 2.6);
    else if (d < 80) g.hud.toast(a.team === p.team ? `${a.name} ligou o paredão` : 'Ligaram um paredão! Atire na caixa para desligar', a.team === p.team ? '#62f08a' : '#ffb26b');
    return true;
  }
  desliga(c, quem, far = false) {
    if (!c?.quem || this.agora() >= c.ate) return;
    c.ate = this.agora();
    if (!far && quem) this.game.manda('S', quem.id, c.i, -1);
    this.game.audio.clank({ x: c.x, z: c.z }, quem === this.game.player, 0.5);
    this.game.effects.burst(_v.set(c.x + Math.sin(c.yaw) * 0.5, c.y + 1.4, c.z + Math.cos(c.yaw) * 0.5), 22, ['#ffd23f', '#ffffff', '#8e95a1'], { speed: 4, up: 2, size: 0.1, life: 0.6, g: 7 });
    if (quem === this.game.player) this.game.hud.toast('Paredão desligado!', '#62f08a');
  }
  // tiro na caixa: cada aparelho conta o dano dos seus
  tiro(a, i, dano) { const c = this.l[i]; if (!c?.quem || a.remote || a.team === c.quem.team || this.agora() >= c.ate) return; c.vida -= dano; if (c.vida <= 0) this.desliga(c, a); }

  // luzes e cones que pulam com a música
  monta(c) {
    if (c.m) return;
    const g = new THREE.Group(), cones = [];
    g.position.set(c.x, c.y, c.z); g.rotation.y = c.yaw;
    for (const [x, y, r] of FALANTES) {
      const k = new THREE.Mesh(coneGeo(), new THREE.MeshLambertMaterial({ color: '#2f2b3a', emissive: CORES[cones.length % 5], emissiveIntensity: 0.4 }));
      k.position.set(x, y, 0.42); k.scale.set(r * 0.86, r * 0.86, r * 0.5); k.userData.r = r; g.add(k); cones.push(k);
    }
    const anel = new THREE.Mesh(new THREE.RingGeometry(SOM.alcance - 0.35, SOM.alcance, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3d73', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
    const onda = new THREE.Mesh(anel.geometry, anel.material.clone());
    anel.position.y = onda.position.y = 0.25; g.add(anel, onda);
    c.m = g; c.cones = cones; c.anel = anel; c.onda = onda; c.nota = 0;
    this.root.add(g);
  }
  tira(c) {
    c.h?.stop(); c.h = null; c.quem = null;
    if (!c.m) return;
    this.root.remove(c.m);
    for (const k of c.cones) k.material.dispose();
    c.anel.geometry.dispose(); c.anel.material.dispose(); c.onda.material.dispose();
    c.m = null;
  }

  update(dt) {
    const g = this.game, t = this.agora(), vale = new Set();
    for (const c of this.l) {
      if (!c.quem) continue;
      if (t >= c.ate || g.over) { this.tira(c); continue; }
      const u = t - c.desde, batida = Math.pow(1 - ((u * 2.1) % 1), 2.4), perto = Math.hypot(c.x - g.camera.position.x, c.z - g.camera.position.z);
      c.h ||= g.audio.fonte?.('tomate', u);
      c.h?.volume(Math.pow(Math.max(0, 1 - perto / 85), 1.5) * 0.85);
      c.m.visible = perto < 160;
      for (const [i, k] of c.cones.entries()) { const b = i < 4 ? batida : Math.pow(1 - ((u * 4.2) % 1), 2); k.position.z = 0.42 + b * k.userData.r * 0.3; k.material.emissiveIntensity = 0.25 + b * 1.1; k.material.emissive.set(CORES[(i + Math.floor(u * 2.1)) % 5]); }
      const s = (u * 0.7) % 1;
      c.onda.scale.set(0.08 + s * 0.92, 1, 0.08 + s * 0.92); c.onda.material.opacity = (1 - s) * 0.6;
      if ((c.nota -= dt) <= 0 && perto < 60) { c.nota = 0.22; g.effects.burst(_v.set(c.x + (Math.random() - 0.5) * 2, c.y + 2.8, c.z + (Math.random() - 0.5) * 2), 2, CORES, { speed: 1, up: 1.8, size: 0.14, life: 1.2, g: -0.6 }); }
      for (const o of g.actors) {
        if (!o.alive || o.team === c.quem.team || o.mode !== 'ground' || o.down || o.pego || o.fin || o.locked || Math.hypot(o.pos.x - c.x, o.pos.z - c.z) > SOM.alcance || Math.abs(o.pos.y - c.y) > 7) continue;
        vale.add(o);
        o.stunT = 0.4;
        if (this.presos.has(o)) continue;
        this.presos.add(o);
        o.vel.set(0, 0, 0); o.healing = o.reloadT = o.emote = o.reviving = null;
        o.intent.x = o.intent.z = 0; o.intent.fire = o.intent.aim = o.intent.sprint = o.intent.crouch = o.crouching = false;
        o.pose = kneel;
        if (o === g.player && c.quem !== o && u > 0.5) g.hud.banner('DE JOELHOS!', 'Você entrou no alcance do paredão', '#ff6b5b', 2.4);
      }
    }
    for (const o of this.presos) if (!vale.has(o)) { this.presos.delete(o); if (o.stunT <= 0.41) o.stunT = 0; if (o.pose === kneel) { o.pose = null; o.char.bones.root.position.y = 0; } }
  }

  mapa(c, toX, toY, s, perto) {
    const t = this.agora();
    for (const o of this.l) {
      if (!perto(o)) continue;
      const x = toX(o.x), y = toY(o.z), on = o.quem && t < o.ate;
      c.fillStyle = on ? '#ff3d73' : t < o.livre ? '#8e95a1' : '#a45cff'; c.strokeStyle = '#1b1530'; c.lineWidth = s * 0.3;
      c.beginPath(); c.roundRect(x - s * 0.55, y - s * 0.8, s * 1.1, s * 1.6, s * 0.2); c.stroke(); c.fill();
      c.fillStyle = '#fff7ea'; c.beginPath(); c.arc(x, y + s * 0.25, s * 0.34, 0, 7); c.arc(x, y - s * 0.42, s * 0.17, 0, 7); c.fill();
      if (on) { c.strokeStyle = 'rgba(255,61,115,.8)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, Math.abs(toX(o.x + SOM.alcance) - x), 0, 7); c.stroke(); }
    }
  }
  dispose() { for (const c of this.l) this.tira(c); this.presos.clear(); }
}
const coneGeo = () => (coneGeo.g ||= new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2));
