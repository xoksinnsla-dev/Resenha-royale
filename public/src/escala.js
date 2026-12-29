// Escalar: muro, contêiner, telhado, caixa. Baixo ele salta por cima com a mão; alto ele sobe com braços e pernas e se puxa na beirada.
import * as THREE from 'three';
import { arm } from './powers.js';

const clamp = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp;
const liso = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const _v = new THREE.Vector3();
export const SOBE = { min: 0.6, max: 6.4, perto: 0.85, vel: 3.1, beira: 1.2, puxa: 0.62, salto: 0.52 };

// altura do que está empilhado naquele ponto, a partir dos pés (vão de janela interrompe a pilha)
function pilha(col, x, z, y) {
  let topo = y + 0.3, achou = false;
  const l = col.query(x - 0.05, z - 0.05, x + 0.05, z + 0.05, []).filter((b) => b.y1 > y + 0.3).sort((a, b) => a.y0 - b.y0);
  for (const b of l) { const h = col.alto(b, x, z); if (b.y0 <= topo + 0.4 && h > topo) { topo = h; achou = true; } }
  return achou ? topo : y;
}
const livre = (col, x, z, r, y0, y1) => !col.query(x - r, z - r, x + r, z + r, []).some((b) => b.y0 < y1 && col.alto(b, x, z) > y0);

// o que dá para subir naquela direção; null se nada serve
export function acha(a, dx, dz, max = SOBE.max) {
  const w = a.game.world, p = a.pos, col = w.colliders;
  let r = null;
  for (const h of [0.45, 0.95, 1.4]) { const q = col.raycast(p.x, p.y + h, p.z, dx, 0, dz, 0.34 + SOBE.perto); if (q && !q.normal[1] && (!r || q.t < r.t - 0.05)) r = q; }
  if (!r) return null;
  const ix = -r.normal[0], iz = -r.normal[2];
  if (dx * ix + dz * iz < 0.5) return null;
  // ponto da parede bem à frente do peito
  const fx = ix ? (ix > 0 ? r.box.x0 : r.box.x1) : p.x, fz = iz ? (iz > 0 ? r.box.z0 : r.box.z1) : p.z, em = (d) => pilha(col, fx + ix * d, fz + iz * d, p.y);
  const topo = Math.max(em(0.08), em(0.2)), H = topo - p.y;
  if (H < SOBE.min || H > max) return null;
  const b = r.box; if (H > 1.5 && Math.max(b.x1 - b.x0, b.z1 - b.z0) < 0.95) return null; // tronco e poste não têm onde pisar
  let e = 0.15; while (e < 1.15 && em(e) > topo - 0.45) e += 0.1;
  const salta = H <= 1.5 && e < 1.05, d = salta ? e + 0.42 : Math.max(0.12, Math.min(0.46, e / 2)), x = fx + ix * d, z = fz + iz * d;
  const pe = salta ? topo : Math.max(topo, pilha(col, x, z, topo - 0.6));
  if (!livre(col, x, z, salta ? 0.2 : 0.16, pe + 0.35, pe + (salta ? 1.15 : 1.6))) return null;
  // laje ou marquise no meio do caminho (o beiral do próprio telhado não conta)
  if (col.query(p.x - 0.15, p.z - 0.15, p.x + 0.15, p.z + 0.15, []).some((q) => q.y0 > p.y + 1.45 && q.y0 < topo - 0.1 && col.alto(q, p.x, p.z) > topo + 0.35)) return null;
  return { topo: pe, H: pe - p.y, salta, x, z, x0: p.x, z0: p.z, y0: p.y, fx: fx - ix * 0.37, fz: fz - iz * 0.37, ix, iz, yaw: Math.atan2(ix, iz), t: 0, u: 0 };
}

export function comecaSubir(a, s) {
  const g = a.game;
  a.sobe = s; a.healing = a.reloadT = a.emote = null; a.nada = false; a.onGround = false; a.crouching = false; a.vel.set(0, 0, 0);
  a.intent.fire = a.intent.aim = false;
  g.audio.escala(a.pos, a.isPlayer);
}
// um passo da subida (só no aparelho de quem manda no personagem)
export function passoSubir(a, dt) {
  const s = a.sobe, p = a.pos, it = a.intent, g = a.game;
  s.t += dt; a.vel.set(0, 0, 0); a.onGround = false;
  if (s.salta) {
    s.u = Math.min(1, s.u + dt / (SOBE.salto * mix(0.8, 1.15, clamp(s.H / 1.5, 0, 1))));
    const k = liso(s.u, 0.12, 1); p.x = mix(s.x0, s.x, k); p.z = mix(s.z0, s.z, k); p.y = mix(s.y0, s.topo + 0.06, liso(s.u, 0, 0.52));
    if (s.u >= 1) { a.sobe = null; a.vel.set(s.ix * 3.2, 0, s.iz * 3.2); }
    return;
  }
  const falta = s.topo - p.y;
  if (falta > SOBE.beira + 0.002) {
    if (it.jump && s.t > 0.3) { a.sobe = null; a.vel.set(-s.ix * 2.4, 1.2, -s.iz * 2.4); return; } // soltou
    const antes = Math.floor(p.y * 1.05);
    p.y = Math.min(s.topo - SOBE.beira, p.y + dt * SOBE.vel * (0.62 + 0.55 * Math.abs(Math.sin(p.y * 3.3))));
    const k = 1 - Math.exp(-dt * 14); p.x += (s.fx - p.x) * k; p.z += (s.fz - p.z) * k;
    if (Math.floor(p.y * 1.05) !== antes) g.audio.escala(p, a.isPlayer);
    return;
  }
  if (!s.u) { s.ya = p.y; s.xa = p.x; s.za = p.z; }
  s.u = Math.min(1, s.u + dt / SOBE.puxa);
  p.y = mix(s.ya, s.topo, liso(s.u, 0, 0.78));
  const k = liso(s.u, 0.42, 1); p.x = mix(s.xa, s.x, k); p.z = mix(s.za, s.z, k);
  if (s.u >= 1) { p.y = s.topo; a.sobe = null; a.onGround = true; g.effects.dust(_v.set(p.x, p.y + 0.05, p.z), 5); g.audio.step(p, a.isPlayer); }
}
// nos outros aparelhos: descobre a mesma beirada para fazer a mesma pose
export function sobeDeLonge(a) {
  const s = acha(a, Math.sin(a.yaw), Math.cos(a.yaw)) || { topo: a.pos.y + 1.5, salta: false, yaw: a.yaw, H: 1.5, y0: a.pos.y, u: 0, t: 0 };
  a.sobe = s; a.game.audio.escala(a.pos, false);
}

