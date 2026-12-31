// Replays. Grava a partida (posições 10 vezes por segundo e tudo que acontece) e mostra de três jeitos:
// a eliminação pelos olhos de quem te pegou, a play da partida e a partida inteira.
import * as THREE from 'three';
import { Actor, ghostShot, rayWorld } from './actor.js';
import { Sync, TYPES, TAM, empacota, abrePacote, fechaPacote, meio } from './sync.js';
import { WEAPONS, BRANCAS } from './config.js';
import { golpeia } from './brancas.js';
import { modeloHeli, giraHeli, poseHeli, BANCOS, HELI } from './heli.js';
import { poseFaca } from './caido.js';
import { VERSAO } from './regras.js';
import { COMIDAS } from './comer.js';

const $ = (id) => document.getElementById(id);
const clamp = THREE.MathUtils.clamp, giro = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _f = new THREE.Vector3(), _p = new THREE.Vector3(), _d = new THREE.Vector3(), _t = new THREE.Vector3(), _w = {};
export const HZ = 10;
const BLOCO = 200, LIMITE = HZ * 60 * 25;

// ---------------------------------------------------------------- gravação
export class Gravacao {
  constructor({ cfg, ini = null, k = 0, blocos = [], ev = [] }) {
    Object.assign(this, { cfg, ini, k, blocos, ev, n: cfg.elenco.length });
    this.linha = this.n * TAM;
    this.vistas = [];
  }
  get fim() { return (this.ini || 0) + Math.max(0, this.k - 1) / HZ; }
  get dura() { return Math.max(0, this.k - 1) / HZ; }
  vista(b) { return (this.vistas[b] ||= new DataView(this.blocos[b].buffer)); }
  // como estava o personagem i na marca k: pacote, 'aviao' (ainda não pulou) ou null (fora do jogo)
  le(i, k) {
    if (k < 0 || k >= this.k) return null;
    const b = (k / BLOCO) | 0, o = (k % BLOCO) * this.linha + i * TAM, id = this.blocos[b][o];
    return id === 255 ? null : id === 254 ? 'aviao' : abrePacote(this.vista(b), o, this.ini + k / HZ);
  }
  par(i, t) { const k = clamp(Math.floor((t - this.ini) * HZ + 1e-6), 0, Math.max(0, this.k - 1)); return [this.le(i, k), this.le(i, k + 1)]; }
  // tudo junto, com cada linha guardando só o que mudou da anterior
  serializa() {
    const cab = new TextEncoder().encode(JSON.stringify({ v: VERSAO, cfg: this.cfg, ini: this.ini, k: this.k, ev: this.ev })), L = this.linha, dados = new Uint8Array(this.k * L);
    for (let k = 0; k < this.k; k++) { const b = this.blocos[(k / BLOCO) | 0], o = (k % BLOCO) * L; dados.set(b.subarray(o, o + L), k * L); }
    for (let i = dados.length - 1; i >= L; i--) dados[i] ^= dados[i - L];
    const u = new Uint8Array(4 + cab.length + dados.length);
    new DataView(u.buffer).setUint32(0, cab.length, true); u.set(cab, 4); u.set(dados, 4 + cab.length);
    return u;
  }
  static de(u) {
    const n = new DataView(u.buffer, u.byteOffset).getUint32(0, true), c = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + n))), d = u.slice(4 + n), L = c.cfg.elenco.length * TAM, blocos = [];
    for (let i = L; i < d.length; i++) d[i] ^= d[i - L];
    for (let k = 0; k < c.k; k += BLOCO) { const b = new Uint8Array(BLOCO * L); b.set(d.subarray(k * L, Math.min(c.k, k + BLOCO) * L)); blocos.push(b); }
    return new Gravacao({ ...c, blocos });
  }
}
export class Gravador extends Gravacao {
  constructor(game, cfg) {
    const { link, replay, ...c } = cfg;
    super({ cfg: structuredClone(c) });
    this.game = game;
  }
  push(ev) { if (this.ev.length < 60000 && !this.game.largada?.ativa) this.ev.push([Math.round(this.game.agora() * 100) / 100, ...ev]); }
  passo() {
    const t = this.game.agora();
    if (this.game.largada?.ativa || t < 0) return; // a ilha de espera não entra na gravação
    this.ini ??= Math.round(t * 100) / 100;
    while (this.k < LIMITE && t >= this.ini + this.k / HZ) {
      const b = (this.k / BLOCO) | 0, o = (this.k % BLOCO) * this.linha, u = (this.blocos[b] ||= new Uint8Array(BLOCO * this.linha)), d = this.vista(b);
      this.game.actors.forEach((a, i) => { const p = o + i * TAM; if (!a.alive) u[p] = 255; else if (a.mode === 'plane') u[p] = 254; else empacota(d, p, a); });
      this.k++;
      this.game.actors.forEach((a, i) => { if (a.remote && a.alive && a.sync?.buf.length) this.acerta(a.sync.buf, i); });
    }
  }
  // quem joga em outro aparelho aparece na tela um tiquinho atrasado: a gravação usa os pacotes, com o lugar certo em cada instante
  acerta(buf, i) {
    for (let k = this.k - 1, n = buf.length - 1; k >= 0 && k > this.k - 12; k--) {
      const t = this.ini + k / HZ, b = (k / BLOCO) | 0, o = (k % BLOCO) * this.linha + i * TAM, u = this.blocos[b];
      while (n >= 0 && buf[n].t > t) n--;
      if (n < 0) return;
      const p = buf[n], q = buf[n + 1] || null, m = meio(p, q, t, _w);
      if (u[o] === 255) return;
      if (p.mode === 'plane') u[o] = 254; else fechaPacote(this.vista(b), o, i, m, p);
    }
  }
}

