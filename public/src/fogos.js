// Fogos de artifício da Temporada 1: o roteiro sai do relógio da partida, então todo mundo vê o mesmo céu.
import * as THREE from 'three';
import { LARGADA } from './layout.js';
import { sorteio } from './regras.js';

const PI = Math.PI, N = 240, SOBE = 1.35, VIDA = 3.3, SHOW = 46;
const CORES = ['#ff3d73', '#ffd23f', '#37d6ff', '#62f08a', '#c08bff', '#ff8c42', '#ffffff', '#ff5dc8'].map((c) => new THREE.Color(c)), OURO = new THREE.Color('#ffc861');
const T = { bola: 0, anel: 1, chorao: 2, coracao: 3, ano: 4, rr: 5, dupla: 6 };

// pontos de um texto, sorteados por dentro da letra
function letras(txt, n, R) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 110; const g = c.getContext('2d', { willReadFrequently: true });
  g.font = '100px "Lilita One","Arial Black",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 128, 58, 250);
  const d = g.getImageData(0, 0, 256, 110).data, ok = [], out = [];
  for (let y = 0; y < 110; y += 2) for (let x = 0; x < 256; x += 2) if (d[(y * 256 + x) * 4 + 3] > 120) ok.push([(x - 128) / 100, (55 - y) / 100]);
  // espalha: de cada sorteio fica o ponto mais longe dos que já estão
  for (let i = 0; i < n; i++) { let m = ok[0] || [0, 0], md = -1; for (let k = 0; k < 14; k++) { const p = ok[(R() * ok.length) | 0]; if (!p) break; let dd = 9; for (const q of out) dd = Math.min(dd, (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2); if (dd > md) { md = dd; m = p; } } out.push(m); }
  return out;
}

