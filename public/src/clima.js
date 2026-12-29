// Mapa vivo: hora do dia, nuvens, chuva, trovão, lama, poças e alagamento mudando durante a partida.
// O roteiro sai do número da partida: todo mundo vê a mesma chuva e o mesmo raio na mesma hora.
import * as THREE from 'three';
import { CEU, HORIZON, SUN_DIR, WIND } from './environment.js';
import { N, STEP } from './terrain.js';
import { HALF, clamp, lerp, smooth } from './layout.js';
import { sorteio } from './regras.js';
import { claridade } from './armas.js';
import { FESTA } from './temporada.js';

const PI = Math.PI, C = (s) => new THREE.Color(s);
const _c = new THREE.Color(), _v = new THREE.Vector3(), _d = new THREE.Vector3();
// hora, zênite, meio do céu, horizonte, cor do sol, força do sol, luz do céu, luz do chão, força, preenchimento, noite, luz geral
const NOITE = ['#0b1430', '#172648', '#2d3f63', '#b3c6ff', 1.1, '#8aa2dc', '#363d56', 0.84, 0.24, 1, 0.35];
const DIA = ['#2a68b8', '#8dbfe8', '#c9dcea', '#ffe6c0', 2.95, '#cfe2ff', '#a89878', 1.35, 0.5, 0, 1];
const HORAS = [
  [0, ...NOITE], [4.5, ...NOITE],
  [5.6, '#2a3f78', '#a5707e', '#f2a374', '#ffb27a', 1.25, '#a9b6de', '#7d6a60', 0.9, 0.3, 0.35, 0.6],
  [6.9, '#3f74b8', '#a9b9d6', '#ffd9b0', '#ffcf9a', 2.3, '#c6d4f2', '#9c8a72', 1.12, 0.45, 0, 0.88],
  [8.4, ...DIA], [15.8, ...DIA],
  [17.2, '#3a66ac', '#bdb4c2', '#ffd2a4', '#ffc68c', 2.6, '#c9cfe8', '#a08a70', 1.2, 0.45, 0, 0.92],
  [18.2, '#2f4a90', '#d98d75', '#ff9d5e', '#ff9a58', 1.95, '#bcaccf', '#8a6e5e', 0.98, 0.34, 0.08, 0.72],
  [19, '#1b2a62', '#7a5088', '#cf746c', '#c98a9a', 1, '#8f8cc4', '#544a5c', 0.8, 0.24, 0.55, 0.48],
  [20.2, ...NOITE], [24, ...NOITE],
].map((l) => l.map((x) => (typeof x === 'string' ? C(x) : x)));
const CINZA = { hor: C('#97a3ad'), meio: C('#7c8893'), zen: C('#616d79'), sol: C('#dfe6ee') };

// ---------------------------------------------------------------- roteiro da partida, segundo a segundo
const TEMPO = 2700;
export function roteiro(seed, curto) {
  const R = sorteio(seed ^ 0xc11a), r = R();
  const o = { hora: 0, vel: 0, chuva: new Float32Array(TEMPO), nuvem: new Float32Array(TEMPO), molha: new Float32Array(TEMPO), lama: new Float32Array(TEMPO), agua: new Float32Array(TEMPO), raios: [] };
  const janelas = [];
  if (curto) { // 4x4: já começa num clima e muda rápido
    o.hora = [12, 16.8, 17.6, 21, 5.2][(R() * 5) | 0]; o.vel = 0.7 + R() * 0.5;
    janelas.push([18 + R() * 45, 90 + R() * 50, 0.8 + R() * 0.2]);
  } else {
    o.hora = r < 0.34 ? 15 + R() * 0.8 : r < 0.6 ? 16.4 + R() * 0.7 : r < 0.76 ? 12.5 + R() : r < 0.9 ? 4.9 + R() * 0.5 : 19.6 + R();
    o.vel = 1.15 + R() * 0.55; // horas por minuto
    for (let t = 45 + R() * 60; t < TEMPO;) { const d = 95 + R() * 65; janelas.push([t, d, 0.72 + R() * 0.28]); t += d + 70 + R() * 75; }
  }
  // Temporada 1: a maioria das partidas começa anoitecendo, para os fogos aparecerem
  if (FESTA && !curto) { const Q = sorteio(seed ^ 0x2027); if (Q() < 0.72) o.hora = 17.9 + Q() * 1.5; }
  for (const [ini, d, f] of janelas) for (let t = Math.max(0, Math.floor(ini - 30)); t < Math.min(TEMPO, ini + d + 45); t++) {
    o.chuva[t] = Math.max(o.chuva[t], f * smooth(ini, ini + 14, t) * (1 - smooth(ini + d - 16, ini + d, t)));
    o.nuvem[t] = Math.max(o.nuvem[t], smooth(ini - 28, ini - 2, t) * (1 - smooth(ini + d - 4, ini + d + 38, t)));
  }
  const sobe = (v, taxa, desce, q) => clamp(v + (q > 0.03 ? q / taxa : -1 / desce), 0, 1);
  for (let t = 1, ult = -9; t < TEMPO; t++) {
    const q = o.chuva[t];
    o.molha[t] = sobe(o.molha[t - 1], 15, 80, q);
    o.lama[t] = sobe(o.lama[t - 1], 55, 210, q);
    o.agua[t] = sobe(o.agua[t - 1], 82, 200, q);
    if (q > 0.5 && t - ult > 4 && R() < 0.16) { ult = t; const a = R() * PI * 2, d = 150 + R() * 190; o.raios.push({ t: t + R(), x: Math.cos(a) * d, z: Math.sin(a) * d, s: (R() * 1e6) | 0 }); }
  }
  return o;
}

