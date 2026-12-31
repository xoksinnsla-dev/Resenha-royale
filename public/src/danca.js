// Danças na partida: a roda para escolher, os passos novos e a batida que quem está perto escuta.
import * as THREE from 'three';

const $ = (id) => document.getElementById(id);
const clamp = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp;
const ss = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- passos (f: { set, aim, bend, beat })
const ROBO = [ // braço direito, antebraço direito, braço esquerdo, antebraço esquerdo, cabeça, tronco, quadril
  [[0.9, 0, 0.35], [0.1, 1, 0.3], [0.9, 0, 0.35], [0.1, -1, 0.3], -0.6, -0.25, 0],
  [[0.9, 0, 0.35], [0.1, -1, 0.3], [0.9, 0, 0.35], [0.1, 1, 0.3], 0.6, 0.25, 0.05],
  [[0.3, -0.9, 0.3], [0.05, 0, 1], [0.3, -0.9, 0.3], [0.05, 0, 1], 0, 0.45, 0.02],
  [[0.3, -0.9, 0.3], [0.05, 0, 1], [0.3, -0.9, 0.3], [0.05, -0.8, 0.6], 0, -0.45, 0.06],
  [[1, 0.1, 0], [1, 0.1, 0], [0.3, -0.9, 0.2], [-0.8, 0, 0.6], -0.8, 0, 0],
  [[0.3, -0.9, 0.2], [-0.8, 0, 0.6], [1, 0.1, 0], [1, 0.1, 0], 0.8, 0, 0.04],
];
const L3 = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
// Passinho do Jamal, criação do Jamal da Capital (Recife): um passo para cada lado e três batidas andando,
// quadril para o lado contrário da perna que pisa e braços soltos acompanhando. [meio tempo, lado]
const JAMAL = [[0, 1], [2, -1], [4, 1], [5, 1], [6, 1]];
export const PASSOS = {
  jamal(b, t, f) {
    const n = t * 4.8, vira = Math.floor(n / 8) % 2 ? -1 : 1, u = n % 8;
    let L = 0, R = 0, quad = 0, anda = 0;
    for (const [em, l] of JAMAL) { // cada pisada: levanta um pouco antes e desce na batida
      const s = l * vira, c = u - em + 0.5, sobe = c > -0.45 && c < 0.45 ? Math.cos((c / 0.45) * Math.PI / 2) ** 2 : 0, depois = ss(u, em - 0.4, em + 0.05) * Math.exp(-Math.max(0, u - em) * 0.55);
      if (s > 0) L = Math.max(L, sobe); else R = Math.max(R, sobe);
      quad = mix(quad, -s, depois); if (em > 3) anda += s * ss(u, em - 0.6, em + 0.1);
    }
    quad = clamp(quad, -1, 1);
    const lugar = -vira * 0.3 + anda * 0.2, balanco = Math.sin(n * Math.PI), solto = Math.sin(n * Math.PI * 0.5);
    b.root.position.x += lugar; b.hips.position.y -= 0.12 - Math.max(L, R) * 0.05 + Math.abs(balanco) * 0.015; b.hips.position.x += quad * 0.12;
    f.set('hips', 0.06, quad * 0.34, quad * 0.26); f.set('spine', 0.12, -quad * 0.26, -quad * 0.2); f.set('chest', 0.02, -quad * 0.2, -quad * 0.14); f.set('head', 0.06 + Math.abs(balanco) * 0.06, -quad * 0.1, quad * 0.15);
    for (const [S, q, k] of [['L', 1, L], ['R', -1, R]]) { // joelho mole; a perna que pisa abre para o lado
      const pisa = quad * -q; f.set('thigh' + S, -0.42 - 0.8 * k, q * 0.28, q * (0.13 + 0.2 * Math.max(0, pisa) + 0.24 * k) - quad * 0.26); f.set('shin' + S, 0.8 + 0.75 * k); f.set('foot' + S, -0.38 + 0.2 * k, 0, 0);
      const w = quad * -q; // o braço do lado que pisa sobe um pouco
      f.aim(S, 0.5 + 0.24 * w, -0.8 + 0.28 * w, 0.2 + 0.22 * solto * q); f.bend(S, -0.05 + 0.5 * w, 0.1 + 0.62 * w, 0.85); f.set('hand' + S, 0, 0, q * 0.5 * solto);
    }
  },
  robo(b, t, f) {
    const n = t * 4.2, i = Math.floor(n), k = ss(n - i, 0, 0.3), A = ROBO[(i + ROBO.length - 1) % ROBO.length], B = ROBO[i % ROBO.length], tr = Math.sin((n - i) * 40) * Math.exp(-(n - i) * 9) * 0.03;
    b.hips.position.y -= mix(A[6], B[6], k) + 0.02;
    f.set('hips', 0, mix(A[5], B[5], k) * -0.4, 0); f.set('chest', 0.04 + tr, mix(A[5], B[5], k), 0); f.set('head', 0, mix(A[4], B[4], k), tr);
    f.aim('R', ...L3(A[0], B[0], k)); f.bend('R', ...L3(A[1], B[1], k)); f.aim('L', ...L3(A[2], B[2], k)); f.bend('L', ...L3(A[3], B[3], k));
    const s = i % 2 ? 1 : -1, d = Math.sin(k * Math.PI);
    f.set('thighL', s > 0 ? -0.35 * d : 0, 0, 0.1); f.set('shinL', s > 0 ? 0.7 * d : 0.04); f.set('thighR', s < 0 ? -0.35 * d : 0, 0, -0.1); f.set('shinR', s < 0 ? 0.7 * d : 0.04);
  },
  // sombrinha na mão e perna para a frente, uma de cada vez
  frevo(b, t, f) {
    const s = Math.sin(f.beat), k = Math.max(0, s), q = Math.max(0, -s), pulo = Math.abs(Math.cos(f.beat));
    b.root.position.y += pulo * 0.1; b.hips.position.y -= 0.17 - pulo * 0.09; b.root.rotation.y = Math.sin(t * 1.3) * 0.5;
    f.set('hips', 0.08, s * 0.25, s * 0.08); f.set('spine', 0.1, -s * 0.2, 0); f.set('chest', 0, -s * 0.15, -s * 0.08); f.set('head', -0.12, s * 0.15, s * 0.1);
    f.set('thighL', -0.35 - 1.05 * k, 0, 0.12 + 0.1 * q); f.set('shinL', 0.9 - 0.75 * k); f.set('footL', -0.3 + 0.7 * k);
    f.set('thighR', -0.35 - 1.05 * q, 0, -0.12 - 0.1 * k); f.set('shinR', 0.9 - 0.75 * q); f.set('footR', -0.3 + 0.7 * q);
    f.aim('R', 0.5, 0.6 + 0.12 * s, 0.45); f.bend('R', 0.1, 1, 0.2); f.aim('L', 0.95, 0.1 - 0.25 * s, 0.1); f.bend('L', 0.7, 0.65 - 0.3 * s, 0.35);
  },
  // a onda sai de uma mão, passa pelo corpo e chega na outra
  onda(b, t, f) {
    const w = (d) => Math.sin(t * 5.2 - d);
    b.hips.position.y -= 0.03 + 0.03 * w(2.6); b.hips.position.x += w(2.4) * 0.04;
    f.set('hips', 0, 0, w(2.6) * 0.1); f.set('spine', 0.05, 0, -w(2.2) * 0.12); f.set('chest', 0, 0, -w(1.9) * 0.14); f.set('head', 0, w(1.2) * 0.35, w(1.9) * 0.16);
    f.aim('R', 1, 0.1 + w(1) * 0.42, 0.1); f.bend('R', 1, 0.1 + w(0.2) * 0.8, 0.15); f.set('handR', 0, 0, -w(-0.6) * 0.6);
    f.aim('L', 1, 0.1 + w(3) * 0.42, 0.1); f.bend('L', 1, 0.1 + w(3.8) * 0.8, 0.15); f.set('handL', 0, 0, w(4.6) * 0.6);
    f.set('thighL', -0.12 - 0.1 * w(2.8), 0, 0.1); f.set('shinL', 0.26 + 0.18 * w(2.8)); f.set('thighR', -0.12 + 0.1 * w(2.8), 0, -0.1); f.set('shinR', 0.26 - 0.18 * w(2.8)); f.set('footL', -0.12); f.set('footR', -0.12);
  },
  // roda feito pião e para de braços abertos
  giro(b, t, f) {
    const u = t % 2.86, r = ss(u, 0.25, 1.75), roda = ss(u, 0.2, 0.45) * (1 - ss(u, 1.55, 1.85)), pose = ss(u, 1.75, 1.95) * (1 - ss(u, 2.6, 2.86)), pre = 1 - ss(u, 0, 0.35);
    b.root.rotation.y = r * Math.PI * 8; b.hips.position.y -= 0.07 * pre + 0.05 * pose; b.root.position.y += 0.03 * roda;
    f.set('hips', 0, 0.35 * pre, 0.08 * pose); f.set('chest', -0.12 * pose, 0.3 * pre, -0.1 * pose); f.set('head', -0.25 * pose, 0, -0.1 * pose);
    f.aim('R', mix(0.35, 1, pose), mix(-0.5, 0.45, pose), mix(0.8, 0.1, pose)); f.bend('R', mix(-0.9, 0.8, pose), mix(0.2, 0.7, pose), mix(0.5, 0.1, pose));
    f.aim('L', mix(0.35, 1, pose), mix(-0.4, 0.2, pose), mix(0.8, 0.1, pose)); f.bend('L', mix(-0.9, 1, pose), mix(0.3, 0.1, pose), mix(0.5, 0.2, pose));
    f.set('thighL', -0.1 - 0.9 * roda, 0, 0.05 + 0.25 * pose); f.set('shinL', 0.1 + 1.5 * roda); f.set('thighR', -0.1 * pre, 0, -0.03 - 0.16 * pose); f.set('shinR', 0.15 * pre + 0.1 * pose); f.set('footR', 0.35 * roda);
  },
  polichinelo(b, t, f) {
    const c = (1 - Math.cos(f.beat)) / 2, pulo = Math.abs(Math.sin(f.beat));
    b.root.position.y += pulo * 0.15; b.hips.position.y -= (1 - pulo) * 0.05;
    f.set('head', -0.08, 0, Math.sin(f.beat * 0.5) * 0.08); f.set('chest', -0.05 * c);
    for (const S of ['L', 'R']) { const q = S === 'L' ? 1 : -1; f.aim(S, mix(0.35, 0.62, c), mix(-0.95, 0.8, c), 0.08); f.bend(S, mix(0.2, -0.15, c), mix(-1, 1, c), 0.1); f.set('thigh' + S, -0.12 * (1 - pulo), 0, q * (0.04 + 0.42 * c)); f.set('shin' + S, 0.25 * (1 - pulo)); }
  },
};

