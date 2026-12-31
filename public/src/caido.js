// Quem está caído: rastejar com força e dar o bote. E a finalização com faca em quem caiu (sem sangue).
import * as THREE from 'three';
import { part, box, arm } from './powers.js';

const clamp = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp;
const liso = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const giro = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _p = new THREE.Vector3(), _q = new THREE.Vector3();
export const BOTE = { carga: 0.5, espera: 0.9, v0: 5, v1: 13, alto: 2.7, forca: 2.5 };
export const DESL = { v: 10.8, dur: 1.05, espera: 0.7, min: 4.4 }; // correu e agachou: desliza
export const FIM = { alcance: 1.95, dur: 2.55, golpe: 1.78, atras: 0.44 };

// planos da câmera na finalização, medidos a partir de quem está caído
export const PLANOS = [
  { end: 0.98, pos: [1.75, 0.95, 1.55], pos2: [1.5, 0.95, 1.75], look: [0, 0.75, -0.25], fov: 50 },
  { end: 1.74, pos: [-0.95, 0.85, 1.5], pos2: [-0.75, 0.9, 1.35], look: [0, 0.95, -0.1], fov: 42 },
  { end: 2.7, pos: [2.0, 0.7, 1.3], pos2: [2.3, 0.85, 1.6], look: [0, 0.7, -0.1], fov: 52 },
].map((s, i, l) => ({ ...s, from: i ? l[i - 1].end : 0 }));

// ---------------------------------------------------------------- rastejar com força e o bote
// segurando: engatinha mais rápido e junta impulso; soltou: pula para a frente
export function impulso(a, segura, dt) {
  a.boteCd = Math.max(0, (a.boteCd || 0) - dt);
  if (!a.down || !a.alive || a.pego) { a.carga = 0; return; }
  if (segura) { if (a.onGround) a.carga = Math.min(1, (a.carga || 0) + dt / BOTE.carga); return; }
  const c = a.carga || 0;
  a.carga = 0;
  if (c < 0.12 || a.boteCd > 0 || !a.onGround) return;
  const v = mix(BOTE.v0, BOTE.v1, c);
  a.vel.set(Math.sin(a.yaw) * v, mix(1.8, BOTE.alto + 0.9, c), Math.cos(a.yaw) * v);
  a.onGround = false;
  a.boteCd = BOTE.espera;
  a.game.audio.jump?.();
  a.game.effects.dust(_p.set(a.pos.x, a.pos.y + 0.05, a.pos.z), 7);
  a.barriga = 0.55; // cai de barriga e ainda escorrega
}

// correndo, agachou: escorrega para a frente (ladeira abaixo vai mais longe). Devolve a velocidade, ou 0
export function desliza(a, dt) {
  a.deslCd = Math.max(0, (a.deslCd || 0) - dt);
  const it = a.intent, v = a.vel, sp = Math.hypot(v.x, v.z), g = a.game;
  let d = a.desl;
  if (!d) {
    const novo = it.crouch && !a.jaAgachou;
    if (a.onGround) a.jaAgachou = it.crouch;
    if (!novo || !a.isPlayer || a.down || a.deslCd > 0 || !a.onGround || sp < DESL.min || a.healing || a.slowT > 0) return 0;
    d = a.desl = { t: 0, x: v.x / sp, z: v.z / sp, px: a.pos.x, pz: a.pos.z, v0: Math.max(DESL.v, sp * 1.25), po: 0 };
    a.emote = null;
    g.audio.desliza?.(a.pos, true); g.effects.dust(_p.set(a.pos.x, a.pos.y + 0.05, a.pos.z), 9);
  }
  const T = g.world.terrain, cai = clamp((T.heightAt(a.pos.x, a.pos.z) - T.heightAt(a.pos.x + d.x, a.pos.z + d.z)) * 1.6, -1, 0.72);
  // bateu em alguma coisa, levantou ou saiu do chão: acabou
  const andou = Math.hypot(a.pos.x - d.px, a.pos.z - d.pz); d.px = a.pos.x; d.pz = a.pos.z;
  d.t += dt * (1 - cai);
  if (d.t >= DESL.dur || !it.crouch || a.down || !a.onGround || (d.po > 0.1 && andou < (d.v || 0) * dt * 0.25)) { a.desl = null; a.deslCd = DESL.espera; a.jaAgachou = it.crouch; return 0; }
  d.po += dt;
  const l = Math.hypot(it.x, it.z);
  if (l > 0.2) { const k = Math.min(1, dt * 1.6), s = a.invertT > 0 ? -1 : 1; d.x += ((it.x / l) * s - d.x) * k; d.z += ((it.z / l) * s - d.z) * k; const n = Math.hypot(d.x, d.z) || 1; d.x /= n; d.z /= n; }
  if (Math.random() < dt * 26) g.effects.dust(_p.set(a.pos.x, a.pos.y + 0.04, a.pos.z), 2);
  return (d.v = mix(d.v0, 4.2, (d.t / DESL.dur) ** 1.7));
}

