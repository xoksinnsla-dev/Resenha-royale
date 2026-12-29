// Armas brancas: modelos, jeito de segurar, golpes, rastro da lâmina e acerto.
// Eixos: a mão fecha na origem e a lâmina sai para +Z; +X é o lado de dentro.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Peca, chapa, fuso, brilho } from './armas.js';
import { propMaterial } from './assets.js';
import { WEAPONS, RARITY, BRANCAS } from './config.js';
import { handQ } from './animator.js';
import { rayWorld } from './actor.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp;
const forma = (pts, curva = 0) => { const s = new THREE.Shape(); if (curva) s.setFromPoints(new THREE.CatmullRomCurve3(pts.map(([x, y]) => V(x, y, 0)), true, 'centripetal').getPoints(curva).map((p) => new THREE.Vector2(p.x, p.y))); else s.setFromPoints(pts.map(([x, y]) => new THREE.Vector2(x, y))); return s; };
const bola = new THREE.SphereGeometry(1, 14, 10), anel = new THREE.TorusGeometry(1, 0.32, 8, 18).rotateY(PI / 2), cubo = new THREE.BoxGeometry(1, 1, 1), gema = new THREE.OctahedronGeometry(1, 0);

// cada modelo devolve [metal, resto]; r pinta os detalhes com a cor da raridade
const FAZ = {
  faca(r) {
    const m = new Peca(), k = new Peca();
    m.geo(chapa(forma([[0.045, -0.026], [0.2, -0.03], [0.3, -0.018], [0.372, 0.03], [0.28, 0.036], [0.045, 0.034]]), 0.014, '#dfe5ee', 0.004));
    k.caixa(-0.011, -0.03, 0.03, 0.011, 0.038, 0.05, '#d9a441').geo(fuso((t) => [0.002 - Math.sin(t * PI) * 0.006, 0.034 - t * 0.17], (t) => 0.021 + 0.004 * Math.sin(t * PI * 2.2) + (t > 0.9 ? 0.004 : 0), () => '#6b3f1f', 12, 10, 0, 0.72));
    for (const z of [0.0, -0.045, -0.09]) for (const s of [-1, 1]) k.p(bola, '#ffd98a', s * 0.016, 0, z, 0, 0, 0, 0.005);
    k.tubo(0.002, -0.036, -0.024, 0.0275, r, 12);
    return [m, k];
  },
  soqueira(r) {
    const m = new Peca(), k = new Peca();
    for (let i = 0; i < 4; i++) m.p(anel, '#e2e7ef', -0.045, 0.0, -0.051 + i * 0.034, 0, 0, 0, 0.034, 0.0215, 0.0195);
    m.caixa(-0.085, -0.013, -0.07, -0.062, 0.016, 0.07, '#e2e7ef');
    for (let i = 0; i < 4; i++) m.p(new THREE.ConeGeometry(1, 1, 5).rotateZ(PI / 2), '#ffffff', -0.1, 0.001, -0.051 + i * 0.034, 0, 0, 0, 0.034, 0.012, 0.012);
    m.p(new THREE.CapsuleGeometry(0.011, 0.085, 4, 8).rotateX(PI / 2), '#cfd5df', -0.012, -0.024, 0);
    for (let i = 0; i < 3; i++) k.p(gema, r, -0.087, 0.0, -0.034 + i * 0.034, 0, 0, 0, 0.006, 0.009, 0.009);
    return [m, k];
  },
  taco(r) { // taco de bets: tábua com cabo enrolado em fita
    const k = new Peca(), m = new Peca();
    k.geo(chapa(forma([[0.1, -0.02], [0.17, -0.055], [0.24, -0.068], [0.66, -0.074], [0.73, -0.06], [0.75, 0], [0.73, 0.06], [0.66, 0.074], [0.24, 0.068], [0.17, 0.055], [0.1, 0.02]]), 0.036, '#d9a866', 0.007));
    k.geo(chapa(forma([[0.3, -0.05], [0.56, -0.05], [0.56, 0.05], [0.3, 0.05]]), 0.0385, r, 0.0008));
    k.tubo(0, -0.17, 0.12, 0.0205, '#c48f4e', 12); for (let i = 0; i < 9; i++) k.tubo(0, -0.158 + i * 0.026, -0.14 + i * 0.026, 0.0245, i % 2 ? '#1c1c24' : '#33333f', 12);
    k.tubo(0, -0.182, -0.166, 0.029, '#ff3d73', 12); for (const [z, y] of [[0.26, 0.02], [0.62, -0.03], [0.64, 0.035]]) k.p(cubo, '#b98646', 0, y, z, 0, 0, 0, 0.0368, 0.004, 0.07);
    m.tubo(0, 0.112, 0.128, 0.025, '#cfd5df', 12);
    return [m, k];
  },
  espada(r) {
    const m = new Peca(), k = new Peca();
    for (const [e, w] of [[0.022, 0.7], [0.011, 1]]) m.geo(chapa(forma([[0.06, -0.036 * w], [0.66, -0.031 * w], [0.8, 0], [0.66, 0.031 * w], [0.06, 0.036 * w]]), e, w < 1 ? '#c3cbd8' : '#eef2f8', 0.004));
    k.geo(fuso((t) => [-0.115 + t * 0.23, 0.052 + Math.pow(Math.abs(t - 0.5) * 2, 2) * 0.034], (t) => 0.0125 + 0.007 * Math.pow(Math.abs(t - 0.5) * 2, 3), () => '#ffc93c', 16, 8));
    k.p(gema, r, 0, 0, 0.056, 0, 0, 0, 0.026, 0.024, 0.024).tubo(0, -0.125, 0.045, 0.0165, '#3a2352', 12); for (let i = 0; i < 6; i++) k.tubo(0, -0.115 + i * 0.026, -0.106 + i * 0.026, 0.0195, '#6a3fe0', 12);
    k.p(bola, '#ffc93c', 0, 0, -0.142, 0, 0, 0, 0.028).p(gema, r, 0, 0, -0.168, 0, 0, 0, 0.012);
    return [m, k];
  },
  marreta(r) {
    const m = new Peca(), k = new Peca();
    k.geo(fuso((t) => [0, -0.2 + t * 0.86], (t) => 0.021 - 0.004 * Math.sin(t * PI), (t) => (t < 0.32 ? '#1c1c24' : '#c98d4e'), 18, 10)); k.tubo(0, -0.212, -0.19, 0.027, r, 12);
    m.p(cubo, '#c9d0db', 0, 0, 0.62, 0, 0, 0, 0.108, 0.2, 0.108); for (const s of [-1, 1]) m.p(new THREE.CylinderGeometry(1, 0.86, 1, 8).rotateY(PI / 8), '#eef2f8', 0, s * 0.128, 0.62, s > 0 ? 0 : PI, 0, 0, 0.074, 0.062, 0.074);
    for (const s of [-1, 1]) k.p(cubo, r, 0, s * 0.066, 0.62, 0, 0, 0, 0.113, 0.02, 0.113); k.p(cubo, '#ffd23f', 0, 0, 0.62, 0, 0, 0, 0.113, 0.05, 0.05).tubo(0, 0.672, 0.688, 0.026, '#8b5a2c', 10);
    return [m, k];
  },
};
const MATCAP = ['prata', 'prata', 'cristal', 'ouro'], prontas = new Map();
function pecas(tipo, r) {
  const c = tipo + r; let l = prontas.get(c);
  if (!l) prontas.set(c, (l = FAZ[tipo](r ? RARITY[r].color : '#ff3d73').map((p) => p.fim())));
  return l;
}
export function brancaMesh(tipo, r = 0) {
  const [m, k] = pecas(tipo, r), g = new THREE.Mesh(m, brilho(MATCAP[r])); g.add(new THREE.Mesh(k, propMaterial())); g.castShadow = g.children[0].castShadow = true; g.userData.type = tipo;
  return g;
}
const PONTA = { faca: 0.37, soqueira: 0.05, taco: 0.75, espada: 0.8, marreta: 0.68 }, BASE = { faca: 0.08, soqueira: 0, taco: 0.3, espada: 0.2, marreta: 0.5 };
// entram na lista de modelos do jogo como as outras armas (ícone, saque no chão)
export function poeBrancas(models) {
  for (const t of BRANCAS) {
    const g = mergeGeometries(pecas(t, 0).map((x) => (x.index ? x.toNonIndexed() : x))); g.computeBoundingBox(); g.computeBoundingSphere();
    const b = g.boundingBox; models.cache.set(t, g); models.data[t] = { bb: [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z], m: { muzzle: [0, 0, PONTA[t]], eject: [0, 0, 0] } };
  }
}

