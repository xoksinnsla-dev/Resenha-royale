// Água de verdade para os jogadores: afundar, boiar, nadar, e as ondas que cada um faz no mar e na fonte.
import * as THREE from 'three';
import { arm } from './powers.js';
import { onda } from './ondas.js';

const clamp = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp;
const _v = new THREE.Vector3();
// fundo: quanto do corpo fica embaixo da linha d'água; limite: até onde dá para nadar a partir do centro da ilha
export const NADO = { fundo: 1.05, anda: 3.1, corre: 4.5, limite: 322 };

const GOTA = ['#ffffff', '#dff3ff', '#a9dcf2'];
export function espirra(g, x, y, z, n, forca = 1) {
  n = Math.round(n * 1.6);
  g.effects.burst(_v.set(x, y + 0.05, z), n, GOTA, { speed: 1.7 * forca, up: 1.9 * forca, size: 0.022 + 0.012 * forca, life: 0.6, g: 9 });
}

// ---------------------------------------------------------------- física de quem nada
// chegou na água funda: v é a velocidade da queda
export function entraNaAgua(a, v = 0) {
  const g = a.game, sup = g.world.agua(a.pos.x, a.pos.z) ?? 0, k = clamp(-v / 9, 0.25, 2);
  a.nada = true; a.empurra = 0; a.onGround = true; a.crouching = false;
  a.vel.y = clamp(v * 0.45, -7, 0);
  a.reloadT = null; a.healing = null; a.emote = null;
  mergulho(a, sup, k);
}
export function mergulho(a, sup, k) {
  const g = a.game;
  onda(a.pos.x, a.pos.z, 0.7 + k * 0.7);
  if (g.camDist(a.pos) > 60) return;
  espirra(g, a.pos.x, sup, a.pos.z, Math.round(10 + 14 * k), 0.8 + k * 0.7);
  g.audio.mergulho(a.pos, a.isPlayer, k);
}
export function fisicaNado(a, dt) {
  const g = a.game, w = g.world, it = a.intent, p = a.pos, v = a.vel, M = g.ev.mod(a);
  let dx = it.x, dz = it.z; if (a.invertT > 0) { dx = -dx; dz = -dz; }
  const l = Math.hypot(dx, dz); if (l > 1) { dx /= l; dz /= l; }
  a.crouching = false; a.healing = null; a.reloadT = null;
  let vel = (a.down ? 1.1 : it.sprint ? NADO.corre : NADO.anda) * M.vel * (a.isPlayer && !a.down ? g.pets?.corre || 1 : 1);
  if (a.boostT > 0) vel *= 1.2; if (a.slowT > 0) { a.slowT -= dt; vel *= 0.6; }
  const k = 1 - Math.exp(-(l > 0.1 ? 3.6 : 1.9) * dt);
  v.x += (dx * vel - v.x) * k; v.z += (dz * vel - v.z) * k;
  const x0 = p.x, z0 = p.z, bateu = w.colliders.moveXZ(p, v.x * dt, v.z * dt, 0.34, 1.35, 0.25);
  if (Math.max(Math.abs(p.x), Math.abs(p.z)) > NADO.limite) { p.x = x0; p.z = z0; if (a.isPlayer && !(a.avisoMar > g.time)) { a.avisoMar = g.time + 6; g.hud.toast('Mar aberto demais: volte para a ilha', '#8ff0ff'); } }
  const sup = w.agua(p.x, p.z), chao = w.colliders.supportY(p.x, p.z, 0.24, p.y, 0.55, w.fundo(p.x, p.z));
  // ficou raso: põe o pé no chão e sai andando
  if (sup == null || chao > sup - NADO.fundo + 0.04) { a.nada = false; a.onGround = true; v.y = 0; p.y = Math.max(p.y, chao); return; }
  const alvo = sup - (a.down ? 0.62 : NADO.fundo) + Math.sin(g.time * 1.9 + a.id) * 0.035;
  v.y += (alvo - p.y) * 34 * dt; v.y *= Math.exp(-5.2 * dt); p.y = Math.max(p.y + v.y * dt, sup - 2.1);
  a.onGround = true;
  // encostou na beirada e continua empurrando (ou pulou): sobe
  a.empurra = bateu && l > 0.35 ? (a.empurra || 0) + dt : 0;
  if (!a.down && (it.jump || a.empurra > 0.2)) {
    if (a.trepa(l > 0.1 ? dx : Math.sin(a.yaw), l > 0.1 ? dz : Math.cos(a.yaw), it.jump ? undefined : 2.2)) return;
    if (it.jump) { v.y = 4.4; p.y = sup - 0.95; a.nada = false; a.onGround = false; espirra(g, p.x, sup, p.z, 12, 1); onda(p.x, p.z, 1); if (a.isPlayer) g.audio.mergulho(p, true, 0.4); }
    a.empurra = 0;
  }
}

