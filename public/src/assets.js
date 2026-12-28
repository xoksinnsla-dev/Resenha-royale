// Modelos 3D (cores por vértice) e ferramentas para juntar geometrias estáticas.
import * as THREE from 'three';
import { WIND, CEU } from './environment.js';

const bytes = (b64) => {
  const s = atob(b64), u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u.buffer;
};
const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }

export class Models {
  constructor(data) { this.data = data; this.cache = new Map(); }
  static async load(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('Falha ao carregar os modelos (' + r.status + ')');
    return new Models(await r.json());
  }
  geometry(name) {
    let g = this.cache.get(name);
    if (g) return g;
    const e = this.data[name];
    if (!e) throw new Error('modelo desconhecido: ' + name);
    const P = new Uint16Array(bytes(e.p)), N = new Int8Array(bytes(e.n)), C = new Uint8Array(bytes(e.c));
    const I = e.w === 4 ? new Uint32Array(bytes(e.i)) : new Uint16Array(bytes(e.i));
    const n = P.length;
    const pos = new Float32Array(n), nrm = new Float32Array(n), col = new Float32Array(n);
    const bb = e.bb;
    for (let i = 0; i < n; i++) {
      const a = i % 3;
      pos[i] = bb[a] + (P[i] / 65535) * (bb[a + 3] - bb[a]);
      nrm[i] = N[i] / 127;
      col[i] = LIN[C[i]];
    }
    if (name.startsWith('bld')) {
      for (let i = 0; i < n; i++) col[i] = Math.pow(col[i], 0.8); // prédios um pouco mais claros
      // vidraça escura azulada: marca com uma cor só, para acender de noite (só peça pequena; parede azul não conta)
      const vidro = (i) => { const r = C[i * 3], b = C[i * 3 + 2]; return b > r * 1.32 && b - r > 22 && b > 55 && b < 165; }, d = (a, b) => Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]);
      for (let t = 0; t < I.length; t += 3) {
        const [a, b, c] = [I[t], I[t + 1], I[t + 2]];
        if (vidro(a) && vidro(b) && vidro(c) && Math.max(d(a, b), d(b, c), d(a, c)) < 1.75) for (const v of [a, b, c]) col.set(JANELA, v * 3);
      }
    }
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(new THREE.BufferAttribute(I, 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    this.cache.set(name, g);
    return g;
  }
  info(name) {
    const e = this.data[name];
    const [x0, y0, z0, x1, y1, z1] = e.bb;
    return { min: [x0, y0, z0], max: [x1, y1, z1], size: [x1 - x0, y1 - y0, z1 - z0], meta: e.m || {} };
  }
}

export const JANELA = [0.061, 0.112, 0.153];
// chuva em tudo que é cenário: escurece, brilha com o céu e, de noite, as janelas da cidade acendem
export function molhado(sh) {
  Object.assign(sh.uniforms, { uMolha: CEU.molha, uNoite: CEU.noite, uCeuM: CEU.meio });
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vChao;')
    .replace('#include <project_vertex>', `#include <project_vertex>
      #ifdef USE_INSTANCING
        vChao = ( modelMatrix * instanceMatrix * vec4( transformed, 1.0 ) ).xyz;
      #else
        vChao = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
      #endif`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uMolha, uNoite; uniform vec3 uCeuM; varying vec3 vChao;')
    .replace('#include <opaque_fragment>', `
      #ifdef USE_COLOR
      if ( uNoite > 0.02 && abs( vColor.r - ${JANELA[0]} ) + abs( vColor.g - ${JANELA[1]} ) + abs( vColor.b - ${JANELA[2]} ) < 0.006 ) {
        float jan = fract( sin( dot( floor( vChao * vec3( 0.62, 0.38, 0.62 ) ), vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 );
        outgoingLight += vec3( 1.0, 0.66, 0.26 ) * step( 0.45, jan ) * uNoite * ( 0.7 + 0.5 * jan );
      }
      #endif
      if ( uMolha > 0.01 ) {
        vec3 nM = inverseTransformDirection( normal, viewMatrix );
        float cima = clamp( nM.y, 0.0, 1.0 );
        vec3 vM = normalize( cameraPosition - vChao );
        float fr = pow( 1.0 - clamp( dot( nM, vM ), 0.0, 1.0 ), 4.0 );
        outgoingLight *= 1.0 - uMolha * ( 0.14 + 0.24 * cima );
        outgoingLight += uCeuM * uMolha * ( 0.05 * cima + fr * ( 0.16 + 0.42 * cima ) );
      }
      #include <opaque_fragment>`);
}
let _propMat = null, _cheap = false;
// no celular fraco usamos um material mais barato
export function setCheapMaterials(v) { _cheap = v; }
export function propMaterial() {
  if (_propMat) return _propMat;
  _propMat = _cheap ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.02 });
  _propMat.onBeforeCompile = molhado;
  _propMat.customProgramCacheKey = () => 'cenario';
  return _propMat;
}