// ------------------------------------------------------------------ golpes
// quadro: [tempo, mão (a partir do ombro direito) x y z, lâmina x y z, giro do tronco]
const CORTE = {
  desce: [[0.2, -0.1, 0.24, -0.02, -0.35, 0.75, -0.6, -0.5], [0.4, 0.1, 0.06, 0.4, -0.2, 0.45, 0.88, 0.1], [0.54, 0.32, -0.24, 0.26, 0.85, -0.35, 0.35, 0.6], [0.72, 0.31, -0.27, 0.22, 0.88, -0.4, 0.2, 0.55]],
  volta: [[0.2, 0.3, 0.02, 0.2, 0.85, 0.35, -0.35, 0.55], [0.4, 0.06, 0.0, 0.42, 0.25, 0.08, 1, 0.05], [0.55, -0.26, -0.02, 0.28, -0.95, 0.05, 0.25, -0.5], [0.72, -0.27, -0.04, 0.24, -0.97, 0, 0.1, -0.45]],
  fura: [[0.2, -0.12, -0.2, -0.08, 0, 0.12, 1, -0.45], [0.4, 0.14, -0.02, 0.42, 0.02, 0, 1, 0.45], [0.55, 0.14, -0.02, 0.42, 0.02, 0, 1, 0.45]],
  gira: [[0.24, -0.06, -0.02, 0.1, -0.6, 0.55, -0.55, -0.7], [0.42, 0.14, -0.04, 0.4, -0.2, 0.05, 1, 0.1], [0.56, 0.32, 0.0, 0.24, 0.92, 0.2, 0.15, 0.7], [0.74, 0.3, 0.08, 0.2, 0.75, 0.55, -0.3, 0.65]],
  bate: [[0.34, 0.12, 0.32, 0.0, 0, 0.45, -0.9, 0], [0.48, 0.16, 0.18, 0.36, 0, 0.6, 0.8, 0.05], [0.57, 0.18, -0.24, 0.35, 0, -0.62, 0.8, 0.1], [0.8, 0.18, -0.25, 0.34, 0, -0.62, 0.8, 0.1]],
};
const JEITO = { // parada, seguido do repouso correndo, golpes em ordem e a mão esquerda no cabo
  faca: { para: [-0.1, -0.31, 0.2, 0.1, 0.55, 0.83], corre: [-0.12, -0.33, 0.06, 0.05, 0.1, 1], golpes: ['desce', 'fura', 'volta'] },
  espada: { para: [-0.1, -0.32, 0.19, 0.14, 0.9, 0.42], corre: [-0.2, -0.33, -0.06, -0.25, -0.18, -0.95], golpes: ['desce', 'volta', 'bate'], duas: -0.085 },
  taco: { para: [-0.02, -0.22, 0.2, -0.22, 0.82, -0.53], corre: [-0.02, -0.2, 0.18, -0.15, 0.7, -0.7], golpes: ['gira', 'volta'], duas: -0.1 },
  marreta: { para: [-0.02, -0.23, 0.2, -0.16, 0.8, -0.58], corre: [-0.02, -0.21, 0.17, -0.12, 0.72, -0.68], golpes: ['bate', 'gira'], duas: 0.14 },
};
const liso = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const _o = V(0, 0, 0), _b = V(0, 0, 0), _f = V(0, 0, 0), _s = V(0, 0, 0), _t = V(0, 0, 0), _q = new THREE.Quaternion(), FLEXO = V(0.6, -0.25, 0.6), PD = V(-0.7, -0.6, -0.25), PE = V(0.6, -0.75, 0.0), FE = V(-0.75, -0.2, 0.5), EX = V(1, 0, 0), K = [0, 0, 0, 0, 0, 0, 0];
const quadro = (l, u) => { // entre os quadros vizinhos
  for (let i = 1; i < l.length; i++) if (u <= l[i][0]) { const a = l[i - 1], b = l[i], k = liso((u - a[0]) / (b[0] - a[0])); for (let j = 0; j < 7; j++) K[j] = a[j + 1] + (b[j + 1] - a[j + 1]) * k; return K; }
  const z = l[l.length - 1]; for (let j = 0; j < 7; j++) K[j] = z[j + 1]; return K;
};

