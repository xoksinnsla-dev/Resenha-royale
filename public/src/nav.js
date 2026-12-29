// Malha de navegação em grade (1 m) com A* para os bots.
import { HALF } from './layout.js';

export const NN = HALF * 2;

export class NavGrid {
  constructor(terrain, colliders) {
    this.terrain = terrain;
    this.blocked = new Uint8Array(NN * NN);
    this.cost = new Uint8Array(NN * NN);
    const h = new Float32Array(NN * NN);
    for (let j = 0; j < NN; j++) {
      for (let i = 0; i < NN; i++) {
        const k = j * NN + i;
        h[k] = terrain.heightAt(-HALF + i + 0.5, -HALF + j + 0.5);
        if (h[k] < 0.35) this.blocked[k] = 1;
      }
    }
    const R = 0.34;
    for (const b of colliders.boxes) {
      const i0 = Math.max(0, Math.ceil(b.x0 - R + HALF - 0.5)), i1 = Math.min(NN - 1, Math.floor(b.x1 + R + HALF - 0.5));
      const j0 = Math.max(0, Math.ceil(b.z0 - R + HALF - 0.5)), j1 = Math.min(NN - 1, Math.floor(b.z1 + R + HALF - 0.5));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = j * NN + i;
        if (b.y1 > h[k] + 0.55 && b.y0 < h[k] + 1.6) this.blocked[k] = 1;
      }
    }
    // evita andar raspando nas paredes
    for (let j = 1; j < NN - 1; j++) for (let i = 1; i < NN - 1; i++) {
      const k = j * NN + i;
      if (!this.blocked[k] && (this.blocked[k - 1] || this.blocked[k + 1] || this.blocked[k - NN] || this.blocked[k + NN])) this.cost[k] = 2;
    }
    this.g = new Float32Array(NN * NN);
    this.from = new Int32Array(NN * NN);
    this.seen = new Uint32Array(NN * NN);
    this.closed = new Uint32Array(NN * NN);
    this.gen = 0;
    this.heapN = new Int32Array(1 << 17);
    this.heapF = new Float32Array(1 << 17);
  }
  // fecha um círculo para os bots (dentro da fonte)
  fecha(x, z, r) { for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.hypot(i, j) <= r) this.blocked[this.cell(x + i, z + j)] = 1; }
  cell(x, z) {
    const i = Math.max(0, Math.min(NN - 1, Math.floor(x + HALF))), j = Math.max(0, Math.min(NN - 1, Math.floor(z + HALF)));
    return j * NN + i;
  }
  walkable(x, z) { return !this.blocked[this.cell(x, z)]; }

  nearestFree(x, z, max = 8) {
    if (this.walkable(x, z)) return [x, z];
    for (let r = 1; r <= max; r++) {
      for (let k = 0; k < 8 * r; k++) {
        const a = (k / (8 * r)) * Math.PI * 2, nx = x + Math.cos(a) * r, nz = z + Math.sin(a) * r;
        if (this.walkable(nx, nz)) return [nx, nz];
      }
    }
    return null;
  }

  // linha reta livre (com folga lateral)
  clear(ax, az, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az);
    if (d < 0.01) return true;
    const n = Math.ceil(d / 0.45), ux = (bx - ax) / d, uz = (bz - az) / d, ox = -uz * 0.25, oz = ux * 0.25;
    for (let s = 1; s <= n; s++) {
      const t = (s / n) * d, x = ax + ux * t, z = az + uz * t;
      if (!this.walkable(x + ox, z + oz) || !this.walkable(x - ox, z - oz)) return false;
    }
    return true;
  }

  find(sx, sz, tx, tz, maxNodes = 26000) {
    const s0 = this.nearestFree(sx, sz), t0 = this.nearestFree(tx, tz);
    if (!s0 || !t0) return null;
    if (this.clear(s0[0], s0[1], t0[0], t0[1])) return [t0];
    const start = this.cell(s0[0], s0[1]), goal = this.cell(t0[0], t0[1]);
    const gx = goal % NN, gz = (goal / NN) | 0;
    const gen = ++this.gen;
    const { g, from, seen, closed, heapN, heapF } = this;
    let size = 0;
    const push = (node, f) => {
      if (size >= heapN.length) return;
      let i = size++;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heapF[p] <= f) break;
        heapN[i] = heapN[p]; heapF[i] = heapF[p]; i = p;
      }
      heapN[i] = node; heapF[i] = f;
    };
    const pop = () => {
      const top = heapN[0], n = heapN[--size], f = heapF[size];
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= size) break;
        if (c + 1 < size && heapF[c + 1] < heapF[c]) c++;
        if (heapF[c] >= f) break;
        heapN[i] = heapN[c]; heapF[i] = heapF[c]; i = c;
      }
      heapN[i] = n; heapF[i] = f;
      return top;
    };
    const heur = (k) => {
      const dx = Math.abs((k % NN) - gx), dz = Math.abs(((k / NN) | 0) - gz);
      return (dx + dz - 0.586 * Math.min(dx, dz)) * 1.2;
    };
    g[start] = 0; seen[start] = gen; from[start] = -1;
    push(start, heur(start));
    let best = start, bestH = heur(start), count = 0;
    while (size > 0 && count < maxNodes) {
      const k = pop();
      if (closed[k] === gen) continue;
      closed[k] = gen;
      count++;
      if (k === goal) { best = k; break; }
      const hk = heur(k);
      if (hk < bestH) { bestH = hk; best = k; }
      const i = k % NN, j = (k / NN) | 0;
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const ni = i + di, nj = j + dj;
          if (ni < 0 || nj < 0 || ni >= NN || nj >= NN) continue;
          const nk = nj * NN + ni;
          if (this.blocked[nk] || closed[nk] === gen) continue;
          if (di && dj && (this.blocked[k + di] || this.blocked[k + dj * NN])) continue;
          const ng = g[k] + (di && dj ? 1.414 : 1) + this.cost[nk] * 0.35;
          if (seen[nk] !== gen || ng < g[nk]) {
            seen[nk] = gen; g[nk] = ng; from[nk] = k;
            push(nk, ng + heur(nk));
          }
        }
      }
    }
    const cells = [];
    for (let k = best; k >= 0; k = from[k]) cells.push(k);
    cells.reverse();
    const pts = cells.map((k) => [-HALF + (k % NN) + 0.5, -HALF + ((k / NN) | 0) + 0.5]);
    if (best === goal) pts[pts.length - 1] = t0;
    // suaviza o caminho
    const out = [];
    let a = 0;
    while (a < pts.length - 1) {
      let b = Math.min(pts.length - 1, a + 24);
      while (b > a + 1 && !this.clear(pts[a][0], pts[a][1], pts[b][0], pts[b][1])) b--;
      out.push(pts[b]);
      a = b;
    }
    return out.length ? out : null;
  }
}
