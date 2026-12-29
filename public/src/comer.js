// Comer e beber: a coxinha some a cada mordida, a lata abre e vira, a caixinha murcha no canudo e a marmita vai de garfada em garfada.
import * as THREE from 'three';
import { handQ } from './animator.js';

const clamp = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp, V = (x, y, z) => new THREE.Vector3(x, y, z);
const liso = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const COMIDAS = ['coxinha', 'marmita', 'guarana', 'choco'];
const C = (h) => new THREE.Color(h);
const ale = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------- peças pintadas ponto a ponto
const mats = {};
const fosco = () => (mats.f ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 })), brilha = () => (mats.b ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.26, metalness: 0.12 }));
function pinta(g, cor) { const p = g.attributes.position, k = new Float32Array(p.count * 3), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { if (typeof cor === 'function') cor(p.getX(i), p.getY(i), p.getZ(i), c, i); else c.set(cor); k.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(k, 3)); return g; }
const M = (g, cor, m = fosco()) => new THREE.Mesh(pinta(g, cor), m);
const caixa = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), bola = (r, x = 0, y = 0, z = 0, n = 10) => new THREE.SphereGeometry(r, n, Math.max(6, n - 3)).translate(x, y, z);

// coxinha: gota empanada; mordida 0 inteira, 3 quase no fim. O corte mostra a massa e o frango
function coxinha(mord) {
  const alt = 0.2, corte = [9, 0.148, 0.102, 0.056][mord], raio = (y) => { const t = clamp(y / alt, 0, 1); return 0.062 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.13 + t * 0.5)), 0.7) * (1 - Math.pow(t, 2.1) * 0.93); };
  const n = 26, m = 24, P = [], K = [], ix = [], c = new THREE.Color();
  for (let i = 0; i <= n; i++) for (let j = 0; j < m; j++) {
    let y = (i / n) * alt, r = raio(y); const a = (j / m) * 6.2832, g = ale(i * 31 + j * 7);
    c.set('#c9792a').lerp(C('#8e4a14'), g * 0.55).lerp(C('#eeb25a'), ale(i * 5 + j * 13) > 0.8 ? 0.6 : 0); r *= 1 + (g - 0.5) * 0.07;
    if (y > corte) { // dentro da mordida: disco côncavo com marca dos dentes
      const u = clamp((alt - y) / (alt - corte), 0, 1), R = raio(corte); r = R * u; y = corte - 0.014 * (1 - u * u) + Math.sin(a * 5 + mord * 2) * 0.004 * u + (ale(i * 3 + j * 11) - 0.5) * 0.006;
      c.set('#f6e3b4').lerp(C(ale(i * 17 + j * 3) > 0.55 ? '#d98a3a' : '#f0c07a'), 1 - liso(u, 0.62, 0.78)).lerp(C('#c9792a'), liso(u, 0.93, 1));
    }
    P.push(Math.cos(a) * r, y - 0.075, Math.sin(a) * r); K.push(c.r, c.g, c.b);
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const A = i * m + j, B = i * m + ((j + 1) % m), D = A + m, E = B + m; ix.push(A, D, B, B, D, E); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(ix); g.computeVertexNormals();
  const o = new THREE.Mesh(g, fosco()), papel = M(new THREE.CylinderGeometry(0.066, 0.052, 0.07, 18, 1, true).translate(0, -0.045, 0), (x, y, z, k) => k.set((Math.floor((x + 1) * 60) + Math.floor((y + 1) * 60)) % 2 ? '#ffffff' : '#e8483f')); papel.material = mats.p ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
  const G = new THREE.Group(); G.add(o, papel); return G;
}
// lata de guaraná (marca inventada): corpo verde, faixa vermelha, frutinha e lacre que levanta
function guarana() {
  const G = new THREE.Group(), perfil = [[0.0, -0.09], [0.034, -0.09], [0.04, -0.084], [0.047, -0.072], [0.047, -0.05], [0.0472, -0.03], [0.0472, -0.0125], [0.0472, -0.0115], [0.0472, 0.012], [0.0472, 0.0355], [0.0472, 0.0365], [0.047, 0.05], [0.047, 0.066], [0.041, 0.082], [0.037, 0.087], [0.038, 0.092], [0.034, 0.092], [0.032, 0.086], [0, 0.086]].map(([r, y]) => new THREE.Vector2(r, y));
  G.add(M(new THREE.LatheGeometry(perfil, 28), (x, y, z, k) => { const r = Math.hypot(x, z); k.set(y > 0.075 || y < -0.078 || r < 0.034 ? '#c9d0d8' : Math.abs(y - 0.012) < 0.024 ? '#f0303c' : y > 0.055 ? '#128a45' : '#25b85c'); }, brilha()));
  for (const s of [0, Math.PI]) { const g = new THREE.Group(); g.rotation.y = s; g.add(M(bola(0.0135, 0, -0.045, 0.043, 12).scale(1, 1, 1), '#e0302a'), M(bola(0.0085, 0.001, -0.044, 0.0505, 10), '#fff6e8'), M(bola(0.0045, 0.002, -0.043, 0.0575, 8), '#1a1210')); G.add(g); }
  const furo = M(new THREE.CylinderGeometry(0.011, 0.011, 0.002, 14).scale(1, 1, 1.3).translate(0, 0.0872, 0.014), '#17110c'), lacre = new THREE.Group(); furo.visible = false;
  lacre.add(M(new THREE.TorusGeometry(0.0085, 0.0024, 6, 14).rotateX(Math.PI / 2).translate(0, 0, -0.012), '#e6ebf0', brilha()), M(caixa(0.011, 0.003, 0.012, 0, 0, 0.001), '#e6ebf0', brilha())); lacre.position.set(0, 0.0895, 0.002); G.add(furo, lacre);
  G.userData = { furo, lacre }; return G;
}
// caixinha de achocolatado com canudo dobrado
function choco() {
  const G = new THREE.Group(), corpo = new THREE.Group();
  corpo.add(M(caixa(0.082, 0.145, 0.054), (x, y, z, k) => k.set(y > 0.03 ? '#4a2718' : y > 0.024 ? '#2fb7a8' : '#6b3d25')), M(caixa(0.084, 0.05, 0.056, 0, -0.022, 0), '#f6e8cf'), M(caixa(0.034, 0.03, 0.002, 0, -0.022, 0.0292), '#8a4d2c'), M(bola(0.009, 0, -0.018, 0.031, 8).scale(1.3, 1, 0.4), '#fff7ea'), M(caixa(0.082, 0.014, 0.01, 0, 0.078, 0), '#3b1f13'));
  G.add(corpo, M(new THREE.CylinderGeometry(0.0046, 0.0046, 0.075, 8).translate(0.02, 0.105, 0.012), (x, y, z, k) => k.set(Math.floor(y * 130) % 2 ? '#2fd0be' : '#ffffff')), M(new THREE.CylinderGeometry(0.0046, 0.0046, 0.045, 8).rotateX(-0.95).translate(0.02, 0.154, -0.004), '#2fd0be'));
  G.userData = { corpo }; return G;
}
// marmita de alumínio: arroz, feijão, farofa, bife e alface, que vão acabando
function marmita() {
  const G = new THREE.Group(), pap = (w, d, y, k) => M(caixa(w, 0.004, d, 0, y, 0), k, brilha());
  G.add(pap(0.2, 0.15, -0.022, '#b8c0c9'));
  for (const [w, d, x, z] of [[0.215, 0.006, 0, 0.078], [0.215, 0.006, 0, -0.078], [0.006, 0.16, 0.106, 0], [0.006, 0.16, -0.106, 0]]) G.add(M(caixa(w, 0.046, d, x, 0, z), (a, y, b, k) => k.set(Math.floor((a + b + 1) * 110) % 2 ? '#d7dde4' : '#aeb7c1'), brilha()));
  for (const [w, d, x, z] of [[0.236, 0.013, 0, 0.083], [0.236, 0.013, 0, -0.083], [0.013, 0.166, 0.112, 0], [0.013, 0.166, -0.112, 0]]) G.add(M(caixa(w, 0.004, d, x, 0.024, z), '#eef2f6', brilha()));
  const monte = new THREE.Group(), grao = (cx, cz, rx, rz, n, r, cores, s) => { for (let i = 0; i < n; i++) { const a = ale(i + s) * 6.28, q = Math.sqrt(ale(i * 3 + s)), g = bola(r, 0, 0, 0, 6).scale(1.5, 0.8, 0.9).rotateY(ale(i * 7 + s) * 3).translate(cx + Math.cos(a) * q * rx, 0.012 * (1 - q * q) + 0.004 * ale(i), cz + Math.sin(a) * q * rz); monte.add(M(g, cores[i % cores.length])); } };
  monte.add(M(caixa(0.2, 0.014, 0.148, 0, -0.008, 0), '#f4efe2'));
  grao(-0.05, 0.02, 0.046, 0.05, 34, 0.0085, ['#ffffff', '#f6f1e4', '#efe8d6'], 1); grao(0.045, 0.035, 0.045, 0.032, 24, 0.009, ['#4a241c', '#5d2f22', '#3a1a14'], 90); grao(0.06, -0.035, 0.032, 0.03, 20, 0.007, ['#e6b94e', '#d9a43a', '#f2cc6a'], 200);
  monte.add(M(bola(0.036, -0.03, 0.014, -0.045, 12).scale(1, 1, 1), '#7a4020')); monte.children[monte.children.length - 1].scale.set(1.25, 0.5, 0.8); monte.add(M(caixa(0.05, 0.004, 0.022, 0.012, 0.014, -0.06).rotateY(0.3), '#5fbf4a'));
  const garfo = new THREE.Group(); garfo.add(M(caixa(0.008, 0.004, 0.1, 0, 0, -0.05), '#fbfbfb')); for (const x of [-0.008, 0, 0.008]) garfo.add(M(caixa(0.0035, 0.003, 0.034, x, 0, 0.018), '#fbfbfb')); garfo.add(M(caixa(0.022, 0.0035, 0.012, 0, 0, 0.002), '#fbfbfb'));
  const bocado = new THREE.Group(); bocado.add(M(bola(0.012, 0, 0.007, 0.022, 7).scale(1.2, 0.7, 1), '#fff9ea'), M(bola(0.007, 0.007, 0.012, 0.018, 6), '#4a241c')); garfo.add(bocado);
  G.add(monte); G.userData = { monte, garfo, bocado }; return G;
}