// caído: apoiado nos joelhos e nas mãos, engatinha; carregando, encolhe; no bote, estica todo
export function engatinha(b, a, t, sp) {
  const w = Math.sin(t * (7 + sp * 1.6)) * Math.min(1, sp), c = a.carga || 0, ar = (a.boteK = (a.boteK || 0) + ((a.onGround && sp < 3.6 ? 0 : 1) - (a.boteK || 0)) * 0.3);
  b.root.position.y = -0.33 - 0.05 * c + 0.12 * ar;
  b.root.position.z -= 0.14 * c;
  b.root.rotation.x += 0.42 * ar;
  b.spine.rotation.x = 0.95 + 0.18 * c - 0.35 * ar; b.chest.rotation.set(0.35 + 0.1 * c - 0.2 * ar, w * 0.12, 0); b.head.rotation.set(-0.85 - 0.12 * c - 0.1 * ar, 0, 0);
  for (const [S, q] of [['L', 1], ['R', -1]]) {
    b['thigh' + S].rotation.set(mix(-1.15 + q * w * 0.3 - 0.35 * c, 0.1 + q * 0.12, ar), 0, q * 0.12);
    b['shin' + S].rotation.set(mix(1.85 + 0.2 * c, 0.35, ar), 0, 0);
    b['foot' + S].rotation.set(0.6 * ar, 0, 0);
    b['arm' + S].rotation.set(0, q * mix(-1.35 + w * 0.25 * q, -1.45, ar), q * mix(-0.25, 0.95, ar));
    b['fore' + S].rotation.set(0, q * mix(-0.25 - 0.25 * c, -0.1, ar), 0);
  }
}

