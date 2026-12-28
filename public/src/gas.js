// Fora da safe: a tela inteira fica roxa (80%) e raios roxos correm por ela.
const $ = (id) => document.getElementById(id);

export class Gas {
  constructor() {
    this.e = $('gas');
    this.c = this.e.querySelector('canvas');
    this.g = this.c.getContext('2d');
    this.raios = [];
    this.prox = 0;
    this.acc = 0;
    this.on = false;
    this.calmo = matchMedia('(prefers-reduced-motion: reduce)');
  }
  // raio em zigue-zague de uma borda até outro ponto, com galhos
  risca(x0, y0, x1, y1, galhos, larg) {
    const pts = [[x0, y0]], n = 9, d = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / d, ny = (x1 - x0) / d;
    for (let i = 1; i <= n; i++) { const u = i / n, k = (Math.random() - 0.5) * d * 0.15 * (i < n ? 1 : 0); pts.push([x0 + (x1 - x0) * u + nx * k, y0 + (y1 - y0) * u + ny * k]); }
    const l = [{ pts, larg }];
    for (let i = 0; i < galhos; i++) {
      const p = pts[2 + ((Math.random() * (n - 4)) | 0)], a = Math.atan2(y1 - y0, x1 - x0) + (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.7), r = d * (0.18 + Math.random() * 0.2);
      l.push(...this.risca(p[0], p[1], p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, 0, larg * 0.55));
    }
    return l;
  }
  novo(W, H) {
    const lado = (Math.random() * 3) | 0, x0 = lado === 0 ? Math.random() * W : lado === 1 ? 0 : W, y0 = lado === 0 ? 0 : Math.random() * H * 0.6;
    const x1 = lado === 0 ? x0 + (Math.random() - 0.5) * W * 0.5 : W * (0.3 + Math.random() * 0.4), y1 = H * (0.55 + Math.random() * 0.45);
    this.raios.push({ t: 0, dur: 0.55 + Math.random() * 0.35, l: this.risca(x0, y0, x1, y1, 3, 1) });
  }
  update(dt, on) {
    if (on !== this.on) { this.on = on; this.e.classList.toggle('on', on); if (on) { this.prox = 0; const r = this.e.offsetWidth / Math.max(1, this.e.offsetHeight); this.c.width = 480; this.c.height = Math.round(480 / r); } else this.raios.length = 0; }
    if (!on || (this.acc += dt) < 0.04) return;
    const s = this.acc, { g, c } = this, W = c.width, H = c.height;
    this.acc = 0;
    if ((this.prox -= s) <= 0 && this.raios.length < 4) { this.prox = this.calmo.matches ? 1.6 : 0.28 + Math.random() * 0.35; this.novo(W, H); }
    g.clearRect(0, 0, W, H);
    g.lineCap = g.lineJoin = 'round';
    for (let i = this.raios.length - 1; i >= 0; i--) {
      const r = this.raios[i];
      if ((r.t += s) > r.dur) { this.raios.splice(i, 1); continue; }
      // nasce rápido e apaga devagar: brilha sem piscar forte
      const u = r.t / r.dur, a = Math.min(1, u * 7) * (1 - u) ** 0.8;
      for (const { pts, larg } of r.l) {
        g.beginPath();
        pts.forEach((p, k) => (k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
        for (const [w, cor, k] of [[13, '#a03bff', 0.28], [5.5, '#c879ff', 0.6], [1.9, '#f6e6ff', 1]]) { g.globalAlpha = a * k; g.strokeStyle = cor; g.lineWidth = w * larg; g.stroke(); }
      }
    }
    g.globalAlpha = 1;
  }
}
