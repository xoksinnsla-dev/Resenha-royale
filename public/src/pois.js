// Conteúdo de cada local do mapa.
import * as THREE from 'three';
import { house } from './structures.js';
import { POI, ROADS, distToRoad, lerp } from './layout.js';

const C = (B, list) => B.pick(list);
// rotação (múltiplos de 90°) que faz a frente apontar para o alvo
const facing = (x, z, tx, tz) => (Math.abs(tx - x) > Math.abs(tz - z) ? (tx > x ? 1 : 3) : tz > z ? 0 : 2);

function lampPost(B, x, z, ry = 0) {
  const y = B.ground(x, z);
  B.prop('lamp', x, y, z, ry, 1, { collide: false });
  B.col.add(x - 0.16, y, z - 0.16, x + 0.16, y + 5, z + 0.16);
}

function billboard(B, text, x, z, ry, bg = '#3b2f8f', fg = '#ffd93d') {
  const y = B.ground(x, z), F = B.frame(x, y, z, 0);
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const k of [-2.6, 2.6]) F.box(k * c - 0.14, 0, -k * s - 0.14, k * c + 0.14, 3, -k * s + 0.14, '#6d5a4a', { collide: true });
  B.sign(text, x + s * 0.03, y + 3.6, z + c * 0.03, ry, 6.4, 1.8, bg, fg);
  B.sign(text, x - s * 0.03, y + 3.6, z - c * 0.03, ry + Math.PI, 6.4, 1.8, bg, fg);
  B.reserve(x - 4, z - 4, x + 4, z + 4);
}

// bandeirinhas de festa entre dois pontos
function bunting(B, ax, ay, az, bx, by, bz) {
  const bt = B.batch(ax, az), n = Math.max(6, Math.round(Math.hypot(bx - ax, bz - az) / 0.75));
  const colors = ['#ff4d6d', '#ffd23f', '#3bceac', '#4361ee', '#ff8c42', '#b15cff'];
  const at = (t) => [lerp(ax, bx, t), lerp(ay, by, t) - Math.sin(Math.PI * t) * 0.7, lerp(az, bz, t)];
  const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
  for (let i = 0; i < n; i++) {
    const p = at(i / n), q = at((i + 1) / n);
    bt.beam(p, q, 0.025, '#5a4a42');
    const m = at((i + 0.5) / n), w = 0.19;
    const a = [m[0] - ux * w, m[1], m[2] - uz * w], b = [m[0] + ux * w, m[1], m[2] + uz * w], d = [m[0], m[1] - 0.42, m[2]];
    bt.poly([a, d, b], colors[i % colors.length]);
    bt.poly([b, d, a], colors[i % colors.length]);
  }
}

function umbrella(B, x, z, c1, c2) {
  const y = B.ground(x, z), bt = B.batch(x, z);
  bt.cyl(x, y, z, 0.06, 0.05, 2.4, '#e9e4da', 8);
  const n = 10, R = 1.7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, col = i % 2 ? c1 : c2;
    const p = [x + Math.cos(a) * R, y + 2.05, z + Math.sin(a) * R], q = [x + Math.cos(b) * R, y + 2.05, z + Math.sin(b) * R], top = [x, y + 2.7, z];
    bt.poly([p, top, q], col);
    bt.poly([q, top, p], col);
  }
  B.col.add(x - 0.1, y, z - 0.1, x + 0.1, y + 2.2, z + 0.1);
  bt.box(x + 0.6, y + 0.01, z - 0.9, x + 1.4, y + 0.06, z + 0.9, c1);
  bt.box(x + 0.6, y + 0.061, z - 0.25, x + 1.4, y + 0.065, z + 0.25, '#ffffff', 't');
}

function woodFence(B, x0, z0, x1, z1) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 2.2));
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const x = lerp(x0, x1, i / n), z = lerp(z0, z1, i / n), y = B.ground(x, z), bt = B.batch(x, z);
    bt.box(x - 0.09, y - 0.2, z - 0.09, x + 0.09, y + 1.05, z + 0.09, '#8d6240');
    if (prev) {
      bt.beam([prev[0], prev[1] + 0.82, prev[2]], [x, y + 0.82, z], 0.09, '#b4855a');
      bt.beam([prev[0], prev[1] + 0.45, prev[2]], [x, y + 0.45, z], 0.09, '#b4855a');
      B.col.add(Math.min(prev[0], x) - 0.07, Math.min(prev[1], y), Math.min(prev[2], z) - 0.07, Math.max(prev[0], x) + 0.07, Math.max(prev[1], y) + 0.95, Math.max(prev[2], z) + 0.07);
    }
    prev = [x, y, z];
  }
}

function containerStack(B, x, z, ry, levels, colors) {
  const y = B.ground(x, z);
  for (let i = 0; i < levels; i++) B.prop('shipping', x, y + i * 2.77, z, ry, 1, { tint: { color: C(B, colors), shade: true } });
}

function watchTower(B, x, z, color) {
  const y = B.ground(x, z), F = B.frame(x, y, z, 0);
  for (const [a, b] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) {
    F.box(a - 0.12, 0, b - 0.12, a + 0.12, 4.6, b + 0.12, '#7b5b3e', { collide: true });
    F.beam([a, 0.3, b], [-a, 3.9, b], 0.08, '#6a4c33');
  }
  F.box(-1.7, 4.4, -1.7, 1.7, 4.65, 1.7, '#9a7350', { collide: true });
  for (const [a, b, c, d] of [[-1.7, -1.7, 1.7, -1.55], [-1.7, 1.55, 1.7, 1.7], [-1.7, -1.55, -1.55, 1.55], [1.55, -1.55, 1.7, 1.55]]) F.box(a, 4.65, b, c, 5.5, d, color, { collide: true });
  for (const [a, b] of [[-1.55, -1.55], [1.55, -1.55], [-1.55, 1.55], [1.55, 1.55]]) F.box(a - 0.07, 5.5, b - 0.07, a + 0.07, 6.7, b + 0.07, '#6a4c33');
  F.poly([[-2, 6.6, 2], [2, 6.6, 2], [0, 7.6, 0]], color, '#4a3a2c');
  F.poly([[2, 6.6, 2], [2, 6.6, -2], [0, 7.6, 0]], color, '#4a3a2c');
  F.poly([[2, 6.6, -2], [-2, 6.6, -2], [0, 7.6, 0]], color, '#4a3a2c');
  F.poly([[-2, 6.6, -2], [-2, 6.6, 2], [0, 7.6, 0]], color, '#4a3a2c');
}

function tent(B, x, z, r, color) {
  const y = B.ground(x, z), F = B.frame(x, y, z, r);
  F.poly([[-2.2, 0, 2.6], [0, 2.3, 2.6], [0, 2.3, -2.6], [-2.2, 0, -2.6]], color, '#4d5a35');
  F.poly([[0, 2.3, 2.6], [2.2, 0, 2.6], [2.2, 0, -2.6], [0, 2.3, -2.6]], color, '#4d5a35');
  F.poly([[2.2, 0, -2.6], [-2.2, 0, -2.6], [0, 2.3, -2.6]], '#5f6b40', '#4d5a35');
  F.collider(-2.2, 0, -2.6, -1.5, 1, 2.6);
  F.collider(1.5, 0, -2.6, 2.2, 1, 2.6);
  F.collider(-2.2, 0, -2.6, 2.2, 1.9, -2.4);
  F.model('bedSingle', -0.6, 0.02, -1.2, 0, 0.9, { collide: false });
  F.loot(0.7, 0.05, -0.8);
}