// ---------------------------------------------------------------- finalização
// meia-lua deitada, fina nas pontas
const riscoGeo = () => (riscoGeo.g ||= (() => {
  const P = [], n = 18;
  for (let i = 0; i < n; i++) { const a = (k) => -1.15 + (2.3 * k) / n, w = (k) => 0.075 * Math.sin((Math.PI * k) / n), q = (k, d) => [Math.sin(a(k)) * (0.36 + d * w(k)), 0, Math.cos(a(k)) * (0.36 + d * w(k))]; P.push(...q(i, 0), ...q(i, 1), ...q(i + 1, 1), ...q(i, 0), ...q(i + 1, 1), ...q(i + 1, 0)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.rotateX(0.35); return g;
})());
function faca() {
  const g = new THREE.Group();
  part(g, box(0.035, 0.035, 0.12), '#26222b', 0, 0, 0.0); part(g, box(0.05, 0.075, 0.018), '#8b909a', 0, 0, 0.066);
  part(g, box(0.012, 0.042, 0.17), '#e8edf3', 0, 0, 0.155, { emissive: '#56606c' }); part(g, box(0.011, 0.028, 0.05), '#e8edf3', 0, 0.006, 0.255, { emissive: '#56606c' });
  g.position.set(-0.075, -0.01, 0.02);
  return g;
}

export class Finaliza {
  constructor(game) { this.game = game; this.lista = []; }

  // inimigo caído ao alcance
  alvo(a) {
    if (!a.alive || a.down || a.mode !== 'ground' || a.locked || a.stunT > 0 || a.fin || this.game.over) return null;
    let m = null, md = FIM.alcance ** 2;
    for (const o of this.game.actors) {
      if (!o.alive || !o.down || o.team === a.team || o.pego || Math.abs(o.pos.y - a.pos.y) > 1) continue;
      const d = o.pos.distanceToSquared(a.pos);
      if (d < md) { md = d; m = o; }
    }
    return m;
  }

  comeca(a, v, far = false, yaw = null) {
    const g = this.game;
    if (!a?.alive || !v?.alive || a.fin || v.pego) return false;
    if (yaw == null) { // atrás dele precisa caber alguém; se tiver parede, vira para o lado livre
      yaw = v.face ?? v.yaw;
      for (const k of [0, 1.57, -1.57, 3.14]) { const y = yaw + k, h = g.world.colliders.raycast(v.pos.x, v.pos.y + 0.6, v.pos.z, -Math.sin(y), 0, -Math.cos(y), 0.95); if (!h) { yaw = y; break; } }
      yaw = giro(yaw);
    }
    const f = { a, v, t: 0, yaw, x: a.pos.x, z: a.pos.z, y: a.pos.y, ya: a.yaw, faca: null, feito: {} };
    a.fin = f; v.pego = f;
    this.lista.push(f);
    a.healing = a.reloadT = a.emote = a.reviving = null;
    a.intent.fire = a.intent.aim = a.intent.jump = false; a.vel.set(0, 0, 0); v.vel.set(0, 0, 0);
    a.crouching = false;
    a.pose = (b) => poseFaca(b, a, f);
    if (!far) g.manda('F', a.id, v.id, +yaw.toFixed(3));
    if (v.isPlayer) g.hud.banner('ESTÃO TE FINALIZANDO!', a.name, '#ff5d7a', 1.6);
    return true;
  }

  larga(f, far = false) {
    const i = this.lista.indexOf(f);
    if (i < 0) return;
    this.lista.splice(i, 1);
    f.faca?.parent?.remove(f.faca);
    if (f.risco) { this.game.root.remove(f.risco); f.risco.material.dispose(); f.risco = null; }
    if (f.a.fin === f) { f.a.fin = null; if (f.a.alive) f.a.pose = null; }
    if (f.v.pego === f) f.v.pego = null;
    if (!far && !f.a.remote && f.t < FIM.golpe) this.game.manda('F', f.a.id, -1, 0);
  }

  update(dt) {
    const g = this.game;
    for (const f of [...this.lista]) {
      const { a, v } = f, t = (f.t += dt), antes = t < FIM.golpe;
      // quem finaliza caiu, ou levantaram a vítima a tempo: cancela
      if (!a.alive || a.down || a.mode !== 'ground' || g.over || (antes && (!v.alive || !v.down))) { this.larga(f, a.remote); continue; }
      const k = liso(t, 0.05, 0.42), s = Math.sin(f.yaw), c = Math.cos(f.yaw), near = g.camDist(a.pos) < 45, som = (n, q, fn) => { if (!f.feito[n] && t >= q) { f.feito[n] = true; if (near) fn(); } };
      if (v.alive) { v.yaw = v.face + giro(f.yaw - v.face) * Math.min(1, dt * 8); v.vel.set(0, 0, 0); }
      if (!f.solo) f.solo = v.pos.clone();
      const ax = f.solo.x - s * FIM.atras, az = f.solo.z - c * FIM.atras;
      if (!a.remote || t > 0) { a.pos.x = mix(f.x, ax, k); a.pos.z = mix(f.z, az, k); a.pos.y = mix(f.y, f.solo.y, k); a.vel.set(0, 0, 0); a.yaw = f.ya + giro(f.yaw - f.ya) * k; }
      if (a.isPlayer) g.ctl.yaw = a.yaw;
      if (!f.faca && t > 0.62) { f.faca = faca(); a.char.bones.handR.add(f.faca); }
      if (f.faca) f.faca.visible = t < 2.32;
      som('puxa', 0.62, () => g.audio.clank(a.pos, a.isPlayer || v.isPlayer, 2.1));
      som('corta', FIM.golpe - 0.1, () => {
        g.audio.swing(a.pos, a.isPlayer || v.isPlayer); g.audio.clank(a.pos, a.isPlayer || v.isPlayer, 1.7);
        // risco de luz do golpe
        f.risco = new THREE.Mesh(riscoGeo(), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, depthTest: false, fog: false }));
        f.risco.position.set(f.solo.x + s * 0.02, f.solo.y + 0.86, f.solo.z + c * 0.02); f.risco.rotation.set(0, f.yaw, 0.1); f.risco.renderOrder = 7; g.root.add(f.risco);
        if (a.isPlayer || v.isPlayer) g.ctl.shake = 0.07;
      });
      if (f.risco) { const u = (t - FIM.golpe + 0.1) / 0.3; f.risco.scale.set(0.7 + u * 0.7, 1, 0.8 + u * 0.6); f.risco.material.opacity = Math.max(0, 1 - u * u); if (u >= 1) { g.root.remove(f.risco); f.risco.material.dispose(); f.risco = null; } }
      if (t >= FIM.golpe && !f.foi) {
        f.foi = true;
        if (v.pego === f) v.pego = null;
        if (v.alive && v.down && !v.remote) { v.hp = 0; v.die(a, { weapon: 'Faca' }); }
        v.fall = 1; v.deJoelho = true;
      }
      if (t >= FIM.dur) this.larga(f, true);
    }
  }
}