// ---------------------------------------------------------------- a roda
export const DANCAS = [
  { id: 'jamal', t: 'Jamal', cor: '#ffe14a', som: 'brega', diz: 'Passinho do Jamal, criado pelo Jamal da Capital, do Recife' },
   { id: 'passinho', t: 'Passinho', cor: '#ffd23f', som: 'funk' }, { id: 'samba', t: 'Samba', cor: '#62f08a', som: 'samba' }, { id: 'frevo', t: 'Frevo', cor: '#ff8ac6', som: 'frevo' },
  { id: 'robo', t: 'Robô', cor: '#8ff0ff', som: 'robo' }, { id: 'onda', t: 'Onda', cor: '#37d6ff', som: 'onda' }, { id: 'giro', t: 'Pião', cor: '#ff9a52', som: 'funk' },
  { id: 'polichinelo', t: 'Polichinelo', cor: '#ffffff', som: 'samba' }, { id: 'dab', t: 'Dab', cor: '#d99bff', som: 'robo' }, { id: 'vitoria', t: 'Vitória', cor: '#ffd23f', som: 'frevo' }, { id: 'aceno', t: 'Tchau', cor: '#c9d6ff' },
];
const SOM = Object.fromEntries(DANCAS.map((d) => [d.id, d.som]));