// começa um golpe; quem é dono confere o acerto na hora em que a lâmina passa
export function golpeia(a, tipo, n = (a.golpeN = (a.golpeN ?? -1) + 1)) {
  const d = WEAPONS[tipo], J = JEITO[tipo];
  a.golpe = { tipo, t: 0, dur: Math.min(0.95 / d.rate, 0.85), como: J ? J.golpes[n % J.golpes.length] : null, bateu: false };
  a.lastShot = a.game.time; a.emote = null;
  if (!J) a.anim.punch();
  a.game.audio.lamina(a.pos, a.isPlayer, tipo);
  if (!a.remote) { avanca(a, d); a.game.manda('j', a.id, BRANCAS.indexOf(tipo) + 1, n % 6); }
}
const alvosDe = (a, alcance, arco) => {
  const g = a.game, fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), l = [];
  for (const o of g.alvos) {
    if (o === a || o.team === a.team || !o.alive || (o.mode !== 'ground' && o.mode !== 'fly')) continue;
    const dx = o.pos.x - a.pos.x, dz = o.pos.z - a.pos.z, dd = Math.hypot(dx, dz) || 0.01, d = Math.max(0.1, dd - (o.raio ? 3 : 0));
    if (d < alcance && Math.abs(o.pos.y - a.pos.y) < 1.7 && (dd < 0.7 || (dx * fx + dz * fz) / dd > arco)) l.push([d, o]);
  }
  return l.sort((x, y) => x[0] - y[0]);
};
// puxadinha para a frente quando tem alguém quase no alcance
function avanca(a, d) {
  if (!a.onGround || a.crouching) return;
  const [q] = alvosDe(a, d.range + 2.6, 0.75);
  if (!q || q[0] < 1.3) return;
  const o = q[1], l = Math.hypot(o.pos.x - a.pos.x, o.pos.z - a.pos.z), v = Math.min(9, 4 + q[0] * 1.6);
  a.vel.x = ((o.pos.x - a.pos.x) / l) * v; a.vel.z = ((o.pos.z - a.pos.z) / l) * v;
}
export function andaGolpe(a, dt) {
  const G = a.golpe; if (!G) return;
  G.t += dt;
  if (!a.alive || a.down || a.nada || a.sobe || a.stunT > 0 || a.locked || (!a.remote && a.weapon?.type !== G.tipo)) { a.golpe = null; return; }
  if (!G.bateu && G.t >= G.dur * (G.como === 'bate' ? 0.53 : G.como ? 0.4 : 0.22)) { G.bateu = true; if (!a.remote) acerta(a, G); else if (G.tipo === 'marreta' && G.como === 'bate') chao(a); }
  if (G.t >= G.dur) a.golpe = null;
}
function chao(a) { // pancada da marreta levanta poeira
  const g = a.game; if (g.camDist(a.pos) > 60) return;
  g.effects.dust(_t.set(a.pos.x + Math.sin(a.yaw) * 1.1, a.pos.y + 0.05, a.pos.z + Math.cos(a.yaw) * 1.1), 12); g.audio.land(true);
}
function acerta(a, G) {
  const g = a.game, d = WEAPONS[G.tipo], w = a.weapon, mult = RARITY[w.rarity].mult * (a.human ? 1 : g.botDamage) * (g.pets?.damageBoost(a) || 1);
  if (G.tipo === 'marreta' && G.como === 'bate') chao(a);
  a.eye(_o); let n = 0;
  for (const [, o] of alvosDe(a, d.range, d.arco)) {
    if (n >= d.alvos) break;
    _t.set(o.pos.x, o.pos.y + (o.down ? 0.5 : 1.1), o.pos.z); const l = _t.distanceTo(_o); _b.subVectors(_t, _o).divideScalar(l || 1);
    if (rayWorld(g.world, _o, _b, l).t < l - (o.raio ? 3.4 : 0.45)) continue; // tem parede no meio
    n++;
    const costas = G.tipo === 'faca' && !o.raio && Math.cos(o.yaw - a.yaw) > 0.45; // facada pelas costas dói mais
    const dmg = d.dmg * mult * (costas ? 1.5 : 1), point = V(_t.x, _t.y + 0.1, _t.z), tinha = o.shield;
    if (!o.damage(dmg, a, { weapon: d.name, slow: d.slow, empurra: d.empurra })) { g.effects.impact(point, null, 'shield'); continue; }
    g.effects.impact(point, null, tinha > 0 ? 'shield' : 'body'); g.audio.pancada(point, a.isPlayer, G.tipo);
    g.onHit(a, o, { dmg, head: costas, point });
  }
  if (n) return;
  // não pegou ninguém: parede do pedreiro, caixa de som ou cenário
  _b.set(Math.sin(a.yaw), 0, Math.cos(a.yaw)); _o.y -= 0.25; const wh = rayWorld(g.world, _o, _b, d.range);
  if (!wh.kind) return;
  if (wh.box?.wall) g.powers.hitWall(wh.box.wall, d.dmg * mult * (d.quebra || 1)); else if (wh.box?.caixa != null) g.caixas.tiro(a, wh.box.caixa, d.dmg * mult);
  _t.copy(_o).addScaledVector(_b, wh.t); _f.fromArray(wh.normal); g.effects.impact(_t, _f, wh.kind, g.camDist(_t) < 40); g.audio.pancada(_t, a.isPlayer, 'parede');
}