// ---------------------------------------------------------------- a jogada mais bonita
const ARMA_LEGAL = { Soco: 75, Sniper: 25, Chinelo: 45, Caneta: 55, '16 28': 30, Laser: 20, Atropelamento: 45, Escopeta: 8 };
export function melhorJogada(rec) {
  // cada eliminação já vem com a hora, a distância, a vida e se foi no ar: assim todo mundo escolhe a mesma jogada
  const E = rec.cfg.elenco, porQuem = new Map(), mortes = rec.ev.filter((e) => e[1] === 'k'), hora = (e) => (e[7] ? e[7][0] : e[0]), fim = Math.max(0, ...mortes.map(hora));
  for (const e of mortes) {
    const [t, , v, q, arma, cabeca, , nota] = e;
    if (!(q >= 0) || !E[q] || !E[v] || E[q].t === E[v].t || !nota) continue;
    const [T, d, hp, ar] = nota;
    let p = 100 + (cabeca ? 45 : 0) + Math.min(75, d * 0.7) + (ARMA_LEGAL[arma] || 0) + (E[v].h ? 12 : 0) + (E[q].h ? 8 : 0);
    if (hp < 30) p += 32; // por um fio
    if (ar) p += 30; // no ar
    if (T === fim) p += 40; // a última da partida
    if (!porQuem.has(q)) porQuem.set(q, []);
    porQuem.get(q).push({ t, T, v, d, arma, cabeca: !!cabeca, p, hp });
  }
  const tudo = [];
  for (const [q, l] of porQuem) {
    l.sort((a, b) => a.T - b.T || a.v - b.v);
    for (let i = 0; i < l.length; i++) {
      // corrente: uma eliminação atrás da outra, com até 7 segundos entre elas
      let p = l[i].p, j = i;
      while (j + 1 < l.length && l[j + 1].T - l[j].T < 7 && l[j + 1].T - l[i].T < 13) { j++; p += l[j].p + (7 - (l[j].T - l[j - 1].T)) * 16; }
      p *= 1 + (j - i) * 0.35;
      tudo.push({ p, q, kills: l.slice(i, j + 1) });
    }
  }
  tudo.sort((a, b) => b.p - a.p || a.kills[0].T - b.kills[0].T);
  // quem caiu da internet pode não ter a gravação daquele pedaço: vale a próxima da lista
  const visto = (i, t) => { const k = Math.round((t - rec.ini) * HZ); return [k, k - 1, k - 2].some((n) => rec.le(i, n)?.mode); };
  const best = tudo.find((x) => x.kills.every((k) => visto(x.q, k.t) && visto(k.v, k.t)));
  if (!best) return null;
  const { q, kills } = best, n = kills.length, u = kills[n - 1], longe = Math.max(...kills.map((k) => k.d)), cab = kills.filter((k) => k.cabeca).length;
  const titulo = n >= 5 ? 'LIMPOU A SALA!' : n === 4 ? 'QUADRA!' : n === 3 ? 'TRIPLA!' : n === 2 ? 'DOBRADINHA!' : u.arma === 'Soco' ? 'NO SOCO!' : longe > 60 ? `DE ${Math.round(longe)} METROS!` : u.cabeca ? 'NA CABEÇA!' : u.hp < 30 ? 'POR UM FIO!' : 'JOGADA BONITA!';
  const sub = n > 1 ? `${n} eliminações em ${Math.max(1, Math.round(u.T - kills[0].T))} s${cab ? ` · ${cab} na cabeça` : ''}` : `${u.arma || 'Eliminou'}${u.cabeca ? ' na cabeça' : ''} · ${Math.round(u.d)} m`;
  return { foco: q, alvo: u.v, de: kills[0].t - 2.6, ate: u.t + 1.9, momentos: kills.map((k) => k.t), alvos: kills.map((k) => k.v), titulo, sub, nome: E[q].n, skin: E[q].s };
}