// ------------------------------------------------------------------ Vila
export function vila(B) {
  const { x: cx, z: cz } = POI.vila;
  const y = 5;
  B.terrain.addPad(cx - 17, cz - 17, cx + 17, cz + 17, y, 6);
  B.reserve(cx - 19, cz - 19, cx + 19, cz + 19);
  B.terrain.paintOps.push((g) => {
    g.fillStyle = '#c9bfae'; g.beginPath(); g.arc(cx, cz, 17.5, 0, 7); g.fill();
    g.fillStyle = '#b5a995';
    for (let r = 4; r < 17; r += 1.5) {
      const n = Math.round((2 * Math.PI * r) / 1.6);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + r;
        g.beginPath(); g.arc(cx + Math.cos(a) * r, cz + Math.sin(a) * r, 0.5, 0, 7); g.fill();
      }
    }
    g.strokeStyle = '#e8e0d0'; g.lineWidth = 0.7; g.beginPath(); g.arc(cx, cz, 17.2, 0, 7); g.stroke();
  });
  // chafariz
  const bt = B.batch(cx, cz);
  bt.cyl(cx, y, cz, 3.6, 3.4, 0.7, '#d8d2c6', 24);
  bt.cyl(cx, y + 0.7, cz, 3.1, 3.1, 0.06, '#59c9e8', 24);
  bt.cyl(cx, y + 0.7, cz, 0.6, 0.45, 1.6, '#cfc8ba', 12);
  bt.cyl(cx, y + 2.3, cz, 0.6, 1.5, 0.35, '#d8d2c6', 16);
  bt.cyl(cx, y + 2.65, cz, 1.35, 1.35, 0.05, '#7fd8f0', 16);
  bt.cyl(cx, y + 2.65, cz, 0.22, 0.12, 0.9, '#cfc8ba', 8);
  bt.cyl(cx, y + 3.55, cz, 0.3, 0, 0.55, '#ffd34d', 8);
  B.col.add(cx - 3.1, y, cz - 3.1, cx + 3.1, y + 0.72, cz + 3.1);
  B.col.add(cx - 0.6, y, cz - 0.6, cx + 0.6, y + 3.2, cz + 0.6);
  B.animated.push({ type: 'fountain', x: cx, y: y + 3.5, z: cz });
  for (const [dx, dz, r] of [[0, -9, 0], [0, 9, Math.PI], [-9, 0, Math.PI / 2], [9, 0, -Math.PI / 2]]) B.prop('bench', cx + dx, y, cz + dz, r);
  for (const [dx, dz] of [[-12, -12], [12, -12], [-12, 12], [12, 12]]) {
    lampPost(B, cx + dx, cz + dz, Math.atan2(-dx, -dz));
  }
  // postes das bandeirinhas
  const poles = [[-15, -4], [-4, -15], [15, 4], [4, 15]];
  for (const [dx, dz] of poles) B.prop('lamp', cx + dx * 1.02, y, cz + dz * 1.02, Math.atan2(-dx, -dz), 1, { collide: false });
  bunting(B, cx - 15, y + 4.7, cz - 4, cx + 4, y + 4.7, cz + 15);
  bunting(B, cx - 4, y + 4.7, cz - 15, cx + 15, y + 4.7, cz + 4);
  bunting(B, cx - 15, y + 4.7, cz - 4, cx - 4, y + 4.7, cz - 15);
  const spots = [[-34, -18], [-34, 17], [-17, -37], [28, -31], [37, -10], [29, 36], [8, 40], [-18, 36]];
  const signs = { 3: 'PADARIA DA RESENHA', 4: 'MERCADINHO 1628' };
  spots.forEach(([dx, dz], i) => {
    house(B, cx + dx, cz + dz, facing(cx + dx, cz + dz, cx, cz), { y, sign: signs[i], w: 9 + B.R() * 1.5, d: 7.5 + B.R() });
  });
  for (const [dx, dz, t] of [[-25, -30, 'tree1'], [22, 14, 'tree3'], [-26, 2, 'tree3'], [10, -24, 'tree1'], [-6, 27, 'tree4'], [45, 8, 'tree1'], [-45, -4, 'tree2'], [20, 48, 'tree1']]) B.plant(t, cx + dx, cz + dz, 1);
  for (const [dx, dz] of [[-13, -5], [-5, -13], [13, 5], [5, 13]]) B.plant('bush1', cx + dx, cz + dz, 0.8);
  B.chest(cx + 5.2, y, cz - 4, -0.6);
  B.prop('crate', cx - 24, y, cz - 9, 0.3);
  B.prop('crate', cx - 23, y, cz - 7.9, 0);
  B.prop('barrel', cx + 22, y, cz - 16, 0);
}

// ------------------------------------------------------------------ Cidade
export function cidade(B) {
  const y = 3.6;
  const xs = [78, 105, 132, 159, 186], zs = [46, 73, 100, 127, 154];
  B.terrain.addPad(72, 40, 192, 160, y, 14);
  B.reserve(72, 40, 192, 160);
  B.terrain.paintOps.push((g) => {
    g.fillStyle = '#bdb9b0'; g.fillRect(73, 41, 118, 118);
    g.strokeStyle = 'rgba(0,0,0,.08)'; g.lineWidth = 0.12;
    for (let x = 73; x < 191; x += 2) { g.beginPath(); g.moveTo(x, 41); g.lineTo(x, 159); g.stroke(); }
    for (let z = 41; z < 159; z += 2) { g.beginPath(); g.moveTo(73, z); g.lineTo(191, z); g.stroke(); }
    const street = (ax, az, bx, bz) => {
      g.lineCap = 'butt';
      g.strokeStyle = '#e4e1da'; g.lineWidth = 8.4; g.beginPath(); g.moveTo(ax, az); g.lineTo(bx, bz); g.stroke();
      g.strokeStyle = '#54575f'; g.lineWidth = 7; g.beginPath(); g.moveTo(ax, az); g.lineTo(bx, bz); g.stroke();
      g.strokeStyle = '#ffd23f'; g.lineWidth = 0.22; g.setLineDash([2, 2]); g.beginPath(); g.moveTo(ax, az); g.lineTo(bx, bz); g.stroke(); g.setLineDash([]);
    };
    for (const x of xs) street(x, 41, x, 159);
    for (const z of zs) street(73, z, 191, z);
    g.fillStyle = '#54575f';
    for (const x of xs) for (const z of zs) g.fillRect(x - 3.5, z - 3.5, 7, 7);
    g.fillStyle = '#eceae4';
    for (const x of xs.slice(1, -1)) for (const z of zs.slice(1, -1)) {
      for (let k = -2.8; k <= 2.8; k += 1.1) {
        g.fillRect(x + k - 0.28, z - 5.6, 0.56, 1.8); g.fillRect(x + k - 0.28, z + 3.8, 0.56, 1.8);
        g.fillRect(x - 5.6, z + k - 0.28, 1.8, 0.56); g.fillRect(x + 3.8, z + k - 0.28, 1.8, 0.56);
      }
    }
  });
  const shops = { '1,1': 'AÇAÍ DO BREAK', '2,2': 'LAN HOUSE', '0,2': 'PIZZARIA 1628', '2,0': 'BARBEARIA', '3,3': 'SORVETE OLIVER' };
  const plaza = '1,2', parking = '3,1';
  const blds = 'ABCDEFGH';
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const bx = (xs[i] + xs[i + 1]) / 2, bz = (zs[j] + zs[j + 1]) / 2, id = i + ',' + j;
      if (id === plaza) {
        B.terrain.paintOps.push((g) => { g.fillStyle = '#7cc653'; g.beginPath(); g.roundRect(bx - 9, bz - 9, 18, 18, 3); g.fill(); g.fillStyle = '#d8ccb4'; g.fillRect(bx - 1.2, bz - 9, 2.4, 18); g.fillRect(bx - 9, bz - 1.2, 18, 2.4); });
        B.prop('waterTank', bx, y, bz, 0.4, 1, { shrink: 0.2 });
        for (const [dx, dz] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) B.plant(C(B, ['tree1', 'tree3']), bx + dx, bz + dz, 0.85);
        B.prop('bench', bx - 3.4, y, bz + 3, Math.PI);
        B.prop('bench', bx + 3.4, y, bz - 3, 0);
        B.chest(bx + 3, y, bz + 5, 0);
        B.loot(bx - 4, y, bz - 3);
        continue;
      }
      if (id === parking) {
        B.terrain.paintOps.push((g) => { g.fillStyle = '#6a6d74'; g.fillRect(bx - 9.5, bz - 9.5, 19, 19); g.fillStyle = '#e8e6df'; for (let k = -9; k <= 9; k += 3.4) { g.fillRect(bx + k, bz - 9, 0.18, 5); g.fillRect(bx + k, bz + 4, 0.18, 5); } });
        const cars = ['carSedan', 'carTaxi', 'carHatch', 'carWagon', 'carPolice', 'brokenCar'];
        for (const k of [-7.3, -0.5, 6.3]) B.prop(C(B, cars), bx + k, y, bz - 6.3, 0);
        for (const k of [-3.9, 2.9]) B.prop(C(B, cars), bx + k, y, bz + 6.3, Math.PI);
        B.prop('dumpster', bx + 8, y, bz + 1, -Math.PI / 2);
        B.loot(bx, y, bz);
        B.loot(bx - 7, y, bz + 3);
        continue;
      }
      if (shops[id]) {
        house(B, bx, bz - 4.5, 2, { y, w: 11, d: 8.6, style: 'flat', sign: shops[id], roof: C(B, ['#d4573f', '#3f6fb5', '#7d52b8', '#2f9e86']) });
        house(B, bx, bz + 4.6, 0, { y, w: 10.5, d: 8, style: B.R() < 0.5 ? 'flat' : 'gable' });
        B.prop('boxes', bx - 8.4, y, bz, 0.4);
        continue;
      }
      for (const [dz, ry] of [[-6.2, Math.PI], [6.2, 0]]) {
        let px = bx - 9.6;
        let guard = 0;
        while (px < bx + 9.6 && guard++ < 4) {
          const name = 'bld' + blds[(B.R() * 8) | 0];
          const wd = B.models.info(name).size[0];
          if (px + wd > bx + 9.9) break;
          B.prop(name, px + wd / 2, y, bz + dz, ry);
          B.footprints.push({ x: px + wd / 2, z: bz + dz, w: wd, d: 6.4, color: '#8f9499' });
          px += wd + 0.15;
        }
      }
      // beco com cobertura e saque
      B.prop(C(B, ['dumpster', 'boxes', 'crate']), bx - 6 + B.R() * 3, y, bz, B.R() * 6);
      B.prop(C(B, ['barrel', 'crate', 'pallet']), bx + 4 + B.R() * 3, y, bz + (B.R() - 0.5) * 2, B.R() * 6);
      B.loot(bx + (B.R() - 0.5) * 6, y, bz);
      if (B.R() < 0.35) B.chest(bx + 8.6, y, bz, -Math.PI / 2);
    }
  }
  // mobiliário urbano
  for (let j = 0; j < zs.length; j++) {
    for (let i = 0; i < xs.length - 1; i++) {
      const x = (xs[i] + xs[i + 1]) / 2;
      if (j < zs.length - 1) lampPost(B, x - 6, zs[j] + 3.9, Math.PI);
      else lampPost(B, x - 6, zs[j] - 3.9, 0);
      if (B.R() < 0.3) B.prop('hydrant', x + 7.5, y, zs[j] + (j < 4 ? 4 : -4), 0);
      if (B.R() < 0.42) B.prop(C(B, ['carSedan', 'carTaxi', 'carHatch', 'carWagon']), x + (B.R() - 0.5) * 8, y, zs[j] + (B.R() < 0.5 ? 1.7 : -1.7), B.R() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
    }
  }
  for (const [x, z, r] of [[105, 73, 0], [132, 100, Math.PI], [159, 127, 0], [132, 73, Math.PI / 2], [105, 127, -Math.PI / 2]]) B.prop('traffic', x + 4.1, y, z + 4.1, r + Math.PI, 1, { shrink: 0.6 });
  B.prop('brokenCar', 133.5, y, 58, 0.5);
  bunting(B, 108, y + 5.2, 96.5, 129, y + 5.2, 96.5);
  bunting(B, 135, y + 5.2, 123.5, 156, y + 5.2, 123.5);
  billboard(B, 'RESENHA CITY', 66, 66, -1.3, '#14213d', '#4cc9f0');
}