// ------------------------------------------------------------------ pose e rastro, depois da animação do corpo
export function poseBranca(a, dt) {
  const tipo = a.def.melee && a.weapon.type, J = JEITO[tipo], an = a.anim, b = a.char.bones, G = a.golpe;
  if (!J) return; // soco-inglês usa o próprio soco
  const Q = a.char.group.quaternion, esc = a.char.group.scale.x, corre = clamp((an.run || 0) * (an.move || 0), 0, 1), s = Math.sin(an.phase || 0) * (an.move || 0);
  const saca = 1 - an.switchT;
  const P = J.para, C = J.corre, kc = corre * (a.golpe ? 0 : 1);
  const base = [0]; for (let j = 0; j < 6; j++) base.push(P[j] + (C[j] - P[j]) * kc); base.push(0);
  base[1] += s * 0.02; base[2] += Math.abs(s) * 0.02 - saca * 0.18; base[3] += s * 0.05 * corre;
  let u = 0, k;
  if (G?.como) { u = clamp(G.t / G.dur, 0, 1); k = quadro([base, ...CORTE[G.como], [1, ...base.slice(1)]], u); } else k = base.slice(1);
  b.chest.rotation.y += k[6] * 0.75; b.spine.rotation.y += k[6] * 0.25; b.head.rotation.y -= k[6] * 0.8;
  if (G?.como === 'bate') b.spine.rotation.x += 0.38 * liso((u - 0.4) / 0.15) * (1 - liso((u - 0.78) / 0.22)) - 0.16 * liso(u / 0.3) * (1 - liso((u - 0.34) / 0.14));
  b.armR.updateWorldMatrix(true, false); b.armR.matrixWorld.decompose(_s, _q, _f);
  _o.set(k[0], k[1], k[2]).multiplyScalar(esc).applyQuaternion(Q).add(_s);
  const lam = _b.set(k[3], k[4], k[5]).normalize(), dedo = _f.copy(FLEXO).addScaledVector(lam, -FLEXO.dot(lam)).normalize();
  _q.copy(Q).multiply(handQ('R', dedo, lam));
  an.solveArm('R', _o, PD, _q, 1); b.handR.updateWorldMatrix(true, true);
  if (J.duas && (G || !corre || tipo !== 'espada') && !(tipo === 'espada' && !G)) { // a esquerda vai ao cabo
    const m = a.wmesh; m.updateWorldMatrix(true, false); _t.set(0, 0, J.duas).applyMatrix4(m.matrixWorld);
    const l2 = _b.set(0, 0, 1).transformDirection(m.matrixWorld), inv = _q.copy(Q).invert(), lb = l2.clone().applyQuaternion(inv), d2 = FE.clone().addScaledVector(lb, -FE.dot(lb)).normalize();
    const ql = Q.clone().multiply(handQ('L', d2, lb)); _t.addScaledVector(_f.copy(EX).applyQuaternion(ql), -0.06);
    b.armL.updateWorldMatrix(true, false); an.solveArm('L', _t, PE, ql, 1);
  }
}
// fita clara que segue a lâmina durante o corte
const N = 12; let matRastro = null;
export function rastro(a) {
  const G = a.golpe, on = G && a.wmesh?.visible && a.char.group.visible && G.t / G.dur > 0.18 && G.t / G.dur < 0.72;
  let R = a.fita;
  if (!on) { if (R) { R.n = 0; R.m.visible = false; } return; }
  if (!R) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 8), 4));
    const i = []; for (let q = 0; q < N - 1; q++) i.push(q * 2, q * 2 + 1, q * 2 + 2, q * 2 + 2, q * 2 + 1, q * 2 + 3); g.setIndex(i);
    matRastro ||= new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    R = a.fita = { m: new THREE.Mesh(g, matRastro), n: 0, c: new THREE.Color() }; R.m.frustumCulled = false; a.game.root.add(R.m);
  }
  const p = R.m.geometry.attributes.position, c = R.m.geometry.attributes.color, w = a.wmesh; w.updateWorldMatrix(true, false);
  R.n = Math.min(N, R.n + 1); p.array.copyWithin(0, 6);
  const t = G.tipo, i = (N - 1) * 6; _t.set(0, 0, BASE[t]).applyMatrix4(w.matrixWorld).toArray(p.array, i); _t.set(0, 0, PONTA[t]).applyMatrix4(w.matrixWorld).toArray(p.array, i + 3);
  if (R.n === 1) for (let q = 0; q < N - 1; q++) p.array.copyWithin(q * 6, i, i + 6);
  R.c.set(RARITY[a.weapon.rarity].color).lerp(_c1, 0.45);
  for (let q = 0; q < N; q++) { const f = Math.max(0, (q - (N - R.n)) / Math.max(1, R.n)), al = f * f * 0.5; for (let e = 0; e < 2; e++) c.setXYZW(q * 2 + e, R.c.r, R.c.g, R.c.b, al * (e ? 1 : 0.15)); }
  p.needsUpdate = c.needsUpdate = true; R.m.visible = t !== 'soqueira';
}
const _c1 = new THREE.Color('#ffffff');
export const tiraFita = (a) => { if (a.fita) { a.fita.m.removeFromParent(); a.fita.m.geometry.dispose(); a.fita = null; } };
