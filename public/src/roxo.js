// Baú roxo: três por partida, no lugar de três baús comuns. Dá R.P. para quem abrir, além de saque bom.
import * as THREE from 'three';
import { chestGeometry } from './weapons.js';
import { propMaterial } from './assets.js';
import { BAU, sorteio } from './regras.js';

const _p = new THREE.Vector3(), ROXO = '#a45cff';
const CORES = { '#9a5a2e': '#5a27b8', '#6e3c1c': '#371573', '#f2b632': '#ffcf4a', '#ffd95a': '#7cf2ff', '#5a3a12': '#1d5a78', '#a9652f': '#6c33d6', '#b4713a': '#7a41e6', '#bd7b40': '#8d57f2' };
// coluna de luz roxa que some lá em cima
function cone() {
  const g = new THREE.CylinderGeometry(0.42, 0.42, 30, 14, 4, true).translate(0, 15, 0), p = g.attributes.position, c = new Float32Array(p.count * 4), k = new THREE.Color('#8a35ff');
  for (let i = 0; i < p.count; i++) { c[i * 4] = k.r; c[i * 4 + 1] = k.g; c[i * 4 + 2] = k.b; c[i * 4 + 3] = 0.5 * (1 - p.getY(i) / 30) ** 1.3; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g;
}
let moeda = null;
function fazMoeda() {
  if (moeda) return moeda;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ffcf33'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#a86a00'; g.lineWidth = 9; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.stroke();
  g.fillStyle = '#7a3a00'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '400 50px "Lilita One", system-ui, sans-serif'; g.fillText('RP', 64, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const lado = new THREE.MeshLambertMaterial({ color: '#d99500', emissive: '#4a2e00' }), face = new THREE.MeshLambertMaterial({ map: t, emissive: '#5a3a00' });
  return (moeda = { g: new THREE.CylinderGeometry(0.24, 0.24, 0.05, 26).rotateX(Math.PI / 2), m: [lado, face, face] });
}

export class Roxos {
  constructor(game) {
    this.game = game; this.l = [];
    this.root = new THREE.Group(); game.root.add(this.root);
    const C = game.loot.chests;
    if (game.x4 || C.length < 12) return;
    // longe um do outro e nunca na praia
    const R = sorteio(game.seed ^ 0x9b10), geo = chestGeometry(CORES), M = fazMoeda();
    for (let i = 0; i < 400 && this.l.length < BAU.n; i++) {
      const c = C[(R() * C.length) | 0];
      if (c.roxo != null || Math.hypot(c.x, c.z) > 210 || this.l.some((o) => Math.hypot(o.c.x - c.x, o.c.z - c.z) < (i < 250 ? 90 : 30))) continue;
      const g = new THREE.Group(), base = new THREE.Mesh(geo.base, propMaterial()), tampa = new THREE.Mesh(geo.lid, propMaterial());
      tampa.position.set(0, 0.45, -0.3); g.add(base, tampa); g.scale.setScalar(1.12); g.position.set(c.x, c.y, c.z); g.rotation.y = c.ry;
      const luz = new THREE.Mesh((this.gl ||= cone()), (this.ml ||= new THREE.MeshBasicMaterial({ color: '#ffffff', vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })));
      luz.position.copy(g.position);
      const mo = new THREE.Mesh(M.g, M.m); mo.position.set(c.x, c.y + 1.15, c.z);
      this.root.add(g, luz, mo);
      c.roxo = this.l.length;
      this.l.push({ c, g, tampa, luz, mo, t: 0, pinga: 0 });
      game.loot.setChest(c, c.i); // some com o baú dourado que estava aqui
    }
  }
  // alguém abriu; quem é o dono do aparelho pede o prêmio
  abriu(c, a) {
    const g = this.game, o = this.l[c.roxo];
    if (!o) return;
    g.effects.burst(_p.set(c.x, c.y + 0.7, c.z), 46, [ROXO, '#d9b8ff', '#ffcf4a', '#ffffff'], { speed: 4.5, up: 4, size: 0.09, life: 1.1, g: 7 });
    if (!a?.isPlayer || g.replay) return;
    g.audio.victory();
    g.premioBau?.(c.roxo);
  }
  // resposta: quanto caiu na conta
  recebeu(rp, porque) {
    const g = this.game;
    if (rp > 0) { g.hud.banner(`+${rp} R.P.`, 'Prêmio do baú roxo, já está na sua conta', '#c99bff', 3.4); g.manda('G', g.player.id, rp); }
    else g.hud.toast(porque || 'Este baú roxo não deu R.P.', '#d9b8ff');
  }
  update(dt) {
    const g = this.game;
    for (const o of this.l) {
      if (o.c.opened) {
        if (o.t < 1.4) { o.t += dt; const k = Math.min(1, o.t * 2.4), e = 1 - (1 - k) ** 3; o.tampa.rotation.x = -1.95 * e; o.mo.position.y = o.c.y + 1.15 + o.t * 1.6; o.mo.scale.setScalar(Math.max(0.01, 1 - Math.max(0, o.t - 0.7) / 0.7)); o.mo.rotation.y += dt * 14; o.luz.visible = o.t < 0.5; if (o.t >= 1.4) o.mo.visible = false; }
        continue;
      }
      const d = g.camDist(o.c), on = d < 150;
      o.luz.visible = on; o.g.visible = o.mo.visible = d < g.view + 8;
      if (!on) continue;
      o.luz.scale.set(1 + Math.sin(g.time * 3) * 0.12, 1, 1 + Math.sin(g.time * 3) * 0.12);
      o.mo.rotation.y = g.time * 2.2; o.mo.position.y = o.c.y + 1.15 + Math.sin(g.time * 2.4) * 0.07;
      if (d < 40 && (o.pinga -= dt) <= 0) { o.pinga = 0.16; g.effects.burst(_p.set(o.c.x + Math.random() - 0.5, o.c.y + 0.4 + Math.random() * 0.5, o.c.z + Math.random() - 0.5), 1, [ROXO, '#ffcf4a'], { speed: 0.3, up: 0.9, size: 0.07, life: 0.9, g: -0.6 }); }
    }
  }
  mapa(c, toX, toY, s, perto) {
    for (const o of this.l) {
      if (o.c.opened || !perto(o.c)) continue;
      const x = toX(o.c.x), y = toY(o.c.z);
      c.fillStyle = ROXO; c.strokeStyle = '#ffcf4a'; c.lineWidth = s * 0.3; c.beginPath(); c.roundRect(x - s, y - s * 0.7, s * 2, s * 1.4, s * 0.3); c.fill(); c.stroke();
      c.fillStyle = '#ffcf4a'; c.fillRect(x - s * 0.25, y - s * 0.35, s * 0.5, s * 0.7);
    }
  }
  dispose() { this.gl?.dispose(); this.ml?.dispose(); for (const o of this.l) { o.g.children[0].geometry.dispose(); o.tampa.geometry.dispose(); } }
}