// ---------------------------------------------------------------- cena com bonecos-fantasma, por cima da partida ao vivo
const MAO = { game: { mates: () => [] } };
export class Cena {
  constructor(game, rec, op) {
    Object.assign(this, { game, rec, op });
    this.t = Math.max(rec.ini, op.de); this.ate = Math.min(rec.fim, op.ate); this.total = Math.max(0.5, this.ate - this.t);
    this.capa = op.tipo === 'jogada' ? 1.5 : 0;
    this.root = new THREE.Group(); game.root.add(this.root);
    this.fant = new Map(); this.carros = new Map();
    // quem passou perto da ação
    const passos = []; for (let t = this.t; t <= this.ate; t += 0.5) passos.push(t);
    const perto = rec.cfg.elenco.map((e, i) => { let m = 1e9; for (const t of passos) { const a = rec.par(op.foco, t)[0], b = rec.par(i, t)[0]; if (a?.mode && b?.mode) m = Math.min(m, Math.hypot(a.x - b.x, a.z - b.z)); } return [i, i === op.foco || op.alvo === i || op.alvos?.includes(i) ? -1 : m]; });
    for (const [i, d] of perto.sort((a, b) => a[1] - b[1]).slice(0, 9)) if (d < 90) this.cria(i);
    if (!this.fant.has(op.foco)) this.cria(op.foco);
    this.foco = this.fant.get(op.foco); this.vitima = this.fant.get(op.alvo);
    this.i = rec.ev.findIndex((e) => e[0] >= this.t); if (this.i < 0) this.i = rec.ev.length;
    this.yaw = this.pitch = null; this.dist = 3; this.corte = false;
    this.tela();
  }
  cria(i) {
    const e = this.rec.cfg.elenco[i], a = new Actor(this.game, { id: i, name: e.n, skin: e.s, human: !!e.h, team: e.t });
    a.armas = { ...this.game.actors[i]?.armas }; a.remote = true; a.fantasma = true;
    this.fant.set(i, a);
  }
  tela() {
    const o = this.op, e = $('cena'), cab = e.querySelector('.capa');
    document.body.classList.add('emcena');
    e.classList.toggle('jogada', o.tipo === 'jogada');
    e.classList.remove('hidden');
    e.querySelector('.rot b').textContent = o.tipo === 'jogada' ? 'PLAY DA PARTIDA' : o.titulo;
    e.querySelector('.rot span').textContent = o.tipo === 'jogada' ? `${o.nome} · ${o.titulo}` : o.sub;
    cab.classList.toggle('hidden', !this.capa);
    if (this.capa) { cab.querySelector('img').src = this.game.portraits[o.skin] || ''; const [a, b, c] = cab.querySelectorAll('b,strong,span'); a.textContent = 'PLAY DA PARTIDA'; b.textContent = o.nome; c.textContent = `${o.titulo} ${o.sub}`; cab.classList.remove('sai'); void cab.offsetWidth; this.game.audio.victory(); }
  }
  // devolve true quando acaba
  update(dt) {
    const o = this.op, r = this.rec, g = this.game;
    for (const a of g.actors) a.char.group.visible = false; // os de verdade seguem jogando, escondidos
    for (const k of g.packs) k.root.visible = false;
    if (this.capa > 0) { this.capa -= dt; if (this.capa <= 0.35) $('cena').querySelector('.capa').classList.add('sai'); if (this.capa <= 0) $('cena').querySelector('.capa').classList.add('hidden'); }
    // câmera lenta em volta da eliminação que importa
    const ult = o.momentos[o.momentos.length - 1], perto = Math.abs(this.t - ult), vel = this.capa > 0.4 ? 0 : perto < 0.32 ? 0.24 : perto < 0.6 ? 0.55 : 1;
    const passo = dt * vel; this.t += passo;
    for (const [i, a] of this.fant) this.move(a, i, passo);
    for (const a of this.fant.values()) if (a.fin && (a.fin.t += passo) > 2.55) { a.fin.v.pego = null; a.fin = null; a.pose = null; }
    while (this.i < r.ev.length && r.ev[this.i][0] <= this.t) this.evento(r.ev[this.i++]);
    for (const a of this.fant.values()) { a.animate(passo, g.camDist(a.pos), 400); if (a.mode === 'dead') a.deadTime = Math.min(a.deadTime, 2.6); }
    $('cena').querySelector('.tempo i').style.width = clamp((1 - (this.ate - this.t) / this.total) * 100, 0, 100) + '%';
    return this.t >= this.ate || this.pulou;
  }
  move(a, i, dt) {
    if (a.mode === 'dead') return;
    const [p, q] = this.rec.par(i, this.t);
    if (!p?.mode) { a.char.group.visible = false; a.mode = 'plane'; return; }
    const m = meio(p, q?.mode ? q : null, this.t, _w), c = q?.mode && this.t >= q.t ? q : p, it = a.intent;
    a.mode = c.mode; a.pos.set(m.x, m.y, m.z); a.vel.set(m.vx, m.vy, m.vz); a.yaw = m.yaw; a.pitch = m.pitch; a.hp = c.hp; a.shield = c.sh;
    a.crouching = !!(c.f & 8); it.aim = !!(c.f & 16); a.onGround = !!(c.f & 32); it.sprint = !!(c.f & 64); a.down = !!(c.f & 128);
    Sync.prototype.agua.call(MAO, a, c); Sync.prototype.hold.call(MAO, a, c.w, dt);
    // veículo: uma cópia do que ele dirigia
    const v = c.mode === 'drive' && c.v >= 0 ? this.game.vehicles.byId.get(c.v) : null, h = c.mode === 'heli' && !c.lug && (c.v === i || c.v < 0), n = v ? c.v : h ? 'h' : null, tem = this.carros.get(a);
    // carona: o rumo do veículo vem de quem está no volante
    const chofer = v && c.lug > 0 ? this.rec.cfg.elenco.findIndex((_, j) => { const [z] = this.rec.par(j, this.t); return z?.mode === 'drive' && z.v === c.v && !z.lug; }) : -1;
    if (v) { a.vehicle = { kind: v.kind, k: v.k, alt: m.pitch }; a.seat = c.lug; a.rumo = chofer >= 0 ? this.rec.par(chofer, this.t)[0].yaw : m.yaw; a.pose ||= (b) => this.game.vehicles.pose(b, a); } else if (a.vehicle) { a.vehicle = null; a.seat = 0; a.rumo = null; a.pose = null; }
    // helicóptero: cada um no seu banco; o desenho acompanha o piloto
    if (c.mode === 'heli') { const pend = c.fio && c.v !== i, q = c.lug && this.rec.par(c.v, this.t)[0]; a.hseat = c.lug; a.corda = pend ? a.corda || { d: 5, anda: 0, fase: 0, t: 1 } : null; a.rumo = (q?.mode === 'heli' ? q.yaw : m.yaw) + (BANCOS[c.lug]?.vira || 0); a.pose = a.pose?.heli ? a.pose : Object.assign((b) => poseHeli(b, a), { heli: 1 }); }
    else if (a.pose?.heli) { a.pose = null; a.hseat = 0; a.rumo = null; a.corda = null; }
    if (chofer >= 0 && this.fant.has(chofer)) { if (tem) tem.m.visible = false; return; }
    if (n == null) { if (tem) tem.m.visible = false; return; }
    if (tem?.n !== n) { if (tem) this.root.remove(tem.m); const m3 = v ? v.g.clone() : modeloHeli(); this.root.add(m3); this.carros.set(a, { n, m: m3 }); }
    const m3 = this.carros.get(a).m; m3.visible = true;
    const bc = v ? v.k.bancos[a.seat] : null, ry = v ? a.rumo : a.yaw, sy = Math.sin(ry), cy = Math.cos(ry);
    m3.position.set(a.pos.x - (bc ? cy * bc.x + sy * bc.z : 0), a.pos.y - (v ? v.k.seat + v.y0 : 0), a.pos.z + (bc ? sy * bc.x - cy * bc.z : 0)); m3.rotation.set(h ? Math.min(0.22, Math.hypot(a.vel.x, a.vel.z) * 0.014) : 0, ry, 0);
    if (h) { giraHeli(m3, dt); m3.userData.reta.visible = c.fio; }
  }
  evento(e) {
    const a = this.fant.get(e[2]), g = this.game;
    if (e[1] === 's') { if (a && a.mode !== 'dead') ghostShot(g, a, TYPES[e[3]], new THREE.Vector3(e[4], e[5], e[6])); }
    else if (e[1] === 'j') { if (a && BRANCAS[e[3] - 1]) golpeia(a, BRANCAS[e[3] - 1], e[4] | 0); else a?.anim.punch(); }
    else if (e[1] === 'H' && a) { const k = COMIDAS[e[3]]; if (k) { a.vaiComer = [k, (e[4] || 15) / 10]; if (a.healing) Object.assign(a.healing, { kind: k, dur: a.vaiComer[1] }); } }
    else if (e[1] === 'F' && a) { const v = this.fant.get(e[3]); if (v && e[3] >= 0) { const f = { a, v, t: 0, yaw: e[4] }; a.fin = f; v.pego = f; a.pose = (b) => poseFaca(b, a, f); } else { if (a.fin) a.fin.v.pego = null; a.fin = null; a.pose = null; } }
    else if (e[1] === 'k' && a) {
      const k = this.fant.get(e[3]), d = k ? giro(Math.atan2(k.pos.x - a.pos.x, k.pos.z - a.pos.z) - a.face) : 9;
      a.mode = 'dead'; a.deadTime = 0; a.down = false; a.pose = null; a.vehicle = null; a.seat = 0; a.rumo = null; a.vel.set(0, 0, 0);
      a.fall = Math.abs(d) > 2.1 ? 1 : Math.abs(d) < 0.8 ? 0 : d > 0 ? 3 : 2;
      g.effects.burst(_p.set(a.pos.x, a.pos.y + 1.3, a.pos.z), 22, ['#ffd23f', '#fff275', '#ffffff', '#ff5d7a'], { speed: 3.4, up: 2.5, size: 0.09, life: 0.8, g: 7 });
      if (e[3] === this.op.foco) { g.audio.kill(); g.audio.hit(!!e[5]); const h = $('cena').querySelector('.pegou'); h.textContent = (e[5] ? 'HEADSHOT ' : 'ELIMINOU ') + a.name; h.classList.remove('vai'); void h.offsetWidth; h.classList.add('vai'); }
    }
  }
  camera(dt, camera) {
    const a = this.foco, g = this.game, w = g.world, port = camera.aspect < 1, ult = this.op.momentos[this.op.momentos.length - 1], v = this.vitima;
    // depois da última eliminação, corta para quem caiu, com o autor ao fundo
    if (this.op.tipo === 'jogada' && v && this.t > ult + 0.16 && a.mode !== 'plane') {
      _d.set(v.pos.x - a.pos.x, 0, v.pos.z - a.pos.z); const l = _d.length() || 1; _d.divideScalar(l);
      if (!this.corte) { this.corte = true; this.cp = null; _t.set(v.pos.x, v.pos.y + 1, v.pos.z); for (const s of [0.55, -0.55, 1.5, -1.5]) { _f.set(_d.x * Math.cos(s) - _d.z * Math.sin(s), 0.12, _d.x * Math.sin(s) + _d.z * Math.cos(s)).normalize(); const t = rayWorld(w, _t, _f, 3.6).t; if (t > 2.4) { this.cp = _t.clone().addScaledVector(_f, Math.min(3.1, t - 0.25)); break; } } }
      if (this.cp) { const u = this.t - ult; camera.position.set(this.cp.x, this.cp.y + u * 0.18, this.cp.z); camera.lookAt(v.pos.x, v.pos.y + 0.75, v.pos.z); this.fov(camera, port ? 66 : 48, 1); return; }
    }
    const sc = a.intent.aim && WEAPONS[a.weapon?.type]?.scope && a.mode === 'ground', veic = a.mode === 'drive' || a.mode === 'fly' || a.mode === 'launch' || a.mode === 'heli';
    this.yaw = this.yaw == null ? a.yaw : this.yaw + giro(a.yaw - this.yaw) * Math.min(1, dt * 14);
    this.pitch = this.pitch == null ? a.pitch : this.pitch + (a.pitch - this.pitch) * Math.min(1, dt * 14);
    const dist = sc ? 0.05 : veic ? 6 : a.intent.aim ? 2.1 : 3.2, lado = sc ? 0.02 : veic ? 0 : a.intent.aim ? 0.66 : 0.85, alt = a.crouching ? 1.2 : a.down ? 1 : sc ? 1.46 : 1.6, cp = Math.cos(this.pitch);
    _f.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);
    _p.set(a.pos.x - Math.cos(this.yaw) * lado, a.pos.y + alt, a.pos.z + Math.sin(this.yaw) * lado);
    _d.copy(_f).negate();
    const want = Math.max(0.05, Math.min(dist, rayWorld(w, _p, _d, dist + 0.3).t - 0.25));
    this.dist = want < this.dist ? want : this.dist + (want - this.dist) * Math.min(1, dt * 8);
    camera.position.copy(_p).addScaledVector(_f, -this.dist);
    camera.lookAt(_t.copy(camera.position).add(_f));
    this.fov(camera, sc ? (port ? 30 : 17) : (port ? 82 : 64) * (a.intent.aim ? 0.78 : 1), sc ? 1 : Math.min(1, dt * 10));
    a.char.group.visible = !sc && this.dist > 0.7 && a.mode !== 'plane';
    $('cena').classList.toggle('mira', !!sc);
  }
  fov(camera, f, k) { camera.fov += (f - camera.fov) * k; camera.updateProjectionMatrix(); }
  fecha() {
    const g = this.game;
    for (const a of this.fant.values()) { for (const m of a.meshes.values()) if (m.userData.flash) m.userData.flash.visible = false; g.shadows.larga(a); a.dispose(); }
    for (const k of g.packs) k.root.visible = true;
    g.root.remove(this.root);
    document.body.classList.remove('emcena');
    $('cena').classList.add('hidden'); $('cena').classList.remove('mira');
  }
}