const colorCache = new Map();
let _vegMat = null, _grassMat = null;
// vento: a copa balança mais que o tronco, cada planta no seu ritmo
const windy = (shader, amount) => {
  shader.uniforms.uWind = WIND; shader.uniforms.uVento = CEU.vento;
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind, uVento;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float wp = instanceMatrix[3].x * 0.17 + instanceMatrix[3].z * 0.13;
        float gust = sin( uWind * 0.6 + wp * 0.35 ) * 0.5 + 0.8;
        float bend = ${amount} * position.y * position.y * gust * uVento;
        transformed.x += ( sin( uWind * 1.7 + wp ) + sin( uWind * 4.3 + wp * 3.0 + position.y ) * 0.25 ) * bend;
        transformed.z += cos( uWind * 1.3 + wp * 1.4 ) * bend * 0.7;
      #endif`);
};
// árvores e arbustos ficam pontilhados quando encostam na câmera, para não tampar a visão
export function vegMaterial() {
  if (_vegMat) return _vegMat;
  _vegMat = propMaterial().clone();
  _vegMat.onBeforeCompile = (shader) => {
    windy(shader, '0.0032');
    molhado(shader);
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `void main() {
      float camDist = length(vViewPosition);
      if (camDist < 4.2 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > smoothstep(2.0, 4.2, camDist)) discard;`);
  };
  _vegMat.customProgramCacheKey = () => 'planta';
  return _vegMat;
}
export function grassMaterial() {
  if (_grassMat) return _grassMat;
  _grassMat = propMaterial().clone();
  _grassMat.onBeforeCompile = (shader) => { windy(shader, '0.35'); molhado(shader); };
  _grassMat.customProgramCacheKey = () => 'capim';
  return _grassMat;
}

export function linColor(hex) {
  let c = colorCache.get(hex);
  if (!c) { c = new THREE.Color(hex); colorCache.set(hex, c); }
  return c;
}

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _m3 = new THREE.Matrix3(), _m = new THREE.Matrix4();
const _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _one = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3();

export function placeMatrix(x, y, z, ry = 0, s = 1, out = new THREE.Matrix4()) {
  _q.setFromAxisAngle(_up, ry);
  return out.compose(_p.set(x, y, z), _q, _one.clone().multiplyScalar(s));
}

