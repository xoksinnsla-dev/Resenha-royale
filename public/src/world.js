// Monta o mapa inteiro e cuida do que aparece a cada quadro.
import * as THREE from 'three';
import { Terrain } from './terrain.js';
import { Colliders } from './collision.js';
import { Builder, CHUNK } from './structures.js';
import * as P from './pois.js';
import { arrumaBaus } from './baus.js';
import { poeOrelhoes } from './orelhoes.js';
import { poeCaixas } from './caixas.js';
import { aguaFonte, FONTE } from './fonte.js';
import { poeIlha } from './largada.js';
import { poeFesta } from './enfeites.js';
import { FESTA } from './temporada.js';
import { mexeOndas } from './ondas.js';
import { parque, animado } from './parque.js';
import { scatter, buildVegetation } from './vegetation.js';
import { makeSky, makeWater, HORIZON, SUN_DIR, WIND } from './environment.js';
import { NavGrid } from './nav.js';
import { propMaterial } from './assets.js';
import { HALF, POIS, smooth, lerp } from './layout.js';

const nextFrame = () => new Promise((r) => setTimeout(r, 30));

// sombra das casas e árvores pintada direto no chão (o celular não calcula sombra ao vivo do cenário)
function bakeShadows(g, terrain, colliders, plants, models) {
  const kx = SUN_DIR.x / SUN_DIR.y, kz = SUN_DIR.z / SUN_DIR.y;
  g.beginPath();
  for (const b of colliders.boxes) {
    const y = terrain.heightAt((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2), hi = Math.min(45, b.y1 - y), lo = Math.max(0, b.y0 - y);
    if (hi < 0.35) continue;
    const ax = lo * kx, az = lo * kz, ox = hi * kx, oz = hi * kz;
    g.moveTo(b.x1 - ax, b.z1 - az); g.lineTo(b.x0 - ax, b.z1 - az); g.lineTo(b.x0 - ox, b.z1 - oz);
    g.lineTo(b.x0 - ox, b.z0 - oz); g.lineTo(b.x1 - ox, b.z0 - oz); g.lineTo(b.x1 - ax, b.z0 - az); g.closePath();
  }
  const dir = Math.atan2(kz, kx);
  for (const p of plants) {
    if (p.type === 'corn' || p.type === 'cabbage' || p.type.startsWith('flower')) continue;
    const palm = p.type === 'palm', size = palm ? [4.2, 6, 4.2] : models.info(p.type).size;
    const h = size[1] * p.s, r = (Math.max(size[0], size[2]) / 2) * p.s * 0.86, c = p.type.startsWith('tree') || palm ? h * 0.62 : h * 0.35;
    const x = p.x - c * kx, z = p.z - c * kz, l = r + h * 0.16;
    g.moveTo(x + Math.cos(dir) * l, z + Math.sin(dir) * l);
    g.ellipse(x, z, l, r, dir, 0, Math.PI * 2);
    if (c > 2) { const w = 0.16; g.moveTo(p.x + w, p.z + w); g.lineTo(p.x - w, p.z + w); g.lineTo(x - w, z + w); g.lineTo(x - w, z - w); g.lineTo(x + w, z - w); g.lineTo(p.x + w, p.z - w); g.closePath(); }
  }
  g.globalCompositeOperation = 'destination-out'; // fica no alfa: o clima liga e desliga a sombra
  g.fillStyle = 'rgba(0,0,0,.4)';
  g.fill();
}

// paredes escurecem perto do chão, como acontece onde a luz não alcança
function groundAO(batch, terrain) {
  const { pos, nrm, col } = batch;
  for (let i = 0; i < pos.length; i += 3) {
    const h = pos[i + 1] - terrain.heightAt(pos[i], pos[i + 2]);
    let k = 1;
    if (Math.abs(nrm[i + 1]) < 0.6 && h < 1.5) k = 0.66 + 0.34 * smooth(-0.1, 1.5, h);
    else if (nrm[i + 1] < -0.6) k = 0.72;
    if (k < 1) { col[i] *= k; col[i + 1] *= k; col[i + 2] *= k * 1.02; }
  }
}

export async function buildWorld(models, quality, progress = () => {}) {
  progress(0.05, 'Levantando a ilha…');
  await nextFrame();
  const terrain = new Terrain();
  const colliders = new Colliders(8);
  const B = new Builder(terrain, models, colliders);
  progress(0.2, 'Construindo a vila e a cidade…');
  await nextFrame();
  P.vila(B);
  P.cidade(B);
  P.morro(B);
  P.floresta(B);
  P.praia(B);
  progress(0.34, 'Montando a arena e o quartel…');
  await nextFrame();
  P.arena(B);
  P.quartel(B);
  P.porto(B);
  P.fazenda(B);
  P.torre(B);
  P.sapazana(B);
  parque(B);
  P.extras(B);
  poeOrelhoes(B);
  poeCaixas(B);
  poeIlha(B);
  const tb = performance.now();
  arrumaBaus(B);
  window.__baus = { ms: performance.now() - tb, l: B.chests };
  progress(0.45, 'Plantando a floresta…');
  await nextFrame();
  scatter(B);
  if (FESTA) poeFesta(B);
  const veg = buildVegetation(B, quality);
  progress(0.6, 'Pintando as ruas…');
  await nextFrame();
  if (quality === 0) terrain.paintOps.push((g) => bakeShadows(g, terrain, colliders, B.plants, models));
  const canvas = terrain.paint(quality > 0 ? 2048 : 1024);
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  progress(0.74, 'Subindo as paredes…');
  await nextFrame();

  const group = new THREE.Group();
  for (const m of terrain.buildMeshes(tex)) group.add(m);
  const chunks = [];
  for (const [key, batch] of B.batches) {
    if (batch.empty) continue;
    groundAO(batch, terrain);
    const mesh = batch.mesh(propMaterial(), { cast: true, receive: true });
    mesh.userData = { cx: -HALF + (key % 8) * CHUNK + CHUNK / 2, cz: -HALF + Math.floor(key / 8) * CHUNK + CHUNK / 2 };
    const geo = mesh.geometry;
    geo.computeBoundingSphere(); geo.computeBoundingBox();
    for (const a of [...Object.values(geo.attributes), geo.index]) a?.onUpload?.(function () { this.array = null; });
    chunks.push(mesh);
    group.add(mesh);
  }
  for (const s of B.signs) group.add(s);
  for (const m of veg) group.add(m);
  const water = makeWater(terrain, quality);
  group.add(water.group);
  const sky = makeSky(quality);
  if (window.__gfx?.level) sky.visible = false; // modo mínimo: céu liso
  group.add(sky);
  const animated = makeAnimated(B.animated, group, quality);
  progress(0.85, 'Traçando as rotas dos bots…');
  await nextFrame();
  const nav = new NavGrid(terrain, colliders), fonte = B.fonte;
  nav.fecha(fonte.x, fonte.z, 3.9);
  const minimap = makeMinimap(terrain, canvas, B);
  progress(0.95, 'Quase lá…');
  await nextFrame();

  return {
    group, terrain, colliders, nav, minimap, sky, water,
    // linha d'água naquele ponto (mar ou fonte) e o fundo de verdade; null fora da água
    agua(x, z) { if (Math.abs(x - fonte.x) < 3.2 && Math.abs(z - fonte.z) < 3.2 && Math.hypot(x - fonte.x, z - fonte.z) < FONTE.r + 0.05) return fonte.y + FONTE.agua; return terrain.heightAt(x, z) < -0.03 ? 0 : null; },
    fundo(x, z) { if (Math.abs(x - fonte.x) < 3.2 && Math.abs(z - fonte.z) < 3.2 && Math.hypot(x - fonte.x, z - fonte.z) < FONTE.r + 0.05) return fonte.y + FONTE.agua - 1.9; return terrain.heightAt(x, z); },
    loots: B.loots, chests: B.chests, plants: B.plants, club: B.sapazanaClub, postes: B.postes, casas: B.casas, nevoa: 1,
    update(t, dt, camera, view, fog) {
      const px = camera.position.x, pz = camera.position.z, high = smooth(25, 110, camera.position.y);
      const far = lerp(view, window.__gfx?.lite ? [520, 420, 320][window.__gfx.level] : 1100, high);
      const nv = this.nevoa; // chuva e noite encurtam a vista
      if (fog) { fog.near = far * lerp(0.3, 0.55, high) * nv * nv; fog.far = far * nv; }
      sky.position.copy(camera.position);
      sky.material.uniforms.time.value = WIND.value = t;
      water.material.uniforms.time.value = t; mexeOndas(dt);
      water.material.uniforms.fogNear.value = far * lerp(0.35, 0.6, high) * nv * nv;
      water.material.uniforms.fogFar.value = far * 1.15 * nv;
      for (const m of chunks) {
        const d = Math.hypot(m.userData.cx - px, m.userData.cz - pz);
        m.visible = d < far + 55;
        m.castShadow = d < 105;
      }
      for (const m of veg) {
        const d = Math.hypot(m.userData.cx - px, m.userData.cz - pz);
        if (m.userData.kind === 'grass') m.visible = d < view * 0.2 + 48 && camera.position.y < 45;
        else {
          m.visible = d < far * 0.86 + 55;
          m.castShadow = d < 72;
        }
      }
      animated.update(t, dt, px, pz);
    },
    poiAt(x, z) {
      for (const p of POIS) if (Math.hypot(x - p.x, z - p.z) < p.r) return p;
      return null;
    },
  };
}

function makeAnimated(list, group, quality = 1) {
  const items = [];
  const basic = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, ...opts });
  for (const a of list) {
    const g = new THREE.Group();
    g.position.set(a.x, a.y, a.z);
    group.add(g);
    const mexe = animado(a, g);
    if (mexe) { items.push({ a, g, update: mexe }); continue; }
    if (a.type === 'fountain') {
      const mexeAgua = aguaFonte(g, (window.__gfx?.lite ?? false) || quality === 0);
      items.push({ a, g, update(t, dt, d) { mexeAgua(t, d, innerHeight * Math.min(2, devicePixelRatio || 1) * 0.9); } });
    } else if (a.type === 'fire') {
      const flames = [['#ff5a1f', 0.55, 1.2], ['#ff9f1c', 0.4, 0.95], ['#ffe066', 0.24, 0.65]].map(([c, r, h]) => {
        const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), basic(c, { transparent: true, opacity: 0.85, depthWrite: false }));
        m.position.y = h / 2;
        g.add(m);
        return m;
      });
      const glow = new THREE.Mesh(new THREE.CircleGeometry(3.2, 24), basic('#ff9430', { transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = -0.18;
      g.add(glow);
      items.push({ a, g, update(t) {
        flames.forEach((f, i) => {
          f.scale.set(1 + Math.sin(t * 13 + i) * 0.12, 1 + Math.sin(t * 9 + i * 2) * 0.22 + Math.sin(t * 23 + i) * 0.1, 1 + Math.cos(t * 11 + i) * 0.12);
          f.rotation.y = t * (1 + i);
        });
        glow.scale.setScalar(1 + Math.sin(t * 8) * 0.06);
      } });
    } else if (a.type === 'windmill') {
      const rotor = new THREE.Group();
      const wood = new THREE.MeshLambertMaterial({ color: '#8a5a36' }), cloth = new THREE.MeshLambertMaterial({ color: '#f7f1e3' });
      for (let i = 0; i < 4; i++) {
        const arm = new THREE.Group();
        const spar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.6, 0.1), wood);
        spar.position.y = 2.3;
        const sail = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.4, 0.05), cloth);
        sail.position.set(0.5, 2.8, 0);
        spar.castShadow = sail.castShadow = true;
        arm.add(spar, sail);
        arm.rotation.z = (i * Math.PI) / 2;
        rotor.add(arm);
      }
      rotor.position.z = 0.45;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.6, 10), wood);
      hub.rotation.x = Math.PI / 2;
      hub.position.z = 0.3;
      g.add(rotor, hub);
      items.push({ a, g, update(t) { rotor.rotation.z = -t * 0.7; } });
    } else if (a.type === 'disco') {
      // globo e fachos coloridos na porta da The Choice
      const globe = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), basic('#e9f4ff', { wireframe: true }));
      globe.position.y = 4.4;
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48, 1), basic('#9fb4d8'));
      core.position.y = 4.4;
      const beams = ['#ff3dd0', '#2ee6ff', '#ffd23f', '#7cff6b'].map((c) => {
        const m = new THREE.Mesh(new THREE.ConeGeometry(0.9, 4.6, 12, 1, true).translate(0, -2.3, 0), basic(c, { transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
        m.position.y = 4.4;
        g.add(m);
        return m;
      });
      g.add(globe, core);
      items.push({ a, g, update(t) {
        globe.rotation.y = core.rotation.y = t * 1.6;
        beams.forEach((b, i) => { const an = t * 1.9 + (i * Math.PI) / 2; b.rotation.set(Math.sin(an) * 0.62, 0, Math.cos(an) * 0.62); });
      } });
    } else if (a.type === 'beacon') {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), basic('#ff2233'));
      g.add(lamp);
      items.push({ a, g, update(t) { lamp.visible = t % 1.4 < 0.7; } });
    }
  }
  return {
    update(t, dt, px, pz) {
      for (const it of items) {
        const d = Math.hypot(it.a.x - px, it.a.z - pz);
        it.g.visible = d < 260 || it.a.type === 'beacon';
        if (d < 160 || it.a.type === 'beacon') it.update(t, dt, d);
      }
    },
  };
}