// ---------------------------------------------------------------- a partida inteira de novo
const PASSA = new Set(['s', 'j', 'n', 'p', 'c', 'A', 'm', 'f', 'a', 'b']); // só enfeite: pulando o tempo, não precisa
export class Reprodutor extends Sync {
  constructor(game, rec) {
    super(game, { owners: Array(rec.n).fill(-1), others: 0, juiz: true, now: () => 0, pega() {}, close() {}, sendEvents() {}, sendState() {} });
    Object.assign(this, { rec, t: rec.ini, i: 0 });
  }
  now() { return this.t; }
  send() {}
  flush() {}
  tick(dt) {
    this.t = Math.min(this.rec.fim, this.t + dt);
    this.ate(this.t);
    const ct = Math.max(0, this.t - this.clock);
    this.clock += ct;
    this.game.actors.forEach((a, i) => {
      if (!a.alive) return;
      const [p, q] = this.rec.par(i, this.t);
      if (!p?.mode) { if (p === 'aviao') a.mode = 'plane'; return; }
      if (a.mode === 'plane') a.char.group.visible = true;
      this.coloca(a, p, q?.mode ? q : null, this.t, this.t, Math.max(dt, 0.001));
      a.hp = p.hp; a.shield = p.sh;
    });
    return ct;
  }
  ate(t, leve) {
    const ev = this.rec.ev, g = this.game, muros = g.powers.walls;
    if (leve) { // o tempo pulado também passa para o que está no mapa
      const d = Math.max(0, t - this.t), P = g.powers;
      for (const w of [...muros, ...P.tweens]) w.t += d;
      for (const v of P.flyers) v.a.flyT -= d;
      for (const c of [...P.cines]) P.endCine(c, false);
    }
    while (this.i < ev.length && ev[this.i][0] <= t) {
      const [quando, ...e] = ev[this.i++];
      if (leve && e[0] === 'p') this.poder(e, quando, t - quando);
      if (leve && (PASSA.has(e[0]) || (e[0] === 'w' && t - quando > 28))) continue;
      if (leve) g.time = quando - this.rec.ini;
      try { this.apply(e); if (leve && e[0] === 'w' && muros.length) muros[muros.length - 1].t = t - quando; } catch (x) { console.warn('replay', e[0], x); }
    }
    if (leve) g.time = t - this.rec.ini;
  }
  // helicóptero e armadura duram bastante: se ainda estavam valendo no instante escolhido, aparecem já no meio
  poder(e, quando, idade) {
    const P = this.game.powers, a = this.game.actors[e[1]], [p, q] = this.rec.par(e[1], quando), n = P.tweens.length;
    if (!a?.alive || !p?.mode || !(idade < { oliver: HELI.dur + HELI.chega + HELI.sobe + HELI.espera, elgato: 10.5, pegueogato: 60 }[a.skin])) return;
    try {
      this.coloca(a, p, q?.mode ? q : null, quando, quando, 0.01);
      if (a.skin === 'oliver') { this.game.helis.chama(a, idade); return; }
      this.apply(e);
      for (const w of P.tweens.slice(n)) w.t = idade;
      if (a.skin === 'pegueogato') { const G = this.game.gatos.m.get(a); if (G && e[2]?.w === 'pega') { G.t = idade; G.vida -= idade; a.gatoT = idade > 2.2 ? null : idade; if (idade > 2.2) { a.pose = null; G.est = 'segue'; } } else if (G) G.est = 'segue'; }
      if (a.skin === 'elgato' && idade > 6.25) { P.update(0); a.flyT = 11.25 - idade; }
    } catch (x) { console.warn('replay', e[0], x); }
  }
}