// quem finaliza: chega por trás, tira a faca do bolso, segura a testa e passa a lâmina
export function poseFaca(b, a, f) {
  const t = f.t, k = liso(t, 0.25, 0.55), fim = liso(t, 2.05, 2.45), q = k * (1 - fim), A = a.anim;
  if (t < 0.42) { const w = Math.sin(t * 16) * 0.55 * (1 - k); b.thighL.rotation.x += w; b.thighR.rotation.x -= w; b.shinL.rotation.x += 0.4 * (1 - k); }
  else { b.hips.position.y -= 0.19 * q; A.foot('L', 0, 0.12 * q, 0, 0.12); A.foot('R', 0, -0.2 * q, 0.3 * q, 0.1); }
  b.spine.rotation.x = 0.2 * q; b.chest.rotation.set(0.08 * q, 0, 0); b.head.rotation.set(0.28 * q, 0.1 * q, 0);
  // mão direita: bolso → lâmina no alto → na frente do pescoço → corte → guarda no bolso
  const R = seq(t, [[0, -0.35, -0.95, 0, -0.3, -0.95, 0.1], [0.42, -0.5, -0.75, -0.35, -0.1, -0.75, 0.35], [0.62, -0.5, -0.75, -0.3, -0.1, -0.75, 0.35], [0.9, -0.75, 0.05, 0.55, -0.15, 0.75, 0.6],
    [1.12, -0.75, 0.05, 0.55, -0.15, 0.75, 0.6], [1.45, -0.35, -0.24, 0.92, 0.85, -0.02, 0.5], [1.66, -0.3, -0.22, 0.93, 0.9, 0, 0.42], [1.82, -0.85, -0.05, 0.55, -0.7, 0.05, 0.7],
    [2.05, -0.8, -0.35, 0.4, -0.5, -0.2, 0.8], [2.32, -0.5, -0.75, -0.3, -0.1, -0.75, 0.35], [2.55, -0.35, -0.95, 0, -0.3, -0.95, 0.1]]);
  const L = seq(t, [[0, 0.35, -0.95, 0, 0.3, -0.95, 0.1], [0.42, 0.35, -0.8, 0.2, 0.3, -0.8, 0.3], [0.85, 0.4, 0.42, 0.8, -0.5, 0.62, 0.55], [1.75, 0.4, 0.45, 0.78, -0.55, 0.6, 0.52], [1.98, 0.5, -0.3, 0.8, 0.3, -0.2, 0.9], [2.4, 0.35, -0.95, 0, 0.3, -0.95, 0.1]]);
  arm(b, 'R', ...R); arm(b, 'L', ...L);
  b.chest.rotation.y = -0.3 * liso(t, 0.62, 0.9) * (1 - liso(t, 1.12, 1.45)) + 0.28 * liso(t, 1.4, 1.66) * (1 - liso(t, 1.66, 1.82)) - 0.25 * liso(t, 1.66, 1.84) * (1 - fim);
}
function seq(t, l) {
  let i = 0; while (i < l.length - 2 && t >= l[i + 1][0]) i++;
  const p = l[i], q = l[i + 1], k = liso(t, p[0], q[0]);
  return p.slice(1).map((v, j) => mix(v, q[j + 1], k));
}

// quem caiu: é puxado para trás e fica de joelhos, segurando o braço
export function poseVitima(b, a) {
  const t = a.pego.t, k = liso(t, 0.5, 0.95), tr = Math.sin(t * 31) * 0.025 * k;
  b.root.position.y = -0.33 + 0.02 * k;
  b.root.position.z += 0.02 * k;
  b.spine.rotation.x = mix(0.95, -0.1, k); b.chest.rotation.set(mix(0.35, -0.12, k), tr, 0); b.head.rotation.set(mix(-0.85, -0.42, k), tr * 2, 0);
  for (const [S, q] of [['L', 1], ['R', -1]]) {
    b['thigh' + S].rotation.set(mix(-1.15, 0.08, k), 0, q * 0.14); b['shin' + S].rotation.set(mix(1.85, 1.5, k), 0, 0); b['foot' + S].rotation.set(0.5 * k, 0, 0);
    b['arm' + S].rotation.set(0, q * -1.35, q * -0.25); b['fore' + S].rotation.set(0, q * -0.25, 0);
  }
  if (k > 0.02) for (const [S, q] of [['L', 1], ['R', -1]]) {
    const A = b['arm' + S].quaternion.clone(), F = b['fore' + S].quaternion.clone();
    arm(b, S, q * 0.7, -0.35, 0.6, q * -0.35 + tr * 3, 0.85, 0.35);
    b['arm' + S].quaternion.slerpQuaternions(A, b['arm' + S].quaternion.clone(), k); b['fore' + S].quaternion.slerpQuaternions(F, b['fore' + S].quaternion.clone(), k);
  }
}
