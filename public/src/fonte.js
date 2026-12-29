// Chafariz da praça: bacias ocas de pedra e água de verdade — fundo de azulejo aparecendo, ondas, reflexo do céu, cortinas caindo, jato e respingos.
import * as THREE from 'three';
import { CEU } from './environment.js';
import { ONDAS, GLSL_ONDAS } from './ondas.js';

const V2 = (x, y) => new THREE.Vector2(x, y);
export const FONTE = { r: 3.12, agua: 0.58, copa: 1.42, aguaCopa: 2.66, taca: 0.62, aguaTaca: 3.62, topo: 4.02, queda: 1.78 };
const torno = (pts, n = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => V2(r, y)), n);

// parte de pedra: entra no cenário (e recebe a sombra do dia)
export function pedraFonte(bt, cx, y, cz) {
  const m = new THREE.Matrix4().makeTranslation(cx, y, cz), claro = '#d9d2c4', medio = '#c6bdac', escuro = '#a79d8c';
  bt.add(torno([[3.72, 0], [3.72, 0.1], [3.6, 0.16], [3.5, 0.2], [3.46, 0.5], [3.52, 0.56]], 48), m, medio);
  bt.add(torno([[3.52, 0.56], [3.66, 0.6], [3.7, 0.68], [3.66, 0.76], [3.5, 0.79], [3.24, 0.78], [3.16, 0.73], [3.14, 0.6]], 48), m, claro);
  bt.add(torno([[3.14, 0.62], [3.12, 0.16], [0, 0.16]], 48), m, '#5fa9bf');
  // coluna com frisos
  bt.add(torno([[0.86, 0.16], [0.86, 0.72], [0.72, 0.82], [0.6, 0.9], [0.46, 1.05], [0.38, 1.35], [0.4, 1.62], [0.52, 1.8], [0.56, 1.9], [0.44, 1.98], [0.5, 2.1]], 28), m, claro);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; bt.add(new THREE.CapsuleGeometry(0.045, 0.62, 3, 6), new THREE.Matrix4().makeTranslation(cx + Math.cos(a) * 0.405, y + 1.36, cz + Math.sin(a) * 0.405), medio); }
  // bacia de cima, oca e com beirada fina
  bt.add(torno([[0.5, 2.1], [0.9, 2.2], [1.25, 2.38], [1.46, 2.58], [1.54, 2.7], [1.53, 2.735], [1.47, 2.73], [1.4, 2.66], [1.1, 2.5], [0.7, 2.42], [0, 2.4]], 44), m, claro);
  bt.add(torno([[1.36, 2.46], [1.42, 2.47], [1.44, 2.53], [1.4, 2.55]], 44), m, escuro);
  bt.add(torno([[0.32, 2.4], [0.24, 2.7], [0.17, 2.95], [0.2, 3.15], [0.27, 3.25], [0.5, 3.38], [0.66, 3.55], [0.69, 3.66], [0.66, 3.69], [0.61, 3.64], [0.4, 3.54], [0, 3.5]], 30), m, claro);
  bt.add(torno([[0.14, 3.5], [0.1, 3.72], [0.13, 3.82], [0.11, 3.92], [0.05, 4.0], [0, 4.02]], 16), m, '#e8b93c');
}

const COMUM = `uniform float tempo, chuva, nuvem, luz, noite; uniform vec3 hor, meio, zen, astro, brilho;
  float ale(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(ale(i), ale(i + vec2(1, 0)), f.x), mix(ale(i + vec2(0, 1)), ale(i + vec2(1, 1)), f.x), f.y); }
  vec3 ceuDe(vec3 r){ vec3 c = mix(mix(hor, meio, smoothstep(0.0, 0.24, r.y)), zen, smoothstep(0.24, 0.9, r.y)); return mix(c, hor * 0.82, nuvem * 0.5); }`;
const uniformes = (mais = {}) => ({ ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), tempo: { value: 0 }, chuva: CEU.chuva, nuvem: CEU.nuvem, luz: CEU.luz, noite: CEU.noite, hor: CEU.horizonte, meio: CEU.meio, zen: CEU.zenite, astro: CEU.astro, brilho: CEU.brilho, ...mais });
const FIM = `#include <fog_fragment>
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;

// superfície: ondas saindo de onde a água cai, fundo visto através dela e espuma na batida
function espelho(raio, fundo, bate, miolo, centro) {
  const g = new THREE.RingGeometry(miolo, raio, 48, 1).rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({ fog: true, uniforms: uniformes({ R: { value: raio }, fundo: { value: fundo }, bate: { value: bate }, centro: { value: centro }, ondas: ONDAS }),
    vertexShader: `varying vec3 vL, vW;