// ------------------------------------------------------------------ Morro Colorido
// ------------------------------------------------------------------ Morro da Sapazana
function baobab(B, x, z) {
  const y = B.ground(x, z) - 0.1, bt = B.batch(x, z);
  bt.cyl(x, y, z, 1.35, 1.05, 2.4, '#8a6248', 12, false);
  bt.cyl(x, y + 2.4, z, 1.05, 0.7, 2.6, '#94694c', 12);
  B.col.add(x - 1, y, z - 1, x + 1, y + 5, z + 1);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4, tip = [x + Math.cos(a) * 2.4, y + 6.1 + (i % 2) * 0.5, z + Math.sin(a) * 2.4];
    bt.beam([x, y + 4.7, z], tip, 0.3, '#8a6248');
    B.plant('bush1', tip[0], tip[2], 1.5, a, tip[1] - 0.3);
  }
}

function pot(B, x, z) {
  const y = B.ground(x, z);
  B.batch(x, z).cyl(x, y, z, 0.22, 0.3, 0.45, '#b5532f', 10);
  B.plant('bush2', x, z, 0.38, null, y + 0.4);
}

export function sapazana(B) {
  const { x: cx, z: cz } = POI.sapazana;
  // a rua sobe o morro na diagonal: u segue a rua, n é o lado
  const ux = 0.73, uz = -0.68, nx = 0.68, nz = 0.73;
  const at = (d, s) => [cx + ux * d + nx * s, cz + uz * d + nz * s];
  const walls = ['#c46a43', '#e8a58a', '#9ed3c0', '#b9583a', '#8fc7e8', '#f0d9a0', '#cf7750', '#a9d59a'];
  const roofs = ['#8f9aa3', '#9a5a3a', '#7f8b93', '#a8623c'];

  // The Choice, a balada no alto do morro
  const [bx, bz] = at(9, 0);
  const rot = facing(bx, bz, bx - ux * 10, bz - uz * 10);
  house(B, bx, bz, rot, { w: 13, d: 11, H: 4.8, style: 'flat', wall: '#3a1d6e', roof: '#1b1030', trim: '#ff3dd0', floor: '#4a2a78', sign: 'THE CHOICE', signBg: '#12081f', signFg: '#ff4fd8' });
  const fx = [0, 1, 0, -1][rot], fz = [1, 0, -1, 0][rot];
  const half = rot % 2 ? 6.5 : 5.5;
  const colors = ['#ff3dd0', '#2ee6ff', '#ffd23f', '#7cff6b', '#8d5bff'];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
    const off = (i - 2) * 1.25, out = half + 1 + j * 1.25;
    const x = bx + fx * out + fz * off, z = bz + fz * out - fx * off, y = B.ground(x, z);
    B.batch(x, z).box(x - 0.58, y - 0.2, z - 0.58, x + 0.58, y + 0.05, z + 0.58, colors[(i + j * 2) % colors.length]);
  }
  // caixas de som na entrada
  for (const s of [-4.4, 4.4]) {
    const x = bx + fx * (half + 0.8) + fz * s, z = bz + fz * (half + 0.8) - fx * s, y = B.ground(x, z), bt = B.batch(x, z);
    bt.box(x - 0.5, y, z - 0.5, x + 0.5, y + 1.9, z + 0.5, '#17131f');
    for (const h of [0.55, 1.35]) bt.box(x - 0.32 + fx * 0.22, y + h - 0.28, z - 0.32 + fz * 0.22, x + 0.32 + fx * 0.22, y + h + 0.28, z + 0.32 + fz * 0.22, '#ff3dd0');
    B.col.add(x - 0.5, y, z - 0.5, x + 0.5, y + 1.9, z + 0.5);
  }
  B.animated.push({ type: 'disco', x: bx + fx * (half + 2.2), y: B.ground(bx + fx * (half + 2.2), bz + fz * (half + 2.2)), z: bz + fz * (half + 2.2) });
  B.sapazanaClub = { x: bx, z: bz };

  // casas apertadas dos dois lados da rua
  const spots = [[-32, 11], [-32, -12], [-19, 13], [-20, -13], [-6, 14], [-7, -15], [8, 20], [7, -21], [-17, 27], [-18, -27], [24, 13], [23, -14], [32, 1]];
  spots.forEach(([d, s], i) => {
    const [x, z] = at(d, s), [tx, tz] = at(d, 0);
    house(B, x, z, facing(x, z, tx, tz), { w: 6.4 + B.R() * 0.8, d: 5.6 + B.R() * 0.5, H: 3, style: 'flat', wall: walls[i % walls.length], roof: roofs[i % roofs.length], trim: '#e9dcc3' });
  });
  for (const [d, s] of [[-27, 6.5], [-14, -7], [-1, 8], [-26, -6.8], [1, -8.5]]) pot(B, ...at(d, s));

  // placa de entrada atravessando a rua
  const [ex, ez] = at(-43, 0), ey = B.ground(ex, ez);
  for (const s of [-4.6, 4.6]) {
    const x = ex + nx * s, z = ez + nz * s;
    B.batch(x, z).cyl(x, ey - 0.5, z, 0.16, 0.14, 6.2, '#6d5036', 8);
    B.col.add(x - 0.16, ey, z - 0.16, x + 0.16, ey + 5.6, z + 0.16);
  }
  const face = Math.atan2(-ux, -uz);
  B.sign('SAPAZANA', ex - ux * 0.05, ey + 5, ez - uz * 0.05, face, 9, 1.6, '#f2e3c4', '#14536b');
  B.sign('SAPAZANA', ex + ux * 0.05, ey + 5, ez + uz * 0.05, face + Math.PI, 9, 1.6, '#f2e3c4', '#14536b');

  // postes com fios
  let prev = null;
  for (const d of [-36, -24, -12, 0]) {
    const [x, z] = at(d, -6), y = B.ground(x, z), bt = B.batch(x, z);
    bt.cyl(x, y - 0.3, z, 0.13, 0.09, 6.6, '#5c4634', 8);
    B.col.add(x - 0.13, y, z - 0.13, x + 0.13, y + 6, z + 0.13);
    if (prev) for (const s of [-0.35, 0.35]) bt.beam([prev[0] + nx * s, prev[1], prev[2] + nz * s], [x + nx * s, y + 6.1, z + nz * s], 0.03, '#2a2428');
    bt.beam([x - nx * 0.45, y + 6.1, z - nz * 0.45], [x + nx * 0.45, y + 6.1, z + nz * 0.45], 0.08, '#5c4634');
    prev = [x, y + 6.1, z];
  }

  for (const [d, s] of [[-40, 16], [-36, -24], [14, 33], [36, -16], [2, -36]]) baobab(B, ...at(d, s));
  for (const [d, s] of [[-28, 24], [-8, 26], [30, 18], [16, -32], [-30, -25], [42, 6]]) {
    const [x, z] = at(d, s);
    if (B.isFree(x, z, 1)) B.plant('palm', x, z, 1.1);
  }
  for (const [d, s] of [[-25, 0], [-3, -2], [20, 2]]) { const [x, z] = at(d, s); B.loot(x, B.ground(x, z), z); }
  for (const [d, s] of [[-12, 8], [18, -7], [15, 22]]) { const [x, z] = at(d, s); B.chest(x, B.ground(x, z), z, B.R() * 6); }
}

