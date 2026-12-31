// Malhas das armas (assets 3D), itens coletáveis e baús.
import * as THREE from 'three';
import { Batch, propMaterial } from './assets.js';
import { AMMO, RARITY, WEAPONS } from './config.js';
import { brancaMesh } from './brancas.js';

const glowMats = [];
function weaponMaterial(rarity) {
  if (!rarity) return propMaterial();
  if (!glowMats[rarity]) {
    glowMats[rarity] = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.15, emissive: new THREE.Color(RARITY[rarity].color), emissiveIntensity: 0.045 });
  }
  return glowMats[rarity];
}

export function weaponMeta(models, type) {
  const m = models.info(type).meta;
  return {
    muzzle: new THREE.Vector3(...m.muzzle),
    left: m.left ? new THREE.Vector3(...m.left) : null,
    eject: new THREE.Vector3(...(m.eject || [0.04, 0.12, 0.1])),
  };
}

export function weaponMesh(models, type, rarity = 0) {
  if (WEAPONS[type].melee) return brancaMesh(type, rarity);
  const mesh = new THREE.Mesh(models.geometry(type), weaponMaterial(rarity));
  mesh.castShadow = true;
  mesh.userData.type = type;
  return mesh;
}

// ------------------------------------------------------------------ itens
function coxinha() {
  const b = new Batch();
  b.cyl(0, 0, 0, 0.09, 0.17, 0.06, '#c9741f', 14, false, true);
  b.cyl(0, 0.06, 0, 0.17, 0.14, 0.09, '#dd8a27', 14, false);
  b.cyl(0, 0.15, 0, 0.14, 0.07, 0.1, '#e69a30', 14, false);
  b.cyl(0, 0.25, 0, 0.07, 0.012, 0.09, '#d98420', 14);
  return b.build();
}
function guarana() {
  const b = new Batch();
  b.cyl(0, 0, 0, 0.1, 0.12, 0.03, '#c9ced6', 14, false, true);
  b.cyl(0, 0.03, 0, 0.12, 0.12, 0.09, '#1f8a46', 14, false);
  b.cyl(0, 0.12, 0, 0.122, 0.122, 0.08, '#e02a33', 14, false);
  b.cyl(0, 0.2, 0, 0.12, 0.12, 0.09, '#1f8a46', 14, false);
  b.cyl(0, 0.29, 0, 0.12, 0.1, 0.03, '#d9dee5', 14);
  b.cyl(0.02, 0.32, 0, 0.035, 0.035, 0.012, '#8d949e', 8);
  return b.build();
}
// caixinha de achocolatado com canudo (embalagem inventada para o jogo)
function choco() {
  const b = new Batch();
  b.box(-0.1, 0, -0.07, 0.1, 0.27, 0.07, '#5b3220');
  b.box(-0.102, 0.05, -0.072, 0.102, 0.17, 0.072, '#f3e3c8');
  b.box(-0.102, 0.17, -0.072, 0.102, 0.19, 0.072, '#2fb7a8');
  b.box(-0.045, 0.075, 0.072, 0.045, 0.145, 0.076, '#7a4427');
  b.box(-0.02, 0.095, 0.076, 0.02, 0.125, 0.079, '#fff7ea');
  b.box(-0.1, 0.27, -0.012, 0.1, 0.3, 0.012, '#47261a');
  b.cyl(0.055, 0.27, 0.035, 0.012, 0.012, 0.13, '#2fb7a8', 8);
  b.beam([0.055, 0.395, 0.035], [0.11, 0.43, 0.035], 0.02, '#2fb7a8');
  return b.build();
}
function marmita() {
  const b = new Batch();
  b.box(-0.2, 0, -0.14, 0.2, 0.12, 0.14, '#b9c1cb');
  b.box(-0.22, 0.12, -0.16, 0.22, 0.155, 0.16, '#e6ebf1');
  b.box(-0.12, 0.155, -0.08, 0.12, 0.168, 0.08, '#ffc233');
  b.box(-0.035, 0.168, -0.06, 0.035, 0.175, 0.06, '#e02a33');
  b.box(-0.06, 0.168, -0.035, 0.06, 0.176, 0.035, '#e02a33');
  return b.build();
}
function ammoBox(color) {
  const b = new Batch();
  b.box(-0.17, 0, -0.11, 0.17, 0.19, 0.11, '#4b5236');
  b.box(-0.175, 0.11, -0.115, 0.175, 0.16, 0.115, color);
  b.box(-0.06, 0.19, -0.02, 0.06, 0.215, 0.02, '#2c3020');
  for (let i = -1; i <= 1; i++) {
    b.cyl(i * 0.07, 0.035, 0.112, 0.02, 0.02, 0.05, '#e8b64c', 6);
  }
  return b.build();
}

const itemCache = new Map();
export function itemGeometry(models, kind, type) {
  const key = kind + ':' + type;
  let g = itemCache.get(key);
  if (g) return g;
  if (kind === 'weapon') g = models.geometry(type);
  else if (kind === 'ammo') g = ammoBox(AMMO[type].color);
  else g = type === 'coxinha' ? coxinha() : type === 'guarana' ? guarana() : type === 'choco' ? choco() : marmita();
  itemCache.set(key, g);
  return g;
}

// ------------------------------------------------------------------ baú
export function chestGeometry(troca = null) {
  const cor = (c) => troca?.[c] || c;
  const base = new Batch();
  base.box(-0.46, 0, -0.3, 0.46, 0.44, 0.3, cor('#9a5a2e'));
  for (const y of [0.1, 0.24]) {
    base.box(-0.462, y, -0.302, 0.462, y + 0.015, 0.302, cor('#6e3c1c'));
  }
  for (const x of [-0.47, 0.37]) {
    base.box(x, -0.005, -0.315, x + 0.1, 0.45, 0.315, cor('#f2b632'));
  }
  base.box(-0.47, 0.4, -0.315, 0.47, 0.45, 0.315, cor('#f2b632'));
  base.box(-0.08, 0.24, 0.3, 0.08, 0.4, 0.34, cor('#ffd95a'));
  base.box(-0.02, 0.29, 0.34, 0.02, 0.33, 0.35, cor('#5a3a12'));
  // tampa (origem na dobradiça, atrás)
  const lid = new Batch();
  lid.box(-0.46, 0, 0, 0.46, 0.14, 0.6, cor('#a9652f'));
  lid.box(-0.46, 0.14, 0.08, 0.46, 0.21, 0.52, cor('#b4713a'));
  lid.box(-0.46, 0.21, 0.18, 0.46, 0.25, 0.42, cor('#bd7b40'));
  for (const x of [-0.47, 0.37]) {
    lid.box(x, -0.005, -0.015, x + 0.1, 0.155, 0.615, cor('#f2b632'));
    lid.box(x, 0.155, 0.07, x + 0.1, 0.225, 0.53, cor('#f2b632'));
    lid.box(x, 0.225, 0.17, x + 0.1, 0.265, 0.43, cor('#f2b632'));
  }
  lid.box(-0.47, -0.01, 0.58, 0.47, 0.04, 0.62, cor('#f2b632'));
  return { base: base.build(), lid: lid.build() };
}

export const weaponTypes = Object.keys(WEAPONS);
