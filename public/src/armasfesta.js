// Skins de arma da Temporada 1 · Ano Novo.
import * as THREE from 'three';
import { Peca, chapa, fuso, brilho, pinta, vivo } from './armas.js';

const PI = Math.PI, V2 = (x, y) => new THREE.Vector2(x, y);
const esf = new THREE.SphereGeometry(1, 14, 10), oct = new THREE.OctahedronGeometry(1, 0), cubo = new THREE.BoxGeometry(1, 1, 1), cone = new THREE.ConeGeometry(1, 1, 12).rotateX(PI / 2), roda = (n) => new THREE.CylinderGeometry(1, 1, 1, n).rotateZ(PI / 2);
const estrela = (R, r = R * 0.45, n = 5) => { const s = new THREE.Shape(); s.setFromPoints(Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * PI * 2 + PI / 2, q = i % 2 ? r : R; return V2(Math.cos(a) * q, Math.sin(a) * q); })); return s; };
// traço grosso seguindo pontos: vira contorno de letra
export function traco(pts, w, fecha = false) {
  const n = pts.length, L = [], R = [];
  for (let i = 0; i < n; i++) { const a = pts[fecha ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[fecha ? (i + 1) % n : Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; L.push(V2(pts[i][0] + (nx * w) / 2, pts[i][1] + (ny * w) / 2)); R.push(V2(pts[i][0] - (nx * w) / 2, pts[i][1] - (ny * w) / 2)); }
  const s = new THREE.Shape(); if (!fecha) { s.setFromPoints([...L, ...R.reverse()]); return s; }
  s.setFromPoints(R); s.holes.push(new THREE.Path().setFromPoints(L)); return s;
}
const arco = (cx, cy, r, a0, a1, n = 12, ry = r) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * ry]; });
// algarismos com 1 de altura e 0,62 de largura
export const ALGARISMO = {
  2: () => [traco([...arco(0, 0.68, 0.21, PI * 0.95, -PI * 0.18, 12), [0.06, 0.36], [-0.17, 0.12]], 0.2), traco([[-0.27, 0.1], [0.28, 0.1]], 0.2)],
  0: () => [traco(arco(0, 0.5, 0.2, 0, PI * 2 - 0.26, 23, 0.4), 0.2, true)],
  7: () => [traco([[-0.26, 0.9], [0.27, 0.9]], 0.2), traco([[0.22, 0.86], [0.08, 0.5], [-0.05, 0]], 0.2)],
};
const placa2027 = (k, esc, y, z, x, cor) => { for (const s of [-1, 1]) [2, 0, 2, 7].forEach((d, i) => { for (const f of ALGARISMO[d]()) { const g = chapa(f, 0.05, cor, 0); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(s * x, y, z - s * (i - 1.5) * esc * 0.68), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s > 0 ? PI : 0, 0)), new THREE.Vector3(0.14, esc, esc))); k.geo(g); } }); };