export function morro(B) {
  const { x: cx, z: cz } = POI.morro;
  const top = B.ground(cx, cz);
  house(B, cx, cz - 1, 0, { w: 10, d: 8, wall: '#ffd97d', roof: '#c4503c', sign: 'MIRANTE' });
  const ring = (rad, degs, opts) => degs.forEach((deg) => {
    const a = (deg * Math.PI) / 180, x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
    house(B, x, z, facing(cx, cz, x, z), { w: 7.8 + B.R(), d: 6.8 + B.R() * 0.6, ...opts });
  });
  ring(25, [25, 140, 212, 318], {});
  ring(43, [-152, -96, -38, 16, 148], {});
  // escadaria pelo lado sul
  for (let z = cz + 47; z > cz + 8; z -= 0.9) {
    const h = B.ground(cx - 0.5, z);
    B.batch(cx, z).box(cx - 2.2, h - 0.5, z - 0.45, cx + 1.2, h + 0.07, z + 0.3, '#d9cfc0');
  }
  bunting(B, cx - 12, top + 4.4, cz + 12, cx + 12, top + 4.4, cz + 12);
  for (const [dx, dz] of [[-12, 12], [12, 12]]) B.prop('lamp', cx + dx, B.ground(cx + dx, cz + dz), cz + dz, 0, 1, { collide: false });
  B.chest(cx + 8, B.ground(cx + 8, cz + 6), cz + 6, -0.5);
  B.chest(cx + 3, B.ground(cx + 3, cz + 12), cz + 12, 0.5);
  for (let i = 0; i < 16; i++) {
    const a = B.R() * Math.PI * 2, r = 30 + B.R() * 26, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (B.isFree(x, z, 1) && distToRoad(x, z) > 5) B.plant(C(B, ['tree4', 'bush1', 'bush2', 'palm']), x, z, 0.9);
  }
  billboard(B, 'MORRO COLORIDO', cx - 14, cz + 58, 0, '#b5179e', '#ffffff');
}

// ------------------------------------------------------------------ Floresta do Oliver
export function floresta(B) {
  const { x: cx, z: cz, r } = POI.floresta;
  house(B, cx + 14, cz - 14, 0, { w: 9, d: 7.5, wall: '#a56f44', roof: '#4f7a3a', trim: '#e8d2a8', floor: '#8a5c3a', base: '#6e5a48', sign: 'CABANA DO OLIVER', signBg: '#5b2a86', signFg: '#ff5d8f' });
  house(B, cx - 34, cz + 20, 1, { w: 8, d: 7, wall: '#b07a4c', roof: '#7a4bb0', trim: '#e8d2a8', floor: '#8a5c3a' });
  // fogueira
  const fx = cx - 6, fz = cz + 4, fy = B.ground(fx, fz);
  B.terrain.addPad(fx - 5, fz - 5, fx + 5, fz + 5, fy, 4);
  B.reserve(fx - 8, fz - 8, fx + 8, fz + 8);
  B.terrain.paintOps.push((g) => { g.fillStyle = '#b38a5c'; g.beginPath(); g.arc(fx, fz, 6.5, 0, 7); g.fill(); g.fillStyle = '#4b3a2c'; g.beginPath(); g.arc(fx, fz, 1.3, 0, 7); g.fill(); });
  const bt = B.batch(fx, fz);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; B.prop('rock1', fx + Math.cos(a) * 1.15, fy - 0.1, fz + Math.sin(a) * 1.15, a, 0.45, { collide: false }); }
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; bt.beam([fx - Math.cos(a) * 0.8, fy + 0.12, fz - Math.sin(a) * 0.8], [fx + Math.cos(a) * 0.8, fy + 0.32, fz + Math.sin(a) * 0.8], 0.22, '#6b4428'); }
  for (const [dx, dz, ax] of [[0, -3.4, 0], [0, 3.4, 0], [-3.4, 0, 1]]) {
    bt.beam([fx + dx - (ax ? 0 : 1.3), fy + 0.28, fz + dz - (ax ? 1.3 : 0)], [fx + dx + (ax ? 0 : 1.3), fy + 0.28, fz + dz + (ax ? 1.3 : 0)], 0.56, '#8a5a36');
    B.col.add(fx + dx - (ax ? 0.3 : 1.3), fy, fz + dz - (ax ? 1.3 : 0.3), fx + dx + (ax ? 0.3 : 1.3), fy + 0.56, fz + dz + (ax ? 1.3 : 0.3));
  }
  B.animated.push({ type: 'fire', x: fx, y: fy + 0.25, z: fz });
  B.chest(fx + 4.5, fy, fz + 2, -Math.PI / 2);
  B.loot(fx - 2, fy, fz - 2);
  // cogumelos gigantes
  for (let i = 0; i < 14; i++) {
    const x = cx + (B.R() - 0.5) * r * 1.5, z = cz + (B.R() - 0.5) * r * 1.5;
    if (!B.isFree(x, z, 1) || distToRoad(x, z) < 6) continue;
    const y = B.ground(x, z), s = 0.5 + B.R() * 1.1, m = B.batch(x, z), cap = C(B, ['#b15cff', '#ff4d8d', '#8a4fe0']);
    m.cyl(x, y, z, 0.22 * s, 0.17 * s, 0.8 * s, '#f3e9d8', 8);
    m.cyl(x, y + 0.75 * s, z, 0.85 * s, 0.62 * s, 0.22 * s, cap, 12, false, true);
    m.cyl(x, y + 0.97 * s, z, 0.62 * s, 0, 0.38 * s, cap, 12, false);
    for (let k = 0; k < 4; k++) m.box(x + Math.cos(k * 1.7) * 0.4 * s - 0.07 * s, y + 1.07 * s, z + Math.sin(k * 1.7) * 0.4 * s - 0.07 * s, x + Math.cos(k * 1.7) * 0.4 * s + 0.07 * s, y + 1.17 * s, z + Math.sin(k * 1.7) * 0.4 * s + 0.07 * s, '#fff6ea');
    B.col.add(x - 0.2 * s, y, z - 0.2 * s, x + 0.2 * s, y + s, z + 0.2 * s);
  }
  for (let i = 0; i < 16; i++) {
    const x = cx + (B.R() - 0.5) * r * 1.7, z = cz + (B.R() - 0.5) * r * 1.7;
    if (B.isFree(x, z, 2) && distToRoad(x, z) > 6) B.plant(C(B, ['rock1', 'rock2', 'rock3']), x, z, 1 + B.R() * 1.6);
  }
  for (let i = 0; i < 9; i++) {
    const x = cx + (B.R() - 0.5) * r * 1.4, z = cz + (B.R() - 0.5) * r * 1.4;
    if (B.isFree(x, z, 1)) B.loot(x, B.ground(x, z), z);
  }
  billboard(B, 'FLORESTA DO OLIVER', cx + 40, cz - 36, 0.9, '#5b2a86', '#ff6fa5');
}