#include <fog_pars_vertex>
      void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
      }`,
    fragmentShader: `${COMUM} ${GLSL_ONDAS} uniform float R, fundo, bate, centro; varying vec3 vL, vW;
      #include <fog_pars_fragment>
      vec2 onda(vec2 p){ float r = length(p); vec2 d = p / max(r, 0.001); vec2 n = vec2(0.0);
        float q = r - bate, ir = 0.75 + 0.25 * sin(atan(p.y, p.x) * 9.0 + tempo * 1.3);
        n += d * cos(q * 15.0 - sign(q) * tempo * 7.5) * exp(-abs(q) * 1.55) * 0.34 * ir * (bate > 0.01 ? 1.0 : 0.0);
        n += d * cos(r * 24.0 - tempo * 10.0) * exp(-r * 2.2) * 0.3 * centro;
        float e = 0.07; vec2 a = p * 3.4 + vec2(tempo * 0.35, -tempo * 0.27), b = p * 7.3 - vec2(tempo * 0.5, tempo * 0.42);
        n += vec2(ruido(a + vec2(e, 0)) - ruido(a - vec2(e, 0)), ruido(a + vec2(0, e)) - ruido(a - vec2(0, e))) * 1.15 + vec2(ruido(b + vec2(e, 0)) - ruido(b - vec2(e, 0)), ruido(b + vec2(0, e)) - ruido(b - vec2(0, e))) * 0.55;
        if (chuva > 0.02) { vec2 k = p * 2.6, c = floor(k), f = fract(k) - 0.5; float h = ale(c), t = fract(tempo * 1.3 + h); vec2 v = f - (vec2(h, fract(h * 57.3)) - 0.5) * 0.5; float l = length(v); n += v / max(l, 0.001) * sin((l - t * 0.42) * 52.0) * smoothstep(0.09, 0.0, abs(l - t * 0.42)) * (1.0 - t) * 0.6 * chuva; }
        return n; }
      float azulejo(vec2 p){ vec2 f = abs(fract(p) - 0.5); return smoothstep(0.5, 0.455, max(f.x, f.y)); }
      float caustica(vec2 p){ vec2 q = p * 1.9; float c = 0.0; for (int i = 0; i < 2; i++) { vec2 o = q + vec2(sin(tempo * 0.7 + q.y * 1.7 + float(i) * 2.1), cos(tempo * 0.6 + q.x * 1.9 - float(i))) * 0.42; float n = ruido(o * 1.7 + float(i) * 9.0); c += pow(1.0 - abs(n * 2.0 - 1.0), 7.0); q *= 1.35; } return c; }
      void main(){
        vec2 p = vL.xz; float r = length(p); vec3 V = normalize(cameraPosition - vW); vec3 mx = mexida(vW.xz); vec2 o = onda(p) + mx.xy * 0.62;
        vec3 n = normalize(vec3(-o.x, 1.0, -o.y));
        // o que está embaixo, entortado pela onda
        vec2 fp = p - V.xz / max(V.y, 0.28) * fundo * 0.72 - o * fundo * 0.55; float fr2 = length(fp);
        vec2 tl = fp * 4.2; float az = azulejo(tl), xad = step(0.5, fract((floor(tl.x) + floor(tl.y)) * 0.5));
        vec3 chao = mix(vec3(0.62, 0.86, 0.9), vec3(0.24, 0.62, 0.74), xad) * mix(0.62, 1.0, az); chao *= 0.9 + 0.1 * ale(floor(tl));
        chao = mix(chao, vec3(0.72, 0.68, 0.6), smoothstep(R * 0.985, R * 1.03, fr2));
        float claro = luz * 0.8 + 0.06;
        chao *= claro * (0.72 + caustica(fp) * 0.85 * (1.0 - nuvem * 0.75));
        chao += vec3(0.35, 0.75, 1.0) * noite * 0.55 * exp(-pow(abs(fr2 - R * 0.62), 2.0) * 2.2) * (0.6 + 0.4 * az); // luzes embaixo d'água de noite
        float cam = fundo / max(V.y, 0.25); vec3 turvo = vec3(0.035, 0.24, 0.31) * claro;
        vec3 dentro = mix(turvo, chao * exp(-vec3(1.35, 0.42, 0.3) * cam), exp(-cam * 0.55));
        // reflexo
        float f = 0.025 + 0.975 * pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 5.0); vec3 rf = reflect(-V, n); rf.y = abs(rf.y);
        vec3 c = mix(dentro, ceuDe(rf), f);
        c += brilho * pow(max(dot(rf, normalize(astro)), 0.0), 260.0) * 4.5 * (1.0 - nuvem);
        // espuma onde cai e junto da beirada
        float bol = ruido(p * 15.0 + vec2(tempo * 1.7, -tempo * 1.3)) * 0.6 + ruido(p * 31.0 - tempo * 2.2) * 0.4;
        float esp = bate > 0.01 ? smoothstep(0.42, 0.78, bol + exp(-pow(abs(r - bate) * 3.6, 2.0)) * 0.55 - 0.16) * exp(-pow(abs(r - bate) * 2.1, 2.0)) : 0.0;
        esp += smoothstep(0.52, 0.8, bol + exp(-r * 5.0) * 0.5) * exp(-r * 4.5) * centro;
        esp += mx.z * smoothstep(0.3, 0.75, bol + mx.z * 0.45);
        c = mix(c, vec3(0.93, 0.97, 1.0) * (claro * 1.05 + 0.04 + noite * 0.12), clamp(esp, 0.0, 1.0) * 0.86);
        c += smoothstep(R - 0.05, R, r) * 0.1 * claro;
        gl_FragColor = vec4(c, 1.0);
        ${FIM}
      }` });
  return new THREE.Mesh(g, m);
}

// cortina de água: uma casca que segue a curva da queda, feita de fios que aceleram e se partem
function cortina(perfil, voltas, forca, fios) {
  const g = new THREE.LatheGeometry(perfil.map(([r, y]) => V2(r, y)), voltas); // uv.x em volta, uv.y ao longo da queda
  const m = new THREE.ShaderMaterial({ fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: uniformes({ forca: { value: forca }, fios: { value: fios } }),
    vertexShader: `uniform float tempo; varying vec2 vU; varying vec3 vW, vN;