// ---------------------------------------------------------------- roteiro de cada um (u de 0 a 1)
const MORDE = [0.3, 0.56, 0.82]; // quando a coxinha chega na boca
const GOLES = [0.36, 0.5, 0.64, 0.78], GARFO = [0.16, 0.31, 0.46, 0.61, 0.76, 0.9];
const pico = (u, l, w) => l.reduce((m, x) => Math.max(m, 1 - clamp(Math.abs(u - x) / w, 0, 1)), 0);

const _q = new THREE.Quaternion(), _gq = new THREE.Quaternion(), _e = new THREE.Euler(), _boca = V(0, 0, 0), _a = V(0, 0, 0), _p = V(0, 0, 0);
const POLO_R = V(-0.75, -0.7, -0.1), POLO_L = V(0.7, -0.75, 0);
const Q = {};
const maos = () => { if (Q.R) return Q; Q.R = handQ('R', V(0.62, 0.1, 0.78), V(0.1, 1, -0.1)); Q.L = handQ('L', V(-0.62, 0.05, 0.78), V(-0.1, 1, -0.1)); Q.garfo = handQ('R', V(0.8, -0.25, 0.55), V(0.2, 0.75, 0.6)); Q.base = handQ('L', V(-0.72, 0.25, 0.65), V(-0.55, 0.35, -0.75)); Q.dedo = handQ('L', V(-0.75, -0.35, 0.55), V(0.2, 0.7, 0.65)); return Q; };