export class Clima {
  constructor({ scene, lights, world, audio, camera, quality }) {
    Object.assign(this, { scene, lights, world, audio, camera, quality });
    this.leve = quality === 0;
    this.nivel = window.__gfx?.level || 0;
    this.base = { hemi: lights.hemi.intensity, sol: lights.sun.intensity, fill: lights.fill.intensity };
    this.calmo = matchMedia?.('(prefers-reduced-motion:reduce)').matches;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.teto();
    this.lagoas();
    this.pingos();
    this.respingos();
    this.lampadas();
    this.flash = 0; this.trovoes = []; this.mix = { chuva: 0, noite: 0, molha: 0, lama: 0, agua: 0 };
    this.lobby();
  }

  // ---------- começo e fim ----------
  comeca(game) {
    this.game = game;
    this.r = roteiro(game.seed, !!game.x4);
    this.ri = 0; this.flash = 0; this.trovoes.length = 0;
    this.mix = { chuva: 0, noite: 0, molha: 0, lama: 0, agua: 0 };
    this.passa(0, 1);
  }
  acaba() { this.game = null; this.r = null; this.audio.chuva(0); this.lobby(); }
  // no lobby é sempre um dia bonito
  lobby() { this.aplica({ hora: FESTA ? 19.25 : 13, chuva: 0, nuvem: 0, molha: 0, lama: 0, agua: 0 }); this.some(); }
  some() { this.chuvaM.visible = this.respM.visible = false; if (this.bolt) this.bolt.visible = false; }

  em(k, t) { const a = this.r[k], i = clamp(Math.floor(t), 0, TEMPO - 2); return lerp(a[i], a[i + 1], clamp(t - i, 0, 1)); }
  agora() { return Math.max(0, this.game.cena ? this.game.cena.t : this.game.agora()); } // na cena, o tempo que fazia na hora

  // a cada quadro: junta o roteiro com o que o ADM mandou
  passa(dt) {
    const g = this.game, t = this.agora(), m = this.mix, ev = g.ev;
    const anda = (k, alvo, v) => { m[k] += clamp(alvo - m[k], -v * dt, v * dt); };
    anda('chuva', ev.on('chuva') ? 1 : 0, 0.2); anda('noite', ev.on('noite') ? 1 : 0, 0.25);
    anda('molha', m.chuva > 0.05 ? 1 : 0, m.chuva > 0.05 ? 0.07 : 0.013); anda('lama', m.chuva > 0.05 ? 1 : 0, m.chuva > 0.05 ? 0.022 : 0.005); anda('agua', m.chuva > 0.05 ? 1 : 0, m.chuva > 0.05 ? 0.015 : 0.006);
    const chuva = Math.max(this.em('chuva', t), m.chuva);
    let hora = (this.r.hora + (this.r.vel * t) / 60) % 24;
    this.aplica({ hora, chuva, nuvem: Math.max(this.em('nuvem', t), m.chuva), molha: Math.max(this.em('molha', t), m.molha), lama: Math.max(this.em('lama', t), m.lama), agua: Math.max(this.em('agua', t), m.agua), forca: m.noite });
    // raios do roteiro (e mais alguns quando o ADM chama a tempestade)
    while (this.ri < this.r.raios.length && this.r.raios[this.ri].t <= t) { const q = this.r.raios[this.ri++]; if (t - q.t < 1.5) this.raio(q); }
    if (m.chuva > 0.6 && Math.random() < dt * 0.14 && !this.trovoes.length) { const a = Math.random() * PI * 2, d = 140 + Math.random() * 160; this.raio({ x: Math.cos(a) * d, z: Math.sin(a) * d, s: (Math.random() * 1e6) | 0 }); }
  }