export function poseSubir(b, a) {
  const s = a.sobe, f = a.pos.y * 3.3;
  b.root.rotation.set(0, 0, 0); b.root.position.set(0, 0, 0); b.hips.rotation.set(0, 0, 0);
  if (s.salta) { // mão no muro, pernas passam de lado
    const u = a.remote ? clamp((a.pos.y - s.y0) / Math.max(0.3, s.H), 0, 1) : s.u, m = Math.sin(Math.PI * clamp(u, 0, 1));
    b.root.rotation.z = 0.42 * m; b.root.position.y = 0.04 * m; b.spine.rotation.set(0.42 * m, 0.12 * m, 0); b.chest.rotation.set(0.18 * m, 0, -0.1 * m); b.head.rotation.set(-0.35 * m, 0, -0.2 * m);
    arm(b, 'R', mix(-0.4, -0.35, u), mix(0.25, -0.92, liso(u, 0, 0.45)), mix(0.9, 0.12, u), -0.2, mix(0.2, -1, liso(u, 0, 0.5)), mix(0.9, 0.2, u));
    arm(b, 'L', 0.75, 0.15 + 0.3 * m, 0.35, 0.55, 0.45 * m, 0.6);
    b.thighL.rotation.set(-1.75 * m, 0, 0.35 * m); b.shinL.rotation.set(1.55 * m, 0, 0); b.thighR.rotation.set(-1.35 * m, 0, 0.3 * m); b.shinR.rotation.set(1.75 * m, 0, 0);
    b.footL.rotation.set(0.3 * m, 0, 0); b.footR.rotation.set(0.3 * m, 0, 0);
    return;
  }
  const falta = s.topo - a.pos.y;
  if (falta > SOBE.beira + 0.01) { // braço e perna trocados, colado na parede
    const lado = Math.sin(f);
    b.root.position.z = 0.03; b.spine.rotation.set(0.05, lado * 0.12, lado * 0.09); b.chest.rotation.set(-0.08, lado * 0.1, lado * 0.06); b.head.rotation.set(-0.5, 0, 0); b.hips.rotation.z = -lado * 0.08;
    for (const [S, q] of [['L', 1], ['R', -1]]) {
      const k = 0.5 + 0.5 * Math.sin(f + (q > 0 ? 0 : Math.PI)), o = 1 - k;
      arm(b, S, q * 0.42, mix(0.05, 0.95, k), mix(0.7, 0.4, k), q * mix(0.05, -0.05, k), mix(0.85, 1, k), mix(0.6, 0.3, k)); b['hand' + S].rotation.set(0, 0, 0);
      b['thigh' + S].rotation.set(mix(-0.35, -1.5, o), 0, q * 0.32); b['shin' + S].rotation.set(mix(0.55, 1.75, o), 0, 0); b['foot' + S].rotation.set(mix(0.1, -0.25, o), 0, 0);
    }
    return;
  }
  const u = clamp(1 - falta / SOBE.beira, 0, 1), m = Math.sin(Math.PI * clamp(u * 1.05, 0, 1)), em = liso(u, 0.25, 0.75);
  b.spine.rotation.set(0.75 * m, 0, 0.06 * m); b.chest.rotation.set(0.3 * m, 0, 0); b.head.rotation.set(-0.7 * m - 0.1, 0, 0); b.root.position.z = 0.05 * m;
  for (const [S, q] of [['L', 1], ['R', -1]]) {
    arm(b, S, q * mix(0.3, 0.55, em), mix(0.98, -0.55, em), mix(0.35, 0.55, m), q * mix(0, 0.05, em), mix(1, -0.95, liso(u, 0.35, 0.8)), mix(0.2, 0.35, em)); b['hand' + S].rotation.set(0, 0, 0);
    const j = q < 0 ? liso(u, 0.25, 0.6) * (1 - liso(u, 0.82, 1)) : liso(u, 0.5, 0.8) * (1 - liso(u, 0.9, 1));
    b['thigh' + S].rotation.set(mix(-0.25, -1.85, j), 0, q * 0.16 * j); b['shin' + S].rotation.set(mix(0.4 * (1 - u), 1.7, j), 0, 0); b['foot' + S].rotation.set(0.35 * (1 - j) * (1 - u), 0, 0);
  }
}