// batidas criadas aqui mesmo: b = bumbo, c = palma, h = chimbal, n = notas; 8 tempos por volta
const RITMO = {
  brega: { b: [1, 0, 0, 1, 0, 0, 1, 0], c: [0, 0, 1, 0, 0, 1, 0, 1], h: [1, 0, 1, 0, 1, 0, 1, 1], n: [880, 0, 0, 988, 0, 0, 784, 880], w: 'triangle', p: 1 / 4.8 },
  funk: { b: [1, 0, 0, 1, 0, 0, 1, 0], c: [0, 0, 1, 0, 0, 1, 0, 1], h: [0, 1, 0, 1, 0, 1, 0, 1], n: [110, 0, 110, 0, 131, 0, 98, 0], w: 'square' },
  samba: { b: [0, 0, 1, 0, 0, 0, 1, 0], c: [1, 0, 1, 1, 0, 1, 0, 1], h: [1, 1, 1, 1, 1, 1, 1, 1], n: [392, 0, 440, 392, 0, 330, 0, 349], w: 'triangle' },
  frevo: { b: [1, 0, 1, 0, 1, 0, 1, 0], c: [0, 1, 0, 1, 0, 1, 1, 1], h: [1, 0, 1, 1, 1, 0, 1, 1], n: [523, 587, 659, 523, 698, 659, 587, 494], w: 'sawtooth' },
  robo: { b: [1, 0, 0, 0, 1, 0, 0, 0], c: [0, 0, 1, 0, 0, 0, 1, 0], h: [0, 1, 0, 1, 0, 1, 0, 1], n: [220, 0, 330, 220, 0, 262, 0, 294], w: 'square' },
  onda: { b: [1, 0, 0, 0, 0, 0, 1, 0], c: [0, 0, 0, 0, 1, 0, 0, 0], h: [0, 0, 1, 0, 0, 0, 1, 0], n: [330, 392, 494, 587, 494, 392, 330, 294], w: 'sine' },
};
const PASSO = 1 / 4.2; // meio tempo dos passos do animador