// câmera do replay: acompanha alguém ou voa livre
export class CamReplay {
  constructor(game) {
    Object.assign(this, { game, a: game.player, segue: null, yaw: 0, pitch: -0.15, shake: 0, scoped: false, spectate: null, livre: false, oy: 0, op: 0, dist: 4, slide: 0 });
    this.pos = new THREE.Vector3(0, 60, 0); this.solto = 0;
  }
  alvo() { const g = this.game; if (!this.segue) this.segue = g.player; return this.segue; }
  onde() { return this.livre ? this.pos : this.alvo().pos; }
  troca(d) {
    const l = this.game.actors.filter((a) => a.alive); if (!l.length) return;
    const i = l.indexOf(this.segue); this.segue = l[(i + d + l.length) % l.length]; this.livre = false; this.oy = this.op = 0;
  }
  update(dt) {
    const inp = this.game.input, look = inp.look(dt), m = inp.move();
    if (inp.take('next')) this.troca(1); if (inp.take('prev')) this.troca(-1);
    for (const k of ['jump', 'use', 'fire', 'reload', 'heal', 'ability', 'wall', 'dance', 'fala']) inp.take(k);
    inp.fire = inp.aim = false;
    if (this.livre) {
      this.yaw -= look.x; this.pitch = clamp(this.pitch - look.y, -1.4, 1.4);
      const v = (m.sprint ? 34 : 16) * dt, cp = Math.cos(this.pitch), up = (inp.keys.has('KeyE') ? 1 : 0) - (inp.keys.has('KeyQ') ? 1 : 0);
      this.pos.x += (Math.sin(this.yaw) * cp * m.y - Math.cos(this.yaw) * m.x) * v; this.pos.z += (Math.cos(this.yaw) * cp * m.y + Math.sin(this.yaw) * m.x) * v; this.pos.y += (Math.sin(this.pitch) * m.y + up) * v;
      this.pos.y = clamp(this.pos.y, Math.max(0, this.game.world.terrain.heightAt(this.pos.x, this.pos.z)) + 0.6, 180);
      return;
    }
    this.oy -= look.x; this.op = clamp(this.op - look.y, -1.2, 1.2);
    if (look.x || look.y) this.solto = 0; else if ((this.solto += dt) > 2.5) { const k = Math.exp(-dt * 2); this.oy *= k; this.op *= k; } // solta a tela: volta para trás do jogador
    const a = this.alvo();
    if (!a.alive && a.deadTime > 2.4) { const k = a.hurtBy?.alive ? a.hurtBy : null; if (k) this.segue = k; else this.troca(1); }
  }
  camera(dt, camera) {
    const g = this.game, port = camera.aspect < 1;
    let yaw = this.yaw, pitch = this.pitch;
    if (this.livre) { camera.position.copy(this.pos); }
    else {
      const a = this.alvo(), avi = a.mode === 'plane', gr = a.mode === 'drive' || a.mode === 'fly' || a.mode === 'heli' || a.mode === 'launch' || a.mode === 'skydive' || a.mode === 'parachute';
      this.ay = this.ay == null || this.ult !== a ? a.yaw : this.ay + giro(a.yaw - this.ay) * Math.min(1, dt * 9);
      this.ap = this.ap == null || this.ult !== a ? a.pitch * 0.7 : this.ap + (a.pitch * 0.7 - this.ap) * Math.min(1, dt * 9);
      this.ult = a;
      yaw = this.yaw = this.ay + this.oy; pitch = this.pitch = clamp(this.ap + this.op - 0.06, -1.35, 1.2);
      const hl = a.mode === 'heli', dist = avi ? 30 : hl ? 12.5 : gr ? 7 : 4, lado = avi || gr ? 0 : 0.7, cp = Math.cos(pitch);
      _f.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp);
      _p.set(a.pos.x - Math.cos(yaw) * lado, a.pos.y + (avi ? 4 : hl ? 3 : gr ? 2 : 1.65), a.pos.z + Math.sin(yaw) * lado); _d.copy(_f).negate();
      const want = Math.max(0.4, Math.min(dist, rayWorld(g.world, _p, _d, dist + 0.3).t - 0.25));
      this.dist = want < this.dist ? want : this.dist + (want - this.dist) * Math.min(1, dt * 7);
      camera.position.copy(_p).addScaledVector(_f, -this.dist);
      this.pos.copy(camera.position);
    }
    const cp = Math.cos(pitch); _t.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp).add(camera.position);
    camera.lookAt(_t);
    const f = port ? 80 : 64; if (Math.abs(camera.fov - f) > 0.05) { camera.fov += (f - camera.fov) * Math.min(1, dt * 8); camera.updateProjectionMatrix(); }
    this.shake = 0;
  }
}

