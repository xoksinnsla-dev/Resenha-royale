// Zona azul: duas vezes por partida um círculo azul se acende no mapa e chove arma lendária dentro dele.
// O lugar e as armas saem da semente da partida: todos os aparelhos montam a mesma coisa sem precisar combinar.
import * as THREE from 'three';
import { WEAPONS, AMMO } from './config.js';
import { sorteio } from './regras.js';
import { circulos } from './zone.js';

export const AZUL = { quando: [70, 172], circulo: [0, 2], aviso: 11, raio: 22, fica: 55, armas: 7, alto: 46 };
const $ = (id) => document.getElementById(id);
const _p = new THREE.Vector3(), COR = '#3aa8ff';

export class ZonaAzul {
  constructor(game) {
    this.game = game; this.t = 0; this.n = 0; this.on = null; this.marca = null;
    this.vale = !game.x4 && !game.x1;
    this.root = new THREE.Group(); this.root.visible = false; game.root.add(this.root);
    if (!this.vale) return;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, k: { value: 0 } },
      vertexShader: 'varying vec2 vU; varying float vY; void main(){ vU = uv; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float time; uniform float k; varying vec2 vU; varying float vY;
        void main(){
          float y = vY / 26.0, faixa = smoothstep(0.82, 1.0, sin(vU.x * 150.8 + sin(vY * 0.5 - time * 2.0) * 1.6)), anel = smoothstep(0.9, 1.0, sin(vY * 1.3 - time * 3.4));
          float a = (0.34 * (1.0 - y) + faixa * 0.2 * (1.0 - y) + anel * 0.3 * (1.0 - y)) * (1.0 - smoothstep(0.75, 1.0, y)) * k;
          gl_FragColor = vec4(mix(vec3(0.05, 0.32, 1.0), vec3(0.45, 0.88, 1.0), faixa * 0.6 + anel * 0.7), a);
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    const muro = new THREE.Mesh(new THREE.CylinderGeometry(AZUL.raio, AZUL.raio, 34, 72, 1, true).translate(0, 13, 0), this.mat);
    muro.renderOrder = 3;
    this.feixe = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.6, 190, 20, 1, true).translate(0, 95, 0), new THREE.MeshBasicMaterial({ color: COR, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.feixe.renderOrder = 3;
    this.root.add(muro, this.feixe);
  }

  // dentro do próximo círculo da tempestade, em chão plano e seco
  lugar(n, R) {
    const T = this.game.world.terrain, z = (this.cir ||= circulos(this.game.seed, T))[AZUL.circulo[n]], folga = Math.max(0, z.r - AZUL.raio - 4);
    for (let i = 0; i < 80; i++) {
      const a = R() * Math.PI * 2, d = Math.sqrt(R()) * folga, x = z.x + Math.cos(a) * d, w = z.z + Math.sin(a) * d;
      if (T.heightAt(x, w) < 1.2 || T.slopeAt(x, w) > 0.3) continue;
      let ok = 0; for (let k = 0; k < 8; k++) if (T.heightAt(x + Math.cos(k * 0.785) * 15, w + Math.sin(k * 0.785) * 15) > 0.8) ok++;
      if (ok >= 7 && (i > 45 || this.game.world.colliders.query(x - 14, w - 14, x + 14, w + 14, []).length < (i < 25 ? 7 : 14))) return { x, z: w }; // de preferência em lugar aberto
    }
    return { x: z.x, z: z.z };
  }
  // onde cada arma cai: longe das paredes, se der
  pontos(q, R) {
    const w = this.game.world, l = [];
    for (let i = 0; i < AZUL.armas; i++) {
      let x = q.x, z = q.z;
      for (let k = 0; k < 14; k++) {
        const a = ((i + R() * 0.7) / AZUL.armas) * Math.PI * 2, d = 3 + R() * (AZUL.raio - 7); x = q.x + Math.cos(a) * d; z = q.z + Math.sin(a) * d;
        const h = w.terrain.heightAt(x, z);
        if (h > 0.6 && !w.colliders.query(x - 0.8, z - 0.8, x + 0.8, z + 0.8, []).some((b) => b.y1 > h + 0.4)) break;
      }
      l.push({ x: +x.toFixed(2), z: +z.toFixed(2) });
    }
    return l;
  }

  comeca(n, seco) {
    const g = this.game, R = sorteio(g.seed ^ (0xa2c1 + n * 977)), q = this.lugar(n, R), y = g.world.terrain.heightAt(q.x, q.z);
    const brancas = ['espada', 'marreta', 'taco'], fogo = ['rifle', 'shotgun', 'sniper', 'smg', 'rifle', 'pistol'], lista = [...fogo, brancas[(R() * 3) | 0]];
    this.on = { n, x: q.x, y, z: q.z, ini: this.t, cai: AZUL.quando[n] + AZUL.aviso, fim: AZUL.quando[n] + AZUL.aviso + AZUL.fica, pontos: this.pontos(q, R), lista, caiu: false, vai: new Set() };
    this.root.position.set(q.x, y, q.z); this.root.visible = true;
    if (seco || g.replay) return;
    g.hud.banner('ZONA AZUL!', `${AZUL.armas} armas lendárias caem em ${AZUL.aviso} segundos. Siga a luz azul!`, COR, 4.2);
    g.audio.horn(); g.audio.warn();
    // alguns bots também correm para lá
    for (const [a] of g.brains) if (a.alive && !a.remote && Math.hypot(a.pos.x - q.x, a.pos.z - q.z) < 130 && Math.random() < 0.45) this.on.vai.add(a);
  }
  solta(seco) {
    const g = this.game, o = this.on, T = g.world.terrain;
    o.caiu = true;
    o.lista.forEach((tipo, i) => {
      const p = o.pontos[i], y = T.heightAt(p.x, p.z), d = WEAPONS[tipo], id = `az${o.n}_${i}`, queda = seco ? 0 : AZUL.alto + i * 3.5;
      const it = g.loot.add('weapon', tipo, p.x, y, p.z, { id, rarity: 3, mag: d.mag, queda }); it.azul = !seco;
      if (d.ammo) for (const k of [0, 1]) g.loot.add('ammo', d.ammo, p.x + 0.6 - k * 1.2, y, p.z + 0.3, { id: id + 'm' + k, queda, amount: AMMO[d.ammo].pack });
      if (!seco) o.itens = [...(o.itens || []), it];
    });
    if (!seco && !g.replay) { g.hud.toast('As armas lendárias estão caindo na zona azul!', COR); g.audio.wind?.(0.6); }
  }
  apaga() { this.on = null; this.root.visible = false; this.marca?.remove(); this.marca = null; }

  // dt: relógio da partida (o mesmo da tempestade)
  update(dt) {
    if (!this.vale || !(dt > 0)) return;
    const g = this.game, seco = dt > 3; // voltou de uma queda de internet
    this.t += dt;
    const n = AZUL.quando.findIndex((q, i) => i >= this.n && this.t >= q && this.t < q + AZUL.aviso + AZUL.fica);
    if (!this.on && n >= 0) { this.n = n + 1; this.comeca(n, seco || this.t > AZUL.quando[n] + 3); }
    else if (!this.on && this.n < AZUL.quando.length && this.t >= AZUL.quando[this.n] + AZUL.aviso + AZUL.fica) { this.comeca(this.n, true); this.n++; this.solta(true); this.apaga(); }
    const o = this.on;
    if (!o) return;
    if (!o.caiu && this.t >= o.cai) this.solta(this.t > o.cai + 4);
    if (this.t >= o.fim) return this.apaga();
    this.mat.uniforms.time.value += Math.min(dt, 0.1);
    this.mat.uniforms.k.value = Math.min(1, (this.t - o.ini) / 0.8, (o.fim - this.t) / 3);
    this.feixe.material.opacity = 0.34 * this.mat.uniforms.k.value * (o.caiu ? 0.5 : 0.85 + 0.15 * Math.sin(this.t * 6));
    // rastro azul de cada arma caindo e o baque no chão
    for (const it of o.itens || []) {
      if (!it.azul) continue;
      if (!it.air) { it.azul = false; if (g.camDist(it) < 90) { g.effects.burst(_p.set(it.x, it.y + 0.3, it.z), 26, [COR, '#bfe6ff', '#ffffff'], { speed: 5, up: 3, size: 0.13, life: 0.7, g: 8 }); g.audio.impact(it, false); } continue; }
      it.vy = Math.max(it.vy, -9.5);
      if ((it.pinga = (it.pinga || 0) - dt) <= 0) { it.pinga = 0.05; g.effects.burst(_p.set(it.x, it.y + 0.4, it.z), 2, [COR, '#ffffff'], { speed: 0.5, up: 0.4, size: 0.24, life: 0.9, g: 0 }); }
    }
  }

  // placa na tela mostrando onde é
  tela(W, H, cam) {
    const o = this.on, g = this.game, p = g.player, d = o ? Math.hypot(o.x - p.pos.x, o.z - p.pos.z) : 0;
    if (!o || g.over || g.replay || g.ctl.scoped || !p.alive || d < AZUL.raio || document.body.classList.contains('cine')) { this.marca?.classList.add('hidden'); return; }
    if (!this.marca) { this.marca = document.createElement('div'); this.marca.className = 'marca azul'; this.marca.style.setProperty('--c', COR); this.marca.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v10M8 13l4 4 4-4"/></svg><span></span>'; $('tags').append(this.marca); }
    _p.set(o.x, o.y + 20, o.z).project(cam);
    const fora = _p.z > 1 || Math.abs(_p.x) > 0.93 || Math.abs(_p.y) > 0.8;
    let x = _p.x, y = _p.y;
    if (_p.z > 1) { x = -x; y = -0.8; }
    if (fora) { const k = Math.max(Math.abs(x) / 0.88, Math.abs(y) / 0.62, 1e-3); x /= k; y /= k; }
    this.marca.classList.remove('hidden');
    this.marca.style.transform = `translate(${((x * 0.5 + 0.5) * W).toFixed(0)}px,${((-y * 0.5 + 0.5) * H).toFixed(0)}px) translate(-50%,-50%)`;
    const s = `${o.caiu ? 'Lendárias' : Math.max(0, Math.ceil(o.cai - this.t)) + 's'} · ${Math.round(d)} m`;
    if (this.txt !== s) this.marca.querySelector('span').textContent = this.txt = s;
  }
  mapa(c, toX, toY, k, s) {
    const o = this.on;
    if (!o) return;
    const x = toX(o.x), y = toY(o.z), pul = 0.75 + 0.25 * Math.sin(this.t * 5);
    c.fillStyle = `rgba(58,168,255,${0.3 * pul})`; c.strokeStyle = COR; c.lineWidth = s * 0.35;
    c.beginPath(); c.arc(x, y, Math.max(s, AZUL.raio * k), 0, 7); c.fill(); c.stroke();
    c.fillStyle = '#ffffff'; c.strokeStyle = '#0c2f66'; c.lineWidth = s * 0.3; c.beginPath(); // estrela
    for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, r = i % 2 ? s * 0.42 : s; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); }
    c.closePath(); c.stroke(); c.fill();
  }
  // para onde o bot que ouviu o chamado deve ir (ou nada)
  chama(a) {
    const o = this.on;
    if (!o || !o.vai.has(a)) return null;
    if (Math.hypot(a.pos.x - o.x, a.pos.z - o.z) < AZUL.raio - 6 || (o.caiu && this.t > o.cai + 25)) { if (o.caiu) o.vai.delete(a); return null; }
    return o;
  }
  dispose() { this.marca?.remove(); this.root.traverse((m) => { m.geometry?.dispose(); m.material?.dispose?.(); }); }
}
