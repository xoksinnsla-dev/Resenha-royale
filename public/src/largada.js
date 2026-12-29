// Ilha da Largada: antes da partida todo mundo se encontra aqui, compra armas e comida com R.P. e espera o dirigível.
import * as THREE from 'three';
import { LARGADA } from './layout.js';
import { FESTA } from './temporada.js';
import { WEAPONS, RARITY, ITEMS, AMMO } from './config.js';
import { ILHA, SUPRIMENTOS, precoItem, precoArma, sorteio, ARMAS, BRANCAS } from './regras.js';
import { weaponMesh, itemGeometry } from './weapons.js';
import { propMaterial } from './assets.js';
import { capivarao, ALTO, m4 } from './capivara.js';
import { geometriaCaixa } from './caixas.js';

const $ = (id) => document.getElementById(id);
const TAU = Math.PI * 2, L = LARGADA, _v = new THREE.Vector3();
const PULA = [[-21, -7], [-23.5, 0], [-21, 7]].map(([x, z]) => [L.x + x, L.z + z]), PISTA = { x: L.x + 21.5, z: L.z, l: 4.4 };
const relogio = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.ceil(s) % 60)).padStart(2, '0')}`;

// ---------------------------------------------------------------- cenário (entra na montagem do mapa)
export function poeIlha(B) {
  const { x: cx, z: cz } = L, y = L.h, bt = B.batch(cx, cz), box = (x0, y0, z0, x1, y1, z1, c, col) => { bt.box(cx + x0, y + y0, cz + z0, cx + x1, y + y1, cz + z1, c); if (col) B.col.add(cx + x0, y + y0 - 0.5, cz + z0, cx + x1, y + y1, cz + z1); };
  B.reserve(cx - 46, cz - 46, cx + 46, cz + 46);
  B.terrain.paintOps.push((g) => {
    g.fillStyle = '#d9c79c'; g.beginPath(); g.arc(cx, cz, 25.5, 0, 7); g.fill();
    g.fillStyle = '#c9b7a0'; g.beginPath(); g.arc(cx, cz, 11.5, 0, 7); g.fill(); g.fillStyle = '#b7a48c';
    for (let r = 5; r < 11.5; r += 1.3) for (let i = 0, n = Math.round(r * 4.4); i < n; i++) { const a = (i / n) * TAU + r; g.beginPath(); g.arc(cx + Math.cos(a) * r, cz + Math.sin(a) * r, 0.42, 0, 7); g.fill(); }
    g.strokeStyle = '#f3e6c4'; g.lineWidth = 0.6; g.beginPath(); g.arc(cx, cz, 11.6, 0, 7); g.stroke();
    g.strokeStyle = '#c9b7a0'; g.lineWidth = 2.6; for (const a of [0, 1, 2, 3]) { const t = (a * Math.PI) / 2; g.beginPath(); g.moveTo(cx + Math.cos(t) * 11, cz + Math.sin(t) * 11); g.lineTo(cx + Math.cos(t) * 23, cz + Math.sin(t) * 23); g.stroke(); }
  });
  // balcão redondo com listras e tampo de madeira
  bt.cyl(cx, y, cz, 3.0, 2.9, 0.98, '#8a5a36', 36, false); for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; bt.beam([cx + Math.cos(a) * 2.99, y + 0.08, cz + Math.sin(a) * 2.99], [cx + Math.cos(a) * 2.9, y + 0.94, cz + Math.sin(a) * 2.9], 0.24, i % 2 ? '#ff3d73' : '#fff3df'); }
  bt.cyl(cx, y + 0.98, cz, 3.22, 3.22, 0.1, '#c98d55', 36, true); bt.cyl(cx, y + 1.08, cz, 1.5, 1.4, 0.16, '#6a3fe0', 28, true);
  for (const [a, b] of [[3, 1.3], [1.3, 3], [2.25, 2.25]]) B.col.add(cx - a, y - 0.5, cz - b, cx + a, y + 1.08, cz + b);
  // tenda: oito mastros e lona listrada
  const n = 16, R = 6.1, Y = y + 4.1;
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU, x = cx + Math.cos(a) * 5.3, z = cz + Math.sin(a) * 5.3; bt.cyl(x, y, z, 0.1, 0.09, 4.4, '#f4f1ea', 10); bt.cyl(x, y, z, 0.2, 0.17, 0.22, '#ffd23f', 10); B.col.add(x - 0.13, y, z - 0.13, x + 0.13, y + 4.2, z + 0.13); }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, c = i % 2 ? '#ff3d73' : '#fff3df', p = (t, r, h) => [cx + Math.cos(t) * r, h, cz + Math.sin(t) * r];
    for (const [r0, h0, r1, h1] of [[R, Y, 2.6, Y + 1.7], [2.6, Y + 1.7, 0.1, Y + 3.2]]) { bt.poly([p(a, r0, h0), p(a, r1, h1), p(b, r1, h1), p(b, r0, h0)], c); bt.poly([p(b, r0, h0 - 0.03), p(b, r1, h1 - 0.03), p(a, r1, h1 - 0.03), p(a, r0, h0 - 0.03)], i % 2 ? '#a3264a' : '#d8ccb8'); }
    const m = (a + b) / 2; bt.poly([p(a, R, Y), p(b, R, Y), p(m, R + 0.05, Y - 0.62)], c); bt.poly([p(b, R, Y), p(a, R, Y), p(m, R + 0.05, Y - 0.62)], c);
  }
  bt.cyl(cx, Y + 3.1, cz, 0.06, 0.05, 1.3, '#d8dde4', 8); bt.poly([[cx, Y + 4.35, cz], [cx + 1.2, Y + 4.05, cz], [cx, Y + 3.75, cz]], '#ffd23f'); bt.poly([[cx, Y + 3.75, cz], [cx + 1.2, Y + 4.05, cz], [cx, Y + 4.35, cz]], '#ffd23f');
  for (let i = 0; i < 4; i++) { const t = (i / 4) * TAU; B.sign('LOJA DA RESENHA', cx + Math.sin(t) * 5.55, Y - 0.55, cz + Math.cos(t) * 5.55, t, 3.7, 0.8, '#1b1530', '#ffd23f'); }
  // pedestais das armas
  for (let i = 0; i < 10; i++) { const [x, z] = pedestal(i); bt.cyl(x, y, z, 0.72, 0.6, 0.16, '#3b3358', 20, true); bt.cyl(x, y + 0.16, z, 0.42, 0.36, 0.72, '#574c80', 18, true); bt.cyl(x, y + 0.88, z, 0.56, 0.56, 0.07, '#ffd23f', 20, true); B.col.add(x - 0.42, y - 0.5, z - 0.42, x + 0.42, y + 0.95, z + 0.42); }
  // pista de dança com caixas de som
  const cores = ['#ff3d73', '#3b5bff', '#ffd23f', '#1fa87c', '#8d6bff', '#ff8c42'], P = PISTA;
  bt.box(P.x - P.l - 0.3, y - 0.2, P.z - P.l - 0.3, P.x + P.l + 0.3, y + 0.05, P.z + P.l + 0.3, '#1b1530'); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const x = P.x - P.l + (i * P.l) / 3, z = P.z - P.l + (j * P.l) / 3; bt.box(x + 0.05, y + 0.05, z + 0.05, x + P.l / 3 - 0.05, y + 0.075, z + P.l / 3 - 0.05, cores[(i * 2 + j * 3) % 6], 't'); }
  for (const s of [-1, 1]) { const x = P.x + 5.6, z = P.z + s * 3.1; bt.add(geometriaCaixa(), m4(x, y, z, 0, -Math.PI / 2, 0)); B.col.add(x - 0.6, y - 0.5, z - 1.25, x + 0.6, y + 2.7, z + 1.25); }
  // camas elásticas
  for (const [x, z] of PULA) { bt.cyl(x, y + 0.36, z, 1.62, 1.62, 0.16, '#3b5bff', 26); bt.cyl(x, y + 0.5, z, 1.36, 1.36, 0.04, '#22202c', 26, true); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; bt.cyl(x + Math.cos(a) * 1.5, y, z + Math.sin(a) * 1.5, 0.05, 0.05, 0.4, '#c9ced6', 6); } }
  // alvos para treinar a mira
  for (let i = 0; i < 5; i++) {
    const x = cx - 8 + i * 4, z = cz - 24.5 + Math.abs(i - 2) * 0.7, k = 0.9 + (i % 2) * 0.18; bt.box(x - 0.05, y, z - 0.05, x + 0.05, y + 0.6, z + 0.05, '#7b5b3e'); bt.box(x - 0.36 * k, y + 0.5, z - 0.05, x + 0.36 * k, y + 1.35 * k, z + 0.05, '#fff3df'); B.col.add(x - 0.36 * k, y, z - 0.07, x + 0.36 * k, y + 1.9 * k, z + 0.07);
    const disco = (r, c, dy, dz) => { const pts = []; for (let q = 0; q < 18; q++) { const a = (q / 18) * TAU; pts.push([x + Math.cos(a) * r, y + dy + Math.sin(a) * r, z + dz]); } bt.poly(pts, c); bt.poly(pts.slice().reverse().map((p) => [p[0], p[1], z - dz]), c); };
    disco(0.25 * k, '#fff3df', 1.6 * k, 0.05); disco(0.17 * k, '#ff3d73', 1.6 * k, 0.056); disco(0.08 * k, '#ffd23f', 1.6 * k, 0.062); disco(0.29 * k, '#ff3d73', 0.95 * k, 0.056); disco(0.2 * k, '#fff3df', 0.95 * k, 0.062); disco(0.1 * k, '#ff3d73', 0.95 * k, 0.068);
  }
  // praia: guarda-sóis, palmeiras, bancos e placas
  for (const [dx, dz, a, b] of [[-7, 25, '#ff3d73', '#fff3df'], [0, 27, '#3b5bff', '#fff3df'], [7, 25, '#1fa87c', '#fff3df']]) guardaSol(B, cx + dx, cz + dz, a, b);
  for (let i = 0; i < 15; i++) { const a = (i / 15) * TAU + 0.21, r = 27.5 + (i % 3) * 1.4; if (Math.abs(Math.sin(a) + 1) < 0.12) continue; B.plant('palm', cx + Math.cos(a) * r, cz + Math.sin(a) * r, 0.95 + (i % 4) * 0.12, i * 1.7); }
  for (const a of [0.6, 1.0, 2.2, 2.6, 3.7, 4.1, 5.3, 5.7]) B.prop('bench', cx + Math.cos(a) * 12.8, y, cz + Math.sin(a) * 12.8, Math.atan2(Math.cos(a), Math.sin(a)) + Math.PI);
  for (const a of [0.8, 2.36, 3.93, 5.5]) { const x = cx + Math.cos(a) * 15.5, z = cz + Math.sin(a) * 15.5; B.prop('lamp', x, y, z, Math.atan2(cx - x, cz - z), 1, { collide: false }); B.col.add(x - 0.16, y, z - 0.16, x + 0.16, y + 5, z + 0.16); }
  for (const [dx, dz, ry] of [[0, -30.5, 0], [0, 22, Math.PI]]) { for (const s of [-2.6, 2.6]) bt.box(cx + dx + s - 0.12, y - 2.5, cz + dz - 0.12, cx + dx + s + 0.12, y + 3.2, cz + dz + 0.12, '#6d5a4a'); B.sign('ILHA DA LARGADA', cx + dx, y + 3.2, cz + dz + 0.15, 0, 6.4, 1.5, '#3b2f8f', '#ffd93d'); B.sign('ILHA DA LARGADA', cx + dx, y + 3.2, cz + dz - 0.15, Math.PI, 6.4, 1.5, '#3b2f8f', '#ffd93d'); }
}
function guardaSol(B, x, z, c1, c2) {
  const y = B.ground(x, z), bt = B.batch(x, z), R = 1.8, n = 10; bt.cyl(x, y, z, 0.06, 0.05, 2.4, '#e9e4da', 8);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, p = [x + Math.cos(a) * R, y + 2.05, z + Math.sin(a) * R], q = [x + Math.cos(b) * R, y + 2.05, z + Math.sin(b) * R], t = [x, y + 2.75, z]; bt.poly([p, t, q], i % 2 ? c1 : c2); bt.poly([q, t, p], i % 2 ? c1 : c2); }
  B.col.add(x - 0.1, y, z - 0.1, x + 0.1, y + 2.2, z + 0.1); bt.box(x + 0.6, y + 0.01, z - 0.9, x + 1.5, y + 0.07, z + 0.9, c1); bt.box(x + 0.6, y + 0.071, z - 0.25, x + 1.5, y + 0.075, z + 0.25, '#ffffff', 't');
}
const pedestal = (i) => { const a = (i / 10) * TAU + Math.PI / 2 + 0.31; return [L.x + Math.cos(a) * 8.4, L.z + Math.sin(a) * 8.4]; };

// ---------------------------------------------------------------- a espera
export class Largada {
  constructor(game) {
    this.game = game; this.fim = false; this.t = 0; this.prontos = new Set(); this.tags = [];
    this.root = new THREE.Group(); game.root.add(this.root);
    // vitrine: armas girando nos pedestais, trocando de raridade
    this.armas = [...ARMAS, ...BRANCAS].map((t, i) => { const [x, z] = pedestal(i), g = new THREE.Group(); g.position.set(x, L.h + 1.55, z); const ms = [0, 1, 2, 3].map((r) => { const m = weaponMesh(game.models, t, r); m.scale.setScalar({ pistol: 2.1, faca: 2.2, soqueira: 3.6 }[t] || 1.5); if (BRANCAS.includes(t)) { m.rotation.x = -0.6; m.position.y = -0.1; } g.add(m); return m; });
      const luz = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.07, 28), new THREE.MeshBasicMaterial({ color: 0xffffff })); luz.position.y = -0.58; g.add(luz); this.root.add(g); return { g, ms, luz, i }; });
    this.itens = Object.keys(SUPRIMENTOS).map((t, i) => { const m = new THREE.Mesh(itemGeometry(game.models, 'item', t), propMaterial()), a = (i / 4) * TAU + 0.785; m.scale.setScalar(1.7); m.position.set(L.x + Math.cos(a) * 2.35, L.h + 1.16, L.z + Math.sin(a) * 2.35); this.root.add(m); return m; });
    // a dona da loja
    this.dona = capivarao(); this.dona.scale.setScalar(0.46); this.dona.position.set(L.x, L.h + 1.24, L.z); this.root.add(this.dona);
    this.caiu = 0;
  }
  get ativa() { return !this.fim; }
  resta() { return -this.game.agora(); }
  // todos em roda na praça, olhando para a loja
  comeca() {
    const g = this.game, n = g.actors.length, R = sorteio(g.seed ^ 0x11a);
    g.actors.forEach((a, i) => {
      const an = ((i + 0.5) / n) * TAU + (R() - 0.5) * 0.12, r = 14.2 + (i % 3) * 2.1;
      this.poe(a, L.x + Math.cos(an) * r, L.z + Math.sin(an) * r); a.yaw = a.face = a.feet = a.lastYaw = Math.atan2(L.x - a.pos.x, L.z - a.pos.z);
      if (a.isPlayer) { g.ctl.yaw = a.yaw; g.ctl.pitch = -0.06; }
    });
    const gente = g.actors.filter((a) => a.human).length;
    document.body.classList.add('largada');
    g.hud.banner('ILHA DA LARGADA', gente > 1 ? `${n} jogadores na ilha. Compre na loja do meio e espere o dirigível` : 'Compre armas e comida na loja do meio. O dirigível já vem', '#ffd23f', 4.2);
    this.botao();
  }
  poe(a, x, z) {
    const w = this.game.world, y = w.terrain.heightAt(x, z);
    a.pos.set(x, w.colliders.supportY(x, z, 0.25, y + 0.6, 0.6, y), z); a.mode = 'ground'; a.onGround = true; a.vel.set(0, 0, 0); a.char.group.visible = true;
  }
  // ninguém nada até a ilha grande antes da hora
  segura(a) {
    const dx = a.pos.x - L.x, dz = a.pos.z - L.z, d = Math.hypot(dx, dz);
    if (d < 47) return;
    a.pos.x = L.x + (dx / d) * 47; a.pos.z = L.z + (dz / d) * 47;
    if (a.isPlayer && !(this.avisou > this.t)) { this.avisou = this.t + 5; this.game.hud.toast('Espere o dirigível aqui na ilha', '#8ff0ff'); }
  }
  pista(pos) { return this.ativa ? Math.hypot(pos.x - PISTA.x, pos.z - PISTA.z) : 999; }
  pertoDaLoja(a) { return this.ativa && a.mode === 'ground' && Math.hypot(a.pos.x - L.x, a.pos.z - L.z) < ILHA.loja; }

  // ---------- bots passeando ----------
  bot(b, dt) {
    const a = b.a, it = a.intent, g = this.game;
    it.x = it.z = 0; it.jump = it.fire = it.sprint = it.aim = it.crouch = it.reload = false;
    b.passeio = (b.passeio ?? Math.random() * 4) - dt;
    if (a.emote) { if (b.passeio <= 0) a.emote = null; else return; }
    if (b.goal && b.follow(dt)) { a.yaw += Math.atan2(Math.sin(Math.atan2(it.x, it.z) - a.yaw), Math.cos(Math.atan2(it.x, it.z) - a.yaw)) * Math.min(1, dt * 7); it.sprint = b.correndo; return; }
    if (b.passeio > 0) { const k = Math.atan2(L.x - a.pos.x, L.z - a.pos.z) - a.yaw; a.yaw += Math.atan2(Math.sin(k), Math.cos(k)) * Math.min(1, dt * 2); return; }
    const s = Math.random();
    if (b.goal && s < 0.45) { a.emote = ['passinho', 'samba', 'dab', 'aceno'][(Math.random() * 4) | 0]; a.emoteTime = 0; b.goal = null; b.passeio = 2 + Math.random() * 3; if (!a.remote) return; }
    const an = Math.random() * TAU, lugar = s < 0.62 ? [L.x + Math.cos(an) * 5.8, L.z + Math.sin(an) * 5.8] : s < 0.78 ? [PISTA.x + (Math.random() - 0.5) * 7, PISTA.z + (Math.random() - 0.5) * 7] : s < 0.9 ? PULA[(Math.random() * 3) | 0] : [L.x + Math.cos(an) * (12 + Math.random() * 10), L.z + Math.sin(an) * (12 + Math.random() * 10)];
    b.path = null; b.goal = { x: lugar[0], z: lugar[1] }; b.correndo = Math.random() < 0.4; b.passeio = 1 + Math.random() * 4;
  }

  update(dt) {
    if (this.fim) return;
    const g = this.game, p = g.player, falta = this.resta(); this.t += dt;
    if (falta <= 0) return this.parte();
    for (const a of g.actors) {
      if (a.remote || a.mode !== 'ground') continue;
      this.segura(a);
      if (a.onGround && !a.nada && !a.sobe) for (const [x, z] of PULA) if (Math.hypot(a.pos.x - x, a.pos.z - z) < 1.5) { a.vel.y = 9.6 + Math.random() * 1.4; a.onGround = false; g.audio.mola(a.pos, a.isPlayer); break; }
    }
    // vitrine
    const r = Math.floor(this.t / 1.8) % 4;
    for (const o of this.armas) { const q = (r + o.i) % 4; o.ms.forEach((m, i) => { m.visible = i === q; }); o.g.rotation.y = this.t * 0.9 + o.i; o.g.position.y = L.h + 1.58 + Math.sin(this.t * 1.7 + o.i) * 0.07; o.luz.material.color.set(RARITY[q].color); }
    this.itens.forEach((m, i) => { m.rotation.y = this.t * 1.1 + i; m.position.y = L.h + 1.2 + Math.sin(this.t * 2 + i * 1.6) * 0.06; });
    const d = this.dona.userData, alvo = Math.hypot(p.pos.x - L.x, p.pos.z - L.z) < 16 ? Math.atan2(p.pos.x - L.x, p.pos.z - L.z) : this.t * 0.2, k = alvo - this.dona.rotation.y; this.dona.rotation.y += Math.atan2(Math.sin(k), Math.cos(k)) * Math.min(1, dt * 2.5);
    d.corpo.position.y = ALTO + Math.sin(this.t * 2.2) * 0.05; d.cabeca.rotation.set(Math.sin(this.t * 1.4) * 0.05, Math.sin(this.t * 0.8) * 0.15, 0); d.queixo.rotation.x = 0.06 + Math.max(0, Math.sin(this.t * 5)) * 0.1 * (Math.sin(this.t * 0.7) > 0.2 ? 1 : 0); d.oculos.position.y = 0;
    // dirigível esperando ao lado da ilha
    const S = g.deploy.ship; S.visible = true; S.position.set(L.x + 33, 25 + Math.sin(this.t * 0.6) * 0.5, L.z - 33); S.rotation.y = 2.36; for (const q of S.userData.props) q.rotation.z += dt * 9;
    if (this.aberta && !this.pertoDaLoja(p)) this.abre(false);
    const f = Math.ceil(falta); if (f <= 5 && f !== this.conta) { this.conta = f; g.hud.banner(String(f), f === 5 ? 'O dirigível vai sair' : '', '#ffffff', 0.9); g.audio.ui(); }
  }
  // nome em cima de quem está perto
  nomes(W, H, cam) {
    const g = this.game, l = [];
    if (this.fim) return;
    for (const a of g.actors) if (a !== g.player) { const d = cam.position.distanceToSquared(a.pos); if (d < 900) l.push([d, a]); }
    l.sort((x, y) => x[0] - y[0]); l.length = Math.min(l.length, 12);
    l.forEach(([, a], i) => {
      let e = this.tags[i]; if (!e) { e = document.createElement('div'); e.className = 'nomeIlha'; $('tags').append(e); this.tags.push(e); }
      _v.set(a.pos.x, a.pos.y + 2.02 * a.char.group.scale.y, a.pos.z).project(cam); const v = _v.z < 1 && Math.abs(_v.x) < 1 && Math.abs(_v.y) < 1;
      e.style.display = v ? '' : 'none'; if (!v) return;
      const n = a.name + (a.team === g.player.team ? ' · seu time' : ''); if (e.textContent !== n) { e.textContent = n; } e.classList.toggle('time', a.team === g.player.team); e.classList.toggle('gente', !!a.human);
      e.style.transform = `translate(${((_v.x + 1) / 2) * W}px,${((1 - _v.y) / 2) * H}px) translate(-50%,-100%)`;
    });
    for (let i = l.length; i < this.tags.length; i++) this.tags[i].style.display = 'none';
  }

  // ---------- pronto: quando todo mundo confirma, a partida começa logo ----------
  botao() {
    const g = this.game, gente = g.actors.filter((a) => a.human && (a.isPlayer || a.remote)), n = gente.filter((a) => this.prontos.has(a.id)).length, eu = this.prontos.has(g.player.id), b = $('bPronto');
    b.textContent = eu ? (gente.length > 1 ? `ESPERANDO ${n}/${gente.length}` : 'COMEÇANDO…') : gente.length > 1 && n ? `COMEÇAR JÁ ${n}/${gente.length}` : 'COMEÇAR JÁ'; b.disabled = eu;
  }
  confirma() { const g = this.game; if (this.fim || this.prontos.has(g.player.id)) return; g.audio.ui(); g.manda('W', g.player.id); this.pronto(g.player.id); }
  pronto(id) {
    const g = this.game; this.prontos.add(id); this.botao();
    if (this.resta() < 4 || !g.actors.every((a) => !a.human || !(a.isPlayer || a.remote) || this.prontos.has(a.id))) return;
    const l = g.net?.link; if (l?.juiz && !l.perdido) return; // no site quem adianta o relógio é o servidor
    if (l) l.base -= (this.resta() - 3.5) * 1000; else g.time = -3.5;
  }

  // ---------- loja ----------
  abre(on) { this.aberta = on; $('lojaIlha').classList.toggle('hidden', !on); if (on) { this.pinta(); this.game.input.unlock?.(); this.game.audio.ui(); } else if (!this.game.input.touch && !this.fim) this.game.input.lock?.(); }
  pinta() {
    const g = this.game, c = g.ilhaConta?.() || { rp: 0, a: {}, i: {} }, el = (t, p = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(p)) if (n === 'style') Object.entries(v).forEach(([a, b]) => e.style.setProperty(a, b)); else if (n.startsWith('on')) e.addEventListener(n.slice(2), v); else if (n in e) e[n] = v; else e.setAttribute(n, v); e.append(...k.filter((x) => x != null)); return e; };
    const E = $('lojaIlha'), corpo = E.querySelector('.corpo'), preco = (v, meu, falta) => el('em', {}, meu ? 'SUA' : c.gratis ? 'GRÁTIS' : v + ' R.P.');
    E.querySelector('.saldo').textContent = c.gratis ? 'Treino: tudo grátis' : c.rp.toLocaleString('pt-BR') + ' R.P.';
    const linhas = (lista) => lista.map((t) => el('div', { className: 'larma' }, el('img', { src: g.icons[g.player.armas[t]] || g.icons[t] || '', alt: '' }), el('b', {}, WEAPONS[t].name), ...RARITY.map((R, r) => {
      const tem = c.a[t], meu = tem != null && tem >= r, v = precoArma(t, r) - (tem != null ? precoArma(t, tem) : 0), sem = !meu && !c.gratis && c.rp < v;
      return el('button', { type: 'button', className: meu ? 'meu' : sem ? 'sem' : '', disabled: meu || !!this.ocupado, style: { '--r': R.color }, onclick: () => this.compra({ k: 'arma', t, r }) }, el('span', {}, R.name), preco(v, meu));
    })));
    const sup = Object.entries(SUPRIMENTOS).map(([t, s]) => { const n = c.i[t] || 0, v = precoItem(t), cheio = n >= s.max; return el('button', { type: 'button', className: 'lsup' + (cheio ? ' meu' : !c.gratis && c.rp < v ? ' sem' : ''), disabled: cheio || !!this.ocupado, onclick: () => this.compra({ k: 'item', t }) }, el('img', { src: g.icons[t] || '', alt: '' }), el('b', {}, ITEMS[t].name), el('small', {}, `+${s.vale} de ${ITEMS[t].heal ? 'vida' : 'escudo'} · ${n}/${s.max}`), el('em', {}, cheio ? 'CHEIO' : c.gratis ? 'GRÁTIS' : v + ' R.P.')); });
    const y = corpo.scrollTop; corpo.replaceChildren(el('h4', {}, 'Suprimentos'), el('div', { className: 'lsups' }, ...sup), el('h4', {}, 'Armas de fogo (cabem 4 armas ao todo)'), ...linhas(ARMAS), el('h4', {}, 'Armas brancas: só de perto, com mais dano'), ...linhas(BRANCAS), el('p', {}, 'O que você comprar vale só para esta partida. A arma de fogo já vem carregada e com munição.')); corpo.scrollTop = y;
  }
  async compra(o) {
    const g = this.game; if (this.ocupado || this.fim) return;
    this.ocupado = true; const r = await g.compraIlha(o); this.ocupado = false;
    if (g.largada !== this || this.fim) return;
    if (r?.erro) g.hud.toast(r.erro, '#ffd1d1'); else { g.audio.chest?.(null); this.veste(); g.effects.sparkle(g.player.pos, o.k === 'arma' ? RARITY[o.r].color : '#62f08a'); g.hud.toast(o.k === 'arma' ? `${WEAPONS[o.t].name} ${RARITY[o.r].name.toLowerCase()} é sua!` : `${ITEMS[o.t].name} na mochila!`, o.k === 'arma' ? RARITY[o.r].color : '#62f08a'); }
    this.pinta();
  }
  // o que foi comprado vai para a mochila; ao embarcar é refeito, com pente cheio
  veste(mao = true) {
    const g = this.game, p = g.player, c = g.ilhaConta?.() || { a: {}, i: {} }, l = Object.entries(c.a).sort((x, y) => y[1] - x[1]), era = p.weapon?.type;
    p.slots = [0, 1, 2, 3].map((i) => (l[i] ? { type: l[i][0], rarity: l[i][1], mag: WEAPONS[l[i][0]].mag } : null));
    for (const k in p.ammo) p.ammo[k] = 0; for (const [t] of l) { const w = WEAPONS[t], A = AMMO[w.ammo]; if (A) p.ammo[w.ammo] = Math.min(A.max, p.ammo[w.ammo] + Math.max(A.pack, w.mag * 2)); }
    for (const k in p.items) p.items[k] = c.i[k] || 0;
    p.cur = -1; if (l.length && mao) { const i = era ? p.slots.findIndex((s) => s?.type === era) : 0; p.equip(i < 0 ? 0 : i); } p.refreshMesh();
    for (const x of g.presentes) g.ev.aplica(p, x); // o que o ADM deu durante a espera
  }
  // bots também passam na loja: quanto mais difícil, mais bem armados
  arma(a, R) {
    const g = this.game, forte = { facil: 0.25, medio: 0.42, dificil: 0.6 }[g.nivel] ?? 0.42;
    a.slots = [null, null, null, null]; a.cur = -1; for (const k in a.ammo) a.ammo[k] = 0; for (const k in a.items) a.items[k] = 0;
    if (R() < forte) { const t = ARMAS[(R() * ARMAS.length) | 0], q = R(), r = q < 0.62 ? 0 : q < 0.89 ? 1 : q < 0.98 ? 2 : 3, w = WEAPONS[t]; a.slots[0] = { type: t, rarity: r, mag: w.mag }; a.ammo[w.ammo] = Math.max(AMMO[w.ammo].pack, w.mag * 2); a.equip(0); }
    if (R() < 0.12) { const t = BRANCAS[(R() * BRANCAS.length) | 0]; a.slots[1] = { type: t, rarity: R() < 0.7 ? 0 : 1, mag: 1 }; if (a.cur < 0) a.equip(1); }
    if (R() < 0.4) a.items.coxinha = 1; if (R() < 0.2) a.items.guarana = 1; a.refreshMesh();
  }

  // ---------- o dirigível leva todo mundo ----------
  parte() {
    const g = this.game, R = sorteio(g.seed ^ 0x77); this.abre(false); this.fim = true;
    for (const a of g.actors) {
      a.nada = false; a.sobe = null; a.emote = null; a.pose = null; a.healing = a.reloadT = null; a.stunT = a.slowT = 0; a.vel.set(0, 0, 0); a.locked = false;
      if (a.remote) { a.sync = null; continue; }
      a.hp = 100; a.shield = 0;
      if (a.isPlayer) this.veste(); else this.arma(a, R);
    }
    for (const b of g.bots) { b.path = b.goal = b.target = null; b.state = 'drop'; b.passeio = undefined; }
    const S = g.deploy; S.ship.position.copy(S.start); S.ship.rotation.y = Math.atan2(S.dir.x, S.dir.z);
    S.begin(); g.ctl.yaw = Math.atan2(S.dir.x, S.dir.z) + 0.8; g.ctl.pitch = -0.15; g.ctl.follow = null; g.noises.length = 0; g.input.reset(); if (!g.input.touch) g.input.lock();
    g.hud.banner(FESTA ? 'FELIZ 2027!' : 'TODOS A BORDO!', FESTA ? 'Todos a bordo: escolha onde pular' : 'Escolha onde pular', '#ffd23f', 2.6); g.audio.horn();
    this.limpa();
  }
  limpa() {
    document.body.classList.remove('largada'); $('lojaIlha').classList.add('hidden');
    for (const e of this.tags) e.remove(); this.tags = [];
    if (!this.root) return;
    this.game.root?.remove(this.root); this.dona.userData.solta?.(); for (const o of this.armas) { o.luz.geometry.dispose(); o.luz.material.dispose(); } this.root = null;
  }
  dispose() { this.fim = true; this.limpa(); }
}