// ---------------------------------------------------------------- guarda as últimas partidas neste aparelho
const MAX = 6;
const passa = async (u, S) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new S('gzip'))).arrayBuffer());
export class Arquivo {
  constructor() { this.mem = new Map(); }
  abre() {
    return (this.db ||= new Promise((ok) => {
      try {
        const r = indexedDB.open('resenha-replays', 1);
        r.onupgradeneeded = () => { r.result.createObjectStore('meta', { keyPath: 'id' }); r.result.createObjectStore('dados'); };
        r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null);
      } catch { ok(null); } // sem armazenamento aqui: vale só enquanto o jogo estiver aberto
    }));
  }
  pede(db, modo, fn) { return new Promise((ok, no) => { const t = db.transaction(['meta', 'dados'], modo); let r; try { r = fn(t.objectStore('meta'), t.objectStore('dados')); } catch (e) { no(e); return; } t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); }
  async lista() {
    const db = await this.abre();
    let l = [...this.mem.values()].map((x) => x.meta);
    if (db) try { l = [...l, ...(await this.pede(db, 'readonly', (m) => m.getAll()))]; } catch { /* segue com a memória */ }
    return l.filter((m) => m.v === VERSAO).sort((a, b) => b.id - a.id);
  }
  async salva(rec, meta) {
    if (rec.dura < 25 || rec.salvo) return rec.salvo;
    return (rec.salvo = this.poe(rec, meta));
  }
  async poe(rec, meta) {
    const id = Date.now(), db = await this.abre();
    meta = { id, v: VERSAO, dura: Math.round(rec.dura), ...meta };
    let u = rec.serializa(), z = false;
    if (typeof CompressionStream !== 'undefined') try { u = await passa(u, CompressionStream); z = true; } catch { /* guarda sem comprimir */ }
    meta.kb = Math.round(u.length / 1024);
    if (db) try {
      const velhos = (await this.pede(db, 'readonly', (m) => m.getAll())).sort((a, b) => b.id - a.id).filter((m, i) => i >= MAX - 1 || m.v !== VERSAO);
      await this.pede(db, 'readwrite', (m, d) => { for (const x of velhos) { m.delete(x.id); d.delete(x.id); } m.put(meta); d.put({ u, z }, id); });
      return meta;
    } catch { /* sem espaço: fica na memória */ }
    this.mem.set(id, { meta, u, z });
    while (this.mem.size > 3) this.mem.delete(this.mem.keys().next().value);
    return meta;
  }
  async le(id) {
    let x = this.mem.get(id);
    if (!x) { const db = await this.abre(); x = db && await this.pede(db, 'readonly', (_, d) => d.get(id)); }
    if (!x) return null;
    return Gravacao.de(x.z ? await passa(x.u, DecompressionStream) : x.u);
  }
  // a gravação como está guardada, para enviar
  async bruto(id) { let x = this.mem.get(id); if (!x) { const db = await this.abre(); x = db && await this.pede(db, 'readonly', (_, d) => d.get(id)); } return x || null; }
  async marca(meta) { const x = this.mem.get(meta.id); if (x) { Object.assign(x.meta, meta); return; } const db = await this.abre(); if (db) await this.pede(db, 'readwrite', (m) => m.put(meta)).catch(() => {}); }
  static async de(u, z) { return Gravacao.de(z ? await passa(u, DecompressionStream) : u); }
  async apaga(id) { this.mem.delete(id); const db = await this.abre(); if (db) await this.pede(db, 'readwrite', (m, d) => { m.delete(id); d.delete(id); }); }
}