#include <fog_pars_vertex>
      void main(){ vU = uv; vec3 p = position; vec2 d = normalize(p.xz + 0.0001); float k = uv.y;
        p.xz += d * (sin(uv.x * 37.7 + tempo * 4.0 - k * 7.0) * 0.022 + sin(uv.x * 94.2 - tempo * 6.0) * 0.012) * k;
        vN = normalize(mat3(modelMatrix) * vec3(d.x, 0.15, d.y)); vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
      }`,
    fragmentShader: `${COMUM} uniform float forca, fios; varying vec2 vU; varying vec3 vW, vN;
#include <fog_pars_fragment>
      void main(){
        float k = vU.y, x = vU.x * fios, q = pow(k, 0.62);
        // fios finos e grossos descendo cada vez mais rápido
        float a = ruido(vec2(x, q * 3.2 - tempo * 2.7)), b = ruido(vec2(x * 2.7 + 11.0, q * 6.5 - tempo * 4.6)), l = ruido(vec2(x * 0.42, q * 1.1 - tempo * 1.1));
        float fio = a * 0.5 + b * 0.32 + l * 0.42, furo = mix(0.22, 0.56, smoothstep(0.05, 0.95, k));
        float al = smoothstep(furo, furo + 0.34, fio) * forca;
        vec3 V = normalize(cameraPosition - vW), N = normalize(vN + vec3(a - 0.5, 0.0, b - 0.5) * 0.9); if (dot(N, V) < 0.0) N = -N;
        float f = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.4); vec3 r = reflect(-V, N); r.y = abs(r.y);
        float claro = luz * 0.85 + 0.07;
        vec3 c = mix(vec3(0.42, 0.68, 0.78) * claro, ceuDe(r), 0.35 + 0.5 * f);
        c = mix(c, vec3(0.95, 0.98, 1.0) * (claro * 1.08 + noite * 0.1), smoothstep(0.62, 0.95, fio) * (0.35 + 0.65 * k));
        c += brilho * pow(max(dot(r, normalize(astro)), 0.0), 60.0) * 1.6 * (1.0 - nuvem) + vec3(0.25, 0.6, 0.9) * noite * 0.18 * k;
        al = clamp(al * (0.34 + 0.4 * f + 0.45 * smoothstep(0.55, 0.9, fio)), 0.0, 0.92) * smoothstep(0.0, 0.04, k);
        if (al < 0.01) discard;
        gl_FragColor = vec4(c, al);
        ${FIM}
      }` });
  const me = new THREE.Mesh(g, m); me.renderOrder = 3;
  return me;
}

// gotas calculadas na placa de vídeo: jato do topo, pingos soltos da cortina e respingos na batida
function gotas(n) {
  const s = new Float32Array(n * 4), g = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) s.set([Math.random(), Math.random(), Math.random(), i / n < 0.34 ? 0 : i / n < 0.55 ? 1 : 2], i * 4);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 4));
  const F = FONTE, m = new THREE.ShaderMaterial({ fog: true, transparent: true, depthWrite: false, uniforms: uniformes({ px: { value: 900 } }),
    vertexShader: `attribute vec4 s; uniform float tempo, px; varying float vA, vE;
