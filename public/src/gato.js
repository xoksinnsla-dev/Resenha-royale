// O gato do Pegue o Gato: aparece correndo, vai para o colo, anda atrás do dono e parte para cima de quem atacar ele.
import * as THREE from 'three';
import { part, ball, cyl, arm } from './powers.js';

export const GATO = { dura: 60, corre: 11.5, dano: 8, ritmo: 0.45, tempo: 3.6, alcance: 45 };
const clamp = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp;
const liso = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const giro = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

export function fazGato() {
  const g = new THREE.Group(), corpo = new THREE.Group(), cab = new THREE.Group(), pernas = [], rabo = [], L = '#f08a2c', C = '#ffb869', R = '#c4601a', B = '#fff3e2';
  g.add(corpo);
  part(corpo, ball(0.13, 14), L, 0, 0.27, -0.01).scale.set(0.95, 0.95, 1.65);
  part(corpo, ball(0.11, 12), B, 0, 0.24, 0.05).scale.set(0.85, 0.85, 1.35);
  for (const z of [-0.13, -0.04, 0.05]) part(corpo, ball(0.125, 12), R, 0, 0.285, z).scale.set(0.93, 0.93, 0.14);
  cab.position.set(0, 0.42, 0.2); corpo.add(cab);
  part(cab, ball(0.125, 16), L).scale.set(1.12, 0.95, 0.95);
  part(cab, ball(0.06, 10), B, 0, -0.035, 0.085).scale.set(1.25, 0.75, 0.8);
  part(cab, ball(0.016, 8), '#e8697a', 0, -0.012, 0.135);
  for (const x of [-0.035, 0, 0.035]) part(cab, ball(0.03, 8), R, x, 0.098, 0.05).scale.set(0.35, 0.5, 1.2);
  for (const s of [-1, 1]) {
    part(cab, ball(0.034, 10), '#d7f25a', s * 0.056, 0.02, 0.093).scale.set(1, 1.1, 0.6);
    part(cab, ball(0.019, 8), '#14100e', s * 0.054, 0.02, 0.111).scale.set(0.6, 1.25, 0.5);
    part(cab, ball(0.007, 6), '#ffffff', s * 0.05, 0.034, 0.121);
    const o = part(cab, cyl(0.004, 0.052, 0.1, 4), L, s * 0.082, 0.125, -0.005); o.rotation.set(-0.1, 0.785, -s * 0.28);
    part(cab, cyl(0.003, 0.033, 0.075, 4), '#f4a4a0', s * 0.08, 0.12, 0.012).rotation.set(-0.1, 0.785, -s * 0.28);
    for (const k of [-0.12, 0.12]) { const b = part(cab, cyl(0.0025, 0.0025, 0.13, 4), '#ffffff', s * 0.12, -0.03 + k * 0.12, 0.09); b.rotation.z = Math.PI / 2 + s * k * 1.6; }
  }
  for (const [x, z] of [[-0.07, 0.13], [0.07, 0.13], [-0.07, -0.14], [0.07, -0.14]]) {
    const p = new THREE.Group(); p.position.set(x, 0.22, z);
    part(p, cyl(0.034, 0.028, 0.18, 8), L, 0, -0.09, 0); part(p, ball(0.036, 8), B, 0, -0.19, 0.012).scale.set(1, 0.7, 1.3);
    corpo.add(p); pernas.push(p);
  }
  let pai = corpo;
  for (let i = 0; i < 5; i++) { const r = new THREE.Group(); r.position.set(0, i ? 0.075 : 0.32, i ? 0 : -0.2); part(r, cyl(0.022 - i * 0.002, 0.026 - i * 0.002, 0.09, 8), i % 2 ? R : i === 4 ? B : L, 0, 0.04, 0); pai.add(r); rabo.push(r); pai = r; }
  part(corpo, cyl(0.078, 0.084, 0.022, 14), '#3b5bff', 0, 0.36, 0.14).rotation.x = 0.7;
  part(corpo, ball(0.02, 8), '#ffd23f', 0, 0.31, 0.205);
  g.scale.setScalar(1.25);
  g.userData = { corpo, cab, pernas, rabo };
  return g;
}

// t: relógio, v: velocidade, garra: 0..1 quando está agarrado arranhando
export function mexeGato(g, t, v, garra = 0, colo = 0) {
  const { corpo, cab, pernas, rabo } = g.userData, r = Math.min(1, v / 5), f = t * (9 + v * 1.1);
  pernas.forEach((p, i) => {
    const frente = i < 2, q = Math.sin(f + (frente ? 0 : 2.4) + (i % 2) * 0.5);
    p.rotation.x = mix(mix(q * 0.95 * r, frente ? -1.2 + Math.sin(t * 34 + i * 2) * 0.7 : 0.6, garra), frente ? -0.5 : 0.5, colo); p.rotation.z = garra * (i % 2 ? -0.35 : 0.35);
  });
  corpo.position.y = Math.abs(Math.sin(f)) * 0.05 * r; corpo.rotation.x = Math.sin(f) * 0.13 * r;
  cab.rotation.set(-0.1 * r + garra * 0.35 + (r ? 0 : Math.sin(t * 0.8) * 0.12), r || garra ? 0 : Math.sin(t * 0.55) * 0.5, garra ? Math.sin(t * 27) * 0.2 : 0);
  rabo.forEach((x, i) => { x.rotation.x = i ? mix(0.22, -0.12, r) : mix(-0.35, -1.25, r); x.rotation.z = Math.sin(t * (garra ? 12 : 2.6) - i * 0.6) * 0.22; });
}

