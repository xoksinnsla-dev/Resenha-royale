// Árvores, pedras, plantas e grama instanciadas por setor.
import * as THREE from 'three';
import { Batch, propMaterial, vegMaterial, grassMaterial } from './assets.js';
import { HALF, POI, rng, fbm, distToRoad, coastRadius } from './layout.js';
import { CHUNK, chunkKey } from './structures.js';

function palm() {
  const b = new Batch();
  let x = 0;
  const H = 6.2;
  for (let i = 0; i < 9; i++) {
    const t = i / 9;
    b.cyl(x, t * H, 0, 0.27 - t * 0.1, 0.25 - t * 0.1, H / 9 + 0.05, i % 2 ? '#9d7048' : '#8a5f3c', 8, true);
    x += 0.02 + t * 0.11;
  }
  const top = [x - 0.05, H, 0];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.3, dx = Math.cos(a), dz = Math.sin(a), px = -dz, pz = dx;
    const len = 3.1 + (k % 3) * 0.3, lift = k % 2 ? 1.5 : 0.9;
    let prev = null;
    for (let i = 0; i <= 6; i++) {
      const t = i / 6, w = 0.5 * Math.sin(Math.PI * Math.min(0.92, t + 0.08)) + 0.03;
      const c = [top[0] + dx * len * t, top[1] + lift * t - (lift + 1.1) * t * t, top[2] + dz * len * t];
      const cur = [[c[0] + px * w, c[1] - 0.12, c[2] + pz * w], c, [c[0] - px * w, c[1] - 0.12, c[2] - pz * w]];
      if (prev) {
        for (const s of [0, 1]) {
          const q = [prev[s], cur[s], cur[s + 1], prev[s + 1]], col = k % 2 ? '#3fa84a' : '#54bd55';
          b.poly(q, col); b.poly(q.slice().reverse(), col);
        }
      }
      prev = cur;
    }
  }
  for (const [dx, dz] of [[0.22, 0], [-0.1, 0.2], [-0.1, -0.2]]) b.cyl(top[0] + dx, H - 0.42, dz, 0.17, 0.12, 0.32, '#6b4a2c', 8, true, true);
  return b.build();
}

function leafBlade(b, ang, r0, y0, len, up, w, color) {
  const dx = Math.cos(ang), dz = Math.sin(ang), px = -dz * w, pz = dx * w;
  const a = [dx * r0, y0, dz * r0], m = [dx * (r0 + len * 0.6), y0 + up, dz * (r0 + len * 0.6)], e = [dx * (r0 + len), y0 + up * 0.6, dz * (r0 + len)];
  const q = [[a[0] + px * 0.3, a[1], a[2] + pz * 0.3], [m[0] + px, m[1], m[2] + pz], e, [m[0] - px, m[1], m[2] - pz], [a[0] - px * 0.3, a[1], a[2] - pz * 0.3]];
  b.poly(q, color); b.poly(q.slice().reverse(), color);
}

function corn() {
  const b = new Batch();
  b.box(-0.035, 0, -0.035, 0.035, 1.35, 0.035, '#6da83c');
  for (let i = 0; i < 6; i++) leafBlade(b, i * 2.4, 0.02, 0.25 + i * 0.17, 0.55, 0.28, 0.09, i % 2 ? '#7cbf45' : '#8ccc4f');
  b.box(0.04, 0.7, -0.06, 0.15, 1.0, 0.06, '#f4c531');
  b.cyl(0, 1.33, 0, 0.09, 0, 0.28, '#e8d07a', 6, false);
  return b.build();
}

function cabbage() {
  const b = new Batch();
  b.cyl(0, 0, 0, 0.18, 0.26, 0.18, '#8fd06a', 10);
  b.cyl(0, 0.18, 0, 0.22, 0.08, 0.16, '#b6e48a', 10);
  for (let i = 0; i < 6; i++) leafBlade(b, i * 1.05, 0.12, 0.03, 0.3, 0.14, 0.14, '#5cab45');
  return b.build();
}

function flower(color) {
  const b = new Batch();
  b.box(-0.012, 0, -0.012, 0.012, 0.3, 0.012, '#4f9a3a');
  for (let i = 0; i < 5; i++) leafBlade(b, (i / 5) * Math.PI * 2, 0.02, 0.3, 0.12, 0.03, 0.055, color);
  b.cyl(0, 0.29, 0, 0.035, 0.02, 0.04, '#ffd23f', 6);
  return b.build();
}