const guarda = () => { // sombrinha do frevo
  const g = new THREE.Group(), cor = ['#ff3d73', '#ffd23f', '#3b5bff', '#3fbf5a'];
  for (let i = 0; i < 8; i++) { const m = new THREE.Mesh((guarda.g ||= new THREE.ConeGeometry(0.34, 0.17, 3, 1, true, 0, Math.PI / 4)), (guarda.m ||= cor.map((c) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide })))[i % 4]); m.rotation.y = (i * Math.PI) / 4; m.position.y = 0.42; g.add(m); }
  const cabo = new THREE.Mesh((guarda.c ||= new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6)), (guarda.k ||= new THREE.MeshLambertMaterial({ color: '#f4efe2' }))); cabo.position.y = 0.24; g.add(cabo);
  return g;
};

export class Dancas {
  constructor(game) {
    this.game = game; this.toca = new Map(); this.props = new Map();
    $('dancas').replaceChildren(...DANCAS.map((d) => {
      const b = document.createElement('button');
      b.type = 'button'; b.style.setProperty('--c', d.cor); b.textContent = d.t;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.danca(d.id); });
      return b;
    }));
    addEventListener('keydown', (e) => { const n = /^Digit(\d)$/.exec(e.code); if (n && this.aberto && this.game.running) { e.stopImmediatePropagation(); this.danca(DANCAS[(Number(n[1]) + 9) % 10].id); } }, true);
  }
  get aberto() { return !$('dancas').classList.contains('hidden'); }
  pode() { const p = this.game.player; return !!(p?.alive && !p.down && p.mode === 'ground' && !p.locked && !(p.stunT > 0) && !p.nada && !p.sobe && !p.fin && !p.pego && !p.acaraje && !this.game.over); }
  abre(v = !this.aberto) { if (v) { this.game.falas?.abre(false); this.game.mochila?.abre(false); } $('dancas').classList.toggle('hidden', !v || !this.pode()); }
  danca(id) {
    const p = this.game.player;
    this.abre(false);
    if (!this.pode()) return;
    if (!p.onGround) return;
    p.healing = null; p.reloadT = null; p.emote = id; p.emoteTime = 0; p.desl = null;
    this.game.input.crouch = this.game.input.aim = false; this.game.hud.syncToggles();
    const d = DANCAS.find((x) => x.id === id); if (d?.diz && !this.disse) { this.disse = true; this.game.hud.toast(d.diz, d.cor); }
  }
  update(dt) {
    const g = this.game;
    if (this.aberto && !this.pode()) this.abre(false);
    for (const a of g.actors) {
      const on = a.alive && a.emote && a.char.group.visible, so = on && !g.over && SOM[a.emote];
      // sombrinha
      let s = this.props.get(a);
      if (on && a.emote === 'frevo') { if (!s) { s = guarda(); a.char.bones.handR.add(s); this.props.set(a, s); s.position.set(-0.07, 0, 0.02); s.rotation.set(0, 0, Math.PI / 2); } } else if (s) { s.parent?.remove(s); this.props.delete(a); }
      if (!so) { this.toca.delete(a); continue; }
      const n = Math.floor((a.emoteTime || 0) / (RITMO[so].p || PASSO));
      if (this.toca.get(a) === n) continue;
      this.toca.set(a, n);
      if (g.camDist(a.pos) < 26) g.audio.batida(a.pos, a.isPlayer, RITMO[so], n);
    }
  }
  limpa() { this.abre(false); for (const s of this.props.values()) s.parent?.remove(s); this.props.clear(); this.toca.clear(); }
}