// dono: braços levantam o gato, mostram e colocam no chão
const pega = (a) => (b) => {
  const t = a.gatoT ?? 9, k = liso(t, 0.45, 0.7) * (1 - liso(t, 1.75, 2.05)), alto = liso(t, 0.75, 1.1) * (1 - liso(t, 1.45, 1.75)), ab = liso(t, 0.1, 0.45) * (1 - liso(t, 0.6, 0.95)) + liso(t, 1.6, 1.85) * (1 - liso(t, 1.95, 2.2));
  b.spine.rotation.x += 0.55 * ab; b.chest.rotation.x += 0.25 * ab; b.head.rotation.x -= 0.15 * ab;
  const w = Math.max(k, ab);
  if (w < 0.02) return;
  for (const [S, q] of [['L', 1], ['R', -1]]) {
    const A = b['arm' + S].quaternion.clone(), F = b['fore' + S].quaternion.clone(), y = mix(mix(-0.75, -0.35, k), 0.45, alto);
    arm(b, S, q * 0.18, y, 0.85, q * -0.22, y + 0.35 * alto, 0.95);
    b['arm' + S].quaternion.slerpQuaternions(A, b['arm' + S].quaternion.clone(), w); b['fore' + S].quaternion.slerpQuaternions(F, b['fore' + S].quaternion.clone(), w);
  }
};

export class Gatos {
  constructor(game) { this.game = game; this.root = new THREE.Group(); game.root.add(this.root); this.m = new Map(); }

  chama(a) {
    this.some(a);
    const g = fazGato(), s = Math.sin(a.yaw), c = Math.cos(a.yaw), G = { a, g, t: 0, vida: GATO.dura, est: 'vem', alvo: null, tick: 0, ag: 0, rel: Math.random() * 9, visto: a.lastHurt, x0: a.pos.x + s * 5 + c * 4, z0: a.pos.z + c * 5 - s * 4 };
    g.position.set(G.x0, a.pos.y, G.z0);
    g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    this.root.add(g); this.m.set(a, G);
    a.gatoT = 0; a.healing = null; a.pose = G.pose = pega(a);
    this.game.audio.miau(a.pos, a.isPlayer);
    return G;
  }
  some(a) { const G = this.m.get(a); if (!G) return; this.m.delete(a); this.root.remove(G.g); if (G.a.pose === G.pose) G.a.pose = null; G.a.gatoT = null; if (this.game.camDist(G.g.position) < 60) this.game.effects.burst(G.g.position, 8, ['#f08a2c', '#fff3e2'], { speed: 1.6, up: 1.4, size: 0.1, life: 0.5, g: 3 }); }
  ataca(a, alvo) {
    const G = this.m.get(a);
    if (!G || !alvo || G.est !== 'segue') return false;
    G.est = 'corre'; G.alvo = alvo; G.ag = 0; G.tick = 0;
    this.game.audio.miau(G.g.position, a.isPlayer || alvo.isPlayer, true);
    if (alvo.isPlayer) this.game.hud.toast(`O gato de ${a.name} vem te pegar!`, '#ffb26b');
    if (a.isPlayer) this.game.hud.toast(`O gato foi pra cima de ${alvo.name}!`, '#62f08a');
    return true;
  }

