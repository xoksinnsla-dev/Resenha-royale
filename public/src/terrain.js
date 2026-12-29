// Relevo da ilha: grade de alturas, textura pintada em canvas e malhas por setor.
import * as THREE from 'three';
import { WIND, CEU } from './environment.js';
import { HALF, POIS, POI, ROADS, noise, fbm, smooth, lerp, clamp, coastRadius, hash2, rng, LARGADA } from './layout.js';

export const N = 257;
export const STEP = (HALF * 2) / (N - 1);

export function baseHeight(x, z) {
  const L = LARGADA, di = Math.hypot(x - L.x, z - L.z);
  if (di < 50) { const k = di + (noise(x / 7, z / 7, 5) - 0.5) * 3.4 * smooth(20, 32, di); return k < 27 ? L.h : k < 38 ? lerp(L.h, -1.3, smooth(27, 38, k)) : lerp(-1.3, -6, smooth(38, 47, k)); }
  const d = Math.hypot(x, z), a = Math.atan2(z, x);
  const edge = coastRadius(a) - d;
  if (edge < -16) return -6;
  const beach = lerp(-6, -1.6, smooth(-16, -7, edge)) + 2.6 * smooth(-7, 7, edge);
  let h = beach;
  const inland = smooth(10, 62, edge);
  const hills = fbm(x / 95 + 3.1, z / 95 - 1.7, 4, 3) * 11 - 2.4 + fbm(x / 34, z / 34, 3, 11) * 2.2;
  h += inland * Math.max(0, 1.4 + hills);
  // morro da torre
  const t = POI.torre, dt = Math.hypot(x - t.x, z - t.z);
  h += 21 * Math.exp(-(dt * dt) / (2 * 23 * 23)) * inland;
  // morro colorido em degraus
  const m = POI.morro, dm = Math.hypot(x - m.x, z - m.z);
  if (dm < m.r + 14) {
    const terr = 4.2 + 4.4 * smooth(51, 43, dm) + 4.6 * smooth(36, 29, dm) + 4.6 * smooth(21, 14, dm);
    h = lerp(h, terr, smooth(m.r + 14, m.r - 6, dm));
  }
  // morro da Sapazana: sobe suave até o alto
  const sz = POI.sapazana, ds = Math.hypot(x - sz.x, z - sz.z);
  if (ds < sz.r + 16) h = lerp(h, 3.2 + 8.5 * smooth(sz.r, 8, ds), smooth(sz.r + 16, sz.r - 8, ds));
  for (const p of POIS) {
    if (p.h == null) continue;
    const dp = Math.hypot(x - p.x, z - p.z);
    if (dp < p.r * 1.35) {
      let w = smooth(p.r * 1.35, p.r * 0.85, dp);
      // a praia e o porto não aterram o mar
      if (p.id === 'praia' || p.id === 'porto') w *= smooth(-2, 9, edge);
      h = lerp(h, p.h, w);
    }
  }
  return h;
}

