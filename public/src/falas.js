// Falas rápidas do time: um toque manda a frase, marca o lugar no mapa e os bots do time obedecem.
import * as THREE from 'three';
import { rayWorld } from './actor.js';

const $ = (id) => document.getElementById(id);
const _v = new THREE.Vector3(), _o = new THREE.Vector3();
// lugar: 'eu' marca onde estou; 'mira' marca para onde estou olhando
export const FALAS = [
  { t: 'Vem cá!', lugar: 'eu', cor: '#37d6ff', ic: '<path d="M12 21s7-6.500 7-12a7 7 0 1 0-14 0c0 5.500 7 12 7 12z"/><circle cx="12" cy="9" r="2.500"/>' },
  { t: 'Inimigo ali!', lugar: 'mira', cor: '#ff4d6d', ic: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>' },
  { t: 'Me levanta!', lugar: 'eu', cor: '#ff9db6', ic: '<path d="M12 20s-7.500-4.700-7.500-10A4.200 4.200 0 0 1 12 7.500 4.200 4.200 0 0 1 19.500 10c0 5.300-7.500 10-7.500 10z"/>' },
  { t: 'Cuidado!', lugar: 'mira', cor: '#ffb224', ic: '<path d="M12 3.500L22 20.500H2z"/><path d="M12 10v5M12 17.500v.5"/>' },
  { t: 'Tem item aqui!', lugar: 'mira', cor: '#ffd23f', ic: '<path d="M4 9h16v10H4zM4 9l2-4h12l2 4M12 9v4"/>' },
  { t: 'Preciso de cura', lugar: 'eu', cor: '#62f08a', ic: '<path d="M9 4h6v5h5v6h-5v5H9v-5H4V9h5z"/>' },
  { t: 'Bora pra safe!', cor: '#d99bff', ic: '<circle cx="12" cy="12" r="8.500" stroke-dasharray="3 3"/><path d="M8 12h8M13 9l3 3-3 3"/>' },
  { t: 'Boa, resenha!', cor: '#ffffff', ic: '<path d="M7 11v9H4v-9zM7 11l4-8c2 0 2.500 1.500 2 3.500L12.500 9H19c1.500 0 2 1 1.700 2.200l-1.500 7c-.300 1.200-1 1.800-2.200 1.800H7"/>' },
].map((f) => ({ ...f, ic: f.ic.replace(/(\.\d)00(?=\D)/g, '$1') }));

export class Falas {
  constructor(game) {
    this.game = game;
    this.marcas = [];
    this.balao = new Map();
    this.espera = 0;
    $('falas').replaceChildren(...FALAS.map((f, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.style.setProperty('--c', f.cor);
      b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${f.ic}</svg>`;
      b.append(f.t);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.fala(i); });
      return b;
    }));
  }
  teclas() { addEventListener('keydown', (e) => { const n = /^Digit([1-8])$/.exec(e.code); if (n && this.aberto && this.game.running) { e.stopImmediatePropagation(); this.fala(n[1] - 1); } }, true); return this; }
  get aberto() { return !$('falas').classList.contains('hidden'); }
  abre(v = !this.aberto) { if (v) this.game.dancas?.abre(false); $('falas').classList.toggle('hidden', !v || !this.game.duo || this.game.over); }

  comeca() { this.limpa(); this.abre(false); document.body.classList.toggle('emtime', this.game.duo); }
  limpa() { for (const m of this.marcas) m.e.remove(); this.marcas.length = 0; this.balao.clear(); }

  fala(i) {
    const g = this.game, f = FALAS[i], p = g.player;
    this.abre(false);
    if (!f || !g.duo || !p || g.time < this.espera) return;
    this.espera = g.time + 0.9;
    let x = p.pos.x, y = p.pos.y, z = p.pos.z;
    if (f.lugar === 'mira') {
      const c = g.camera; c.getWorldDirection(_v); _o.copy(c.position);
      const t = Math.min(rayWorld(g.world, _o, _v, 220).t, 220);
      x = _o.x + _v.x * t; y = _o.y + _v.y * t; z = _o.z + _v.z * t;
    }
    g.manda('f', p.id, i, +x.toFixed(1), +y.toFixed(1), +z.toFixed(1));
    this.chega(p, i, x, y, z);
  }

  // minha fala ou a de alguém do time
  chega(a, i, x, y, z) {
    const g = this.game, f = FALAS[i], p = g.player;
    if (!f || !a || a.team !== p.team) return;
    const cor = a === p ? '#ffd23f' : g.hud.time.find((t) => t.m === a)?.cor || f.cor;
    this.balao.set(a, { t: f.t, ate: g.time + 3.5 });
    const l = $('ditas'), e = document.createElement('div');
    e.style.setProperty('--c', cor);
    const n = document.createElement('b'); n.textContent = a === p ? 'Você' : a.name; e.append(n, ' ' + f.t);
    l.append(e);
    while (l.children.length > 3) l.firstChild.remove();
    setTimeout(() => e.remove(), 4500);
    g.audio.fala(i);
    if (f.lugar) this.marca(a, f, x, y, z);
    this.bots(a, i, x, z);
  }
  marca(a, f, x, y, z) {
    const velha = this.marcas.findIndex((m) => m.a === a);
    if (velha >= 0) this.marcas.splice(velha, 1)[0].e.remove();
    const e = document.createElement('div');
    e.className = 'marca'; e.style.setProperty('--c', f.cor);
    e.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${f.ic}</svg><span></span>`;
    $('tags').append(e);
    this.marcas.push({ a, f, e, x, y, z, segue: f.lugar === 'eu' && f.t !== 'Vem cá!', ate: this.game.time + 9 });
  }
  // os bots do time (quando este aparelho cuida deles) fazem o que foi pedido
  bots(a, i, x, z) {
    const g = this.game;
    for (const m of g.mates(a)) {
      const b = g.brains.get(m);
      if (!b || m.human || m.remote || !m.alive) continue;
      if (i === 0 || i === 4) b.ordem = { x, z, ate: g.time + 10 };
      else if (i === 1) { b.lastSeen = { x, z }; b.heard = g.time; b.ordem = { x: m.pos.x + (x - m.pos.x) * 0.6, z: m.pos.z + (z - m.pos.z) * 0.6, ate: g.time + 6 }; }
      else if (i === 6) b.ordem = { x: g.zone.nx, z: g.zone.nz, ate: g.time + 14 };
      else if (i === 5 && !b.deu && m.pos.distanceTo(a.pos) < 30) { b.deu = true; b.ordem = { x, z, ate: g.time + 8, cura: a }; }
    }
  }
  update(W, H, cam) {
    const g = this.game, p = g.player;
    for (let i = this.marcas.length - 1; i >= 0; i--) {
      const m = this.marcas[i];
      if (g.time > m.ate || g.over) { m.e.remove(); this.marcas.splice(i, 1); continue; }
      if (m.segue) { m.x = m.a.pos.x; m.y = m.a.pos.y; m.z = m.a.pos.z; }
      _v.set(m.x, m.y + (m.segue ? 2.5 : 1), m.z).project(cam);
      let x = _v.x, y = _v.y;
      if (_v.z > 1) { x = -x; y = -0.8; }
      x = THREE.MathUtils.clamp(x, -0.9, 0.9); y = THREE.MathUtils.clamp(y, -0.68, 0.8);
      m.e.style.transform = `translate(${((x + 1) / 2) * W}px, ${((1 - y) / 2) * H}px) translate(-50%,-50%)`;
      const d = Math.round(Math.hypot(m.x - p.pos.x, m.z - p.pos.z)), t = d > 3 ? d + ' m' : '';
      if (m.t !== t) { m.t = t; m.e.lastChild.textContent = t; }
    }
  }
  texto(a) { const b = this.balao.get(a); if (!b) return ''; if (this.game.time > b.ate) { this.balao.delete(a); return ''; } return b.t; }
}