  // ---------- luz, céu e materiais ----------
  cor(i, h, k, noite) {
    const a = HORAS[k], b = HORAS[k + 1], u = (h - a[0]) / (b[0] - a[0]), x = a[i], y = b[i], n = NOITE[i - 1];
    if (x.isColor) { _c.copy(x).lerp(y, u); return noite > 0 ? _c.lerp(this.tmpN(n), noite) : _c; }
    const v = lerp(x, y, u); return noite > 0 ? lerp(v, n, noite) : v;
  }
  tmpN(s) { return ((this.cn ||= new Map()).get(s) || (this.cn.set(s, C(s)), this.cn.get(s))); }
  aplica({ hora, chuva, nuvem, molha, lama, agua, forca = 0 }) {
    const L = this.lights, k = Math.max(0, HORAS.findIndex((x, i) => i + 1 < HORAS.length && hora >= x[0] && hora < HORAS[i + 1][0])), P = (i) => this.cor(i, hora, k, forca);
    const noite = P(10), luz = P(11), nv = nuvem * 0.92, esc = lerp(1, 0.17, noite);
    const cinza = (out, i, alvo) => out.copy(P(i)).lerp(_d2.copy(alvo).multiplyScalar(esc * lerp(0.75, 1, Math.min(1, luz))), nv);
    cinza(CEU.zenite.value, 1, CINZA.zen); cinza(CEU.meio.value, 2, CINZA.meio); cinza(HORIZON, 3, CINZA.hor);
    L.sun.color.copy(P(4)).lerp(CINZA.sol, nuvem * 0.6);
    L.sun.intensity = P(5) * (this.base.sol / 2.95) * (1 - 0.84 * nuvem);
    L.hemi.color.copy(P(6)).lerp(CINZA.sol, nuvem * 0.5 * (1 - noite)); L.hemi.groundColor.copy(P(7));
    L.hemi.intensity = P(8) * (this.base.hemi / 1.35) * (1 - 0.14 * nuvem);
    L.fill.intensity = P(9) * (this.base.fill / 0.5) * (1 - 0.3 * nuvem);
    CEU.luz.value = luz * (1 - 0.32 * nuvem);
    CEU.noite.value = noite; CEU.nuvem.value = nuvem; CEU.chuva.value = chuva; CEU.molha.value = molha; CEU.lama.value = lama; CEU.agua.value = agua;
    CEU.sol.value = lerp(1, 0.5, noite) * (1 - 0.93 * nuvem);
    CEU.vento.value = 1 + chuva * 1.7;
    // o sol desce no mesmo rumo das sombras; de noite a lua fica no lugar do sol do meio-dia
    const dia = hora > 5.2 && hora < 19.3 && forca < 0.5, e = dia ? 0.91 * Math.sin((PI * (hora - 5.7)) / 12.9) : 0.8, lxz = Math.hypot(SUN_DIR.x, SUN_DIR.z);
    CEU.astro.value.set((SUN_DIR.x / lxz) * Math.cos(e), Math.sin(e), (SUN_DIR.z / lxz) * Math.cos(e));
    if (!dia) CEU.astro.value.copy(SUN_DIR);
    CEU.brilho.value.copy(P(4)).multiplyScalar(dia ? clamp(P(5) / 2.4, 0, 1) : 0.42);
    this.e = { hora, chuva, nuvem, molha, lama, agua, noite, luz };
    this.world.nevoa = (1 - 0.4 * chuva) * (1 - 0.14 * noite);
    if (this.scene.fog) this.scene.fog.color.copy(HORIZON);
    claridade(clamp(0.38 + luz * 0.62 - nuvem * 0.1, 0, 1));
    const aceso = noite > 0.02 || nuvem > 0.55, f = Math.max(noite, smooth(0.55, 1, nuvem) * 0.3);
    for (const m of this.luzes) { m.visible = aceso; m.material.uniforms ? (m.material.uniforms.f.value = f * (1 + molha * 0.5)) : (m.material.opacity = f * (m.userData.k || 1)); }
    this.lago.visible = agua > 0.01;
  }

