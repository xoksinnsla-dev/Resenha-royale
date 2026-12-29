// Colisores em caixa (AABB) com grade espacial, movimento de personagens e raios.
export class Colliders {
  constructor(cell = 8) {
    this.cell = cell;
    this.boxes = [];
    this.grid = new Map();
    this.stamp = 0;
    this.tmp = [];
  }
  key(i, j) { return (i + 512) * 4096 + (j + 512); }
  add(x0, y0, z0, x1, y1, z1, extra = null) {
    const b = { x0: Math.min(x0, x1), y0, z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1, z1: Math.max(z0, z1), q: 0 };
    if (extra) Object.assign(b, extra);
    this.boxes.push(b);
    const c = this.cell;
    for (let i = Math.floor(b.x0 / c); i <= Math.floor(b.x1 / c); i++) {
      for (let j = Math.floor(b.z0 / c); j <= Math.floor(b.z1 / c); j++) {
        const k = this.key(i, j);
        let a = this.grid.get(k);
        if (!a) this.grid.set(k, (a = []));
        a.push(b);
      }
    }
    return b;
  }
  remove(b) {
    b.dead = true;
  }
  query(x0, z0, x1, z1, out = this.tmp) {
    out.length = 0;
    const c = this.cell, s = ++this.stamp;
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) {
      for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
        const a = this.grid.get(this.key(i, j));
        if (!a) continue;
        for (const b of a) {
          if (b.q === s || b.dead) continue;
          b.q = s;
          if (b.x1 > x0 && b.x0 < x1 && b.z1 > z0 && b.z0 < z1) out.push(b);
        }
      }
    }
    return out;
  }

  // topo da caixa naquele ponto; telhado inclinado tem rampa: [eixo, altura em x0/z0, altura em x1/z1]
  alto(b, x, z) {
    const r = b.ra;
    if (!r) return b.y1;
    const t = r[0] === 'x' ? (x - b.x0) / (b.x1 - b.x0) : (z - b.z0) / (b.z1 - b.z0);
    return r[1] + (r[2] - r[1]) * Math.max(0, Math.min(1, t));
  }
  // altura do apoio sob o personagem (caixas baixas o bastante para pisar)
  supportY(x, z, r, y, step, base) {
    let g = base;
    for (const b of this.query(x - r, z - r, x + r, z + r)) { const h = b.ra ? this.alto(b, x, z) : b.y1; if (h <= y + step && h > g) g = h; }
    return g;
  }
  ceilingY(x, z, r, y) {
    let c = Infinity;
    for (const b of this.query(x - r, z - r, x + r, z + r)) if (b.y0 >= y && b.y0 < c) c = b.y0;
    return c;
  }

  // move no plano empurrando para fora das paredes
  moveXZ(p, dx, dz, r, h, step) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / (r * 0.6)));
    let hit = false;
    for (let s = 0; s < n; s++) {
      for (let axis = 0; axis < 2; axis++) {
        const d = (axis === 0 ? dx : dz) / n;
        if (axis === 0) p.x += d; else p.z += d;
        const list = this.query(p.x - r, p.z - r, p.x + r, p.z + r);
        for (const b of list) {
          if ((b.ra ? this.alto(b, p.x, p.z) : b.y1) <= p.y + step || b.y0 >= p.y + h) continue;
          if (!(p.x + r > b.x0 && p.x - r < b.x1 && p.z + r > b.z0 && p.z - r < b.z1)) continue;
          if (axis === 0) {
            if (d > 0) p.x = b.x0 - r; else if (d < 0) p.x = b.x1 + r; else continue;
          } else if (d > 0) p.z = b.z0 - r; else if (d < 0) p.z = b.z1 + r; else continue;
          hit = true;
        }
      }
    }
    // saída de emergência se ainda estiver preso dentro de algo
    for (const b of this.query(p.x - r, p.z - r, p.x + r, p.z + r)) {
      if ((b.ra ? this.alto(b, p.x, p.z) : b.y1) <= p.y + step || b.y0 >= p.y + h) continue;
      const px = Math.min(p.x + r - b.x0, b.x1 - (p.x - r)), pz = Math.min(p.z + r - b.z0, b.z1 - (p.z - r));
      if (px <= 0 || pz <= 0) continue;
      if (px < pz) p.x += p.x < (b.x0 + b.x1) / 2 ? -px : px;
      else p.z += p.z < (b.z0 + b.z1) / 2 ? -pz : pz;
    }
    return hit;
  }

  // raio contra as caixas; percorre a grade na ordem do raio
  raycast(ox, oy, oz, dx, dy, dz, max) {
    const c = this.cell, s = ++this.stamp;
    let i = Math.floor(ox / c), j = Math.floor(oz / c);
    const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1;
    const tdx = dx !== 0 ? Math.abs(c / dx) : Infinity, tdz = dz !== 0 ? Math.abs(c / dz) : Infinity;
    let tx = dx !== 0 ? ((dx > 0 ? (i + 1) * c - ox : ox - i * c) / Math.abs(dx)) : Infinity;
    let tz = dz !== 0 ? ((dz > 0 ? (j + 1) * c - oz : oz - j * c) / Math.abs(dz)) : Infinity;
    const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
    let best = max, box = null, axis = 0, t0 = 0;
    while (t0 <= best) {
      const a = this.grid.get(this.key(i, j));
      if (a) {
        for (const b of a) {
          if (b.q === s || b.dead) continue;
          b.q = s;
          let ax = (b.x0 - ox) * ix, bx = (b.x1 - ox) * ix;
          let ay = (b.y0 - oy) * iy, by = (b.y1 - oy) * iy;
          let az = (b.z0 - oz) * iz, bz = (b.z1 - oz) * iz;
          if (ax > bx) { const t = ax; ax = bx; bx = t; }
          if (ay > by) { const t = ay; ay = by; by = t; }
          if (az > bz) { const t = az; az = bz; bz = t; }
          const tn = Math.max(ax, ay, az), tf = Math.min(bx, by, bz);
          if (tn <= tf && tf > 0 && tn < best && tn >= 0) {
            best = tn; box = b; axis = tn === ax ? 0 : tn === ay ? 1 : 2;
          }
        }
      }
      if (tx < tz) { t0 = tx; tx += tdx; i += si; } else { t0 = tz; tz += tdz; j += sj; }
    }
    if (!box) return null;
    const normal = axis === 0 ? [dx > 0 ? -1 : 1, 0, 0] : axis === 1 ? [0, dy > 0 ? -1 : 1, 0] : [0, 0, dz > 0 ? -1 : 1];
    return { t: best, box, normal };
  }
}