// ---------------------------------------------------------------- aparência: roda em todos os aparelhos
// k: 0 parado boiando, 1 nadando crawl
export function pintaNado(a, dt, perto) {
  const g = a.game, sp = Math.hypot(a.vel.x, a.vel.z), quer = clamp((sp - 0.5) / 1.7, 0, 1) * (a.down ? 0.4 : 1);
  a.nadaK = (a.nadaK ?? 0) + (quer - (a.nadaK ?? 0)) * (1 - Math.exp(-dt * 5));
  const antes = a.braca || 0; a.braca = antes + dt * mix(2.1, 3.1 + sp * 0.85, a.nadaK);
  if (!perto) return;
  const sup = g.world.agua(a.pos.x, a.pos.z) ?? a.pos.y + NADO.fundo, s = Math.sin(a.face), c = Math.cos(a.face);
  // cada braçada levanta água de um lado
  if (Math.floor(antes / Math.PI) !== Math.floor(a.braca / Math.PI)) {
    const q = Math.floor(a.braca / Math.PI) % 2 ? 1 : -1, f = 0.95 * a.nadaK + 0.25, x = a.pos.x + s * f + c * q * 0.26, z = a.pos.z + c * f - s * q * 0.26;
    onda(x, z, 0.35 + 0.45 * a.nadaK);
    if (a.nadaK > 0.35) { espirra(g, x, sup, z, 5, 0.75); g.audio.bracada(a.pos, a.isPlayer); }
  }
  // batida de perna
  a.pernada = (a.pernada || 0) - dt;
  if (a.nadaK > 0.4 && a.pernada <= 0) { a.pernada = 0.13; espirra(g, a.pos.x - s * 0.78, sup, a.pos.z - c * 0.78, 2, 0.8); }
  a.rastro = (a.rastro || 0) - dt;
  if (a.rastro <= 0) { a.rastro = mix(0.9, 0.3, a.nadaK); onda(a.pos.x - s * 0.35 * a.nadaK, a.pos.z - c * 0.35 * a.nadaK, 0.4 + 0.35 * a.nadaK); }
}
// crawl deitado na superfície; parado, em pé na água mexendo braços e pernas
export function poseNado(b, a) {
  const k = a.nadaK || 0, f = a.braca || 0, t = a.game.time, rola = Math.sin(f);
  b.root.rotation.set(mix(0.14, 1.36, k), 0, 0); b.root.position.y = mix(0, 0.83, k) + Math.sin(f * 2) * 0.018 * k; b.root.position.z = mix(-0.08, -0.78, k);
  b.hips.rotation.set(0, 0, 0); b.spine.rotation.set(-0.06 * k, rola * 0.2 * k, 0); b.chest.rotation.set(-0.1 * k, rola * 0.22 * k, 0);
  b.neck.rotation.set(-0.3 * k, 0, 0); b.head.rotation.set(mix(-0.08, -0.62, k), -rola * 0.3 * k, 0);
  for (const [S, q] of [['L', 1], ['R', -1]]) {
    const o = f + (q > 0 ? 0 : Math.PI), cs = Math.cos(o), sn = Math.sin(o), fora = sn < 0 ? -sn : 0;
    // nado: estica à frente, puxa por baixo, volta por cima com o cotovelo alto
    const A = [q * (0.22 + 0.4 * fora), cs, sn * 0.95], B = [q * (0.1 + 0.05 * fora), cs + 0.45 * fora + 0.25 * Math.max(0, sn), sn * (sn < 0 ? 0.25 : 1.1)];
    const h = Math.sin(t * 3.1 + (q > 0 ? 0 : 0.5)), P = [q * 0.85, -0.42 + h * 0.1, 0.42 + h * 0.12], Q = [q * (0.5 + h * 0.35), -0.12 - h * 0.12, 0.9];
    arm(b, S, mix(P[0], A[0], k), mix(P[1], A[1], k), mix(P[2], A[2], k), mix(Q[0], B[0], k), mix(Q[1], B[1], k), mix(Q[2], B[2], k));
    b['hand' + S].rotation.set(0, 0, 0);
    const w = Math.sin(f * 3 + (q > 0 ? 0 : Math.PI)), e = Math.sin(t * 4.4 + (q > 0 ? 0 : Math.PI));
    b['thigh' + S].rotation.set(mix(-0.62 + e * 0.42, 0.05 + w * 0.3, k), 0, q * mix(0.2, 0.05, k));
    b['shin' + S].rotation.set(mix(0.85 - e * 0.45, 0.2 - w * 0.2, k), 0, 0);
    b['foot' + S].rotation.set(mix(0.35, 0.75, k), 0, 0);
  }
}
// na água rasa: respingos nas canelas de quem anda
export function rasa(a, sup, forte) {
  const g = a.game, f = sup - a.pos.y;
  if (f < 0.05) return false;
  onda(a.pos.x, a.pos.z, clamp(0.25 + f * 0.6, 0.3, 0.9));
  if (g.camDist(a.pos) < 40) espirra(g, a.pos.x, sup, a.pos.z, forte ? 8 : 4, 0.6 + f * 0.7);
  g.audio.poca(a.pos, a.isPlayer, f > 0.25);
  return true;
}
