// Lugar dos baús: nenhum pode entrar em parede, móvel, pedra ou barranco, nem abrir a tampa para dentro de algo.
// Confere contra os triângulos de verdade do cenário e, se precisar, procura o lugar livre mais perto no mesmo cômodo.
const MEIO = 0.5, FRENTE = 0.38, COSTAS = 0.66, ALTO = 1.0; // com a folga da tampa aberta, que gira para trás
const PERTO = 4.2;

// triângulo (já no eixo do baú) contra a caixa [x0..x1, y0..y1, z0..z1]
function toca(a, b, c, B) {
  const cx = (B[0] + B[3]) / 2, cy = (B[1] + B[4]) / 2, cz = (B[2] + B[5]) / 2, hx = B[3] - cx, hy = B[4] - cy, hz = B[5] - cz;
  const V = [[a[0] - cx, a[1] - cy, a[2] - cz], [b[0] - cx, b[1] - cy, b[2] - cz], [c[0] - cx, c[1] - cy, c[2] - cz]];
  const h = [hx, hy, hz];
  for (let i = 0; i < 3; i++) if (Math.min(V[0][i], V[1][i], V[2][i]) > h[i] || Math.max(V[0][i], V[1][i], V[2][i]) < -h[i]) return false;
  const e = [0, 1, 2].map((i) => { const p = V[i], q = V[(i + 1) % 3]; return [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; });
  const eixo = (x, y, z) => {
    const p = V.map((v) => v[0] * x + v[1] * y + v[2] * z), r = hx * Math.abs(x) + hy * Math.abs(y) + hz * Math.abs(z);
    return Math.min(...p) > r || Math.max(...p) < -r;
  };
  const n = [e[0][1] * e[1][2] - e[0][2] * e[1][1], e[0][2] * e[1][0] - e[0][0] * e[1][2], e[0][0] * e[1][1] - e[0][1] * e[1][0]];
  if (eixo(n[0], n[1], n[2])) return false;
  for (const [x, y, z] of e) if (eixo(0, -z, y) || eixo(z, 0, -x) || eixo(-y, x, 0)) return false;
  return true;
}

export function arrumaBaus(B) {
  const { col, terrain } = B;
  // triângulos do cenário perto de cada baú
  const perto = B.chests.map(() => []), L = 8, N = 96, onde = Array(N * N).fill(null), M = PERTO + 3;
  const cel = (x, z) => (Math.floor(x / L) + N / 2) * N + Math.floor(z / L) + N / 2;
  B.chests.forEach((q, k) => {
    for (let x = q.x - M; x < q.x + M + L; x += L) for (let z = q.z - M; z < q.z + M + L; z += L) { const c = cel(Math.min(x, q.x + M), Math.min(z, q.z + M)), l = (onde[c] ||= []); if (!l.includes(k)) l.push(k); }
  });
  for (const bt of B.batches.values()) {
    const { pos, idx } = bt;
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
      const quais = onde[cel(pos[a], pos[a + 2])] || onde[cel(pos[b], pos[b + 2])] || onde[cel(pos[c], pos[c + 2])];
      if (!quais) continue;
      const x0 = Math.min(pos[a], pos[b], pos[c]), x1 = Math.max(pos[a], pos[b], pos[c]), z0 = Math.min(pos[a + 2], pos[b + 2], pos[c + 2]), z1 = Math.max(pos[a + 2], pos[b + 2], pos[c + 2]);
      const y0 = Math.min(pos[a + 1], pos[b + 1], pos[c + 1]), y1 = Math.max(pos[a + 1], pos[b + 1], pos[c + 1]);
      for (const k of quais) {
        const q = B.chests[k];
        if (x0 > q.x + PERTO + 1 || x1 < q.x - PERTO - 1 || z0 > q.z + PERTO + 1 || z1 < q.z - PERTO - 1 || y0 > q.y + 1.8 || y1 < q.y - 0.6) continue;
        perto[k].push([[pos[a], pos[a + 1], pos[a + 2]], [pos[b], pos[b + 1], pos[b + 2]], [pos[c], pos[c + 1], pos[c + 2]], x0, x1, z0, z1]);
      }
    }
  }
  const plantas = B.plants.filter((p) => !p.type.startsWith('flower') && p.type !== 'cabbage');
  let mudou = 0;
  B.chests.forEach((q, k) => {
    const caixas = col.query(q.x - PERTO - 1, q.z - PERTO - 1, q.x + PERTO + 1, q.z + PERTO + 1, []);
    const verdes = plantas.filter((p) => Math.hypot(p.x - q.x, p.z - q.z) < PERTO + 2);
    const feitos = B.chests.slice(0, k);
    const alturaEm = (x, z, y) => col.supportY(x, z, 0.02, y, 0.25, terrain.heightAt(x, z));
    // folga: quanto maior, mais longe das coisas; a primeira conferida usa folga mínima
    const livre = (x, z, ry, folga) => {
      const s = Math.sin(ry), c = Math.cos(ry), w = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
      const y = alturaEm(x, z, q.y + 0.3);
      if (Math.abs(y - q.y) > 0.6) return null;
      // os quatro cantos pisam no mesmo chão
      let lo = y, hi = y;
      for (const [lx, lz] of [[-0.46, -0.3], [0.46, -0.3], [-0.46, 0.32], [0.46, 0.32]]) { const p = w(lx, lz), g = alturaEm(p[0], p[1], y); lo = Math.min(lo, g); hi = Math.max(hi, g); }
      if (hi - lo > 0.16) return null;
      const X = MEIO + folga, F = FRENTE + folga, T = COSTAS;
      const cantos = [w(-X, -T), w(X, -T), w(X, F), w(-X, F)], ex = [c, -s], ez = [s, c];
      for (const b of caixas) {
        if (b.y1 < y + 0.06 || b.y0 > y + ALTO) continue;
        const px = cantos.map((p) => p[0]), pz = cantos.map((p) => p[1]);
        if (Math.max(...px) <= b.x0 || Math.min(...px) >= b.x1 || Math.max(...pz) <= b.z0 || Math.min(...pz) >= b.z1) continue;
        const bc = [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]].map(([m, n]) => [m - x, n - z]);
        const u = bc.map((p) => p[0] * ex[0] + p[1] * ex[1]), v = bc.map((p) => p[0] * ez[0] + p[1] * ez[1]);
        if (Math.min(...u) >= X || Math.max(...u) <= -X || Math.min(...v) >= F || Math.max(...v) <= -T) continue;
        return null;
      }
      for (const p of verdes) { const r = p.type.startsWith('rock') ? B.models.info(p.type).size[0] * p.s * 0.5 : p.type.startsWith('tree') || p.type === 'palm' ? 0.4 : 0.5 * p.s; if (Math.hypot(p.x - x, p.z - z) < r + 0.72) return null; }
      for (const o of feitos) if (Math.hypot(o.x - x, o.z - z) < 1.6 && Math.abs(o.y - y) < 1) return null;
      const caixa = [-X, 0.045, -T, X, ALTO, F];
      const eixo = (p) => { const dx = p[0] - x, dz = p[2] - z; return [dx * c - dz * s, p[1] - hi, dx * s + dz * c]; };
      for (const t of perto[k]) if (t[3] < x + 0.9 && t[4] > x - 0.9 && t[5] < z + 0.9 && t[6] > z - 0.9 && toca(eixo(t[0]), eixo(t[1]), eixo(t[2]), caixa)) return null;
      // tem que dar para chegar pela frente
      const f = w(0, F + 0.55);
      for (const b of caixas) if (b.y1 > y + 0.6 && b.y0 < y + 1.5 && f[0] > b.x0 - 0.28 && f[0] < b.x1 + 0.28 && f[1] > b.z0 - 0.28 && f[1] < b.z1 + 0.28) return null;
      return hi;
    };
    // sem parede no caminho entre o lugar antigo e o novo
    const mesmoLugar = (x, z) => {
      const n = Math.ceil(Math.hypot(x - q.x, z - q.z) / 0.12);
      for (let i = 1; i <= n; i++) {
        const mx = q.x + ((x - q.x) * i) / n, mz = q.z + ((z - q.z) * i) / n;
        for (const b of caixas) if (b.y1 > q.y + 1.7 && b.y0 < q.y + 1.2 && mx > b.x0 && mx < b.x1 && mz > b.z0 && mz < b.z1 && !(q.x > b.x0 && q.x < b.x1 && q.z > b.z0 && q.z < b.z1)) return false;
      }
      return true;
    };
    const giros = [0, Math.PI / 2, -Math.PI / 2, Math.PI], reto = Math.round(q.ry / (Math.PI / 2)) * (Math.PI / 2);
    let achou = null;
    const y0 = livre(q.x, q.z, q.ry, 0);
    if (y0 != null) achou = { x: q.x, z: q.z, y: y0, ry: q.ry, era: true };
    for (const folga of achou ? [] : [0.05, 0]) {
      for (let r = 0; r <= PERTO && !achou; r += 0.14) {
        const n = r ? Math.max(8, Math.ceil((r * 6.283) / 0.3)) : 1;
        for (let i = 0; i < n && !achou; i++) {
          const an = (i / n) * Math.PI * 2, x = q.x + Math.cos(an) * r, z = q.z + Math.sin(an) * r;
          for (const g of giros) {
            const y = livre(x, z, reto + g, folga);
            if (y != null && mesmoLugar(x, z)) { achou = { x, z, y, ry: reto + g }; break; }
          }
        }
      }
      if (achou) break;
    }
    q.antes = { x: q.x, y: q.y, z: q.z, ry: q.ry };
    if (achou) { if (!achou.era) mudou++; Object.assign(q, { x: achou.x, y: achou.y, z: achou.z, ry: achou.ry }); } else q.preso = true;
    const s = Math.abs(Math.sin(q.ry)), c = Math.abs(Math.cos(q.ry)), hx = 0.5 * c + 0.36 * s, hz = 0.5 * s + 0.36 * c;
    col.add(q.x - hx, q.y, q.z - hz, q.x + hx, q.y + 0.7, q.z + hz, { chest: true });
  });
  // item solto que ficou dentro do baú vai para a frente dele
  for (const l of B.loots) for (const q of B.chests) if (Math.abs(l.y - q.y) < 0.8 && Math.hypot(l.x - q.x, l.z - q.z) < 0.85) { l.x = q.x + Math.sin(q.ry) * 1.05; l.z = q.z + Math.cos(q.ry) * 1.05; }
  // árvore e pedra plantadas depois disto respeitam os baús
  B.perto = (x, z) => B.chests.some((q) => Math.abs(q.x - x) < 1.9 && Math.abs(q.z - z) < 1.9);
}