function pega(a, kind) {
  const G = a.char.group, c = { kind, m: null, est: 0, ult: -1, u: 0 };
  if (kind === 'coxinha') { c.ms = [0, 1, 2, 3].map((i) => { const m = coxinha(i); m.visible = !i; return m; }); c.m = new THREE.Group(); c.m.add(...c.ms); }
  else c.m = kind === 'guarana' ? guarana() : kind === 'choco' ? choco() : marmita();
  G.add(c.m); if (c.m.userData.garfo) G.add(c.m.userData.garfo);
  return c;
}
export function larga(a, joga = false) {
  const c = a.comida; if (!c) return;
  a.comida = null; const g = a.game, pai = c.m.parent; if (c.m.userData.garfo) c.m.userData.garfo.parent?.remove(c.m.userData.garfo);
  if (!joga || c.kind === 'coxinha' || !pai || !a.char.group.visible) { pai?.remove(c.m); return; }
  // vazio: joga fora de lado
  const m = c.m; m.getWorldPosition(_p); pai.remove(m); g.root.add(m); m.position.copy(_p); m.scale.setScalar(c.esc || 1);
  const s = Math.sin(a.face), k = Math.cos(a.face), vx = -k * 2.1 + s * 0.6, vz = s * 2.1 + k * 0.6, y0 = _p.y, x0 = _p.x, z0 = _p.z, chao = g.world.colliders.supportY(x0 + vx * 0.5, z0 + vz * 0.5, 0.1, y0, 0.2, Math.max(0, g.world.terrain.heightAt(x0 + vx * 0.5, z0 + vz * 0.5))) + 0.05;
  g.powers.tween(1.5, (t) => { m.position.set(x0 + vx * Math.min(t, 0.75), Math.max(chao, y0 + 2.2 * t - 7 * t * t), z0 + vz * Math.min(t, 0.75)); if (m.position.y > chao) m.rotation.set(t * 11, t * 5, t * 8); else m.rotation.set(Math.PI / 2, 1, 0); m.scale.setScalar((c.esc || 1) * (1 - liso(t, 1.2, 1.5))); }, () => m.parent?.remove(m));
}