  update(dt) {
    const g = this.game, w = g.world;
    for (const G of [...this.m.values()]) {
      const a = G.a, p = G.g.position;
      G.t += dt; G.rel += dt;
      if (a.gatoT != null && (a.gatoT += dt) > 2.2) { a.gatoT = null; if (a.pose === G.pose) a.pose = null; }
      if (!a.alive || g.over || (G.vida -= dt) <= 0) { this.some(a); continue; }
      const chao = (x, z, y) => w.colliders.supportY(x, z, 0.12, y, 0.9, Math.max((w.agua(x, z) ?? -99) - 0.24, w.fundo(x, z)));
      let v = 0, colo = 0, garra = 0;
      if (G.est === 'vem') {
        const t = G.t, s = Math.sin(a.yaw), c = Math.cos(a.yaw), fx = a.pos.x + s * 0.5, fz = a.pos.z + c * 0.5, k = liso(t, 0, 0.55);
        if (t < 0.6) { p.set(mix(G.x0, fx, k), a.pos.y, mix(G.z0, fz, k)); p.y = chao(p.x, p.z, a.pos.y + 0.4); G.g.rotation.y = Math.atan2(fx - G.x0, fz - G.z0); v = 9; }
        else if (t < 1.9 && a.mode === 'ground' && !a.down) { // no colo: fica entre as duas mãos, virado para a frente
          a.char.bones.handL.getWorldPosition(_v); a.char.bones.handR.getWorldPosition(_w); _v.add(_w).multiplyScalar(0.5);
          const q = liso(t, 0.6, 0.78); p.set(mix(p.x, _v.x + s * 0.06, q), mix(p.y, _v.y - 0.36, q), mix(p.z, _v.z + c * 0.06, q)); G.g.rotation.y += giro(a.yaw + Math.PI - G.g.rotation.y) * Math.min(1, dt * 14); colo = 1;
        } else { G.est = 'segue'; p.y = chao(p.x, p.z, a.pos.y + 0.3); }
      } else if (G.est === 'corre' || G.est === 'agarra') {
        const o = G.alvo;
        if (!o?.alive || o.invisT > 0 || o.mode === 'plane' || Math.hypot(o.pos.x - a.pos.x, o.pos.z - a.pos.z) > GATO.alcance * 1.4) { G.est = 'segue'; G.alvo = null; }
        else if (G.est === 'corre') {
          const dx = o.pos.x - p.x, dz = o.pos.z - p.z, d = Math.hypot(dx, dz) || 1, st = Math.min(d, GATO.corre * dt);
          p.x += (dx / d) * st; p.z += (dz / d) * st; v = GATO.corre;
          p.y += (chao(p.x, p.z, p.y + 0.4) - p.y) * Math.min(1, dt * 14);
          G.g.rotation.y = Math.atan2(dx, dz);
          if ((G.ag += dt) > 6) { G.est = 'segue'; G.alvo = null; }
          else if (d < (o.raio ? 2.2 : 0.9)) { G.est = 'agarra'; G.ag = 0; G.tick = 0.1; }
        } else { // pendurado no rosto ou no peito, arranhando
          G.ag += dt; garra = 1;
          const r = o.raio ? 1.6 : 0.3, y = o.raio ? 2.1 : o.down ? 0.35 : o.crouching ? 0.55 : 0.85, s = Math.sin(o.face ?? o.yaw), c = Math.cos(o.face ?? o.yaw);
          p.lerp(_v.set(o.pos.x + s * r, o.pos.y + y, o.pos.z + c * r), Math.min(1, dt * 16)); G.g.rotation.y = Math.atan2(-s, -c);
          if ((G.tick -= dt) <= 0) {
            G.tick = GATO.ritmo;
            if (g.camDist(p) < 50) { g.effects.burst(_v.set(p.x, p.y + 0.3, p.z), 5, ['#ffffff', '#ffd23f', '#f08a2c'], { speed: 2.4, up: 1, size: 0.06, life: 0.3, g: 5 }); g.audio.swing(p, o.isPlayer || a.isPlayer); }
            if (!a.remote) g.powers.zap(a, o, GATO.dano, false, 'Gato', _v.set(p.x, p.y + 0.3, p.z), 0.6);
          }
          if (G.ag > GATO.tempo) { G.est = 'segue'; G.alvo = null; G.visto = a.lastHurt; g.audio.miau(p, a.isPlayer); }
        }
      }
      if (G.est === 'segue') {
        // de olho em quem machuca o dono
        const h = a.hurtBy;
        if (!a.remote && a.lastHurt > G.visto) { G.visto = a.lastHurt; if (h && h !== a && h.team !== a.team && h.alive && h.mode !== 'heli' && Math.hypot(h.pos.x - a.pos.x, h.pos.z - a.pos.z) < GATO.alcance && this.ataca(a, h)) g.manda('p', a.id, { w: 'ataca', t: h.id }); }
        const s = Math.sin(a.yaw), c = Math.cos(a.yaw), tx = a.pos.x + c * 0.85 - s * 0.7, tz = a.pos.z - s * 0.85 - c * 0.7, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
        const carro = a.mode === 'drive';
        if (d > 22 || carro || a.mode !== 'ground') { p.set(tx, a.pos.y, tz); G.g.visible = !carro && a.mode === 'ground'; }
        else {
          G.g.visible = !(a.invisT > 0 && a.team !== g.player.team);
          if (d > 0.35) { v = Math.min(GATO.corre, d * 4.5); p.x += (dx / d) * Math.min(d, v * dt); p.z += (dz / d) * Math.min(d, v * dt); }
          if (v < 0.8) v = 0;
          p.y += (chao(p.x, p.z, a.pos.y + 0.3) - p.y) * Math.min(1, dt * 12);
          G.g.rotation.y += giro((v ? Math.atan2(dx, dz) : a.yaw) - G.g.rotation.y) * Math.min(1, dt * 9);
        }
      }
      const longe = g.camDist(p) > 70;
      if (longe) G.g.visible = false; else { if (G.est !== 'segue') G.g.visible = true; if (G.g.visible) mexeGato(G.g, G.rel, v, garra, colo); }
    }
  }
  shadowSpots() { return [...this.m.values()].filter((G) => G.g.visible && G.est !== 'agarra').map((G) => ({ x: G.g.position.x, y: G.g.position.y, z: G.g.position.z, yaw: G.g.rotation.y })); }
  dispose() { for (const a of [...this.m.keys()]) { const G = this.m.get(a); this.root.remove(G.g); a.gatoT = null; } this.m.clear(); }
}
