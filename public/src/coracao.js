// Não Choraxx: corpo esculpido em volume e assado em malha + textura + relevo (assets/choraxx.*).
// O arquivo guarda só metade do corpo; o outro lado nasce espelhado aqui.
import * as THREE from 'three';

let dados = null, foto = null, relevo = null, material = null;
const geos = {};
const ESPELHO = [0, 1, 2, 3, 4, 5, 9, 10, 11, 6, 7, 8, 15, 16, 17, 12, 13, 14]; // osso da direita <-> osso da esquerda

export async function loadHeart(base) {
  const img = (n) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('imagem ' + n)); i.src = base + n; });
  [dados, foto, relevo] = await Promise.all([fetch(base + 'choraxx.json').then((r) => { if (!r.ok) throw new Error('modelo choraxx'); return r.json(); }), img('choraxx.jpg'), img('choraxx_n.jpg')]);
}

const bytes = (s) => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u.buffer; };

export function heartGeometry(q) {
  const k = q > 0.38 ? 'alta' : 'baixa';
  if (geos[k]) return geos[k];
  const d = dados[k], n = d.n, p = new Int16Array(bytes(d.p)), m = new Int8Array(bytes(d.m)), u = new Uint16Array(bytes(d.u)), si = new Uint8Array(bytes(d.i)), sw = new Uint8Array(bytes(d.w)), f = new Uint16Array(bytes(d.f)), c = d.c && new Uint8Array(bytes(d.c));
  const P = new Float32Array(n * 6), N = new Float32Array(n * 6), U = new Float32Array(n * 4), C = new Float32Array(n * 6).fill(1), I = new Uint8Array(n * 8), W = new Uint8Array(n * 8), F = new Uint16Array(f.length * 2), cor = new THREE.Color();
  for (let i = 0; i < n; i++) for (const [o, s] of [[i, 1], [i + n, -1]]) {
    P[o * 3] = (s * p[i * 3]) / 16000; P[o * 3 + 1] = p[i * 3 + 1] / 16000; P[o * 3 + 2] = p[i * 3 + 2] / 16000;
    N[o * 3] = (s * m[i * 3]) / 127; N[o * 3 + 1] = m[i * 3 + 1] / 127; N[o * 3 + 2] = m[i * 3 + 2] / 127;
    U[o * 2] = u[i * 2] / 65535; U[o * 2 + 1] = u[i * 2 + 1] / 65535;
    if (c) { cor.setRGB(c[i * 3] / 255, c[i * 3 + 1] / 255, c[i * 3 + 2] / 255, THREE.SRGBColorSpace); C.set([cor.r, cor.g, cor.b], o * 3); }
    for (let j = 0; j < 4; j++) { I[o * 4 + j] = s > 0 ? si[i * 4 + j] : ESPELHO[si[i * 4 + j]]; W[o * 4 + j] = sw[i * 4 + j]; }
  }
  for (let i = 0; i < f.length; i += 3) { F[i] = f[i]; F[i + 1] = f[i + 1]; F[i + 2] = f[i + 2]; F[f.length + i] = f[i] + n; F[f.length + i + 1] = f[i + 2] + n; F[f.length + i + 2] = f[i + 1] + n; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true));
  g.setIndex(new THREE.BufferAttribute(F, 1));
  return (geos[k] = g);
}

export function heartMaterial(make) {
  if (material) return material;
  const small = window.__gfx?.level > 0;
  const tex = (im, srgb) => {
    let src = im;
    if (small) { src = document.createElement('canvas'); src.width = src.height = 512; src.getContext('2d').drawImage(im, 0, 0, 512, 512); }
    const t = new THREE.Texture(src);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  return (material = make({ map: tex(foto, true), ...(small ? null : { normalMap: tex(relevo, false) }), vertexColors: true, roughness: 0.32 }));
}