// põe a comida na mão e a mão na boca; roda depois da animação do corpo, em todos os aparelhos
export function come(a, dt) {
  const h = a.healing, kind = h.kind, g = a.game, b = a.char.bones, A = a.anim, G = a.char.group, own = a.isPlayer;
  if (a.comida?.kind !== kind) { larga(a); a.comida = pega(a, kind); }
  const c = a.comida, u = clamp(h.t / h.dur, 0, 1), t = h.t, H = maos(), D = c.m.userData, esc = (a.skin === 'choraxx' ? 1.15 : 1) * 1.12; c.u = u; c.esc = esc * (G.scale.x || 1);
  const perto = own || g.camDist(a.pos) < 30, bate = (l) => { const i = l.filter((x) => u >= x).length; if (i > c.est) { c.est = i; return true; } if (i < c.est) c.est = i; return false; };
  let lev = 0, R = V(-0.15, 1.03, 0.33), giro = [0, 0, 0], esq = null, cab = 0, masca = 0;
  if (kind === 'coxinha') {
    lev = Math.max(pico(u, MORDE, 0.13), 0); lev = liso(lev, 0, 0.75); giro = [mix(-0.25, -1.25, lev), 0, 0.1]; cab = 0.12 * lev; masca = u > MORDE[0] ? 1 - lev : 0;
    if (bate(MORDE) && perto) { g.audio.mastiga(a.pos, own, true); migalha(a, ['#d98a33', '#f3dca6', '#a9601c'], 7); }
    c.ms.forEach((m, i) => { m.visible = i === c.est; });
  } else if (kind === 'guarana') {
    const abre = liso(u, 0.1, 0.17); lev = liso(u, 0.22, 0.32) * (1 - liso(u, 0.9, 0.98)); const vira = lev * mix(0.55, 1.75, liso(u, 0.3, 0.86)) + Math.sin(t * 9) * 0.03 * lev; giro = [-vira, 0, 0]; cab = -0.4 * lev * liso(u, 0.3, 0.8);
    D.lacre.rotation.x = -Math.sin(Math.PI * clamp((u - 0.08) / 0.12, 0, 1)) * 1.3; D.furo.visible = abre > 0.4; D.lacre.position.y = 0.0895;
    if (!c.abriu && abre > 0.4) { c.abriu = true; if (perto) { g.audio.abreLata(a.pos, own); espuma(a, c.m, ['#ffffff', '#f3e2a8', '#ffe9b0']); } }
    if (u < 0.24) esq = V(0.0, 1.14, 0.35).lerp(V(0.2, 0.95, 0.25), liso(u, 0.18, 0.24));
    if (bate(GOLES) && perto) g.audio.gole(a.pos, own); masca = pico(u, GOLES, 0.06) * 0.8;
  } else if (kind === 'choco') {
    lev = liso(u, 0.06, 0.2) * (1 - liso(u, 0.9, 0.98)); giro = [-0.35 * lev, 0, 0]; cab = 0.1 * lev; const chupa = liso(u, 0.22, 0.86) * (0.8 + 0.2 * Math.sin(t * 12)); D.corpo.scale.set(1 - 0.32 * chupa, 1 - 0.05 * chupa, 1 - 0.5 * chupa);
    if (bate(GOLES) && perto) g.audio.gole(a.pos, own, u > 0.7); masca = lev * 0.6;
  } else { // marmita: a esquerda segura, a direita vai e volta com o garfo
    lev = liso(pico(u, GARFO, 0.075), 0, 0.8); esq = V(0.06, 1.02, 0.31); cab = 0.24 - 0.12 * lev; masca = u > GARFO[0] ? 1 - lev : 0;
    const come1 = bate(GARFO); if (come1 && perto) g.audio.mastiga(a.pos, own, false);
    D.monte.scale.y = 1 - 0.72 * u; D.monte.position.y = -0.013 * u; D.monte.children.forEach((m, i) => { if (i) m.visible = ale(i * 5) > (c.est / GARFO.length) * 0.92; });
  }
  // cabeça acompanha
  b.head.rotation.x += cab + masca * Math.sin(t * 17) * 0.035; b.head.rotation.y *= 1 - lev; b.spine.rotation.x += 0.05 * lev;
  if (camLonge(a)) { c.m.visible = false; return; }
  c.m.visible = true;
  G.updateWorldMatrix(true, false); b.chest.updateWorldMatrix(true, false); b.head.updateWorldMatrix(true, false); G.getWorldQuaternion(_gq);
  G.worldToLocal(_boca.set(0, 0.075, BOCA[a.skin] ?? 0.245).applyMatrix4(b.head.matrixWorld));
  const peso = Math.min(1, t * 6);
  if (kind === 'marmita') {
    c.m.position.copy(esq); c.m.rotation.set(0.12, 0.1, 0); c.m.scale.setScalar(esc);
    const pr = _a.set(0.045 - 0.06 * ale(c.est), 1.05, 0.33).lerp(_boca, lev), f = D.garfo; if (a.skin === 'choraxx') { pr.z += 0.13 * lev + 0.04; pr.y += 0.03 * lev; } f.position.copy(pr); f.rotation.set(mix(0.55, -0.25, lev), mix(-0.9, -0.75, lev), 0, 'YXZ'); f.scale.setScalar(esc * 1.15); D.bocado.visible = lev < 0.92 && fracao(u, GARFO) < 0.55 && u < 0.92;
    f.updateMatrix(); const pega1 = V(0, 0, -0.085).applyMatrix4(f.matrix);
    mao(a, A, G, 'R', pega1, H.garfo, POLO_R, peso); mao(a, A, G, 'L', V(0.13, 0.965, 0.29), H.base, POLO_L, peso);
    return;
  }
  const des = { coxinha: [0, -0.02, 0.085], guarana: [0, -0.03, 0.045], choco: [-0.02, -0.165, 0.055] }[kind], alvo = _a.set(_boca.x + des[0], _boca.y + des[1], _boca.z + des[2]);
  if (kind === 'coxinha') { const alt = [0.125, 0.073, 0.027, -0.01][c.est] * esc; alvo.y -= 0.0; alvo.z += alt * 0.95 - 0.07; }
  if (kind === 'guarana') { const vira = -giro[0]; alvo.y += -0.085 * Math.cos(vira) * esc + 0.02; alvo.z += 0.085 * Math.sin(vira) * esc * 0.9 + 0.02; }
  R.lerp(alvo, lev);
  c.m.position.copy(R); c.m.rotation.set(giro[0], giro[1], giro[2]); c.m.scale.setScalar(esc);
  mao(a, A, G, 'R', V(R.x - 0.015, R.y - 0.012, R.z), H.R, POLO_R, peso);
  if (esq) mao(a, A, G, 'L', esq, H.dedo, POLO_L, peso * (1 - liso(u, 0.19, 0.25)));
}
const BOCA = { tomate: 0.3, elgato: 0.25 };
const camLonge = (a) => !a.isPlayer && a.game.camDist(a.pos) > 32;
const fracao = (u, l) => { const i = l.findIndex((x) => u < x), ini = i > 0 ? l[i - 1] : 0, fim = i < 0 ? 1 : l[i]; return 1 - (u - ini) / Math.max(0.01, fim - ini) < 0.45 ? 0 : 1; };
function mao(a, A, G, S, local, q, polo, peso) { _p.copy(local); G.localToWorld(_p); _q.copy(_gq).multiply(q); _p.addScaledVector(V(S === 'R' ? 1 : -1, 0, 0).applyQuaternion(_q), 0.06 * (G.scale.x || 1)); A.solveArm(S, _p, polo, _q.clone(), peso); }
function migalha(a, cores, n) { a.char.group.localToWorld(_p.copy(_boca)); a.game.effects.burst(_p, n, cores, { speed: 0.9, up: 0.5, size: 0.022, life: 0.45, g: 7 }); }
function espuma(a, m, cores) { m.getWorldPosition(_p); _p.y += 0.1; a.game.effects.burst(_p, 9, cores, { speed: 1.1, up: 1.5, size: 0.025, life: 0.4, g: 8 }); }
