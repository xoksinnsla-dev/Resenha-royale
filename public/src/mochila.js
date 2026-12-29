// Mochila: soltar arma, suprimento ou munição no chão para alguém do time pegar.
import { WEAPONS, RARITY, ITEMS, AMMO } from './config.js';
import { toque } from './hud.js';

const $ = (id) => document.getElementById(id);
const el = (t, cls, ...k) => { const e = document.createElement(t); if (cls) e.className = cls; e.append(...k.filter((x) => x != null)); return e; };

// solta na frente do personagem; n é a quantidade (arma sai inteira). Devolve o texto do que caiu
export function solta(game, a, tipo, qual, n = 1) {
  const L = game.loot, fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), y = L.floorAt(a.pos.x, a.pos.y, a.pos.z), lado = (Math.random() - 0.5) * 0.9, toss = [fx * 3.1 + fz * lado, fz * 3.1 - fx * lado, 3];
  let txt, o;
  if (tipo === 'weapon') {
    const w = a.slots[qual]; if (!w) return null;
    a.slots[qual] = null; a.reloadT = null; a.golpe = null;
    if (a.cur === qual) { const i = a.slots.findIndex(Boolean); a.cur = -1; if (i >= 0) a.equip(i); a.refreshMesh(); }
    o = { rarity: w.rarity, mag: w.mag, amount: 1 }; qual = w.type; txt = WEAPONS[qual].name + ' ' + RARITY[w.rarity].name.toLowerCase();
  } else {
    const de = tipo === 'item' ? a.items : a.ammo; n = Math.min(n, de[qual] || 0); if (n <= 0) return null;
    if (tipo === 'item' && a.healing?.kind === qual && de[qual] <= n) a.healing = null;
    de[qual] -= n; o = { amount: n }; txt = tipo === 'item' ? ITEMS[qual].name : `${n} de ${AMMO[qual].name.toLowerCase()}`;
  }
  const d = L.add(tipo, qual, a.pos.x, y, a.pos.z, { ...o, toss });
  d.de = a; d.volta = game.time + 8; // quem soltou não pega de volta sem querer
  game.manda('i', d.id, qual, o.rarity || 0, o.mag || 0, +d.x.toFixed(2), +d.floor.toFixed(2), +d.z.toFixed(2), +d.vx.toFixed(2), +d.vz.toFixed(2), tipo, 0, o.amount, a.id);
  return txt;
}

export class Mochila {
  constructor(game) {
    this.game = game; this.aberta = false;
    toque($('bMochila'), () => this.abre(!this.aberta)); $('mochila').querySelector('.fecha').addEventListener('click', () => this.abre(false));
    this.abre(false);
  }
  pode() { const p = this.game.player; return p.alive && !p.down && p.mode === 'ground' && !p.nada && !p.sobe && !p.locked && !this.game.over; }
  abre(on) {
    const g = this.game;
    if (on && g.largada?.ativa) { g.hud.toast('Na ilha não dá para soltar: espere a partida', '#8ff0ff'); on = false; } else if (on && !this.pode()) on = false;
    this.aberta = on; $('mochila').classList.toggle('hidden', !on); $('bMochila').setAttribute('aria-pressed', String(on)); this.marca = null;
    if (on) { g.audio.ui(); this.pinta(); }
  }
  larga(tipo, qual, n) {
    const g = this.game, txt = this.pode() && solta(g, g.player, tipo, qual, n);
    if (!txt) return;
    g.audio.pickup(); g.hud.toast('Soltou ' + txt, '#ffd23f'); this.pinta();
  }
  pinta() {
    const g = this.game, p = g.player, cel = [], poe = (img, txt, sub, cor, fn, letra) => { const b = el('button', '', img ? Object.assign(el('img'), { src: img, alt: '' }) : el('i', '', letra), el('b', '', txt), el('small', '', sub)); b.type = 'button'; b.style.setProperty('--r', cor); toque(b, fn); cel.push(b); };
    p.slots.forEach((w, i) => { if (w) poe(g.icons[p.armas[w.type]] || g.icons[w.type], WEAPONS[w.type].name, RARITY[w.rarity].name, RARITY[w.rarity].color, () => this.larga('weapon', i)); });
    for (const k in ITEMS) if (p.items[k]) poe(g.icons[k], ITEMS[k].name, 'tem ' + p.items[k], '#62f08a', () => this.larga('item', k, 1));
    for (const k in AMMO) if (p.ammo[k]) { const n = Math.min(AMMO[k].pack, p.ammo[k]); poe(null, AMMO[k].name.replace('Munição ', 'Mun. '), `solta ${n} de ${p.ammo[k]}`, AMMO[k].color, () => this.larga('ammo', k, n), '•••'); }
    $('mochila').querySelector('div').replaceChildren(...(cel.length ? cel : [el('p', '', 'Sua mochila está vazia')]));
    this.marca = this.chave();
  }
  chave() { const p = this.game.player; return p.slots.map((w) => (w ? w.type + w.rarity : '-')).join() + Object.values(p.items) + Object.values(p.ammo); }
  update() {
    if (this.game.input.take('mochila')) this.abre(!this.aberta);
    if (!this.aberta) return;
    if (!this.pode()) this.abre(false); else if (this.marca !== this.chave()) this.pinta();
  }
  dispose() { this.abre(false); }
}
