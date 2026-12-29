// Traçado do mapa: locais nomeados, estradas e utilitários de ruído.
export const HALF = 320;

export const POIS = [
  { id: 'vila', name: 'Vila da Resenha', x: -15, z: 15, r: 56, h: 5 },
  { id: 'cidade', name: 'Resenha City', x: 130, z: 92, r: 80, h: 3.6 },
  { id: 'morro', name: 'Morro Colorido', x: 132, z: -126, r: 62, h: null },
  { id: 'floresta', name: 'Floresta do Oliver', x: -130, z: -92, r: 74, h: null },
  { id: 'praia', name: 'Praia do Yuri', x: 18, z: 228, r: 52, h: 1.5 },
  { id: 'arena', name: 'Arena do Enaldinho', x: -118, z: 130, r: 48, h: 4.2 },
  { id: 'quartel', name: 'Quartel do Break', x: -212, z: 8, r: 48, h: 4.5 },
  { id: 'porto', name: 'Porto', x: 228, z: -24, r: 42, h: 2.0 },
  { id: 'fazenda', name: 'Fazenda', x: -6, z: -192, r: 58, h: 6 },
  { id: 'sapazana', name: 'Morro da Sapazana', x: 68, z: -62, r: 50, h: null },
  { id: 'parque', name: 'Parque da Resenha', x: -5, z: 125, r: 44, h: 6.4 },
  { id: 'torre', name: 'Morro da Torre', x: -158, z: -172, r: 40, h: null },
];
// ilha onde todo mundo espera a partida começar, no canto do mar
export const LARGADA = { x: -272, z: 272, r: 36, h: 2.4 };
export const POI = Object.fromEntries(POIS.map((p) => [p.id, p]));

export const ROADS = [
  [[-212, 8], [-150, 26], [-90, 22], [-15, 15]],
  [[-15, 15], [40, 40], [70, 76], [130, 92]],
  [[130, 92], [182, 60], [196, 8], [228, -24]],
  [[130, 92], [152, 20], [150, -50], [132, -76]],
  [[132, -76], [96, -140], [56, -182], [-6, -192]],
  [[-6, -192], [-66, -168], [-104, -122], [-130, -92], [-178, -52], [-212, 8]],
  [[-15, 15], [-58, 62], [-88, 100], [-118, 130]],
  [[-118, 130], [-92, 188], [-40, 214], [18, 228]],
  [[18, 228], [82, 204], [122, 160], [130, 92]],
  [[-15, 15], [8, -62], [-14, -128], [-6, -192]],
  [[-15, 15], [20, -22], [42, -42], [68, -62], [94, -82]],
  [[-15, 15], [-20.5, 46], [-20, 64], [-12, 84]],
  [[-6, 167], [-2, 196], [18, 228]],
];

// ------------------------------------------------------------------ ruído determinístico
export function hash2(ix, iz, seed = 0) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed + 1, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x, z, seed = 0) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed), c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
export function fbm(x, z, oct = 4, seed = 0) {
  let v = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { v += a * noise(x * f, z * f, seed + i * 7); a *= 0.5; f *= 2.03; }
  return v / (1 - Math.pow(0.5, oct));
}
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

export function distToSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / l, 0, 1);
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}
export function distToRoad(x, z) {
  let best = 1e9;
  for (const r of ROADS) for (let i = 0; i + 1 < r.length; i++) best = Math.min(best, distToSegment(x, z, r[i][0], r[i][1], r[i + 1][0], r[i + 1][1]));
  return best;
}
export function coastRadius(a) {
  let r = 283 + 16 * Math.sin(3 * a + 1.3) + 9 * Math.sin(7 * a + 0.4) + 5 * Math.sin(13 * a);
  // porto e praia ficam na beira d'água
  const near = (ang, w) => Math.max(0, 1 - Math.abs(Math.atan2(Math.sin(a - ang), Math.cos(a - ang))) / w);
  r = lerp(r, 262, near(Math.atan2(-24, 228), 0.35));
  r = lerp(r, 266, near(Math.atan2(228, 18), 0.4));
  return r;
}