#include <fog_pars_vertex>
      void main(){ float an = s.x * 6.2832, u, r, y, tam; vE = 1.0; vA = 1.0;
        if (s.w < 0.5) { float T = 0.95 + s.z * 0.25; u = fract(tempo / T + s.y); float t = u * T; r = t * (0.42 + s.z * 0.55); y = ${F.topo.toFixed(2)} + t * (3.0 + s.y * 0.7) - 4.9 * t * t; tam = 0.05 + s.z * 0.035; vE = 1.5; if (y < ${(F.aguaTaca - 0.02).toFixed(2)} && r < 0.62 || y < ${F.aguaCopa.toFixed(2)}) vA = 0.0; }
        else if (s.w < 1.5) { float T = 0.62; u = fract(tempo / T + s.y); float t = u * T; r = ${F.copa.toFixed(2)} + 0.1 + t * (0.42 + s.z * 0.3); y = ${F.aguaCopa.toFixed(2)} - 0.05 - 5.4 * t * t; tam = 0.035 + s.z * 0.03; vE = 2.0; if (y < ${F.agua.toFixed(2)}) vA = 0.0; }
        else { float T = 0.34 + s.z * 0.22; u = fract(tempo / T + s.y); float k = floor(tempo / T + s.y); an += k * 2.4; float t = u * T; r = ${F.queda.toFixed(2)} + (s.z - 0.4) * 0.35 + t * (s.x - 0.35) * 1.5; y = ${F.agua.toFixed(2)} + t * (1.3 + s.z * 1.1) - 4.9 * t * t; tam = 0.03 + 0.05 * s.x; vA = 1.0 - u; if (y < ${F.agua.toFixed(2)}) vA = 0.0; }
        vec4 mvPosition = modelViewMatrix * vec4(cos(an) * r, y, sin(an) * r, 1.0); gl_Position = projectionMatrix * mvPosition; gl_PointSize = vA > 0.0 ? max(1.5, tam * vE * px / -mvPosition.z) : 0.0;
#include <fog_vertex>
      }`,
    fragmentShader: `${COMUM} varying float vA, vE;
#include <fog_pars_fragment>
      void main(){ vec2 q = (gl_PointCoord - 0.5) * 2.0; q.x *= vE; float d = length(q); if (d > 1.0) discard;
        float claro = luz * 0.9 + 0.08, b = smoothstep(0.55, 0.0, length(q - vec2(-0.25, -0.3)));
        vec3 c = mix(mix(meio, hor, 0.5) * (0.55 + 0.45 * claro), vec3(1.0) * claro * 1.15, b * 0.8 + 0.2);
        gl_FragColor = vec4(c, vA * smoothstep(1.0, 0.55, d) * (0.42 + 0.5 * b)); if (gl_FragColor.a < 0.02) discard;
        ${FIM}
      }` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 4;
  return p;
}
const queda = (r0, y0, vr, vy, y1, n = 14) => { const l = []; const T = (vy + Math.sqrt(vy * vy + 19.6 * (y0 - y1))) / 9.8; for (let i = 0; i <= n; i++) { const t = (T * i) / n; l.push([r0 + vr * t, y0 + vy * t - 4.9 * t * t]); } return l; };

// g fica no chão da praça, no centro da fonte
export function aguaFonte(g, leve) {
  const F = FONTE, partes = [];
  const poe = (m, y = 0) => { m.position.y = y; g.add(m); partes.push(m); return m; };
  poe(espelho(F.r, 0.62, F.queda, 0.8, 0), F.agua);
  poe(espelho(F.copa, 0.2, 0.74, 0.2, 0), F.aguaCopa);
  poe(espelho(F.taca, 0.1, 0, 0.1, 0.8), F.aguaTaca);
  const vq = (F.queda - F.copa - 0.1) / Math.sqrt((2 * (F.aguaCopa - F.agua + 0.05)) / 9.8);
  poe(cortina(queda(F.copa + 0.1, F.aguaCopa + 0.07, vq, 0, F.agua), leve ? 40 : 64, 1, 46));
  if (!leve) { const b = poe(cortina(queda(F.copa + 0.07, F.aguaCopa + 0.07, vq * 0.86, 0, F.agua), 48, 0.7, 31)); b.rotation.y = 1.3; }
  poe(cortina(queda(F.taca + 0.04, F.aguaTaca + 0.05, 0.12, 0, F.aguaCopa), 32, 0.95, 22));
  poe(cortina(queda(0.02, F.topo, 0.62, 2.7, F.aguaTaca), 24, 0.75, 13)); // guarda-chuva do jato
  const pingos = poe(gotas(leve ? 150 : 320));
  return (t, d, alturaTela) => {
    const v = d < 130; g.visible = v; if (!v) return;
    for (const p of partes) p.material.uniforms.tempo.value = t % 1000;
    pingos.visible = d < 60; if (alturaTela) pingos.material.uniforms.px.value = alturaTela;
  };
}
