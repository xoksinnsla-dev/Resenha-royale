// A tempestade: fases, dano fora da zona e a parede visível.
import * as THREE from 'three';
import { ZONES, ZONE_START } from './config.js';
import { sorteio } from './regras.js';

// sorteia o próximo círculo dentro do atual
function proxima(rand, terrain, cx, cz, r, nr) {
  const room = Math.max(0, Math.min(r, 260) - nr) * 0.85;
  for (let i = 0; i < 60; i++) {
    const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * room, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    if (Math.hypot(x, z) < 215 && terrain.heightAt(x, z) > 1 && terrain.slopeAt(x, z) < 0.35) return [x, z];
  }
  return [cx, cz];
}
// todos os círculos da partida, na ordem (a zona azul precisa saber antes)
export function circulos(seed, terrain) {
  const R = sorteio(seed ^ 0x20e4), l = [];
  let x = 0, z = 0, r = ZONE_START;
  for (const s of ZONES) { [x, z] = proxima(R, terrain, x, z, r, s.r); r = s.r; l.push({ x, z, r }); }
  return l;
}

export class Zone {
  constructor(game) {
    this.game = game;
    this.cx = 0;
    this.cz = 0;
    this.r = ZONE_START;
    this.phase = 0;
    this.t = 0;
    this.shrinking = false;
    this.done = false;
    this.rand = sorteio(game.seed ^ 0x20e4);
    this.pickNext();
    const geo = new THREE.CylinderGeometry(1, 1, 150, 128, 1, true);
    geo.translate(0, 65, 0);
    this.material = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, radius: { value: this.r }, alto: { value: game.x4 ? 0.2 : 1 } },
      vertexShader: `varying vec3 vW; varying vec2 vU;
        void main(){ vU = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float time; uniform float radius; uniform float alto; varying vec3 vW; varying vec2 vU;
        void main(){
          float arc = vU.x * radius * 6.2831853;
          float wave = sin(arc * 0.35 + sin(vW.y * 0.22 + time * 1.3) * 2.0) * sin(vW.y * 0.5 - time * 2.2 + arc * 0.07);
          float line = smoothstep(0.92, 1.0, sin(vW.y * 1.1 - time * 3.0 + sin(arc * 0.12) * 3.0));
          float low = 1.0 - smoothstep(0.0, 45.0, vW.y);
          vec3 col = mix(vec3(0.42,0.16,0.86), vec3(0.95,0.28,0.78), 0.5 + 0.5 * wave);
          col += line * vec3(0.35, 0.3, 0.55);
          float a = 0.2 + low * 0.24 + line * 0.18 + wave * 0.05;
          a *= 1.0 - smoothstep(70.0 * alto - 8.0 * (1.0 - alto), 135.0 * alto, vW.y); // no 4x4 a parede é baixa: o céu aparece
          a *= 1.0 - smoothstep(215.0, 300.0, radius); // no começo o círculo é maior que a ilha: sem parede
          gl_FragColor = vec4(col, a);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.wall = new THREE.Mesh(geo, this.material);
    this.wall.renderOrder = 3;
    this.wall.frustumCulled = false;
    game.root.add(this.wall);
    this.apply();
  }

  pickNext() {
    const spec = ZONES[this.phase];
    if (!spec) { this.done = true; return; }
    [this.nx, this.nz] = proxima(this.rand, this.game.world.terrain, this.cx, this.cz, this.r, spec.r);
    this.nr = spec.r;
  }

  get spec() { return ZONES[Math.min(this.phase, ZONES.length - 1)]; }
  get dps() { return this.done ? ZONES[ZONES.length - 1].dps : ZONES[Math.max(0, this.phase - (this.shrinking ? 0 : 1))].dps; }
  get timeLeft() { return this.done ? 0 : Math.max(0, (this.shrinking ? this.spec.shrink : this.spec.wait) - this.t); }
  outside(p) { return Math.hypot(p.x - this.cx, p.z - this.cz) > this.r; }

  // devolve um evento quando a fase muda
  update(dt) {
    this.material.uniforms.time.value += dt;
    if (this.done) { this.apply(); return null; }
    this.t += dt;
    let ev = null;
    const spec = this.spec;
    if (!this.shrinking) {
      if (this.t >= spec.wait) {
        this.shrinking = true;
        this.t = 0;
        this.from = { cx: this.cx, cz: this.cz, r: this.r };
        ev = 'shrink';
      }
    } else {
      const u = Math.min(1, this.t / spec.shrink);
      this.cx = this.from.cx + (this.nx - this.from.cx) * u;
      this.cz = this.from.cz + (this.nz - this.from.cz) * u;
      this.r = this.from.r + (this.nr - this.from.r) * u;
      if (u >= 1) {
        this.shrinking = false;
        this.t = 0;
        this.phase++;
        this.pickNext();
        ev = 'phase';
      }
    }
    this.apply();
    return ev;
  }

  apply() {
    const r = Math.max(0.5, this.r);
    this.wall.position.set(this.cx, 0, this.cz);
    this.wall.scale.set(r, 1, r);
    this.material.uniforms.radius.value = r;
  }

  dispose() {
    this.game.root.remove(this.wall);
    this.wall.geometry.dispose();
    this.material.dispose();
  }
}
