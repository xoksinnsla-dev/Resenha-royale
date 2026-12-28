// Efeitos: clarão do tiro, traçantes, faíscas, marcas, cápsulas e confete.
import * as THREE from 'three';
import { CEU } from './environment.js';

function starTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d', { willReadFrequently: true });
  const glow = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  glow.addColorStop(0, 'rgba(255,255,240,1)');
  glow.addColorStop(0.3, 'rgba(255,210,90,.85)');
  glow.addColorStop(1, 'rgba(255,120,20,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(255,240,180,.95)';
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, r = i % 2 ? 14 : i % 4 === 0 ? 62 : 36;
    g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
  }
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function holeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d', { willReadFrequently: true });
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  r.addColorStop(0, 'rgba(10,8,6,.95)');
  r.addColorStop(0.35, 'rgba(30,24,20,.75)');
  r.addColorStop(1, 'rgba(30,24,20,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color();
const _z = new THREE.Vector3(0, 0, 1);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];

export class Effects {
  constructor(scene, terrain) {
    this.scene = scene;
    this.terrain = terrain;
    this.group = new THREE.Group();
    scene.add(this.group);

    // partículas
    const N = (this.N = 700);
    this.parts = [];
    for (let i = 0; i < N; i++) this.parts.push({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0.1, g: 9, drag: 1, spin: 0, a: 0, flat: 1, bounce: 0, ground: -99 });
    this.pmesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), N);
    this.pmesh.frustumCulled = false;
    this.pmesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3).fill(1), 3);
    this.pmesh.count = 0;
    this.group.add(this.pmesh);
    this.cursor = 0;

    // traçantes
    const tg = new THREE.BoxGeometry(1, 1, 1);
    tg.translate(0, 0, 0.5);
    this.tracers = [];
    for (let i = 0; i < 60; i++) {
      const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      m.visible = false;
      m.frustumCulled = false;
      this.group.add(m);
      this.tracers.push({ m, t: 0, dist: 0, from: new THREE.Vector3(), dir: new THREE.Vector3(), width: 0.03 });
    }
    this.tcur = 0;

    // clarões
    this.flashTex = starTexture();
    this.flashes = [];
    this.light = new THREE.PointLight('#ffb347', 0, 14, 1.6);
    this.group.add(this.light);

    // marcas de tiro
    const holeMat = new THREE.MeshBasicMaterial({ map: holeTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.holes = [];
    const hg = new THREE.PlaneGeometry(0.16, 0.16);
    for (let i = 0; i < 90; i++) {
      const m = new THREE.Mesh(hg, holeMat);
      m.visible = false;
      this.group.add(m);
      this.holes.push(m);
    }
    this.hcur = 0;
  }

  spawn(o) {
    const p = this.parts[this.cursor];
    this.cursor = (this.cursor + 1) % this.N;
    Object.assign(p, { g: 9, drag: 1, spin: rnd(-12, 12), a: rnd(0, 6), flat: 1, bounce: 0, ground: -99 }, o);
    p.max = p.life;
    p.color = o.color;
    return p;
  }

  burst(pos, n, colors, { speed = 3, up = 1.5, size = 0.07, life = 0.5, g = 10, flat = 1, drag = 1.5, ground = -99 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), e = rnd(-0.4, 1.2), v = rnd(speed * 0.35, speed);
      this.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: Math.cos(a) * Math.cos(e) * v, vy: Math.sin(e) * v + up, vz: Math.sin(a) * Math.cos(e) * v, size: rnd(size * 0.6, size * 1.3), life: rnd(life * 0.6, life * 1.3), g, flat, drag, ground, color: pick(colors) });
    }
  }

  impact(point, normal, kind, near = true) {
    const n = near ? 1 : 0.4;
    if (kind === 'body') {
      this.burst(point, Math.round(10 * n), ['#fff275', '#ffffff', '#ff8ad8', '#7ae7ff'], { speed: 3.2, up: 1, size: 0.07, life: 0.35, g: 6 });
      return;
    }
    if (kind === 'shield') {
      this.burst(point, Math.round(10 * n), ['#6fd6ff', '#c8f3ff', '#3fa9ff'], { speed: 3.5, up: 1, size: 0.06, life: 0.35, g: 4 });
      return;
    }
    const colors = kind === 'ground' ? ['#9a7a4a', '#7a9a45', '#c2a774', '#6c5434'] : kind === 'water' ? ['#dff8ff', '#9fe3f5', '#ffffff'] : ['#d8d2c4', '#a8a196', '#8d8478'];
    this.burst(point, Math.round(7 * n), colors, { speed: 2.4, up: kind === 'water' ? 3 : 1.4, size: 0.08, life: 0.5 });
    if (kind === 'wall') this.burst(point, Math.round(4 * n), ['#ffd45a', '#ffffff'], { speed: 5, up: 0.5, size: 0.035, life: 0.18, g: 8 });
    if (normal && kind !== 'water') {
      const h = this.holes[this.hcur];
      this.hcur = (this.hcur + 1) % this.holes.length;
      h.position.set(point.x + normal.x * 0.012, point.y + normal.y * 0.012, point.z + normal.z * 0.012);
      h.quaternion.setFromUnitVectors(_z, normal);
      h.scale.setScalar(rnd(0.8, 1.25));
      h.visible = true;
    }
  }

  confetti(pos, n = 90) {
    const colors = ['#ff3d73', '#ffd23f', '#3b5bff', '#3fe08f', '#b45cff', '#ff8a1f', '#ffffff'];
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), v = rnd(0.5, 3.4);
      this.spawn({ x: pos.x + rnd(-0.2, 0.2), y: pos.y + rnd(0, 0.6), z: pos.z + rnd(-0.2, 0.2), vx: Math.cos(a) * v, vy: rnd(2, 6.5), vz: Math.sin(a) * v, size: rnd(0.05, 0.09), life: rnd(1.2, 2.4), g: 7, drag: 2.2, flat: 0.18, color: pick(colors), spin: rnd(-18, 18) });
    }
  }

  sparkle(pos, color) {
    for (let i = 0; i < 16; i++) {
      const a = rnd(0, Math.PI * 2), r = rnd(0.3, 0.55);
      this.spawn({ x: pos.x + Math.cos(a) * r, y: pos.y + rnd(0, 1.3), z: pos.z + Math.sin(a) * r, vx: 0, vy: rnd(0.5, 1.4), vz: 0, size: rnd(0.04, 0.08), life: rnd(0.4, 0.9), g: -0.5, drag: 0.4, color: Math.random() < 0.3 ? '#ffffff' : color });
    }
  }

  dust(pos, n = 5) {
    this.burst(pos, n, CEU.noite.value > 0.5 ? ['#5c5a5e', '#4c4a50', '#6b6868'] : ['#d8cfb8', '#c2b596', '#e8e1cf'], { speed: 1.4, up: 0.4, size: 0.1, life: 0.45, g: 1, drag: 3 });
  }

  casing(pos, rightX, rightZ, floor) {
    const v = rnd(1.6, 2.6);
    this.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: rightX * v + rnd(-0.3, 0.3), vy: rnd(1.8, 3), vz: rightZ * v + rnd(-0.3, 0.3), size: 0.035, life: 1.1, g: 11, drag: 0.3, flat: 2.4, color: '#e8b64c', bounce: 0.4, ground: floor });
  }

  tracer(from, to, color = '#ffe08a', width = 0.028) {
    const t = this.tracers[this.tcur];
    this.tcur = (this.tcur + 1) % this.tracers.length;
    t.from.copy(from);
    t.dir.subVectors(to, from);
    t.dist = t.dir.length();
    if (t.dist < 1.2) return;
    t.dir.divideScalar(t.dist);
    t.t = 0;
    t.width = width;
    t.m.material.color.set(color);
    t.m.quaternion.setFromUnitVectors(_z, t.dir);
    t.m.visible = true;
    t.m.position.copy(from);
    t.m.scale.set(width, width, 0.01);
  }

  flash(weapon, muzzle, scale = 1, light = true) {
    let s = weapon.userData.flash;
    if (!s) {
      s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
      weapon.add(s);
      weapon.userData.flash = s;
    }
    s.position.set(muzzle.x, muzzle.y, muzzle.z + 0.08);
    s.material.rotation = rnd(0, 6.3);
    s.scale.setScalar(rnd(0.32, 0.46) * scale);
    s.visible = true;
    s.userData.t = 0.05;
    if (!this.flashes.includes(s)) this.flashes.push(s);
    if (light) {
      weapon.updateWorldMatrix(true, false);
      this.light.position.copy(s.position).applyMatrix4(weapon.matrixWorld);
      this.light.intensity = 9 * scale;
    }
  }

  update(dt) {
    let n = 0;
    const col = this.pmesh.instanceColor;
    for (const p of this.parts) {
      if (p.life <= 0) continue;
      p.life -= dt;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k; p.vz *= k;
      p.vy = p.vy * (p.drag > 1.8 ? k : 1) - p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.a += p.spin * dt;
      if (p.ground > -90 && p.y < p.ground) {
        p.y = p.ground;
        p.vy = -p.vy * p.bounce;
        p.vx *= 0.6; p.vz *= 0.6; p.spin *= 0.5;
      }
      const f = Math.min(1, (p.life / p.max) * 2.5);
      const s = p.size * f;
      _e.set(p.a, p.a * 0.7, p.a * 0.3);
      _q.setFromEuler(_e);
      _m.compose(_p.set(p.x, p.y, p.z), _q, _s.set(s, s * p.flat, s));
      this.pmesh.setMatrixAt(n, _m);
      _c.set(p.color);
      col.setXYZ(n, _c.r, _c.g, _c.b);
      n++;
    }
    this.pmesh.count = n;
    this.pmesh.instanceMatrix.needsUpdate = true;
    col.needsUpdate = true;

    for (const t of this.tracers) {
      if (!t.m.visible) continue;
      t.t += dt;
      const head = t.t * 260, tail = Math.max(0, head - 7);
      if (tail >= t.dist) { t.m.visible = false; continue; }
      const end = Math.min(head, t.dist);
      t.m.position.copy(t.from).addScaledVector(t.dir, tail);
      t.m.scale.set(t.width, t.width, Math.max(0.05, end - tail));
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const s = this.flashes[i];
      s.userData.t -= dt;
      if (s.userData.t <= 0) { s.visible = false; this.flashes.splice(i, 1); }
    }
    this.light.intensity *= Math.exp(-dt * 28);
  }

  clear() {
    for (const p of this.parts) p.life = 0;
    for (const t of this.tracers) t.m.visible = false;
    for (const h of this.holes) h.visible = false;
    for (const s of this.flashes) s.visible = false;
    this.flashes.length = 0;
    this.pmesh.count = 0;
  }

  // libera a memória de vídeo quando a partida ou o lobby acaba
  dispose() {
    this.clear();
    this.group.traverse((o) => {
      o.geometry?.dispose();
      if (o.material) { o.material.map?.dispose(); o.material.dispose(); }
    });
    this.flashTex.dispose();
    this.group.removeFromParent();
  }
}
