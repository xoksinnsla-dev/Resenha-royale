// Habilidades da Temporada 1: Sete Ondas (Lia) e Rojão da Virada (Zé Rojão).
import * as THREE from 'three';
import { CEU } from './environment.js';
import { onda } from './ondas.js';

const clamp = THREE.MathUtils.clamp, liso = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const LIA = { n: 7, passo: 0.42, raio: 9, dura: 0.72, cura: 6, dano: 7 }, ZE = { n: 5, ini: 0.42, passo: 0.17, voo: 1.35, raio: 3.5, dano: 32, longe: 46 };
const COR = ['#ff3d73', '#ffd23f', '#37d6ff', '#62f08a', '#c08bff'];
const _v = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

let geoOnda = null, geoRojao = null, geoAlvo = null, geoClarao = null;
function anelOnda() { // ângulo em x, posição no perfil da onda em y
  if (geoOnda) return geoOnda; const A = 72, P = 9, pos = [], idx = [];
  for (let i = 0; i <= A; i++) for (let j = 0; j <= P; j++) pos.push((i / A) * Math.PI * 2, j / P, 0);
  for (let i = 0; i < A; i++) for (let j = 0; j < P; j++) { const a = i * (P + 1) + j, b = a + P + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  geoOnda = new THREE.BufferGeometry(); geoOnda.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geoOnda.setIndex(idx); return geoOnda;
}
const matOnda = (ouro) => new THREE.ShaderMaterial({
  uniforms: { R: { value: 0.5 }, h: { value: 1 }, al: { value: 1 }, t: { value: 0 }, ouro: { value: ouro ? 1 : 0 }, luz: CEU.luz }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: `uniform float R, h, t; varying float q, an; void main(){ an = position.x; q = position.y; float s = 0.88 + 0.12 * sin(an * 7.0 + t * 5.0) + 0.06 * sin(an * 17.0 - t * 8.0), off = mix(-1.25, 0.42, q) + 0.34 * smoothstep(0.45, 0.8, q) * (1.0 - smoothstep(0.85, 1.0, q)), y = pow(sin(3.14159 * pow(q, 1.7)), 0.85) * h * s;
    float r = max(0.05, R + off * min(1.0, h)); gl_Position = projectionMatrix * modelViewMatrix * vec4(cos(an) * r, y + 0.03, sin(an) * r, 1.0); }`,
  fragmentShader: `uniform float al, t, ouro, luz; varying float q, an; void main(){ float nn = 0.05 * sin(an * 23.0 + t * 9.0) + 0.035 * sin(an * 51.0 - t * 6.0) + 0.02 * sin(an * 97.0), esp = smoothstep(0.52, 0.64, q + nn) * (1.0 - smoothstep(0.7, 0.8, q + nn * 1.6)) + 0.75 * smoothstep(0.93, 0.98, q + nn * 0.5), base = smoothstep(0.0, 0.25, q); vec3 agua = mix(vec3(0.0, 0.2, 0.42), vec3(0.03, 0.5, 0.68), smoothstep(0.3, 1.0, q) + 0.2 * sin(an * 31.0 + q * 9.0)); agua = mix(agua, vec3(0.95, 0.5, 0.05), ouro * 0.85);
    vec3 c = mix(agua, vec3(1.0, 1.0, 0.98), esp) * mix(0.55, 1.0, luz); float risca = 0.5 + 0.5 * sin(q * 30.0 - t * 14.0); gl_FragColor = vec4(c + risca * 0.05, al * base * mix(0.8, 0.96, esp));
    #include <colorspace_fragment>
  }`,
});
const corpoRojao = (part, cyl, i) => { const g = new THREE.Group(), c = COR[i % 5]; for (let k = 0; k < 4; k++) part(g, cyl(0.085, 0.085, 0.13, 10), k % 2 ? '#fffdf6' : c, 0, k * 0.13 - 0.2, 0); const p = part(g, (geoRojao ||= new THREE.ConeGeometry(0.12, 0.22, 10)), c, 0, 0.36, 0); p.castShadow = true; part(g, cyl(0.014, 0.014, 0.6, 5), '#b98a54', 0.05, -0.45, 0); return g; };

export function maisPoderes(Powers, { part, cyl, arm, keys }) {
  Object.assign(Powers.prototype, {
    // Lia: sete ondas em volta dela; empurram o inimigo e curam o time
    lia(a) {
      const g = this.game; a.healing = null; a.emote = null; (this.mares ||= []).push({ a, t: 0, n: 0, l: [] });
      const pose = (b) => { const k = pose.t, on = liso(k / 0.25) * (1 - liso((k - 3) / 0.35)), z = Math.sin(k * (Math.PI * 2) / LIA.passo); b.root.position.y += on * 0.1 * Math.max(0, z);
        for (const [S, s] of [['R', -1], ['L', 1]]) arm(b, S, s * (0.75 - 0.3 * z * on), 0.55 + 0.4 * z, 0.35, s * 0.35, 1, 0.3); b.spine.rotation.x -= 0.12 * on; b.head.rotation.x -= 0.16 * on; };
      pose.t = 0; a.pose = pose; this.tween(3.35, (t) => { pose.t = t; }, () => { if (a.pose === pose) a.pose = null; });
      this.toast(a, 'Sete ondas para dar sorte!', '#8ff0ff');
      return true;
    },
    // Zé: cinco rojões que caem onde a mira está
    rojao(a, target, x) {
      const g = this.game; let P = x?.p;
      if (!P) {
        const al = target || (!a.isPlayer && g.brains.get(a)?.target) || null; a.eye(_v);
        if (al) _p.copy(al.pos).addScaledVector(al.vel, 1.1); else { _p.copy(a.aimPoint); }
        const alto = _p.y + 1.6; let dx = _p.x - a.pos.x, dz = _p.z - a.pos.z, d = Math.hypot(dx, dz) || 1; const k = clamp(d, 5, ZE.longe) / d; dx *= k; dz *= k;
        P = Array.from({ length: ZE.n }, (_, i) => { const w = (i / (ZE.n - 1)) * Math.PI * 2 + a.yaw, r = i ? 3.3 : 0; const X = a.pos.x + dx + Math.cos(w) * r, Z = a.pos.z + dz + Math.sin(w) * r; return [+X.toFixed(1), +Z.toFixed(1), +this.groundY(X, Z, alto).toFixed(1)]; });
        this.extra = { p: P };
      }
      a.healing = null; a.reloadT = null; a.emote = null;
      const pose = (b) => { const k = pose.t, up = liso(k / 0.22) * (1 - liso((k - 1.15) / 0.3)); const A = keys(clamp(k / 1.45, 0, 1), [[0, -0.35, -0.9, 0.2, -0.2, -0.9, 0.35], [0.18, -0.2, 0.95, 0.35, -0.1, 1, 0.3], [0.78, -0.15, 0.98, 0.3, -0.05, 1, 0.25], [1, -0.35, -0.9, 0.2, -0.2, -0.9, 0.35]]); arm(b, 'R', ...A); b.spine.rotation.x += 0.16 * up; b.head.rotation.x -= 0.3 * up; };
      pose.t = 0; a.pose = pose; this.tween(1.45, (t) => { pose.t = t; }, () => { if (a.pose === pose) a.pose = null; });
      P.slice(0, ZE.n).forEach(([px, pz, y], i) => {
        const alvo = this.add(new THREE.Mesh((geoAlvo ||= new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ color: COR[i], transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })));
        alvo.position.set(px, y + 0.06, pz); (this.rojoes ||= []).push({ a, i, t: -ZE.ini - i * ZE.passo, para: new THREE.Vector3(px, y, pz), alvo, m: null });
      });
      if (a.isPlayer) this.toast(a, 'Lá vem rojão!', '#ffd23f'); else if (P.some(([px, pz]) => Math.hypot(g.player.pos.x - px, g.player.pos.z - pz) < ZE.raio + 1.5) && g.player.team !== a.team && g.player.alive) { g.hud.banner('ROJÃO!', 'Saia de baixo!', '#ff8c42', 1.6); g.audio.warn(); }
      return true;
    },
    festa(dt) {
      const g = this.game;
      for (let i = (this.mares?.length || 0) - 1; i >= 0; i--) {
        const s = this.mares[i], a = s.a; s.t += dt;
        while (s.n < LIA.n && s.t >= s.n * LIA.passo && a.alive) {
          const ouro = s.n === LIA.n - 1, m = this.add(new THREE.Mesh(anelOnda(), matOnda(ouro))); m.position.set(a.pos.x, a.pos.y, a.pos.z); m.frustumCulled = false; m.renderOrder = 3; s.l.push({ m, t: 0, ouro, pego: new Set(), y: a.pos.y }); s.n++;
          onda(a.pos.x, a.pos.z, 1); g.audio.mare(a.pos, a.isPlayer, s.n);
          for (const o of g.actors) if (!o.remote && o.team === a.team && o.alive && !o.down && Math.hypot(o.pos.x - a.pos.x, o.pos.z - a.pos.z) < LIA.raio) { if (o.hp < 100) { o.hp = Math.min(100, o.hp + LIA.cura); if (this.near(o)) g.effects.sparkle(o.pos, '#62f08a'); } }
        }
        for (let j = s.l.length - 1; j >= 0; j--) {
          const w = s.l[j]; w.t += dt; const k = w.t / LIA.dura, R = 0.6 + (LIA.raio * (w.ouro ? 1.25 : 1) - 0.6) * (1 - (1 - Math.min(1, k)) ** 1.8), u = w.m.material.uniforms;
          u.R.value = R; u.t.value += dt; u.h.value = (w.ouro ? 1.5 : 1.05) * liso(k / 0.18) * (1 - 0.75 * liso((k - 0.45) / 0.65)); u.al.value = 1 - liso((k - 0.6) / 0.45);
          if (!a.remote && k < 1) for (const o of g.alvos) {
            if (o.team === a.team || !o.alive || w.pego.has(o) || o.mode === 'plane' || o.mode === 'heli') continue;
            const d = Math.hypot(o.pos.x - w.m.position.x, o.pos.z - w.m.position.z); if (d > R + 0.4 || d < R - 2.6 || Math.abs(o.pos.y - w.y) > 2.4) continue;
            w.pego.add(o); const dmg = Math.round((w.ouro ? 14 : LIA.dano) * (a.human ? 1 : g.botDamage)); if (o.damage(dmg, a, { weapon: 'Sete Ondas', slow: 0.6, empurra: w.ouro ? 9 : 5.4 })) g.onHit(a, o, { dmg, head: false, point: _p.set(o.pos.x, o.pos.y + 1.2, o.pos.z).clone() });
          }
          if (k > 1.08) { this.root.remove(w.m); w.m.material.dispose(); s.l.splice(j, 1); }
        }
        if (!s.l.length && (s.n >= LIA.n || !a.alive)) this.mares.splice(i, 1);
      }
      for (let i = (this.rojoes?.length || 0) - 1; i >= 0; i--) {
        const r = this.rojoes[i], a = r.a; r.t += dt; r.alvo.material.opacity = 0.35 + 0.45 * Math.abs(Math.sin(r.t * 9)); r.alvo.scale.setScalar(ZE.raio * (r.t < 0 ? 0.6 + 0.4 * liso(1 + r.t) : 1));
        if (r.t < 0) continue;
        if (!r.m) { if (!a.alive) { this.fimRojao(r); this.rojoes.splice(i, 1); continue; } r.m = this.add(corpoRojao(part, cyl, r.i)); r.de = new THREE.Vector3(a.pos.x - Math.sin(a.yaw) * 0.3, a.pos.y + 1.5, a.pos.z - Math.cos(a.yaw) * 0.3); r.topo = Math.max(r.de.y, r.para.y) + 15 + r.i; g.audio.fogo({ x: r.de.x, y: r.de.y, z: r.de.z, sobe: 1 }, g.camera.position, a.isPlayer ? 1.4 : 1, true); }
        const u = Math.min(1, r.t / ZE.voo), f = (k, o) => { const h = k * k * (3 - 2 * k); o.set(r.de.x + (r.para.x - r.de.x) * h, k < 0.5 ? r.de.y + (r.topo - r.de.y) * Math.sin(k * Math.PI) : r.para.y + (r.topo - r.para.y) * (1 - ((k - 0.5) * 2) ** 2), r.de.z + (r.para.z - r.de.z) * h); return o; };
        f(u, r.m.position); _q.copy(f(Math.min(1, u + 0.02), _v)).sub(r.m.position); if (u < 0.98 && _q.lengthSq() > 1e-6) r.m.quaternion.setFromUnitVectors(UP, _q.normalize());
        if (this.near(a) || g.camDist(r.para) < 70) g.effects.burst(_p.copy(r.m.position).addScaledVector(_q, -0.6), 2, ['#ffd98a', '#ff9c42', '#ffffff'], { speed: 0.8, up: 0, size: 0.1, life: 0.35, g: 2 });
        if (u >= 1) { this.estoura(r); this.fimRojao(r); this.rojoes.splice(i, 1); }
      }
      for (let i = (this.claroes?.length || 0) - 1; i >= 0; i--) { const c = this.claroes[i]; c.t += dt; const k = c.t / 0.3; c.m.scale.setScalar(0.4 + 3.4 * Math.sqrt(k)); c.m.material.opacity = Math.max(0, 0.85 * (1 - k)); if (k >= 1) { this.root.remove(c.m); c.m.material.dispose(); this.claroes.splice(i, 1); } }
    },
    fimRojao(r) { if (r.m) this.root.remove(r.m); this.root.remove(r.alvo); r.alvo.material.dispose(); },
    estoura(r) {
      const g = this.game, a = r.a, P = _p.set(r.para.x, r.para.y + 0.7, r.para.z), perto = g.camDist(P) < 110;
      if (perto) {
        g.effects.burst(P, 40, [COR[r.i], '#ffffff', '#ffd23f'], { speed: 9, up: 4, size: 0.15, life: 0.95, g: 7, drag: 1.4 }); g.effects.burst(P, 18, [COR[(r.i + 2) % 5], '#fff6d8'], { speed: 5, up: 6, size: 0.1, life: 1.2, g: 5 });
        const m = this.add(new THREE.Mesh((geoClarao ||= new THREE.SphereGeometry(1, 16, 12)), new THREE.MeshBasicMaterial({ color: COR[r.i], transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }))); m.position.copy(P); (this.claroes ||= []).push({ m, t: 0 });
      }
      g.audio.fogo({ x: P.x, y: P.y, z: P.z }, g.camera.position, 2.2); if (!a.remote) g.noise(a);
      if (a.remote) return;
      for (const o of g.alvos) {
        if (o.team === a.team || !o.alive || o.mode === 'plane') continue;
        const d = Math.max(0, Math.hypot(o.pos.x - r.para.x, o.pos.z - r.para.z) - (o.raio ? 2.4 : 0)); if (d > ZE.raio || Math.abs(o.pos.y - r.para.y) > 3) continue;
        this.zap(a, o, ZE.dano * (1 - 0.55 * (d / ZE.raio)), false, 'Rojão', new THREE.Vector3(o.pos.x, o.pos.y + 1.2, o.pos.z));
      }
      for (const w of this.walls.slice()) if (Math.hypot(w.x - r.para.x, w.z - r.para.z) < ZE.raio) this.hitWall(w, 60);
    },
    limpaFesta() { for (const s of this.mares || []) for (const w of s.l) w.m.material.dispose(); for (const r of this.rojoes || []) r.alvo.material.dispose(); for (const c of this.claroes || []) c.m.material.dispose(); this.mares = []; this.rojoes = []; this.claroes = []; },
  });
}