// ------------------------------------------------------------------ Praia do Yuri
export function praia(B) {
  const { x: cx, z: cz } = POI.praia;
  B.reserve(cx - 46, cz - 2, cx + 46, cz + 40);
  B.terrain.paintOps.push((g) => {
    for (const [rx, rz, col] of [[66, 30, 'rgba(236,214,148,.55)'], [60, 26, '#f0dc9e']]) {
      g.fillStyle = col; g.beginPath(); g.ellipse(cx, cz + 16, rx, rz, 0, 0, 7); g.fill();
    }
    for (let i = 0; i < 900; i++) {
      const a = B.R() * Math.PI * 2, d = Math.sqrt(B.R());
      g.fillStyle = B.R() < 0.5 ? 'rgba(180,140,70,.28)' : 'rgba(255,248,215,.5)';
      g.fillRect(cx + Math.cos(a) * d * 58, cz + 16 + Math.sin(a) * d * 24, 0.35, 0.35);
    }
  });
  house(B, cx - 30, cz - 8, 0, { w: 9, d: 7.5, wall: '#8ecae6', roof: '#f4f1ea', trim: '#ffffff' });
  house(B, cx + 28, cz - 12, 0, { w: 9, d: 7.5, wall: '#ffb3c6', roof: '#3f6fb5' });
  // quiosque
  const kx = cx + 2, kz = cz - 10, ky = B.ground(kx, kz);
  B.terrain.addPad(kx - 5, kz - 4, kx + 5, kz + 4, ky);
  B.reserve(kx - 7, kz - 6, kx + 7, kz + 6);
  const F = B.frame(kx, ky, kz, 0);
  F.box(-4.4, -0.5, -3.2, 4.4, 0.1, 3.2, '#c99a66', { collide: true });
  for (const [a, b] of [[-3.8, -2.6], [3.8, -2.6], [-3.8, 2.6], [3.8, 2.6]]) F.box(a - 0.14, 0.1, b - 0.14, a + 0.14, 3, b + 0.14, '#8a5a36', { collide: true });
  F.box(-3, 0.1, 1.1, 3, 1.1, 1.7, '#2b6fd6', { collide: true });
  F.box(-3.15, 1.1, 1.0, 3.15, 1.22, 1.85, '#f4e3c0');
  F.box(-3, 0.45, 1.71, 3, 0.75, 1.73, '#ffffff');
  for (let i = 0; i < 4; i++) { F.cyl(-2.4 + i * 1.5, 1.22, 1.35, 0.12, 0.15, 0.32, ['#ff5d7a', '#ffd23f', '#59d98e', '#ff8c42'][i], 8); }
  const hip = [[-4.8, 3, 3.6], [4.8, 3, 3.6], [4.8, 3, -3.6], [-4.8, 3, -3.6]], rid = [[-1.8, 4.6, 0], [1.8, 4.6, 0]];
  F.poly([hip[0], hip[1], rid[1], rid[0]], '#d9a94e', '#9a7636');
  F.poly([hip[2], hip[3], rid[0], rid[1]], '#d9a94e', '#9a7636');
  F.poly([hip[1], hip[2], rid[1]], '#c99a45', '#9a7636');
  F.poly([hip[3], hip[0], rid[0]], '#c99a45', '#9a7636');
  F.sign('QUIOSQUE DO YURI', 0, 2.75, 3.3, 0, 5, 0.8, '#1d3fbf', '#ffffff');
  F.loot(-1.5, 0.15, -1); F.loot(1.8, 0.15, -1);
  F.chest(0, 0.1, -2.2, 0);
  // salva-vidas
  const lx = cx - 14, lz = cz + 14, ly = B.ground(lx, lz), L = B.frame(lx, ly, lz, 0);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) L.box(a - 0.09, -0.4, b - 0.09, a + 0.09, 2.6, b + 0.09, '#f4f1ea', { collide: true });
  L.box(-1.4, 2.5, -1.4, 1.4, 2.7, 1.4, '#c99a66', { collide: true });
  L.box(-1.2, 2.7, -1.2, 1.2, 4.2, -1.0, '#e63946', { collide: true });
  L.box(-1.5, 4.2, -1.5, 1.5, 4.4, 1.5, '#ffffff');
  L.box(-1.2, 2.7, -1.0, -1.05, 3.4, 1.0, '#e63946');
  L.box(1.05, 2.7, -1.0, 1.2, 3.4, 1.0, '#e63946');
  const cols = [['#ff5d7a', '#ffffff'], ['#3b5bff', '#ffd23f'], ['#2ec4b6', '#ffffff'], ['#ff8c42', '#ffffff']];
  for (const [dx, dz] of [[-36, 12], [-24, 18], [-6, 12], [8, 20], [18, 8], [34, 12], [44, 2], [-44, 0], [22, 24]]) {
    const c = C(B, cols);
    if (B.ground(cx + dx, cz + dz) > 0.5) umbrella(B, cx + dx, cz + dz, c[0], c[1]);
  }
  // rede de vôlei
  const vx = cx - 6, vz = cz + 3;
  for (const k of [-4.5, 4.5]) B.batch(vx, vz).cyl(vx + k, B.ground(vx + k, vz), vz, 0.08, 0.08, 2.5, '#f4f1ea', 8);
  const vy = B.ground(vx, vz);
  for (let i = 0; i < 5; i++) B.batch(vx, vz).box(vx - 4.5, vy + 1.6 + i * 0.18, vz - 0.015, vx + 4.5, vy + 1.62 + i * 0.18, vz + 0.015, '#ffffff');
  for (let i = -18; i <= 18; i++) B.batch(vx, vz).box(vx + i * 0.25 - 0.01, vy + 1.6, vz - 0.012, vx + i * 0.25 + 0.01, vy + 2.34, vz + 0.012, '#e8e8e8');
  for (const [dx, dz] of [[-48, -14], [-38, -24], [-12, -26], [14, -24], [40, -24], [52, -10], [-54, 2], [52, 12]]) if (B.ground(cx + dx, cz + dz) > 0.8 && distToRoad(cx + dx, cz + dz) > 5) B.plant('palm', cx + dx, cz + dz, 0.9 + B.R() * 0.35);
  B.loot(cx - 20, B.ground(cx - 20, cz + 4), cz + 4);
  B.loot(cx + 24, B.ground(cx + 24, cz + 6), cz + 6);
  B.chest(lx + 3, B.ground(lx + 3, lz), lz, 0);
}

// ------------------------------------------------------------------ Arena do Enaldinho
export function arena(B) {
  const { x: cx, z: cz } = POI.arena;
  const y = 4.2, W = 23, D = 14;
  B.terrain.addPad(cx - 30, cz - 24, cx + 30, cz + 24, y, 7);
  B.reserve(cx - 33, cz - 27, cx + 33, cz + 27);
  B.terrain.paintOps.push((g) => {
    g.fillStyle = '#c9b48d'; g.fillRect(cx - 29, cz - 23, 58, 46);
    for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? '#4fae44' : '#5fc04f'; g.fillRect(cx - W + (i * W * 2) / 10, cz - D, (W * 2) / 10 + 0.05, D * 2); }
    g.strokeStyle = '#ffffff'; g.lineWidth = 0.28;
    g.strokeRect(cx - W + 0.6, cz - D + 0.6, W * 2 - 1.2, D * 2 - 1.2);
    g.beginPath(); g.moveTo(cx, cz - D + 0.6); g.lineTo(cx, cz + D - 0.6); g.stroke();
    g.beginPath(); g.arc(cx, cz, 5, 0, 7); g.stroke();
    g.strokeRect(cx - W + 0.6, cz - 7, 6, 14); g.strokeRect(cx + W - 6.6, cz - 7, 6, 14);
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, cz, 0.45, 0, 7); g.fill();
    g.fillStyle = 'rgba(230,30,40,.9)'; g.font = '900 3.2px Arial'; g.textAlign = 'center'; g.fillText('1628', cx - 11, cz + 1.1); g.fillText('1628', cx + 11, cz + 1.1);
  });
  const F = B.frame(cx, y, cz, 0);
  for (const s of [-1, 1]) {
    const gx = s * (W - 0.7);
    for (const z of [-3.6, 3.6]) F.box(gx - 0.09, 0, z - 0.09, gx + 0.09, 2.5, z + 0.09, '#ffffff', { collide: true });
    F.box(gx - 0.09, 2.42, -3.6, gx + 0.09, 2.6, 3.6, '#ffffff');
    for (let z = -3.6; z <= 3.6; z += 0.6) F.beam([gx, 2.5, z], [gx + s * 1.6, 0.05, z], 0.025, '#e9eef2');
    for (let k = 0; k <= 1; k += 0.25) F.beam([gx + s * 1.6 * k, 2.5 - 2.45 * k, -3.6], [gx + s * 1.6 * k, 2.5 - 2.45 * k, 3.6], 0.025, '#e9eef2');
  }
  // arquibancadas
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const z0 = s * (D + 1.6 + i * 0.95), z1 = s * (D + 2.55 + i * 0.95);
      F.box(-18, -0.4, Math.min(z0, z1), 18, 0.44 * (i + 1), Math.max(z0, z1), i % 2 ? '#d7d3cc' : '#c6c1b8', { collide: true });
      for (let x = -17; x <= 17; x += 1.7) F.box(x - 0.45, 0.44 * (i + 1), Math.min(z0, z1) + 0.2, x + 0.45, 0.44 * (i + 1) + 0.07, Math.min(z0, z1) + 0.65, (i + Math.round(x)) % 3 === 0 ? '#ffffff' : '#e02a33');
    }
  }
  for (let x = -18; x <= 18; x += 9) F.box(x - 0.14, 2.2, D + 6.3, x + 0.14, 6, D + 6.6, '#b0b5bd', { collide: true });
  F.box(-19, 6, D + 2.4, 19, 6.25, D + 7.2, '#e02a33');
  F.box(-19, 6.25, D + 2.4, 19, 6.3, D + 7.2, '#ffffff');
  for (const [px, pz] of [[-26, -20], [26, -20], [-26, 20], [26, 20]]) {
    F.cyl(px, 0, pz, 0.28, 0.18, 12, '#9aa1ab', 8, true);
    F.box(px - 1.1, 12, pz - 0.2, px + 1.1, 13, pz + 0.2, '#3c404a');
    B.postes.push({ x: cx + px * 0.52, y, z: cz + pz * 0.42, h: y + 12.5, r: 17 }); // refletor do campo
    for (let k = -0.75; k <= 0.8; k += 0.5) F.box(px + k - 0.18, 12.2, pz + (pz < 0 ? 0.2 : -0.24), px + k + 0.18, 12.8, pz + (pz < 0 ? 0.24 : -0.2), '#fff7cc');
  }
  // placar
  for (const k of [-3.5, 3.5]) F.box(k - 0.16, 0, -D - 8.2, k + 0.16, 5, -D - 7.9, '#4a4e57', { collide: true });
  F.sign('ARENA DO ENALDINHO', 0, 6.1, -D - 7.85, 0, 10, 1.7, '#c4121f', '#ffffff');
  F.sign('1628  x  1628', 0, 4.6, -D - 7.85, 0, 6, 1.1, '#111318', '#ffd93d');
  for (const [dx, dz, n] of [[-9, -6, 'crate'], [-9, -4.8, 'crate'], [8, 7, 'crate'], [10, -8, 'barrier'], [-12, 7, 'barrier'], [2, 9, 'cone'], [-3, -9, 'cone'], [15, 2, 'barrel']]) F.model(n, dx, 0, dz, B.R() < 0.5 ? 0 : Math.PI / 2);
  house(B, cx + 37, cz - 4, 3, { y, w: 9, d: 7, style: 'flat', wall: '#f4f1ea', roof: '#e02a33', sign: 'VESTIÁRIO 1628', signBg: '#c4121f', signFg: '#ffffff' });
  F.chest(0, 0, 0, 0);
  F.chest(-16, 0, D + 0.7, 0);
  for (const [dx, dz] of [[-6, 3], [6, -3], [18, 9], [-18, -9], [0, -11]]) F.loot(dx, 0, dz);
}

