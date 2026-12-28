// Céu com nuvens, mar animado e iluminação.
import * as THREE from 'three';
import { HALF } from './layout.js';
import { N, STEP } from './terrain.js';

export const SUN_DIR = new THREE.Vector3(0.48, 0.72, 0.38).normalize();
export const HORIZON = new THREE.Color('#c9dcea');

// relógio do vento, dividido entre todos os materiais de planta
export const WIND = { value: 0 };

// cor de cinema: contraste em curva, sombras levemente frias, luzes quentes e verdes menos neon
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
    color *= toneMappingExposure;
    float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
    float green = clamp( ( color.g - max( color.r, color.b ) ) / max( color.g, 0.001 ), 0.0, 1.0 );
    color = mix( vec3( l ), color, 0.97 - 0.34 * green );
    color *= mix( vec3( 0.93, 0.985, 1.09 ), vec3( 1.045, 1.0, 0.94 ), smoothstep( 0.02, 0.55, l ) );
    vec3 x = max( color, vec3( 0.0 ) );
    vec3 f = ( x * ( 2.30 * x + 0.05 ) ) / ( x * ( 2.18 * x + 0.62 ) + 0.13 );
    return clamp( mix( f, x / ( 1.0 + x * 0.25 ), 0.22 ), 0.0, 1.0 );
  }` );

const NOISE_GLSL = `
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), u.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < OCT; i++) { v += a*vn(p); p = p*2.03 + 17.1; a *= 0.5; } return v; }
`;

export function makeSky(quality = 2) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    defines: { OCT: quality > 1 ? 5 : 3 },
    uniforms: {
      time: { value: 0 }, sunDir: { value: SUN_DIR },
      horizon: { value: HORIZON }, mid: { value: new THREE.Color('#8dbfe8') }, zenith: { value: new THREE.Color('#2a68b8') },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }`,
    fragmentShader: `
      uniform float time; uniform vec3 sunDir, horizon, mid, zenith; varying vec3 vDir;
      ${NOISE_GLSL}
      void main(){
        vec3 d = normalize(vDir);
        float y = max(d.y, 0.0);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.2, y));
        col = mix(col, zenith, smoothstep(0.2, 0.8, y));
        float s = max(dot(d, sunDir), 0.0);
        col += vec3(1.0, 0.82, 0.5) * (pow(s, 900.0) * 3.0 + pow(s, 14.0) * 0.16);
        if (d.y > 0.0) {
          vec2 uv = d.xz / (d.y + 0.16) * 1.15 + vec2(time * 0.007, time * 0.003);
          float c = fbm(uv);
          float cover = smoothstep(0.5, 0.7, c) * smoothstep(0.02, 0.18, d.y);
          vec3 cc = mix(vec3(0.62, 0.72, 0.9), vec3(1.05), smoothstep(0.52, 0.82, fbm(uv * 1.6 + 3.1)));
          col = mix(col, cc, cover * 0.93);
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  mesh.scale.setScalar(12);
  return mesh;
}

export function makeWater(terrain, quality = 2) {
  const data = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const v = Math.max(0, Math.min(255, Math.round(((terrain.h[j * N + i] + 6) / 36) * 255)));
    data.set([v, v, v, 255], (j * N + i) * 4);
  }
  const heightTex = new THREE.DataTexture(data, N, N);
  heightTex.magFilter = heightTex.minFilter = THREE.LinearFilter;
  heightTex.needsUpdate = true;
  const mat = new THREE.ShaderMaterial({
    transparent: true, fog: false, defines: { OCT: 3, DETAIL: quality > 0 ? 1 : 0 },
    uniforms: {
      heightTex: { value: heightTex }, time: { value: 0 }, sunDir: { value: SUN_DIR },
      shallow: { value: new THREE.Color('#57e0cf') }, deep: { value: new THREE.Color('#1673c0') },
      skyCol: { value: new THREE.Color('#bfe6ff') }, fogColor: { value: HORIZON }, fogNear: { value: 110 }, fogFar: { value: 420 },
    },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform sampler2D heightTex; uniform float time, fogNear, fogFar; uniform vec3 sunDir, shallow, deep, skyCol, fogColor; varying vec3 vW;
      ${NOISE_GLSL}
      void main(){
        vec2 p = vW.xz;
        vec2 uv = ((p + ${HALF.toFixed(1)}) / ${STEP.toFixed(4)} + 0.5) / ${N.toFixed(1)};
        float h = -6.0;
        if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) h = texture2D(heightTex, uv).r * 36.0 - 6.0;
        float depth = max(0.0, -h);
        float a1 = p.x * 0.34 + time * 1.1 + sin(p.y * 0.11) * 2.0;
        float a2 = p.y * 0.41 - time * 0.9 + sin(p.x * 0.09) * 2.0;
        float near = 1.0 - smoothstep(45.0, 170.0, length(cameraPosition - vW));
        vec3 n = vec3(0.08 * cos(a1) * near, 1.0, 0.08 * cos(a2) * near);
        #if DETAIL
          n.x += (vn(p * 0.6 + time * 0.55) - 0.5) * 0.22 * near; n.z += (vn(p * 0.6 - time * 0.5 + 7.0) - 0.5) * 0.22 * near;
        #endif
        n = normalize(n);
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1.0 - max(dot(n, V), 0.0), 4.0);
        vec3 col = mix(shallow, deep, smoothstep(0.2, 5.0, depth));
        col *= 0.95 + 0.07 * sin(a1) * sin(a2) * near;
        col = mix(col, skyCol, fres * 0.65);
        vec3 R = reflect(-sunDir, n);
        col += vec3(1.0, 0.92, 0.7) * pow(max(dot(R, V), 0.0), 140.0) * 1.4;
        float wob = (vn(p * 0.35 + time * 0.4) - 0.5) * 0.45;
        float band = smoothstep(0.55, 0.05, depth + wob + 0.14 * sin(time * 1.6 + p.x * 0.19 + p.y * 0.15));
        float lines = smoothstep(0.86, 0.98, sin(depth * 6.5 - time * 2.0 + wob * 4.0)) * smoothstep(1.9, 0.5, depth);
        float foam = max(band, lines * 0.75);
        col = mix(col, vec3(1.0), foam);
        float alpha = max(mix(0.68, 0.95, smoothstep(0.0, 3.0, depth)), foam);
        float f = smoothstep(fogNear, fogFar, length(cameraPosition - vW));
        col = mix(col, fogColor, f);
        alpha = mix(alpha, 1.0, f);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600, 1, 1), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0;
  mesh.renderOrder = 1;
  // fundo do mar além da grade
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600), new THREE.MeshBasicMaterial({ color: '#1b6b9e' }));
  bed.rotation.x = -Math.PI / 2;
  bed.position.y = -7;
  const group = new THREE.Group();
  group.add(bed, mesh);
  return { group, material: mat };
}

export function makeLights(scene, quality = 2) {
  const hemi = new THREE.HemisphereLight(0xcfe2ff, 0xa89878, 1.35);
  const sun = new THREE.DirectionalLight(0xffe6c0, 2.95);
  sun.position.copy(SUN_DIR).multiplyScalar(80);
  sun.castShadow = quality > 0;
  const size = quality > 1 ? 2048 : 1024;
  sun.shadow.mapSize.set(size, size);
  const e = quality > 1 ? 38 : 26;
  Object.assign(sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 1, far: 200 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  // luz de preenchimento do lado oposto ao sol, para as faces na sombra não apagarem
  const fill = new THREE.DirectionalLight(0xa9c6f5, 0.5);
  fill.position.set(-SUN_DIR.x, 0.35, -SUN_DIR.z).normalize().multiplyScalar(80);
  scene.add(hemi, sun, sun.target, fill);
  return { sun, hemi, fill, extent: e, mapSize: size };
}

// mantém a sombra centrada no jogador sem tremer
export function followShadow(lights, x, y, z) {
  const texel = (lights.extent * 2) / lights.mapSize;
  const sx = Math.round(x / texel) * texel, sz = Math.round(z / texel) * texel;
  lights.sun.target.position.set(sx, y, sz);
  lights.sun.position.set(sx + SUN_DIR.x * 90, y + SUN_DIR.y * 90, sz + SUN_DIR.z * 90);
  lights.sun.target.updateMatrixWorld();
}

// ---------------------------------------------------------------- sombras leves
// No modo do celular não há mapa de sombra. Cada boneco perto da câmera é desenhado de novo,
// achatado no chão na direção do sol: a sombra anda, pula e atira junto com ele.
const softTex = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d', { willReadFrequently: true }), r = g.createRadialGradient(32, 32, 3, 32, 32, 32);
  r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.45, 'rgba(0,0,0,.62)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
};
let _soft = null;
export class CheapShadows {
  constructor(game) {
    this.game = game;
    this.group = new THREE.Group();
    game.root.add(this.group);
    this.map = new Map();
    const cap = 80;
    this.contact = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: (_soft ||= softTex()), color: '#0c1018', transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), cap);
    this.contact.frustumCulled = false;
    this.contact.renderOrder = 1;
    this.group.add(this.contact);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3();
  }

  cast(a) {
    let c = this.map.get(a);
    if (c) return c;
    const plane = { value: new THREE.Vector4(0, 0, 0, 0) }, at = { value: new THREE.Vector2() };
    const mat = new THREE.MeshBasicMaterial({ color: '#0c1220', transparent: true, opacity: 0.4, depthWrite: false, fog: false, side: THREE.DoubleSide,
      stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uPlane = plane; sh.uniforms.uAt = at; sh.uniforms.uSun = { value: SUN_DIR };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uPlane; uniform vec2 uAt; uniform vec3 uSun;')
        .replace('#include <project_vertex>', `vec4 wp = modelMatrix * vec4( transformed, 1.0 );
          float hh = wp.y - ( uPlane.x + dot( uPlane.yz, wp.xz - uAt ) );
          float k = max( hh, 0.0 ) / max( uSun.y - dot( uPlane.yz, uSun.xz ), 0.2 );
          wp.xyz -= uSun * k; wp.y += 0.03;
          vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
    };
    mat.customProgramCacheKey = () => 'sombra';
    const src = a.char.meshLow || a.char.mesh;
    const mesh = new THREE.SkinnedMesh(src.geometry, mat);
    mesh.bind(a.char.skeleton, new THREE.Matrix4());
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    a.char.group.add(mesh);
    c = { mesh, mat, plane, at };
    this.map.set(a, c);
    return c;
  }

  update(on) {
    const g = this.game, cam = g.camera.position, W = g.world;
    this.group.visible = on;
    let n = 0;
    const put = (x, y, z, w, l, yaw) => {
      if (n >= 80) return;
      const T = W.terrain, sx = T.heightAt(x + 0.4, z) - T.heightAt(x - 0.4, z), sz = T.heightAt(x, z + 0.4) - T.heightAt(x, z - 0.4);
      const flat = Math.abs(y - T.heightAt(x, z)) > 0.15;
      this.e.set(flat ? 0 : Math.atan(sz / 0.8), yaw, flat ? 0 : -Math.atan(sx / 0.8), 'XZY');
      this.m.compose(this.p.set(x, y + 0.035, z), this.q.setFromEuler(this.e), this.s.set(w, 1, l));
      this.contact.setMatrixAt(n++, this.m);
    };
    for (const a of g.actors) {
      const d = cam.distanceTo(a.pos), show = on && d < 60 && a.char.group.visible && !(a.invisT > 0) && a.mode !== 'plane' && a.mode !== 'heli';
      const near = show && d < (a.isPlayer ? 60 : 26);
      if (near) {
        const c = this.cast(a), T = W.terrain, x = a.pos.x, z = a.pos.z, gy = a.groundAt(), h = T.heightAt(x, z);
        const real = Math.abs(gy - h) < 0.12;
        c.plane.value.set(gy, real ? (T.heightAt(x + 0.6, z) - T.heightAt(x - 0.6, z)) / 1.2 : 0, real ? (T.heightAt(x, z + 0.6) - T.heightAt(x, z - 0.6)) / 1.2 : 0, 0);
        c.at.value.set(x, z);
        c.mesh.visible = true;
        c.mat.opacity = 0.42 * Math.min(1, (28 - (a.isPlayer ? 0 : d)) / 6);
        if (a.pos.y - gy < 1.2) put(x, gy, z, 0.85, 0.85, 0);
      } else {
        const c = this.map.get(a);
        if (c) c.mesh.visible = false;
        if (show) { const gy = a.groundAt(); put(a.pos.x - 0.35, gy, a.pos.z - 0.28, 1, 1.5, Math.atan2(SUN_DIR.x, SUN_DIR.z)); }
      }
    }
    if (on) for (const v of g.vehicles.list) {
      if (cam.distanceTo(v.pos) > 70) continue;
      const car = v.kind === 'car' || v.kind === 'lanca';
      put(v.pos.x - 0.25, v.pos.y, v.pos.z - 0.2, car ? 3 : 1.1, car ? 5.4 : 2.6, v.yaw);
      put(v.pos.x, v.pos.y, v.pos.z, car ? 2.5 : 0.7, car ? 4.8 : 2.2, v.yaw);
    }
    if (on) for (const k of g.packs || []) for (const d of k.shadowSpots()) put(d.x, d.y, d.z, 0.75, 1.15, d.yaw);
    this.contact.count = n;
    this.contact.instanceMatrix.needsUpdate = true;
  }
  dispose() { for (const c of this.map.values()) { c.mesh.parent?.remove(c.mesh); c.mat.dispose(); } this.contact.dispose(); this.contact.material.dispose(); }
}