function makeMinimap(terrain, ground, B) {
  const S = 1024, k = S / (HALF * 2);
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#18222c';
  g.fillRect(0, 0, S, S);
  g.drawImage(ground, 0, 0, S, S);
  const wn = 320, water = document.createElement('canvas');
  water.width = water.height = wn;
  const wg = water.getContext('2d', { willReadFrequently: true }), img = wg.createImageData(wn, wn);
  for (let j = 0; j < wn; j++) for (let i = 0; i < wn; i++) {
    const h = terrain.heightAt(-HALF + ((i + 0.5) / wn) * HALF * 2, -HALF + ((j + 0.5) / wn) * HALF * 2);
    if (h >= 0) continue;
    const d = Math.min(1, -h / 4), o = (j * wn + i) * 4;
    img.data.set([80 - 50 * d, 205 - 85 * d, 222 - 42 * d, 255], o);
  }
  wg.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = true;
  g.drawImage(water, 0, 0, S, S);
  g.save();
  g.setTransform(k, 0, 0, k, HALF * k, HALF * k);
  for (const p of B.plants) {
    if (!p.type.startsWith('tree') && p.type !== 'palm') continue;
    g.fillStyle = 'rgba(35,100,40,.75)';
    g.beginPath(); g.arc(p.x, p.z, 1.8 * p.s, 0, 7); g.fill();
  }
  for (const f of B.footprints) {
    g.fillStyle = f.color;
    g.fillRect(f.x - f.w / 2, f.z - f.d / 2, f.w, f.d);
    g.strokeStyle = 'rgba(20,20,30,.6)'; g.lineWidth = 0.7;
    g.strokeRect(f.x - f.w / 2, f.z - f.d / 2, f.w, f.d);
  }
  g.restore();
  return cv;
}

export { HORIZON };