  // ---------- água nas baixadas: o relevo diz onde junta ----------
  lagoas() {
    const h = this.world.terrain.h, n = N * N, cheio = new Float32Array(n), viu = new Uint8Array(n), hn = [], hv = [];
    const poe = (k, v) => { let i = hn.length; hn.push(k); hv.push(v); while (i > 0) { const p = (i - 1) >> 1; if (hv[p] <= v) break; hn[i] = hn[p]; hv[i] = hv[p]; i = p; } hn[i] = k; hv[i] = v; };
    const tira = () => { const k = hn[0], v = hv[0], lk = hn.pop(), lv = hv.pop(); if (hn.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn.length) break; if (c + 1 < hn.length && hv[c + 1] < hv[c]) c++; if (hv[c] >= lv) break; hn[i] = hn[c]; hv[i] = hv[c]; i = c; } hn[i] = lk; hv[i] = lv; } return [k, v]; };
    for (let i = 0; i < N; i++) for (const k of [i, (N - 1) * N + i, i * N, i * N + N - 1]) if (!viu[k]) { viu[k] = 1; cheio[k] = h[k]; poe(k, h[k]); }
    const viz = [1, -1, N, -N];
    while (hn.length) { const [k, v] = tira(), x = k % N, z = (k / N) | 0; for (let q = 0; q < 4; q++) { const i = x + (q === 0) - (q === 1), j = z + (q === 2) - (q === 3); if (i < 0 || j < 0 || i >= N || j >= N) continue; const m = k + viz[q]; if (viu[m]) continue; viu[m] = 1; cheio[m] = Math.max(h[m], v); poe(m, cheio[m]); } }
    // cada baixada tem um fundo e um nível máximo (no joelho, nunca mais que isso)
    this.nivelMax = new Float32Array(n).fill(-99); this.fundo = new Float32Array(n);
    const id = new Uint8Array(n), usa = [];
    for (let s = 0; s < n; s++) {
      if (id[s] || cheio[s] - h[s] < 0.1 || h[s] < 0.7) continue;
      const l = [s]; id[s] = 1; let min = 99;
      for (let q = 0; q < l.length; q++) { const k = l[q]; min = Math.min(min, h[k]); for (const v of viz) { const m = k + v; if (m < 0 || m >= n || id[m] || cheio[m] - h[m] < 0.02 || h[m] < 0.6) continue; id[m] = 1; l.push(m); } }
      if (l.length < 9) continue;
      const topo = Math.min(cheio[s], min + 0.66);
      for (const k of l) { this.nivelMax[k] = topo; this.fundo[k] = min; }
      usa.push({ l, topo, min });
    }
    // malha: os mesmos triângulos do chão, um palmo além da margem
    const pos = [], a = [], idx = [], cel = new Map();
    const vert = (k, L) => { const key = k + ',' + L.topo; let v = cel.get(key); if (v == null) { v = pos.length / 3; cel.set(key, v); pos.push(-HALF + (k % N) * STEP, 0, -HALF + ((k / N) | 0) * STEP); a.push(L.min, L.topo, h[k]); } return v; };
    for (const L of usa) {
      const feito = new Set();
      for (const k of L.l) for (const c of [k, k - 1, k - N, k - N - 1]) {
        if (feito.has(c) || c < 0) continue; feito.add(c);
        const p = [c, c + 1, c + N, c + N + 1];
        if (p.every((q) => h[q] > L.topo + 0.02)) continue;
        const [A, B, D, E] = p.map((q) => vert(q, L)); idx.push(A, D, B, B, D, E);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(a, 3)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, defines: { CAMADAS: this.leve ? 1 : 2 },
      uniforms: { agua: CEU.agua, tempo: WIND, chuva: CEU.chuva, hor: CEU.horizonte, meio: CEU.meio, zen: CEU.zenite, astro: CEU.astro, brilho: CEU.brilho, nuvem: CEU.nuvem, luz: CEU.luz, nevoa: { value: new THREE.Vector2(100, 400) } },
      vertexShader: `attribute vec3 a; uniform float agua; varying vec3 vW; varying float vF;
        void main(){ float y = mix(a.x - 0.04, a.y, agua); vF = y - a.z; vec4 w = vec4(position.x, y, position.z, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float tempo, chuva, nuvem, luz; uniform vec3 hor, meio, zen, astro, brilho; uniform vec2 nevoa; varying vec3 vW; varying float vF;
        vec2 gotas(vec2 p, float t){ vec2 n = vec2(0.0); for (int i = 0; i < CAMADAS; i++) { vec2 q = p * (1.5 + float(i) * 1.1) + float(i) * 7.3, c = floor(q), f = fract(q) - 0.5;
          float h = fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453), k = fract(t * 1.25 + h); vec2 d = f - (vec2(h, fract(h * 57.3)) - 0.5) * 0.5; float l = length(d), r = k * 0.42;
          n += d / max(l, 0.001) * sin((l - r) * 52.0) * smoothstep(0.085, 0.0, abs(l - r)) * (1.0 - k); } return n; }
        void main(){
          if (vF < 0.004) discard;
          vec3 V = cameraPosition - vW; float d = length(V); V /= d;
          vec2 p = vW.xz; vec3 n = vec3(0.0, 1.0, 0.0);
          n.xz += vec2(sin(p.x * 0.9 + tempo * 1.5 + sin(p.y * 0.7)), cos(p.y * 1.1 - tempo * 1.2 + sin(p.x * 0.6))) * 0.018 * smoothstep(60.0, 8.0, d);
          if (chuva > 0.02 && d < 30.0) n.xz += gotas(p, tempo) * 0.42 * chuva * smoothstep(30.0, 12.0, d);
          n = normalize(n);
          float fr = 0.03 + 0.97 * pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 4.6);
          vec3 r = reflect(-V, n), ceu = mix(mix(hor, meio, smoothstep(0.0, 0.22, r.y)), zen, smoothstep(0.22, 0.85, r.y));
          ceu = mix(ceu, hor * 0.8, nuvem * 0.5);
          vec3 lama = mix(vec3(0.15, 0.10, 0.058), vec3(0.062, 0.052, 0.034), smoothstep(0.05, 0.6, vF)) * luz;
          float a = smoothstep(0.004, 0.16, vF);
          vec3 c = mix(lama, ceu, clamp(fr * 1.35 + 0.08, 0.0, 0.95));
          c += brilho * pow(max(dot(r, astro), 0.0), 420.0) * 5.0 * (1.0 - nuvem);
          float borda = smoothstep(0.05, 0.012, vF) * 0.35 * luz;
          float f = smoothstep(nevoa.x, nevoa.y, d);
          gl_FragColor = vec4(mix(c + borda, hor, f), max(a * 0.94, clamp(fr, 0.0, 0.6) * smoothstep(0.004, 0.03, vF)));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.lago = new THREE.Mesh(g, m); this.lago.frustumCulled = false; this.lago.renderOrder = 1; this.lago.visible = false;
    this.root.add(this.lago);
  }
  // quanto de água tem aqui (em metros)
  fundura(x, z) {
    if (!(CEU.agua.value > 0.02)) return 0;
    const i = Math.round((x + HALF) / STEP), j = Math.round((z + HALF) / STEP), k = j * N + i;
    if (i < 0 || j < 0 || i >= N || j >= N || this.nivelMax[k] < -90) return 0;
    return Math.max(0, lerp(this.fundo[k] - 0.04, this.nivelMax[k], CEU.agua.value) - this.world.terrain.heightAt(x, z));
  }

  // ---------- telhados: debaixo deles não chove ----------
  teto() {
    const M = 640, d = new Uint8Array(M * M), T = this.world.terrain;
    for (const b of this.world.colliders.boxes) {
      const g = T.heightAt((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2);
      if (b.y1 - g < 1.8 || b.y1 > 62) continue;
      const v = Math.min(255, Math.round(b.y1 * 4)), i0 = Math.max(0, Math.round(b.x0 + HALF - 0.35)), i1 = Math.min(M - 1, Math.round(b.x1 + HALF - 0.65)), j0 = Math.max(0, Math.round(b.z0 + HALF - 0.35)), j1 = Math.min(M - 1, Math.round(b.z1 + HALF - 0.65));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (d[j * M + i] < v) d[j * M + i] = v;
    }
    this.tetoD = d;
    this.tetoT = new THREE.DataTexture(d, M, M, THREE.RedFormat);
    this.tetoT.magFilter = this.tetoT.minFilter = THREE.NearestFilter; this.tetoT.unpackAlignment = 1; this.tetoT.needsUpdate = true;
  }
  coberto(x, y, z) { const i = Math.floor(x + HALF), j = Math.floor(z + HALF); return i >= 0 && j >= 0 && i < 640 && j < 640 && this.tetoD[j * 640 + i] / 4 > y + 1.2; }

  pingos() {
    const n = (this.nChuva = this.nivel ? 420 : this.leve ? 900 : 2000), g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const s = new Float32Array(n * 4), R = sorteio(77);
    for (let i = 0; i < s.length; i++) s[i] = R();
    g.setAttribute('s', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { t: { value: 0 }, chuva: CEU.chuva, luz: CEU.luz, raio: CEU.raio, cam: { value: new THREE.Vector3() }, teto: { value: this.tetoT } },
      vertexShader: `attribute vec4 s; uniform float t, chuva; uniform vec3 cam; uniform sampler2D teto; varying float vA; varying float vY;
        void main(){
          vec3 B = vec3(26.0, 15.0, 26.0); float v = 15.0 + s.w * 5.0;
          vec3 q = vec3(s.x * B.x + t * 1.9, s.y * B.y - t * v, s.z * B.z + t * 0.8);
          q = mod(q - cam + B * 0.5, B) - B * 0.5 + cam + vec3(0.0, 2.5, 0.0);
          float tt = texture2D(teto, (q.xz + ${HALF.toFixed(1)}) / ${(HALF * 2).toFixed(1)}).r * 63.75;
          float d = distance(q, cam);
          vA = step(tt, q.y) * step(s.w * 0.92 + 0.02, chuva + 0.05) * smoothstep(13.0, 8.0, d) * smoothstep(0.25, 1.2, d); vY = position.y;
          vec3 cai = normalize(vec3(1.9, -v, 0.8)), lado = normalize(cross(cai, cam - q));
          vec3 p = q + lado * position.x * (0.009 + d * 0.0011) - cai * position.y * (0.42 + s.w * 0.35);
          gl_Position = vA < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `uniform float luz, raio; varying float vA, vY; void main(){ gl_FragColor = vec4(mix(vec3(0.62, 0.70, 0.80), vec3(0.95), 0.25) * (0.25 + luz * 0.85) + raio * 0.5, vA * (0.2 + 0.32 * sin(vY * 3.14)));
        #include <colorspace_fragment>
      }`,
    });
    this.chuvaM = new THREE.Mesh(g, m); this.chuvaM.frustumCulled = false; this.chuvaM.renderOrder = 4;
    this.root.add(this.chuvaM);
  }
  // coroinhas onde a gota bate: chão, telhado, carro
  respingos() {
    const n = (this.nResp = this.nivel ? 40 : this.leve ? 80 : 170), g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.resp = new Float32Array(n * 4).fill(-99);
    this.respA = new THREE.InstancedBufferAttribute(this.resp, 4); this.respA.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('p', this.respA); g.instanceCount = n;
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, luz: CEU.luz, lado: { value: new THREE.Vector3(1, 0, 0) } },
      vertexShader: `attribute vec4 p; uniform float t; uniform vec3 lado; varying vec2 vU; varying float vK;
        void main(){ vK = (t - p.w) / 0.26; vU = position.xy; float s = 0.035 + 0.075 * vK; vec3 q = p.xyz + lado * position.x * s + vec3(0.0, position.y * (0.05 + 0.11 * vK), 0.0);
          gl_Position = vK < 0.0 || vK > 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(q, 1.0); }`,
      fragmentShader: `uniform float luz; varying vec2 vU; varying float vK; void main(){ float c = smoothstep(0.34, 0.0, abs(length(vec2(vU.x, (vU.y - 0.1) * 1.1)) - 0.72)) * step(0.0, vU.y) * (0.45 + 0.55 * abs(sin(vU.x * 9.0)));
        gl_FragColor = vec4(vec3(0.75, 0.83, 0.92) * (0.3 + luz * 0.8), c * (1.0 - vK) * 0.8);
        #include <colorspace_fragment>
      }`,
    });
    this.respM = new THREE.Mesh(g, m); this.respM.frustumCulled = false; this.respM.renderOrder = 4;
    this.root.add(this.respM);
  }

  // ---------- luzes da noite ----------
  lampadas() {
    this.luzes = [];
    const W = this.world, P = W.postes, aditivo = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    // poça de luz no chão
    const disco = new THREE.ShaderMaterial({ ...aditivo, uniforms: { f: { value: 0 } }, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      vertexShader: 'varying vec2 u; void main(){ u = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float f; varying vec2 u; void main(){ float r = length(u); gl_FragColor = vec4(vec3(1.0, 0.72, 0.36) * pow(max(0.0, 1.0 - r), 1.9) * 0.2 * f, 1.0);\n#include <colorspace_fragment>\n}' });
    const chao = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), disco, P.length), m = new THREE.Matrix4(), T = W.terrain;
    P.forEach((p, i) => { const s = (p.r || 6.4) * 2; m.makeScale(s, 1, s).setPosition(p.x, Math.max(p.y, T.heightAt(p.x, p.z)) + 0.05, p.z); chao.setMatrixAt(i, m); });
    chao.frustumCulled = false;
    // brilho na lâmpada
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const c = cv.getContext('2d'), gr = c.createRadialGradient(32, 32, 1, 32, 32, 32); gr.addColorStop(0, 'rgba(255,246,220,1)'); gr.addColorStop(0.18, 'rgba(255,214,140,.75)'); gr.addColorStop(1, 'rgba(255,170,70,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap((p) => [p.x, p.h, p.z]), 3));
    const pontos = new THREE.Points(pg, new THREE.PointsMaterial({ map: tex, size: 2.6, ...aditivo })); pontos.frustumCulled = false;
    // cone de luz descendo
    const cone = new THREE.ConeGeometry(1, 1, 14, 1, true).translate(0, -0.5, 0), cm = new THREE.InstancedMesh(cone, new THREE.ShaderMaterial({ ...aditivo, side: THREE.DoubleSide, uniforms: { f: { value: 0 } },
      vertexShader: 'varying float y; void main(){ y = -position.y; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float f; varying float y; void main(){ gl_FragColor = vec4(vec3(1.0, 0.7, 0.34) * pow(1.0 - y, 2.2) * 0.022 * f, 1.0);\n#include <colorspace_fragment>\n}' }), P.length);
    P.forEach((p, i) => { const h = p.r < 6 ? 0.001 : p.h - p.y; m.makeScale((p.r || 6.4) * 0.42, h, (p.r || 6.4) * 0.42).setPosition(p.x, p.h, p.z); cm.setMatrixAt(i, m); });
    cm.frustumCulled = false;
    // casas acesas por dentro: uma caixa de luz virada para dentro
    const pos = [], cor = [], R = sorteio(4242), face = (v, k) => { for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...v[i]); cor.push(0.9 * k[i], 0.52 * k[i], 0.2 * k[i]); } };
    for (const q of W.casas) {
      if (R() < 0.28) continue;
      const x0 = q.x - q.w + 0.31, x1 = q.x + q.w - 0.31, z0 = q.z - q.d + 0.31, z1 = q.z + q.d - 0.31, y0 = q.y + 0.1, y1 = q.y + q.h - 0.08, a = 0.34, b = 0.62;
      face([[x0, y0, z0], [x0, y0, z1], [x1, y0, z1], [x1, y0, z0]], [a, a, a, a]);
      face([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [a, a, b, b]); face([[x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1]], [a, a, b, b]);
      face([[x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]], [a, a, b, b]); face([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [a, a, b, b]);
    }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cg.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
    const casas = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ vertexColors: true, ...aditivo })); casas.frustumCulled = false;
    this.luzes.push(chao, pontos, cm, casas);
    for (const o of this.luzes) { o.visible = false; o.renderOrder = 2; this.root.add(o); }
  }

  // ---------- raio e trovão ----------
  raio({ x, z, s }) {
    const R = sorteio(s), y0 = Math.max(0, this.world.terrain.heightAt(x, z)), pts = [];
    let px = x + (R() - 0.5) * 50, pz = z + (R() - 0.5) * 50;
    for (let i = 0; i <= 13; i++) { const u = i / 13, y = 170 * (1 - u) + y0 * u; pts.push([px, y, pz, 1]); const k = 1 / (13 - i || 1); px += (x - px) * k + (R() - 0.5) * 16 * (1 - u * 0.7); pz += (z - pz) * k + (R() - 0.5) * 16 * (1 - u * 0.7); }
    const tiras = [pts];
    for (let b = 0; b < 3; b++) { const i = 3 + ((R() * 7) | 0), o = pts[i], l = [[o[0], o[1], o[2], 0.6]]; let q = [...o]; const dx = (R() - 0.5) * 16, dz = (R() - 0.5) * 16; for (let j = 0; j < 4; j++) { q = [q[0] + dx + (R() - 0.5) * 8, q[1] - 9 - R() * 8, q[2] + dz + (R() - 0.5) * 8]; l.push([...q, 0.5 - j * 0.12]); } tiras.push(l); }
    const pos = [], cam = this.camera.position, d = Math.hypot(cam.x - x, cam.z - z), larg = 0.55 + d * 0.0035;
    for (const l of tiras) for (let i = 0; i + 1 < l.length; i++) {
      const [a, b] = [l[i], l[i + 1]];
      _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); _d.set(cam.x - a[0], cam.y - a[1], cam.z - a[2]); _d.cross(_v).normalize().multiplyScalar(larg);
      const A = [a[0] - _d.x * a[3], a[1] - _d.y * a[3], a[2] - _d.z * a[3]], B = [a[0] + _d.x * a[3], a[1] + _d.y * a[3], a[2] + _d.z * a[3]], E = [b[0] - _d.x * b[3], b[1] - _d.y * b[3], b[2] - _d.z * b[3]], F = [b[0] + _d.x * b[3], b[1] + _d.y * b[3], b[2] + _d.z * b[3]];
      pos.push(...A, ...B, ...E, ...B, ...F, ...E);
    }
    if (!this.bolt) { this.bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#eaf0ff', fog: false, toneMapped: false, side: THREE.DoubleSide, transparent: true, depthWrite: false })); this.bolt.frustumCulled = false; this.root.add(this.bolt); }
    this.bolt.geometry.dispose(); this.bolt.geometry = new THREE.BufferGeometry(); this.bolt.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.bolt.visible = true; this.boltT = 0.3;
    if (!this.calmo) this.flash = clamp(1.15 - d / 700, 0.35, 1);
    this.trovoes.push({ t: 0.25 + d / 210, d });
  }

  // ---------- quadro a quadro ----------
  update(dt, foco) {
    const g = this.game;
    if (!g?.running) return;
    this.passa(dt);
    const e = this.e, cam = this.camera.position;
    this.flash *= Math.exp(-dt * 7);
    const f = this.flash * (0.75 + 0.25 * Math.sin(this.flash * 60));
    CEU.raio.value = f;
    this.lights.hemi.intensity += f * 1.5;
    if (this.bolt?.visible) { this.boltT -= dt; this.bolt.material.opacity = clamp(this.boltT / 0.3, 0, 1); if (this.boltT <= 0) this.bolt.visible = false; }
    for (let i = this.trovoes.length - 1; i >= 0; i--) { const q = this.trovoes[i]; if ((q.t -= dt) <= 0) { this.audio.trovao(q.d); this.trovoes.splice(i, 1); } }
    const chove = e.chuva > 0.02;
    this.chuvaM.visible = this.respM.visible = chove;
    const dentro = this.coberto(foco.x, foco.y, foco.z);
    this.audio.chuva(g.over && g.endT <= 0 ? e.chuva * 0.4 : e.chuva, dentro);
    if (e.agua > 0.01 && this.scene.fog) this.lago.material.uniforms.nevoa.value.set(this.scene.fog.near, this.scene.fog.far);
    if (!chove) return;
    const U = this.chuvaM.material.uniforms, t = (this.t = (this.t || 0) + dt);
    U.t.value = t % 3600; U.cam.value.copy(cam);
    this.chuvaM.geometry.instanceCount = Math.ceil(this.nChuva * clamp(e.chuva + 0.1, 0.15, 1));
    const S = this.respM.material.uniforms;
    S.t.value = t; S.lado.value.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const w = this.world, sx = -S.lado.value.z, sz = S.lado.value.x; // para a frente da câmera
    for (let i = 0; i < this.nResp; i++) {
      const o = i * 4;
      if (t - this.resp[o + 3] < 0.26) continue;
      if (Math.random() > e.chuva * 0.9) { this.resp[o + 3] = t - 0.27 + Math.random() * 0.2; this.resp[o + 1] = -99; continue; }
      const r = 1.5 + Math.random() * 12, a = (Math.random() - 0.5) * 2.4, x = cam.x + (-sx * Math.cos(a) + S.lado.value.x * Math.sin(a)) * r, z = cam.z + (-sz * Math.cos(a) + S.lado.value.z * Math.sin(a)) * r, h = w.terrain.heightAt(x, z);
      const fd = this.fundura(x, z);
      this.resp[o] = x; this.resp[o + 1] = Math.max(h < 0 ? 0 : w.colliders.supportY(x, z, 0.03, 70, 0, h), h + fd); this.resp[o + 2] = z; this.resp[o + 3] = t + Math.random() * 0.05;
    }
    this.respA.needsUpdate = true;
  }

  // pé na água ou no chão molhado: respingo no lugar da poeira. Devolve se molhou.
  pisa(a, forte) {
    const f = this.fundura(a.pos.x, a.pos.z), g = this.game;
    if (f < 0.04 && !(CEU.molha.value > 0.45 && !this.coberto(a.pos.x, a.pos.y, a.pos.z) && Math.abs(a.pos.y - this.world.terrain.heightAt(a.pos.x, a.pos.z)) < 0.2)) return 0;
    if (g.camDist(a.pos) < 40) g.effects.burst(_v.set(a.pos.x, a.pos.y + f + 0.04, a.pos.z), f > 0.1 ? 7 : forte ? 3 : 1, CEU.lama.value > 0.3 && f < 0.1 ? ['#8a7a66', '#5e4a36', '#a8b4bc'] : ['#dbe8f2', '#b8cbd8', '#93a7b5'], { speed: f > 0.1 ? 2.2 : 1.3, up: f > 0.1 ? 1.9 : 1, size: 0.045, life: 0.35, g: 9 });
    return f > 0.1 ? 2 : 1;
  }
}
const _d2 = new THREE.Color();