// ------------------------------------------------------------------ Quartel do Break
export function quartel(B) {
  const { x: cx, z: cz } = POI.quartel;
  const y = 4.5;
  B.terrain.addPad(cx - 30, cz - 27, cx + 30, cz + 27, y, 7);
  B.reserve(cx - 33, cz - 30, cx + 33, cz + 30);
  B.terrain.paintOps.push((g) => {
    g.fillStyle = '#bda878'; g.fillRect(cx - 29, cz - 26, 58, 52);
    g.fillStyle = 'rgba(90,70,40,.16)';
    for (let i = 0; i < 180; i++) { g.beginPath(); g.arc(cx + (B.R() - 0.5) * 56, cz + (B.R() - 0.5) * 50, 0.3 + B.R() * 0.9, 0, 7); g.fill(); }
    g.strokeStyle = '#e8d44d'; g.lineWidth = 0.3; g.beginPath(); g.arc(cx + 2, cz + 4, 5.5, 0, 7); g.stroke();
    g.fillStyle = '#e8d44d'; g.font = '900 6px Arial'; g.textAlign = 'center'; g.fillText('H', cx + 2, cz + 6.2);
  });
  const fence = (x, z, ry) => B.prop('metalFence', x, y, z, ry);
  for (let x = -27; x <= 27; x += 2.9) {
    if (Math.abs(x) > 4) fence(cx + x, cz + 26.5, 0);
    if (x < 9 || x > 22) fence(cx + x, cz - 26.5, 0);
  }
  for (let z = -25; z <= 25; z += 2.9) {
    if (Math.abs(z) > 5) fence(cx + 28.7, cz + z, Math.PI / 2);
    fence(cx - 28.7, cz + z, Math.PI / 2);
  }
  watchTower(B, cx - 24, cz - 22, '#5d6b3f');
  watchTower(B, cx + 24, cz + 21, '#5d6b3f');
  house(B, cx - 12, cz - 14, 0, { y, w: 13, d: 9, H: 3.6, style: 'flat', wall: '#8a9566', roof: '#4f5a37', trim: '#d8d4b8', sign: 'QUARTEL DO BREAK', signBg: '#1f2418', signFg: '#e8d44d' });
  tent(B, cx - 18, cz + 12, 1, '#6f7d48');
  tent(B, cx - 10, cz + 18, 1, '#7a8852');
  containerStack(B, cx + 4, cz - 20, 0, 2, ['#5d6b3f', '#7c6f4a', '#4a5563']);
  containerStack(B, cx + 21, cz - 3, Math.PI / 2, 1, ['#5d6b3f', '#8a5a36']);
  B.prop('container', cx + 2, y, cz - 10, 0, 1);
  for (const [dx, dz, r] of [[8, 14, 0], [-2, 12, Math.PI / 2], [13, 3, 0.2], [-4, -2, 0], [30.5, -8, Math.PI / 2], [30.5, 8, Math.PI / 2], [10, 29, 0], [-10, 29, 0]]) B.prop('sacks', cx + dx, y, cz + dz, r);
  for (const [dx, dz] of [[10, -4], [11.2, -4], [10.6, -2.8], [-21, -2], [-21, -0.8], [4, 22]]) B.prop('crate', cx + dx, y, cz + dz, B.R() * 0.3);
  B.prop('crate', cx + 10.6, y + 1.11, cz - 3.8, 0.2);
  for (const [dx, dz] of [[-24, 4], [-23, 5.4], [22, 10], [6, -9]]) B.prop('barrel', cx + dx, y, cz + dz, B.R() * 6);
  B.prop('brokenCar', cx + 17, y, cz + 9, -0.8);
  lampPost(B, cx - 26, cz + 24, Math.PI / 2);
  lampPost(B, cx + 26, cz - 24, -Math.PI / 2);
  B.chest(cx - 24, y, cz - 8, Math.PI / 2);
  B.chest(cx + 22, y, cz - 22, 0);
  for (const [dx, dz] of [[2, -8], [-6, 6], [14, 16], [22, 0], [-16, 22], [0, 20]]) B.loot(cx + dx, y, cz + dz);
  billboard(B, 'ÁREA RESTRITA', cx + 40, cz - 18, -Math.PI / 2 - 0.4, '#7a1f1f', '#ffffff');
}