// Acumula várias peças numa única geometria (um draw call).
export class Batch {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.idx = []; this.n = 0; }
  get empty() { return this.n === 0; }

  add(geo, matrix, tint = null) {
    const p = geo.attributes.position, nr = geo.attributes.normal, c = geo.attributes.color, ix = geo.index;
    _m3.getNormalMatrix(matrix);
    const base = this.n;
    let t = tint ? linColor(tint.color || tint) : null;
    let mean = 0;
    if (t && tint.shade && c) {
      for (let i = 0; i < c.count; i++) mean += c.getX(i) * 0.3 + c.getY(i) * 0.6 + c.getZ(i) * 0.1;
      mean /= c.count;
    }
    for (let i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i).applyMatrix4(matrix);
      _n.fromBufferAttribute(nr, i).applyMatrix3(_m3).normalize();
      this.pos.push(_v.x, _v.y, _v.z);
      this.nrm.push(_n.x, _n.y, _n.z);
      if (t && mean) {
        const k = Math.min(1.8, (c.getX(i) * 0.3 + c.getY(i) * 0.6 + c.getZ(i) * 0.1) / mean);
        this.col.push(t.r * k, t.g * k, t.b * k);
      } else if (t) this.col.push(t.r, t.g, t.b);
      else if (c) this.col.push(c.getX(i), c.getY(i), c.getZ(i));
      else this.col.push(1, 1, 1);
    }
    if (ix) for (let i = 0; i < ix.count; i++) this.idx.push(base + ix.getX(i));
    else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
    this.n += p.count;
    return this;
  }

  // vértices: lista de [x,y,z]; faces convexas em sentido anti-horário vistas de fora
  poly(verts, color) {
    const c = linColor(color), base = this.n;
    const a = verts[0], b = verts[1], d = verts[2];
    _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    _n.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    _v.cross(_n).normalize();
    for (const q of verts) {
      this.pos.push(q[0], q[1], q[2]);
      this.nrm.push(_v.x, _v.y, _v.z);
      this.col.push(c.r, c.g, c.b);
    }
    for (let i = 1; i < verts.length - 1; i++) this.idx.push(base, base + i, base + i + 1);
    this.n += verts.length;
    return this;
  }

  box(x0, y0, z0, x1, y1, z1, color, faces = 'all') {
    const all = faces === 'all';
    if (all || faces.includes('t')) this.poly([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], color);
    if (all || faces.includes('b')) this.poly([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], color);
    if (all || faces.includes('f')) this.poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], color);
    if (all || faces.includes('k')) this.poly([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], color);
    if (all || faces.includes('r')) this.poly([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], color);
    if (all || faces.includes('l')) this.poly([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], color);
    return this;
  }

  // cilindro/cone vertical com tampas
  cyl(cx, y0, cz, r0, r1, h, color, seg = 12, capTop = true, capBot = false) {
    const c = linColor(color), base = this.n;
    const slope = (r0 - r1) / h;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      _n.set(ca, slope, sa).normalize();
      this.pos.push(cx + ca * r0, y0, cz + sa * r0, cx + ca * r1, y0 + h, cz + sa * r1);
      this.nrm.push(_n.x, _n.y, _n.z, _n.x, _n.y, _n.z);
      this.col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    }
    for (let i = 0; i < seg; i++) {
      const k = base + i * 2;
      this.idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
    this.n += (seg + 1) * 2;
    const cap = (y, r, up) => {
      if (r <= 0.001) return;
      const vs = [];
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * Math.PI * 2 * (up ? -1 : 1);
        vs.push([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]);
      }
      this.poly(vs, color);
    };
    if (capTop) cap(y0 + h, r1, true);
    if (capBot) cap(y0, r0, false);
    return this;
  }

  // barra entre dois pontos (seção quadrada)
  beam(a, b, w, color) {
    _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = _v.length();
    _q.setFromUnitVectors(_up, _v.normalize());
    _m.compose(_p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, new THREE.Vector3(w, len, w));
    return this.add(Batch.unitBox(), _m, color);
  }
  static unitBox() {
    if (!Batch._box) {
      const b = new Batch();
      b.box(-0.5, -0.5, -0.5, 0.5, 0.5, 0.5, '#ffffff');
      Batch._box = b.build();
    }
    return Batch._box;
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
  mesh(material = propMaterial(), { cast = false, receive = true } = {}) {
    const m = new THREE.Mesh(this.build(), material);
    m.castShadow = cast; m.receiveShadow = receive;
    m.matrixAutoUpdate = false;
    return m;
  }
}