export function scatter(B) {
  const R = rng(99), T = B.terrain;
  const pick = (a) => a[(R() * a.length) | 0];
  const forest = POI.floresta;
  const city = (x, z) => x > 68 && x < 196 && z > 36 && z < 164;
  const sp = 8.4;
  for (let z = -HALF + 24; z < HALF - 24; z += sp) {
    for (let x = -HALF + 24; x < HALF - 24; x += sp) {
      const px = x + (R() - 0.5) * sp * 0.9, pz = z + (R() - 0.5) * sp * 0.9;
      const h = T.heightAt(px, pz);
      if (h < 1.75 || city(px, pz) || !B.isFree(px, pz, 1.2)) continue;
      if (distToRoad(px, pz) < 7) continue;
      const r = R();
      if (T.slopeAt(px, pz) > 0.6) {
        if (r < 0.2) B.plant(pick(['rock1', 'rock2', 'rock3']), px, pz, 0.9 + R() * 1.3);
        continue;
      }
      const inForest = Math.hypot(px - forest.x, pz - forest.z) < forest.r * 1.08;
      const woods = fbm(px / 70 + 9, pz / 70 + 4, 3, 5);
      if (inForest) {
        if (r < 0.66) B.plant(pick(['tree1', 'tree3', 'tree4', 'tree5', 'tree6']), px, pz, 0.95 + R() * 0.45);
        else if (r < 0.78) B.plant(pick(['bush1', 'bush2']), px, pz, 0.8 + R() * 0.7);
      } else if (woods > 0.6) {
        if (r < 0.56) B.plant(pick(['tree1', 'tree2', 'tree3', 'tree4', 'tree1']), px, pz, 0.85 + R() * 0.45);
        else if (r < 0.66) B.plant(pick(['bush1', 'bush2']), px, pz, 0.8 + R() * 0.6);
      } else {
        if (r < 0.055) B.plant(pick(['tree1', 'tree2', 'tree3', 'tree6']), px, pz, 0.8 + R() * 0.4);
        else if (r < 0.11) B.plant(pick(['bush1', 'bush2', 'bush3']), px, pz, 0.8 + R() * 0.8);
        else if (r < 0.135) B.plant(pick(['rock1', 'rock2', 'rock3']), px, pz, 0.7 + R() * 1.4);
      }
    }
  }
  // adensa a floresta
  for (let i = 0; i < 160; i++) {
    const a = R() * Math.PI * 2, d = Math.sqrt(R()) * forest.r, px = forest.x + Math.cos(a) * d, pz = forest.z + Math.sin(a) * d;
    if (T.heightAt(px, pz) < 1.75 || !B.isFree(px, pz, 1.5) || distToRoad(px, pz) < 7) continue;
    B.plant(pick(['tree1', 'tree3', 'tree4', 'tree4', 'tree2']), px, pz, 0.9 + R() * 0.4);
  }
  // coqueiros na orla
  for (let i = 0; i < 520; i++) {
    const a = (i / 520) * Math.PI * 2, d = coastRadius(a) - 6 - R() * 9;
    const px = Math.cos(a) * d, pz = Math.sin(a) * d, h = T.heightAt(px, pz);
    if (R() < 0.2 && h > 0.7 && h < 2.4 && B.isFree(px, pz, 2) && distToRoad(px, pz) > 6) B.plant('palm', px, pz, 0.8 + R() * 0.45);
  }
}

export function buildVegetation(B, quality) {
  const T = B.terrain, models = B.models;
  const custom = { palm: palm(), corn: corn(), cabbage: cabbage(), flowerA: flower('#ff6fa5'), flowerB: flower('#fff3b0'), flowerC: flower('#b59bff') };
  const geo = (t) => custom[t] || models.geometry(t);
  const R = rng(4321);

  // grama e flores
  const grass = [];
  const density = quality > 1 ? 1 : quality > 0 ? 0.55 : window.__gfx?.level ? 0.22 : 0.36;
  const tries = Math.round(34000 * density);
  for (let i = 0; i < tries; i++) {
    const x = (R() * 2 - 1) * 288, z = (R() * 2 - 1) * 288;
    const y = T.heightAt(x, z);
    if (y < 1.8 || T.slopeAt(x, z) > 0.35 || !B.isFree(x, z, 0.3) || distToRoad(x, z) < 5.2) continue;
    const k = R();
    const type = k < 0.8 ? 'grass1' : k < 0.87 ? 'flowerA' : k < 0.94 ? 'flowerB' : 'flowerC';
    grass.push({ type, x, y: y - 0.04, z, s: type === 'grass1' ? 0.55 + R() * 0.6 : 0.8 + R() * 0.5, ry: R() * 6.3 });
  }

  const build = (list, kind) => {
    const groups = new Map();
    for (const p of list) {
      const key = chunkKey(p.x, p.z) + '|' + p.type;
      let g = groups.get(key);
      if (!g) groups.set(key, (g = []));
      g.push(p);
    }
    const out = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), scl = new THREE.Vector3(), col = new THREE.Color();
    for (const [key, items] of groups) {
      const [ck, type] = key.split('|');
      const mesh = new THREE.InstancedMesh(geo(type), kind === 'grass' ? grassMaterial() : vegMaterial(), items.length);
      items.forEach((p, i) => {
        q.setFromAxisAngle(up, p.ry);
        m.compose(pos.set(p.x, p.y, p.z), q, scl.setScalar(p.s));
        mesh.setMatrixAt(i, m);
        if (type.startsWith('tree') || type.startsWith('bush') || type === 'grass1') {
          const v = 0.88 + R() * 0.26;
          mesh.setColorAt(i, col.setRGB(v * (0.94 + R() * 0.14), v, v * (0.9 + R() * 0.12)));
        }
      });
      mesh.computeBoundingSphere();
      mesh.receiveShadow = kind !== 'grass';
      mesh.castShadow = false;
      mesh.matrixAutoUpdate = false;
      const c = +ck;
      mesh.userData = { kind, cx: -HALF + (c % 8) * CHUNK + CHUNK / 2, cz: -HALF + Math.floor(c / 8) * CHUNK + CHUNK / 2 };
      out.push(mesh);
    }
    return out;
  };
  const plants = B.plants.filter((p) => {
    if (p.type !== 'corn' && p.type !== 'cabbage') p.y = T.heightAt(p.x, p.z) - 0.06;
    return true;
  });
  return [...build(plants, 'plant'), ...build(grass, 'grass')];
}