export const FESTA_FAZ = {
  estrelinha(M) { // vela faísca na ponta do cano
    const k = new Peca(), f = new Peca(); k.geo(pinta(M, 'pistol', '#fff3d0', '#2b1f5c', '#ffc93c'));
    k.tubo(0.135, 0.33, 0.5, 0.0055, '#c9ced9', 6).tubo(0.135, 0.42, 0.52, 0.0095, '#7c7f8c', 8);
    for (let i = 0; i < 22; i++) { const y = 1 - (2 * (i + 0.5)) / 22, a = i * 2.4, r = Math.sqrt(1 - y * y), l = 0.05 + (i % 3) * 0.018; f.p(oct, '#fff', Math.cos(a) * r * l * 0.5, 0.135 + y * l * 0.5, 0.52 + Math.sin(a) * r * l * 0.5, Math.atan2(r, y) * Math.sin(a), 0, -Math.atan2(r, y) * Math.cos(a), 0.003, l * 0.55, 0.003); }
    f.p(esf, '#fff', 0, 0.135, 0.52, 0, 0, 0, 0.016);
    for (const s of [-1, 1]) { const g = chapa(estrela(0.03), 0.006, '#ffc93c', 0.001); g.translate(s * 0.031, 0.13, 0.17); k.geo(g); }
    return [[k.fim()], [f.fim(), vivo('faisca')]];
  },
  uvas() { // doze uvas, uma para cada badalada
    const k = new Peca(); let i = 0;
    for (const [z, n, r] of [[0.02, 1, 0], [0.065, 3, 0.03], [0.115, 5, 0.044], [0.165, 5, 0.046], [0.215, 4, 0.038], [0.262, 3, 0.026], [0.3, 1, 0]]) for (let j = 0; j < n; j++) { const a = (j / n) * PI * 2 + i * 0.7; k.p(esf, ['#9fce3c', '#b7dd55', '#86b92e'][i++ % 3], Math.cos(a) * r, 0.118 + Math.sin(a) * r, z, 0, 0, 0, 0.031).p(esf, '#eafbc0', Math.cos(a) * r - 0.011, 0.118 + Math.sin(a) * r + 0.015, z + 0.012, 0, 0, 0, 0.006); }
    k.tubo(0.118, 0.29, 0.369, 0.012, '#6b4a24', 8).geo(fuso((t) => [0.15 + Math.sin(t * 2.2) * 0.05, 0.0 - t * 0.075], (t) => 0.009 * (1 - t * 0.4), () => '#6b4a24', 8, 6));
    for (const s of [-1, 1]) { const f = chapa(new THREE.Shape([V2(0, 0), V2(0.05, 0.03), V2(0.1, 0.014), V2(0.085, -0.022), V2(0.11, -0.05), V2(0.055, -0.05), V2(0.03, -0.075), V2(0.012, -0.035)]), 0.008, s > 0 ? '#5a9e2f' : '#4b8a26', 0.001); f.applyMatrix4(new THREE.Matrix4().makeRotationZ(-s * 0.7).setPosition(s * 0.04, 0.175, -0.015)); k.geo(f); }
    k.punho('#6b4a24');
    return [[k.fim()]];
  },
  confete() { // canhão de confete listrado
    const k = new Peca(), C = ['#ff3d73', '#ffd23f', '#37d6ff', '#62f08a', '#c08bff'], y = 0.115;
    for (let i = 0; i < 10; i++) k.tubo(y, -0.04 + i * 0.05, 0.011 + i * 0.05, 0.05 + i * 0.0016, i % 2 ? '#fff6e6' : '#ff3d73', 20);
    k.tubo(y, 0.46, 0.5, 0.072, '#ffd23f', 20).tubo(y, 0.4995, 0.5005, 0.06, '#2b1f5c', 20).tubo(y, -0.075, -0.035, 0.056, '#ffd23f', 20).tubo(y, 0.5, 0.597, 0.022, '#2b1f5c', 12);
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.012 + (i % 5) * 0.011; k.p(cubo, C[i % 5], Math.cos(a) * r, y + Math.sin(a) * r, 0.505 + (i % 4) * 0.011, i, i * 2, i * 3, 0.014, 0.014, 0.003); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const g = chapa(estrela(0.022), 0.006, '#ffd23f', 0.001); g.translate(s * 0.057, y, 0.05 + i * 0.14); k.geo(g); }
    k.p(cubo, '#2b1f5c', 0, -0.05, 0.2, -0.2, 0, 0, 0.034, 0.17, 0.06).p(cubo, '#ffd23f', 0, -0.128, 0.217, -0.2, 0, 0, 0.038, 0.02, 0.064).caixa(-0.02, 0.05, -0.2, 0.02, 0.085, -0.05, '#2b1f5c').caixa(-0.024, 0.02, -0.225, 0.024, 0.12, -0.2, '#ff3d73').caixa(-0.02, 0.03, -0.05, 0.02, 0.075, 0.24, '#2b1f5c').punho('#2b1f5c');
    return [[k.fim()]];
  },
  globo(M) { // globo de espelhos no lugar do pente
    const k = new Peca(), g = new Peca(), R = 0.072; k.geo(pinta(M, 'smg', '#4b3a86', '#ffd23f', '#ff5dc8'));
    for (let i = 0; i < 9; i++) { const la = (i / 9 - 0.5) * PI + PI / 18, n = Math.max(4, Math.round(18 * Math.cos(la))); for (let j = 0; j < n; j++) { const a = (j / n) * PI * 2, c = Math.cos(la); g.p(cubo, ['#ffffff', '#ffd9f3', '#cfe9ff', '#fff1c0'][(i * 5 + j * 3) % 4], Math.sin(a) * c * R, -0.065 + Math.sin(la) * R, 0.205 + Math.cos(a) * c * R, -la, a, 0, 0.0215 * Math.max(0.5, c), 0.0215, 0.006); } }
    k.p(esf, '#1b1530', 0, -0.065, 0.205, 0, 0, 0, R * 0.97).tubo(-0.0, 0.19, 0.22, 0.02, '#ffd23f', 10);
    return [[k.fim()], [g.fim(), brilho('prata')]];
  },
  rolha() { // garrafa de festa: a rolha sai primeiro
    const k = new Peca(), o = new Peca(), y = 0.052, V = '#1f6b3a';
    k.geo(fuso((t) => [y, -0.16 + t * 0.62], (t) => (t < 0.03 ? 0.04 + t : t < 0.55 ? 0.066 : t < 0.78 ? 0.066 - 0.04 * ((t - 0.55) / 0.23) ** 1.3 : 0.026), (t) => (t > 0.02 && t < 0.98 ? V : '#174f2b'), 30, 18));
    k.tubo(y, -0.03, 0.12, 0.0668, '#fff3d6', 22).tubo(y, -0.036, -0.03, 0.0674, '#ffc93c', 22).tubo(y, 0.12, 0.126, 0.0674, '#ffc93c', 22); placa2027(k, 0.05, y - 0.024, 0.045, 0.0668, '#d1264f');
    o.tubo(y, 0.32, 0.47, 0.0295, '#ffffff', 16).tubo(y, 0.31, 0.325, 0.034, '#ffffff', 16).tubo(y, 0.452, 0.476, 0.036, '#ffffff', 16);
    k.geo(fuso((t) => [y, 0.47 + t * 0.125], (t) => 0.024 + (t > 0.45 ? 0.011 : 0), (t, a, i, j) => ((i * 7 + j * 3) % 5 ? '#d9b07a' : '#b98a54'), 10, 14));
    k.p(cubo, '#5b3a1f', 0, 0.02, -0.215, 0.12, 0, 0, 0.044, 0.07, 0.13).p(cubo, '#46290f', 0, 0.006, -0.28, 0.12, 0, 0, 0.05, 0.115, 0.03).tubo(-0.022, 0.16, 0.44, 0.017, '#ffc93c', 12).tubo(-0.022, 0.23, 0.33, 0.031, '#5b3a1f', 10).punho('#5b3a1f');
    return [[k.fim()], [o.fim(), brilho('ouro')]];
  },
  rojao(M) { // feixe de rojões prontos para subir
    const k = new Peca(), f = new Peca(), C = [['#ff3d73', '#fff3df'], ['#3b5bff', '#ffd23f'], ['#1fa87c', '#fff3df']];
    C.forEach(([a, b], i) => { const w = (i / 3) * PI * 2 + PI / 2, x = Math.cos(w) * 0.031, y = 0.125 + Math.sin(w) * 0.031; for (let j = 0; j < 9; j++) k.tubo(y, 0.04 + j * 0.045, 0.086 + j * 0.045, 0.029, j % 2 ? b : a, 14, x); k.p(cone, a, x, y, 0.488, 0, 0, 0, 0.035, 0.035, 0.08).p(esf, '#ffd23f', x, y, 0.53, 0, 0, 0, 0.0075); f.p(oct, '#fff', x, y, 0.028, 0, 0, i, 0.014, 0.014, 0.034); });
    for (const z of [0.1, 0.36]) k.tubo(0.125, z, z + 0.022, 0.068, '#2b1f5c', 18);
    k.tubo(0.135, 0.5, 0.58, 0.012, '#c9ced9', 10).p(cubo, '#2b1f5c', 0, 0.085, -0.08, 0.06, 0, 0, 0.045, 0.06, 0.26).p(cubo, '#ff3d73', 0, 0.06, -0.2, 0.06, 0, 0, 0.05, 0.13, 0.03).caixa(-0.022, 0.03, -0.02, 0.022, 0.085, 0.3, '#2b1f5c').p(cubo, '#ffd23f', 0, -0.045, 0.19, -0.25, 0, 0, 0.034, 0.16, 0.06).punho('#2b1f5c');
    placa2027(k, 0.062, 0.055, -0.08, 0.0225, '#ffd23f');
    return [[k.fim()], [f.fim(), vivo('faisca')]];
  },
  fogos(M) {
    const k = new Peca(); for (const [x, y, z, c] of [[0.045, 0.13, 0.16, '#ffd23f'], [0.04, 0.1, -0.16, '#ff5dc8']]) for (const s of [-1, 1]) { const g = chapa(estrela(0.034, 0.012, 8), 0.006, c, 0.001); g.translate(s * x, y, z); k.geo(g); }
    k.tubo(0.13, 0.66, 0.7, 0.026, '#ffd23f', 14).tubo(0.222, 0.215, 0.222, 0.036, '#ffd23f', 16).tubo(0.222, -0.008, 0.0, 0.03, '#ffd23f', 16);
    return [[M.geometry('sniper'), vivo('fogos')], [k.fim(), brilho('ouro')]];
  },
  virada(M) {
    const k = new Peca(), e = new Peca(); placa2027(k, 0.075, 0.07, -0.13, 0.03, '#ffffff'); k.tubo(0.133, 0.5, 0.582, 0.024, '#ffffff', 14).tubo(0.133, 0.372, 0.387, 0.034, '#ffffff', 16);
    const s = chapa(estrela(0.045, 0.017, 6), 0.012, '#ffffff', 0.002); s.translate(0, 0.225, 0.06); k.geo(s);
    for (const l of [-1, 1]) for (let i = 0; i < 5; i++) { const g = fuso((t) => [0.13 + t * (0.1 - i * 0.022), 0.02 - t * (0.15 + i * 0.012)], (t) => 0.017 * Math.sin(PI * (0.14 + 0.82 * t)) + 0.001, (t) => (t > 0.7 ? '#ffd76a' : '#ffffff'), 8, 6, l * (0.046 + i * 0.004), 0.35); e.geo(g); }
    return [[M.geometry('rifle'), vivo('virada')], [k.fim(), brilho('ouro')], [e.fim()]];
  },
};