export class Fogos {
  constructor({ scene, audio, camera, leve }) {
    Object.assign(this, { audio, camera }); this.n = leve ? 9 : 16; this.ult = null; this.vol = 1;
    const B = this.n, R = sorteio(2027), tot = B * N, dir = new Float32Array(tot * 3), s = new Float32Array(tot * 4), fa = new Float32Array(tot * 4), fb = new Float32Array(tot * 2), ano = letras('2027', N, R), rr = letras('RR', N, R);
    for (let b = 0; b < B; b++) for (let i = 0; i < N; i++) {
      const o = b * N + i, k = (i / 3) | 0, m = N / 3, y = 1 - (2 * (k + 0.5)) / m, a = k * 2.39996, r = Math.sqrt(1 - y * y), h = (k / m) * PI * 2, e = 0.92 + R() * 0.16;
      dir.set([Math.cos(a) * r * e, y * e, Math.sin(a) * r * e], o * 3); s.set([b, i % 3, R(), k / m], o * 4);
      fa.set([ano[i][0], ano[i][1], rr[i][0], rr[i][1]], o * 4); fb.set([Math.pow(Math.sin(h), 3) * 0.95, (13 * Math.cos(h) - 5 * Math.cos(2 * h) - 2 * Math.cos(3 * h) - Math.cos(4 * h)) / 17], o * 2);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(dir, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 4)); g.setAttribute('fa', new THREE.BufferAttribute(fa, 4)); g.setAttribute('fb', new THREE.BufferAttribute(fb, 2));
    const v4 = () => Array.from({ length: B }, () => new THREE.Vector4(0, -999, 0, -99));
    this.u = { t: { value: 0 }, P: { value: v4() }, C: { value: v4() }, D: { value: v4() }, H: { value: 700 }, dia: { value: 0 } };
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `uniform float t, H; uniform vec4 P[${B}], C[${B}], D[${B}]; attribute vec4 s, fa; attribute vec2 fb; varying vec4 cor;
        void main(){ int b = int(s.x + 0.5); vec4 p = P[b], c = C[b], d = D[b]; float a = t - p.w, tipo = c.w; vec3 w = p.xyz; float al = 0.0, tam = 1.0; vec3 q = c.rgb;
          if (a < 0.0) { // a caminho do céu: um rabinho de faísca
            float u = clamp(1.0 + a / ${SOBE.toFixed(2)} - s.w * 0.14 - s.y * 0.012, 0.0, 1.0); w.y = mix(d.z, p.y, 1.0 - (1.0 - u) * (1.0 - u)); w.x += sin(u * 9.0 + d.w) * 0.5; al = s.y < 0.5 && a > -${SOBE.toFixed(2)} ? (1.0 - s.w) * 0.9 : 0.0; q = vec3(1.0, 0.85, 0.55); tam = 0.6;
          } else if (a < d.y) {
            bool letra = tipo > 3.5 && tipo < 5.5; float tl = letra ? 0.0 : s.y * 0.07, e = max(0.0, a - tl), ab = 1.0 - exp(-e * (tipo == 2.0 ? 1.9 : 3.1)); vec3 dv = position; float g = 1.0;
            vec3 z = normalize(vec3(cameraPosition.x - p.x, 0.0, cameraPosition.z - p.z)), x = cross(vec3(0.0, 1.0, 0.0), z);
            if (tipo == 1.0) { float h = s.w * 6.2831853; vec3 n = normalize(vec3(sin(d.w), 1.1, cos(d.w))), e1 = normalize(cross(n, vec3(0.0, 0.0, 1.0))), e2 = cross(n, e1); dv = (e1 * cos(h) + e2 * sin(h)) * (0.96 + s.z * 0.08); }
            else if (tipo == 3.0) { dv = (x * fb.x + vec3(0.0, 1.0, 0.0) * fb.y) * (0.97 + s.z * 0.06); g = 0.35; }
            else if (tipo == 4.0) { dv = x * fa.x + vec3(0.0, fa.y, 0.0); g = 0.12; } else if (tipo == 5.0) { dv = x * fa.z + vec3(0.0, fa.w, 0.0); g = 0.12; }
            else if (tipo == 2.0) g = 1.5; else if (tipo == 6.0) { if (s.w > 0.55) { dv *= 0.55; q = q.gbr; } }
            w += dv * d.x * ab; w.y -= g * e * e * 1.35;
            float f = 1.0 - smoothstep(d.y * 0.5, d.y, a), pisca = letra ? 0.85 + 0.15 * sin(t * 17.0 + s.z * 40.0) : mix(1.0, 0.35 + 0.65 * step(0.0, sin(t * 26.0 + s.z * 60.0)), smoothstep(d.y * 0.45, d.y * 0.8, a));
            al = f * pisca * (letra ? 1.0 : 1.0 - s.y * 0.25); tam = letra ? 1.0 : 1.0 - s.y * 0.2; q = mix(vec3(1.0, 0.97, 0.9), q, smoothstep(0.0, 0.22, a)); if (tipo == 2.0) q = mix(q, vec3(1.0, 0.55, 0.2), a / d.y);
          }
          cor = vec4(q, al); vec4 mv = viewMatrix * vec4(w, 1.0); gl_Position = al > 0.003 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = clamp(tam * (0.55 + d.x * 0.075) * H / max(1.0, -mv.z), 2.4, 30.0); }`,
      fragmentShader: `uniform float dia; varying vec4 cor; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float n = 1.0 - smoothstep(0.1, 0.5, r), h = (1.0 - r) * (1.0 - r), a = cor.a * max(n, h * 0.7);
        vec3 c = mix(cor.rgb, vec3(1.0), n * 0.55 * (1.0 - dia * 0.7)); gl_FragColor = vec4(c * a * (1.9 - dia * 0.8), a * dia); }`,
    }));
    this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m);
  }
  // estouros marcados para um trecho do relógio: um de vez em quando e um show a cada 46 s
  static plano(seed, de, ate, { cx = 0, cz = 0, ilha = false, lobby = false } = {}) {
    const l = [], poe = (k, t, tipo, longe) => {
      if (t < de || t > ate) return; const R = sorteio((seed ^ Math.imul(k, 7919)) >>> 0), a = R() * PI * 2, naIlha = t < 0 && ilha, d = lobby ? 10 + R() * 62 : naIlha ? 48 + R() * 46 : longe ? 60 + R() * 170 : 18 + R() * 50, C = naIlha ? [LARGADA.x, LARGADA.z] : [cx, cz];
      const tp = tipo ?? [T.bola, T.bola, T.dupla, T.chorao, T.anel, T.coracao, T.dupla, T.bola][(R() * 8) | 0], letra = tp === T.ano || tp === T.rr;
      l.push({ k, t, tipo: tp, x: C[0] + (letra ? 0 : Math.cos(a) * d), z: C[1] + (letra ? (naIlha ? -52 : -18) : Math.sin(a) * d), y: lobby ? (letra ? 20 : 15 + R() * 13) : letra ? (naIlha ? 36 : 62) : 44 + R() * 40, r: letra ? (lobby ? 15 : naIlha ? 17 : 26) : tp === T.chorao ? 19 + R() * 8 : 13 + R() * 10, v: letra ? 5.2 : tp === T.chorao ? 4.2 : 2.5 + R(), c: tp === T.chorao || tp === T.ano ? OURO : tp === T.rr ? CORES[0] : CORES[(R() * CORES.length) | 0], q: R() * 6.28 });
    };
    for (let i = Math.floor(de / 2.7); i <= Math.ceil(ate / 2.7); i++) { const R = sorteio((seed ^ Math.imul(i, 104729)) >>> 0); poe(i, i * 2.7 + R() * 1.6, undefined, true); }
    for (let s = Math.floor((de - 12) / SHOW); s <= Math.ceil(ate / SHOW); s++) { const b = s * SHOW + 8; for (let j = 0; j < 9; j++) poe(100000 + s * 20 + j, b + j * 0.5 + (j % 3) * 0.13); poe(100009 + s * 20, b + 2.2, s & 1 ? T.rr : T.ano); }
    return l;
  }
  update(t, seed, onde, noite) {
    const u = this.u; u.t.value = t; u.dia.value = Math.max(0, 1 - noite * 1.6) * 0.9; u.H.value = this.camera.projectionMatrix.elements[5] * 0.5 * (this.alto || 400);
    const l = Fogos.plano(seed, t - 5.2, t + SOBE, onde).filter((q) => t < q.t + q.v).sort((a, b) => a.t - b.t).slice(-this.n), livres = [];
    const tem = new Set(l.map((q) => q.k)); this.vaga ||= new Array(this.n).fill(null);
    for (let i = 0; i < this.n; i++) if (!tem.has(this.vaga[i])) { if (this.vaga[i] != null) u.P.value[i].set(0, -999, 0, -9999); this.vaga[i] = null; livres.push(i); }
    for (const q of l) if (!this.vaga.includes(q.k) && livres.length) { const i = livres.pop(); this.vaga[i] = q.k; u.P.value[i].set(q.x, q.y, q.z, q.t); u.C.value[i].set(q.c.r, q.c.g, q.c.b, q.tipo); u.D.value[i].set(q.r, q.v, Math.max(2, q.y - 46), q.q); }
    if (this.ult != null && t > this.ult && t - this.ult < 1) for (const q of l) { if (q.t > this.ult && q.t <= t) this.audio?.fogo(q, this.camera.position, this.vol); if (q.t - SOBE > this.ult && q.t - SOBE <= t && q.k % 3 === 0) this.audio?.fogo(q, this.camera.position, this.vol * 0.4, true); }
    this.ult = t;
  }
  some(on) { this.m.visible = on; this.ult = null; }
}