// ------------------------------------------------------------------ Porto
export function porto(B) {
  const { x: cx, z: cz } = POI.porto;
  const y = 2.0;
  B.terrain.addPad(cx - 26, cz - 30, cx + 20, cz + 30, y, 8);
  B.reserve(cx - 30, cz - 33, cx + 34, cz + 33);
  B.terrain.paintOps.push((g) => {
    g.fillStyle = '#aaa9a6'; g.fillRect(cx - 25, cz - 29, 45, 58);
    g.strokeStyle = '#e9c23a'; g.lineWidth = 0.35; g.strokeRect(cx - 23, cz - 27, 41, 54);
    g.strokeStyle = 'rgba(0,0,0,.1)'; g.lineWidth = 0.15;
    for (let x = cx - 25; x < cx + 20; x += 4) { g.beginPath(); g.moveTo(x, cz - 29); g.lineTo(x, cz + 29); g.stroke(); }
  });
  const paints = ['#c0392b', '#1f6fb2', '#2e8b57', '#d98324', '#7d3c98', '#e1b12c'];
  for (const [dx, dz, r, n] of [[-12, -20, 0, 2], [-12, -16.8, 0, 1], [-3, -20, 0, 3], [8, -18, Math.PI / 2, 1], [-14, 16, 0, 1], [-3, 18, 0, 2], [-3, 21.2, 0, 1], [10, 16, Math.PI / 2, 2], [-6, 3, 0, 1], [6, -6, Math.PI / 2, 2]]) containerStack(B, cx + dx, cz + dz, r, n, paints);
  B.prop('container', cx - 18, y, cz - 6, 0.1, 1, { tint: { color: '#1f6fb2', shade: true } });
  // guindaste
  const F = B.frame(cx + 14, y, cz + 2, 0);
  for (const [a, b] of [[-2, -3], [2, -3], [-2, 3], [2, 3]]) F.box(a - 0.25, 0, b - 0.25, a + 0.25, 11, b + 0.25, '#f2b705', { collide: true });
  for (const b of [-3, 3]) { F.beam([-2, 1, b], [2, 6, b], 0.18, '#d79f04'); F.beam([2, 6, b], [-2, 11, b], 0.18, '#d79f04'); }
  F.box(-2.4, 10.8, -3.4, 2.4, 11.4, 3.4, '#f2b705');
  F.box(-3, 11.4, -0.5, 19, 12, 0.5, '#f2b705');
  F.box(-6, 11.2, -0.8, -3, 12.6, 0.8, '#4a4e57');
  F.box(0, 12, -0.9, 2, 13.4, 0.9, '#2f6fbf');
  F.beam([1, 15, 0], [19, 12, 0], 0.1, '#333333');
  F.beam([1, 13.4, 0], [1, 15, 0], 0.3, '#f2b705');
  F.beam([15, 11.4, 0], [15, 6, 0], 0.05, '#222222');
  F.box(14.4, 5.4, -0.6, 15.6, 6, 0.6, '#c0392b');
  // píer
  const px = cx + 20;
  for (let i = 0; i < 24; i++) B.batch(px, cz).box(px + i * 1.5, 1.45, cz - 17, px + i * 1.5 + 1.38, 1.7, cz - 10, i % 2 ? '#a97b50' : '#b98a5d');
  for (let i = 0; i <= 24; i += 3) for (const k of [-16.8, -10.2]) B.batch(px, cz).cyl(px + i * 1.5, -2.5, cz + k, 0.22, 0.22, 4.6, '#6e5138', 8);
  B.col.add(px, 1.2, cz - 17, px + 36, 1.7, cz - 10);
  boat(B, cx + 42, cz - 4, 0.3, '#e63946');
  boat(B, cx + 50, cz - 24, 0, '#1d3557');
  house(B, cx - 20, cz + 6, 1, { y, w: 13, d: 10, H: 4.4, style: 'flat', wall: '#9aa7b4', roof: '#4a5563', sign: 'ARMAZÉM', layout: 2 });
  for (const [dx, dz] of [[-8, -8], [-7, -7], [2, 9], [13, 24], [14, -26], [-20, 25]]) B.prop(C(B, ['crate', 'barrel', 'pallet', 'crate']), cx + dx, y, cz + dz, B.R() * 3);
  B.chest(cx + 18, y, cz + 26, Math.PI);
  B.chest(px + 32, 1.7, cz - 13.5, -Math.PI / 2);
  for (const [dx, dz] of [[-8, 10], [4, -12], [-18, -22], [12, 8], [0, 28]]) B.loot(cx + dx, y, cz + dz);
  lampPost(B, cx - 22, cz - 28, 0);
  lampPost(B, cx + 16, cz + 29, Math.PI);
}

export function boat(B, x, z, ry, color) {
  const F = B.frame(x, 0, z, ry > 0.7 ? 1 : 0);
  const hull = (s) => [[-3.6, 1.1, s * 1.5], [2.4, 1.1, s * 1.5], [4.4, 1.1, 0]];
  F.poly([[-3.6, 1.1, 1.5], [-3.2, -0.3, 0.9], [2.2, -0.3, 0.9], [2.4, 1.1, 1.5]], color, '#5a3a2a');
  F.poly([[2.4, 1.1, -1.5], [2.2, -0.3, -0.9], [-3.2, -0.3, -0.9], [-3.6, 1.1, -1.5]], color, '#5a3a2a');
  F.poly([[2.4, 1.1, 1.5], [2.2, -0.3, 0.9], [4.4, 1.1, 0]], color);
  F.poly([[4.4, 1.1, 0], [2.2, -0.3, -0.9], [2.4, 1.1, -1.5]], color);
  F.poly([[2.2, -0.3, 0.9], [2.2, -0.3, -0.9], [4.4, 1.1, 0]], color);
  F.poly([[-3.6, 1.1, -1.5], [-3.2, -0.3, -0.9], [-3.2, -0.3, 0.9], [-3.6, 1.1, 1.5]], color);
  F.poly([hull(1)[0], hull(1)[1], hull(1)[2], hull(-1)[1], hull(-1)[0]], '#c9a27a');
  F.box(-2.6, 1.1, -0.9, -0.4, 2.2, 0.9, '#f4f1ea');
  F.box(-2.7, 2.2, -1, -0.3, 2.35, 1, color);
  F.box(1, 1.1, -0.06, 1.1, 3.6, 0.06, '#8a5a36');
  F.collider(-3.6, -0.5, -1.4, 2.6, 1.15, 1.4);
}

// ------------------------------------------------------------------ Fazenda
export function fazenda(B) {
  const { x: cx, z: cz } = POI.fazenda;
  const y = 6;
  house(B, cx - 20, cz - 10, 0, { y, w: 14, d: 11, H: 4.6, wall: '#c23b32', roof: '#4a3f46', trim: '#ffffff', floor: '#b9895c', sign: 'CELEIRO', signBg: '#7a1f1f', signFg: '#ffffff', layout: 2 });
  house(B, cx + 20, cz - 16, 0, { y, w: 10, d: 8, wall: '#fbf6ee', roof: '#c4503c' });
  const bt = B.batch(cx, cz - 14);
  bt.cyl(cx - 3, y, cz - 16, 2.6, 2.6, 8.5, '#d9dde2', 20);
  bt.cyl(cx - 3, y + 8.5, cz - 16, 2.75, 1.2, 1.5, '#b23a3a', 20, false);
  bt.cyl(cx - 3, y + 10, cz - 16, 1.2, 0.15, 0.7, '#b23a3a', 20);
  for (let k = 1.4; k < 8; k += 1.6) bt.cyl(cx - 3, y + k, cz - 16, 2.66, 2.66, 0.14, '#9aa1ab', 20, false);
  B.col.add(cx - 5.2, y, cz - 18.2, cx - 0.8, y + 10, cz - 13.8);
  B.reserve(cx - 7, cz - 20, cx + 1, cz - 12);
  // moinho
  const mx = cx + 34, mz = cz + 27, my = B.ground(mx, mz);
  B.batch(mx, mz).cyl(mx, my - 0.5, mz, 2.2, 1.3, 8.5, '#f2e8d5', 14);
  B.batch(mx, mz).cyl(mx, my + 8, mz, 1.7, 0.1, 2, '#c4503c', 14);
  B.batch(mx, mz).box(mx - 0.6, my, mz + 1.9, mx + 0.6, my + 2, mz + 2.22, '#7b4a2e');
  B.col.add(mx - 1.8, my - 1, mz - 1.8, mx + 1.8, my + 9, mz + 1.8);
  B.reserve(mx - 4, mz - 4, mx + 4, mz + 4);
  B.animated.push({ type: 'windmill', x: mx, y: my + 7.2, z: mz + 1.9 });
  // plantações
  const fields = [[cx - 34, cz + 8, 26, 22], [cx - 4, cz + 10, 26, 20]];
  for (const [fx, fz, fw, fd] of fields) {
    B.terrain.addPad(fx, fz, fx + fw, fz + fd, y, 5);
    B.reserve(fx - 1, fz - 1, fx + fw + 1, fz + fd + 1);
    B.terrain.paintOps.push((g) => {
      g.fillStyle = '#a5754a'; g.fillRect(fx, fz, fw, fd);
      g.fillStyle = '#8c5f3a'; for (let k = 1.2; k < fd; k += 2) g.fillRect(fx, fz + k, fw, 0.8);
    });
    const crop = fx < cx - 10 ? 'corn' : 'cabbage';
    for (let k = 2.6; k < fd - 1; k += 2) for (let u = 1.2; u < fw - 1; u += crop === 'corn' ? 1.3 : 1.8) B.plants.push({ type: crop, x: fx + u, y, z: fz + k, s: 0.85 + B.R() * 0.3, ry: B.R() * 6 });
    woodFence(B, fx - 1, fz - 1, fx + fw * 0.4, fz - 1);
    woodFence(B, fx + fw * 0.62, fz - 1, fx + fw + 1, fz - 1);
    woodFence(B, fx - 1, fz + fd + 1, fx + fw + 1, fz + fd + 1);
    woodFence(B, fx - 1, fz - 1, fx - 1, fz + fd + 1);
    woodFence(B, fx + fw + 1, fz - 1, fx + fw + 1, fz + fd * 0.4);
  }
  // fardos de feno e trator
  for (const [dx, dz] of [[-8, -2], [-6.4, -2.2], [-7.2, -0.6], [8, -4], [30, -2], [31.5, -1], [-34, -18]]) {
    const h = B.ground(cx + dx, cz + dz);
    B.batch(cx + dx, cz + dz).cyl(cx + dx, h, cz + dz, 0.75, 0.75, 1.15, '#e3b94f', 14);
    B.col.add(cx + dx - 0.7, h, cz + dz - 0.7, cx + dx + 0.7, h + 1.15, cz + dz + 0.7);
  }
  tractor(B, cx + 8, cz - 8);
  B.prop('waterTower', cx + 40, B.ground(cx + 40, cz - 24), cz - 24, 0, 1, { shrink: 0.45 });
  B.reserve(cx + 36, cz - 28, cx + 44, cz - 20);
  B.chest(cx - 3, y, cz - 12.6, 0);
  B.chest(cx + 34, B.ground(cx + 34, cz + 14), cz + 14, 0);
  for (const [dx, dz] of [[-2, -2], [14, -6], [-32, 2], [6, 34], [-22, 34]]) B.loot(cx + dx, B.ground(cx + dx, cz + dz), cz + dz);
  billboard(B, 'COXINHA DA ROÇA', cx + 14, cz + 38, 0.2, '#e8871e', '#ffffff');
}