export class Terrain {
  constructor() {
    this.h = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) this.h[j * N + i] = baseHeight(-HALF + i * STEP, -HALF + j * STEP);
    this.flattenRoads();
    this.paintOps = [];
  }

  flattenRoads() {
    const samples = new Map();
    const key = (x, z) => Math.floor(x / 16) + ',' + Math.floor(z / 16);
    for (const r of ROADS) {
      const pts = [];
      for (let s = 0; s + 1 < r.length; s++) {
        const [ax, az] = r[s], [bx, bz] = r[s + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 3);
        for (let k = 0; k <= n; k++) pts.push([lerp(ax, bx, k / n), lerp(az, bz, k / n)]);
      }
      const hs = pts.map(([x, z]) => Math.max(1.0, this.heightAt(x, z)));
      for (let i = 0; i < pts.length; i++) {
        let sum = 0, c = 0;
        for (let k = -8; k <= 8; k++) { const v = hs[clamp(i + k, 0, hs.length - 1)]; sum += v; c++; }
        const p = [pts[i][0], pts[i][1], sum / c];
        const k = key(p[0], p[1]);
        if (!samples.has(k)) samples.set(k, []);
        samples.get(k).push(p);
      }
    }
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const x = -HALF + i * STEP, z = -HALF + j * STEP;
        const cx = Math.floor(x / 16), cz = Math.floor(z / 16);
        let best = 13, bh = 0, sum = 0, wsum = 0;
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
          const l = samples.get((cx + a) + ',' + (cz + b));
          if (!l) continue;
          for (const p of l) {
            const d = Math.hypot(p[0] - x, p[1] - z);
            if (d < 13) { const w = (13 - d) ** 2; sum += p[2] * w; wsum += w; if (d < best) best = d; }
          }
        }
        if (wsum > 0) {
          bh = sum / wsum;
          const k = smooth(13, 6, best);
          this.h[j * N + i] = lerp(this.h[j * N + i], bh, k);
        }
      }
    }
  }

  // nivela um terreno retangular para uma construção
  addPad(x0, z0, x1, z1, h, margin = 4) {
    const i0 = Math.max(0, Math.floor((x0 - margin + HALF) / STEP)), i1 = Math.min(N - 1, Math.ceil((x1 + margin + HALF) / STEP));
    const j0 = Math.max(0, Math.floor((z0 - margin + HALF) / STEP)), j1 = Math.min(N - 1, Math.ceil((z1 + margin + HALF) / STEP));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = -HALF + i * STEP, z = -HALF + j * STEP;
      const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1);
      const d = Math.hypot(dx, dz);
      const w = smooth(margin, 1.4, d);
      if (w > 0) this.h[j * N + i] = lerp(this.h[j * N + i], h, w);
    }
  }

  heightAt(x, z) {
    let fx = (x + HALF) / STEP, fz = (z + HALF) / STEP;
    if (fx < 0 || fz < 0 || fx >= N - 1 || fz >= N - 1) return -6;
    const i = fx | 0, j = fz | 0;
    fx -= i; fz -= j;
    const h = this.h, k = j * N + i;
    if (fx + fz <= 1) return h[k] + (h[k + 1] - h[k]) * fx + (h[k + N] - h[k]) * fz;
    return h[k + N + 1] + (h[k + N] - h[k + N + 1]) * (1 - fx) + (h[k + 1] - h[k + N + 1]) * (1 - fz);
  }
  slopeAt(x, z) {
    const e = 1.2;
    return Math.hypot(this.heightAt(x + e, z) - this.heightAt(x - e, z), this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e);
  }

  raycast(ox, oy, oz, dx, dy, dz, max) {
    let prev = 0;
    for (let t = 1.5; ; t += 1.5) {
      const tt = Math.min(t, max);
      if (oy + dy * tt < this.heightAt(ox + dx * tt, oz + dz * tt)) {
        let a = prev, b = tt;
        for (let k = 0; k < 8; k++) {
          const m = (a + b) / 2;
          if (oy + dy * m < this.heightAt(ox + dx * m, oz + dz * m)) b = m; else a = m;
        }
        return b;
      }
      if (tt >= max) return null;
      prev = tt;
    }
  }

  // ---------------------------------------------------------------- textura
  paint(size = 2048) {
    const lowN = 640;
    const low = document.createElement('canvas');
    low.width = low.height = lowN;
    const lg = low.getContext('2d', { willReadFrequently: true });
    const img = lg.createImageData(lowN, lowN);
    const D = img.data;
    const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
    const C = {
      deep: hex('#b9a86f'), wet: hex('#d6bf84'), sand: hex('#f2dea2'),
      g1: hex('#7db050'), g2: hex('#649a42'), g3: hex('#9cb965'), f1: hex('#587f38'), f2: hex('#4a6d31'),
      rock: hex('#a8977f'), rock2: hex('#8f8070'), high: hex('#aeb576'),
    };
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const forest = POI.floresta, k = (HALF * 2) / lowN;
    for (let py = 0; py < lowN; py++) {
      const z = -HALF + (py + 0.5) * k;
      for (let px = 0; px < lowN; px++) {
        const x = -HALF + (px + 0.5) * k;
        const h = this.heightAt(x, z);
        let c;
        const n1 = fbm(x / 26, z / 26, 3, 21), n2 = noise(x / 5.5, z / 5.5, 31);
        if (h < -0.4) c = mix(C.wet, C.deep, smooth(-0.4, -3, h));
        else {
          c = mix(C.g2, C.g1, smooth(0.35, 0.62, n1));
          c = mix(c, C.g3, smooth(0.6, 0.85, n2) * 0.7);
          const df = Math.hypot(x - forest.x, z - forest.z);
          const woods = Math.max(smooth(forest.r * 1.25, forest.r * 0.6, df), smooth(0.56, 0.7, fbm(x / 70 + 9, z / 70 + 4, 3, 5)));
          if (woods > 0) c = mix(c, n2 > 0.5 ? C.f1 : C.f2, woods * 0.85);
          if (h > 13) c = mix(c, C.high, smooth(13, 22, h));
          const sl = this.slopeAt(x, z);
          if (sl > 0.4) c = mix(c, n2 > 0.5 ? C.rock : C.rock2, smooth(0.4, 0.72, sl));
          const sandT = 1.35 + (n1 - 0.5) * 0.9;
          if (h < sandT) c = mix(c, C.sand, smooth(sandT, sandT - 0.45, h));
          if (h < 0.25) c = mix(c, C.wet, smooth(0.25, -0.2, h));
        }
        const red = Math.hypot(x - POI.sapazana.x, z - POI.sapazana.z);
        if (red < POI.sapazana.r + 8) c = mix(c, hex(n2 > 0.5 ? '#c4612f' : '#b3532a'), smooth(POI.sapazana.r + 8, POI.sapazana.r - 6, red));
        const v = 1 + (noise(x / 1.7, z / 1.7, 41) - 0.5) * 0.07;
        const o = (py * lowN + px) * 4;
        D[o] = c[0] * v; D[o + 1] = c[1] * v; D[o + 2] = c[2] * v; D[o + 3] = 255;
      }
    }
    lg.putImageData(img, 0, 0);

    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(low, 0, 0, size, size);
    const s = size / (HALF * 2);
    g.setTransform(s, 0, 0, s, HALF * s, HALF * s); // desenha em metros

    // tufos e florzinhas na grama
    const R = rng(77);
    for (let i = 0; i < 26000; i++) {
      const x = (R() * 2 - 1) * 290, z = (R() * 2 - 1) * 290;
      const h = this.heightAt(x, z);
      if (h < 1.8 || this.slopeAt(x, z) > 0.4 || Math.hypot(x - POI.sapazana.x, z - POI.sapazana.z) < POI.sapazana.r) continue;
      const kind = R();
      if (kind < 0.05) {
        g.fillStyle = ['#fff6d8', '#ffd93d', '#ff9ecb', '#c9a7ff'][(R() * 4) | 0];
        g.beginPath(); g.arc(x, z, 0.14 + R() * 0.1, 0, 7); g.fill();
      } else {
        g.strokeStyle = kind < 0.55 ? 'rgba(40,110,30,.35)' : 'rgba(200,240,120,.35)';
        g.lineWidth = 0.14;
        g.beginPath(); g.moveTo(x - 0.35, z - 0.3); g.lineTo(x, z + 0.15); g.lineTo(x + 0.3, z - 0.35); g.stroke();
      }
    }
    this.paintRoads(g);
    for (const op of this.paintOps) { g.save(); op(g); g.restore(); }
    g.setTransform(1, 0, 0, 1, 0, 0);
    this.canvas = cv;
    return cv;
  }

  paintRoads(g) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    const stroke = (w, style, dash = []) => {
      g.strokeStyle = style; g.lineWidth = w; g.setLineDash(dash);
      for (const r of ROADS) {
        g.beginPath();
        g.moveTo(r[0][0], r[0][1]);
        for (let i = 1; i < r.length - 1; i++) {
          g.quadraticCurveTo(r[i][0], r[i][1], (r[i][0] + r[i + 1][0]) / 2, (r[i][1] + r[i + 1][1]) / 2);
        }
        g.lineTo(r[r.length - 1][0], r[r.length - 1][1]);
        g.stroke();
      }
    };
    stroke(9.4, 'rgba(150,120,80,.55)');
    stroke(7.4, '#e7e3da');
    stroke(6.6, '#5b5e68');
    stroke(0.28, '#ffd23f', [2.6, 2.6]);
    g.setLineDash([]);
    // no morro da Sapazana a rua é de terra
    const sz = POI.sapazana;
    g.save();
    g.beginPath(); g.arc(sz.x, sz.z, sz.r - 2, 0, 7); g.clip();
    stroke(10, 'rgba(168,74,34,.9)');
    stroke(6, '#c96a36');
    stroke(0.5, 'rgba(120,50,20,.45)', [5, 2]);
    g.restore();
    const R = rng(5);
    for (let i = 0; i < 5000; i++) {
      const road = ROADS[(R() * ROADS.length) | 0], s = (R() * (road.length - 1)) | 0, t = R();
      const x = lerp(road[s][0], road[s + 1][0], t) + (R() - 0.5) * 5, z = lerp(road[s][1], road[s + 1][1], t) + (R() - 0.5) * 5;
      g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.08)';
      g.fillRect(x, z, 0.25, 0.25);
    }
  }

  buildMeshes(texture) {
    const mat = new THREE.MeshLambertMaterial({ map: texture });
    const detail = detailTexture();
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { detailMap: { value: detail }, uWind: WIND, uSol: CEU.sol, uMolha: CEU.molha, uLama: CEU.lama, uAgua: CEU.agua, uChuva: CEU.chuva, uHor: CEU.horizonte, uMeio: CEU.meio, uZen: CEU.zenite, uAstro: CEU.astro, uBrilho: CEU.brilho, uNuvem: CEU.nuvem });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvMundo = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform sampler2D detailMap; uniform float uWind, uSol, uMolha, uLama, uAgua, uChuva, uNuvem; uniform vec3 uHor, uMeio, uZen, uAstro, uBrilho; varying vec3 vMundo;
          float gPoca, gLama, gVerde;
          // anéis das gotas caindo na água
          vec2 gotas( vec2 p, float t ) {
            vec2 n = vec2( 0.0 );
            for ( int i = 0; i < CAMADAS; i ++ ) {
              vec2 q = p * ( 1.7 + float( i ) * 1.1 ) + float( i ) * 7.3, c = floor( q ), f = fract( q ) - 0.5;
              float h = fract( sin( dot( c, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ), k = fract( t * 1.25 + h );
              vec2 d = f - ( vec2( h, fract( h * 57.3 ) ) - 0.5 ) * 0.5;
              float l = length( d ), r = k * 0.42;
              n += d / max( l, 0.001 ) * sin( ( l - r ) * 52.0 ) * smoothstep( 0.085, 0.0, abs( l - r ) ) * ( 1.0 - k );
            }
            return n;
          }`)
        .replace('#include <map_fragment>', `
          vec4 texel = texture2D( map, vMapUv );
          diffuseColor.rgb *= texel.rgb;
          float det = texture2D(detailMap, vMapUv * 150.0).r * 0.62 + texture2D(detailMap, vMapUv * 37.0).r * 0.38;
          float fine = texture2D(detailMap, vMapUv * 520.0).r;
          diffuseColor.rgb *= 1.0 + (det - 0.5) * 0.95 + (fine - 0.5) * 0.34;
          gPoca = 0.0; gLama = 0.0;
          gVerde = clamp( ( texel.g - max( texel.r, texel.b ) ) * 14.0, 0.0, 1.0 );
          if ( uMolha > 0.01 ) {
            vec2 P = vMundo.xz;
            float plano = smoothstep( 0.955, 0.992, inverseTransformDirection( normalize( vNormal ), viewMatrix ).y ) * smoothstep( 0.9, 1.5, vMundo.y );
            float n1 = texture2D( detailMap, P * 0.0043 ).r * 0.55 + texture2D( detailMap, P * 0.019 ).r * 0.45;
            float n2 = texture2D( detailMap, P * 0.0061 + 0.37 ).r * 0.5 + texture2D( detailMap, P * 0.023 + 0.11 ).r * 0.38 + det * 0.12;
            // a grama abre em lama, começando pelos pedaços mais fracos
            gLama = gVerde * smoothstep( 0.66 - 0.34 * uLama, 0.74 - 0.30 * uLama, n1 + ( det - 0.5 ) * 0.22 ) * min( 1.0, uLama * 2.5 );
            diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.105, 0.058, 0.029 ) * ( 0.55 + 0.95 * det ), gLama * 0.94 );
            float lim = 0.66 - 0.155 * uAgua - gLama * 0.03;
            gPoca = plano * smoothstep( lim, lim + 0.022, n2 ) * smoothstep( 0.02, 0.12, uAgua );
            float beira = plano * smoothstep( lim - 0.07, lim, n2 ) * smoothstep( 0.02, 0.12, uAgua );
            diffuseColor.rgb *= 1.0 - uMolha * ( 0.3 + 0.1 * gVerde + 0.18 * beira );
            // fundo da poça: água barrenta na terra, escura no asfalto
            diffuseColor.rgb = mix( diffuseColor.rgb, mix( diffuseColor.rgb * 0.42, vec3( 0.066, 0.045, 0.026 ), max( gVerde, gLama ) * 0.8 ), gPoca );
          }
          // sombra das casas e árvores (pintada no alfa) e das nuvens passeando pela ilha: só existem com sol
          diffuseColor.rgb *= mix( vec3( 1.0 ), mix( vec3( 0.6, 0.625, 0.7 ), vec3( 1.0 ), smoothstep( 0.6, 1.0, texel.a ) ), uSol );
          float cloud = texture2D(detailMap, vMapUv * 1.6 + vec2(uWind * 0.0016, uWind * 0.0007)).r;
          diffuseColor.rgb *= 1.0 - 0.26 * uSol * smoothstep(0.53, 0.68, cloud);`)
        .replace('#include <opaque_fragment>', `
          if ( uMolha > 0.01 ) {
            vec3 vV = cameraPosition - vMundo; float dV = length( vV ); vV /= dV;
            vec3 nA = vec3( ( det - 0.5 ) * 0.10 * ( 1.0 - gPoca ), 1.0, ( fine - 0.5 ) * 0.10 * ( 1.0 - gPoca ) );
            if ( uChuva > 0.02 && dV < 26.0 && gPoca > 0.1 ) nA.xz += gotas( vMundo.xz, uWind ) * 0.42 * uChuva * smoothstep( 26.0, 12.0, dV );
            nA.xz += vec2( sin( vMundo.x * 1.7 + uWind * 1.6 ), cos( vMundo.z * 1.9 - uWind * 1.3 ) ) * 0.012 * gPoca;
            nA = normalize( nA );
            float fr = 0.025 + 0.975 * pow( 1.0 - clamp( dot( nA, vV ), 0.0, 1.0 ), 5.0 );
            vec3 rf = reflect( -vV, nA );
            vec3 ceuR = mix( mix( uHor, uMeio, smoothstep( 0.0, 0.22, rf.y ) ), uZen, smoothstep( 0.22, 0.85, rf.y ) );
            ceuR = mix( ceuR, uHor * 0.8, uNuvem * 0.5 );
            float esp = max( gPoca, uMolha * mix( 0.05 + 0.17 * gLama, 0.2, 1.0 - gVerde ) * ( 0.4 + 1.2 * fine ) );
            outgoingLight = mix( outgoingLight, ceuR, clamp( ( fr * 1.5 + 0.09 * gPoca ) * esp, 0.0, 0.93 ) );
            float gl = max( dot( rf, uAstro ), 0.0 );
            outgoingLight += uBrilho * ( pow( gl, 420.0 ) * 5.0 * gPoca + pow( gl, 38.0 ) * 0.22 * esp ) * ( 1.0 - uNuvem );
          }
          #include <opaque_fragment>`);
      sh.fragmentShader = `#define CAMADAS ${window.__gfx?.lite ? 1 : 2}\n` + sh.fragmentShader;
    };
    const meshes = [];
    const Q = 32;
    for (let cz = 0; cz < 8; cz++) {
      for (let cx = 0; cx < 8; cx++) {
        const pos = new Float32Array((Q + 1) * (Q + 1) * 3), nrm = new Float32Array(pos.length), uv = new Float32Array((Q + 1) * (Q + 1) * 2);
        let max = -10;
        for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) {
          const gi = cx * Q + i, gj = cz * Q + j, k = j * (Q + 1) + i;
          const x = -HALF + gi * STEP, z = -HALF + gj * STEP, y = this.h[gj * N + gi];
          max = Math.max(max, y);
          pos.set([x, y, z], k * 3);
          const hl = this.h[gj * N + Math.max(0, gi - 1)], hr = this.h[gj * N + Math.min(N - 1, gi + 1)];
          const hu = this.h[Math.max(0, gj - 1) * N + gi], hd = this.h[Math.min(N - 1, gj + 1) * N + gi];
          const nx = hl - hr, ny = 2 * STEP, nz = hu - hd, l = Math.hypot(nx, ny, nz);
          nrm.set([nx / l, ny / l, nz / l], k * 3);
          uv.set([(x + HALF) / (HALF * 2), (z + HALF) / (HALF * 2)], k * 2);
        }
        if (max < -4) continue;
        const idx = [];
        for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) {
          const a = j * (Q + 1) + i, b = a + 1, c = a + Q + 1, d = c + 1;
          idx.push(a, c, b, b, c, d);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        geo.setIndex(idx);
        geo.computeBoundingSphere();
        const m = new THREE.Mesh(geo, mat);
        m.receiveShadow = true;
        m.matrixAutoUpdate = false;
        meshes.push(m);
      }
    }
    return meshes;
  }
}

function detailTexture() {
  const n = 256, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    // ruído periódico para repetir sem emenda
    const f = (s) => {
      const p = n / s, ix = Math.floor(x / s), iy = Math.floor(y / s), fx = x / s - ix, fy = y / s - iy;
      const h = (a, b) => hash2(a % p, b % p, s);
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      return lerp(lerp(h(ix, iy), h(ix + 1, iy), sx), lerp(h(ix, iy + 1), h(ix + 1, iy + 1), sx), sy);
    };
    const v = clamp(0.5 + (f(32) - 0.5) * 0.45 + (f(8) - 0.5) * 0.5 + (f(2) - 0.5) * 0.55, 0, 1) * 255;
    const o = (y * n + x) * 4;
    data[o] = data[o + 1] = data[o + 2] = v; data[o + 3] = 255;
  }
  const t = new THREE.DataTexture(data, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