function tractor(B, x, z) {
  const y = B.ground(x, z), F = B.frame(x, y, z, 0);
  F.box(-1.6, 0.7, -0.7, 1.4, 1.35, 0.7, '#2f9e44', { collide: true });
  F.box(0.4, 1.35, -0.55, 1.5, 1.85, 0.55, '#2f9e44');
  F.box(-1.6, 1.35, -0.75, -0.3, 2.6, -0.65, '#2b2f36');
  F.box(-1.6, 1.35, 0.65, -0.3, 2.6, 0.75, '#2b2f36');
  F.box(-1.75, 2.6, -0.85, -0.15, 2.75, 0.85, '#2f9e44');
  F.box(1.05, 1.85, -0.1, 1.25, 2.5, 0.1, '#444444');
  for (const [wx, r] of [[-1.15, 0.85], [1.05, 0.55]]) for (const s of [-1, 1]) {
    const p = F.w(wx, r, s * 0.82);
    const bt = B.batch(x, z);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, b = ((i + 1) / 14) * Math.PI * 2;
      const rim = (ang, rr, off) => [p[0] + Math.cos(ang) * rr, p[1] + Math.sin(ang) * rr, p[2] + off];
      const tread = [rim(a, r, s * 0.2), rim(b, r, s * 0.2), rim(b, r, -s * 0.2), rim(a, r, -s * 0.2)];
      bt.poly(tread, '#222226'); bt.poly(tread.slice().reverse(), '#222226');
      const face = [[p[0], p[1], p[2] + s * 0.2], rim(a, r, s * 0.2), rim(b, r, s * 0.2)];
      bt.poly(face, '#2c2c31'); bt.poly(face.slice().reverse(), '#2c2c31');
      const hub = [[p[0], p[1], p[2] + s * 0.23], rim(a, r * 0.45, s * 0.23), rim(b, r * 0.45, s * 0.23)];
      bt.poly(hub, '#ffd23f'); bt.poly(hub.slice().reverse(), '#ffd23f');
    }
  }
}

// ------------------------------------------------------------------ Morro da Torre
export function torre(B) {
  const { x: cx, z: cz } = POI.torre;
  const y = Math.round(B.ground(cx, cz) * 2) / 2 - 1;
  B.terrain.addPad(cx - 10, cz - 10, cx + 10, cz + 10, y, 9);
  B.reserve(cx - 12, cz - 12, cx + 12, cz + 12);
  const bt = B.batch(cx, cz), H = 24;
  const leg = (sx, sz, t) => { const k = 3.2 * (1 - t) + 0.6 * t; return [cx + sx * k, y + H * t, cz + sz * k]; };
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < 8; i++) {
    const col = i % 2 ? '#f4f1ea' : '#e63946', t0 = i / 8, t1 = (i + 1) / 8;
    for (let c = 0; c < 4; c++) {
      const [ax, az] = corners[c], [bx, bz] = corners[(c + 1) % 4];
      bt.beam(leg(ax, az, t0), leg(ax, az, t1), 0.26, col);
      bt.beam(leg(ax, az, t1), leg(bx, bz, t1), 0.12, col);
      bt.beam(leg(ax, az, t0), leg(bx, bz, t1), 0.09, col);
    }
  }
  for (const [ax, az] of corners) B.col.add(cx + ax * 3.2 - 0.3, y, cz + az * 3.2 - 0.3, cx + ax * 3.2 + 0.3, y + 4, cz + az * 3.2 + 0.3);
  bt.beam([cx, y + H, cz], [cx, y + H + 4, cz], 0.14, '#c9ccd2');
  for (const [dx, dy] of [[0.9, H * 0.82], [-0.9, H * 0.9]]) { bt.cyl(cx + dx, y + dy, cz, 0.55, 0.55, 0.25, '#f4f1ea', 12, true, true); }
  B.animated.push({ type: 'beacon', x: cx, y: y + H + 4.1, z: cz });
  house(B, cx + 8.5, cz + 6, 3, { y, w: 7, d: 6, style: 'flat', wall: '#cfd6dd', roof: '#e63946', layout: 2 });
  B.chest(cx, y, cz, 0);
  B.chest(cx - 6, y, cz - 6, 0.8);
  B.loot(cx - 6, y, cz + 4);
  B.loot(cx + 5, y, cz - 6);
  billboard(B, 'RESENHA FM 16.28', cx + 24, cz + 14, 0.7, '#e63946', '#ffffff');
}

// ------------------------------------------------------------------ espalhados
export function extras(B) {
  const lone = [[-72, -28, 0], [62, -30, 3], [62, 142, 2], [-48, 140, 1], [-196, 82, 1], [196, -92, 3], [-52, -158, 0], [78, -198, 0], [-96, 58, 0], [44, 182, 1], [192, 128, 3], [-168, -108, 1], [30, -92, 3], [96, 6, 1]];
  for (const [x, z, r] of lone) {
    if (distToRoad(x, z) < 9.5 || !B.isFree(x, z, 5) || B.ground(x, z) < 1.3) continue;
    house(B, x, z, r, { w: 8.5 + B.R() * 2, d: 7 + B.R() });
    B.prop(C(B, ['crate', 'barrel', 'boxes', 'tires']), x + 7.5, B.ground(x + 7.5, z + 1), z + 1, B.R() * 6);
  }
  // carros abandonados e barreiras na beira das estradas
  for (const road of ROADS) {
    for (let s = 0; s + 1 < road.length; s++) {
      const [ax, az] = road[s], [bx, bz] = road[s + 1], len = Math.hypot(bx - ax, bz - az);
      for (let d = 30; d < len - 10; d += 46) {
        const t = d / len, ux = (bx - ax) / len, uz = (bz - az) / len, side = B.R() < 0.5 ? -1 : 1;
        const x = lerp(ax, bx, t) - uz * 5.2 * side, z = lerp(az, bz, t) + ux * 5.2 * side;
        if (!B.isFree(x, z, 2) || B.ground(x, z) < 1) continue;
        const kind = B.R();
        const yaw = Math.atan2(ux, uz);
        if (kind < 0.35) B.prop(C(B, ['brokenCar', 'carSedan', 'carWagon', 'carHatch']), x, B.ground(x, z) - 0.05, z, yaw + (B.R() - 0.5));
        else if (kind < 0.55) B.prop(C(B, ['crate', 'boxes', 'barrel']), x, B.ground(x, z), z, B.R() * 6);
        else if (kind < 0.65) B.prop('barrier', x, B.ground(x, z), z, yaw + Math.PI / 2);
        else if (kind < 0.8) lampPost(B, x, z, yaw - (Math.PI / 2) * side);
        if (B.R() < 0.3) B.loot(x + ux * 2.5, B.ground(x + ux * 2.5, z + uz * 2.5), z + uz * 2.5);
      }
    }
  }
  for (const [t, x, z, ry, bg, fg] of [
    ['RESENHA ROYALE', -70, 34, 0.1, '#3b2f8f', '#ffd93d'],
    ['BEBA GUARANÁ RESENHA', 56, 58, -0.6, '#0b7a3b', '#ffffff'],
    ['QUEM É O REI DA RESENHA?', -40, 74, 2.4, '#c4121f', '#ffffff'],
    ['RESENHA ROYALE', 164, -30, -1.5, '#3b2f8f', '#ffd93d'],
  ]) if (B.isFree(x, z, 2) && distToRoad(x, z) > 5.5) billboard(B, t, x, z, ry, bg, fg);
}
