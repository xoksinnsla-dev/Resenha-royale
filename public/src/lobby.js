// Lobby: personagem 3D na vila, escolha de skin e opções. Também gera retratos e ícones.
import * as THREE from 'three';
import { createCharacter, SKINS } from './characters.js';
import { Animator } from './animator.js';
import { Effects } from './effects.js';
import { itemGeometry } from './weapons.js';
import { propMaterial } from './assets.js';
import { followShadow } from './environment.js';
import { fazCao, mexeCao, CAES } from './caes.js';
import { listaCaes, CACHORROS } from './matilha.js';
import { WEAPONS } from './config.js';
import { skinMesh } from './armas.js';
import { ARENAS } from './x4.js';
import { SKINS_ARMA } from './passe.js';
import { PREVIA } from './temporada.js';
import { weaponMeta, weaponMesh } from './weapons.js';
import { Telas, emblema } from './telas.js';
import { valorX1, ranqueDe, nivelDe, RANQUES, TIMES, timeOk } from './regras.js';

const $ = (id) => document.getElementById(id);
const EMOTES = ['aceno', 'passinho', 'pose', 'samba', 'dab', 'vitoria'];

// retratos das skins e ícones das armas, desenhados num renderizador temporário
// usa o mesmo renderizador do jogo: muitos celulares recusam um segundo contexto WebGL
export function makeImages(R, models, decals) {
  const out = { portraits: {}, icons: {} };
  R.setPixelRatio(1);
  R.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcbb39a, 2.1));
  const sun = new THREE.DirectionalLight(0xfff2e0, 1.9);
  sun.position.set(2, 3, 4);
  scene.add(sun);

  R.setSize(220, 220, false);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  cam.position.set(0.3, 1.58, 2.15);
  cam.lookAt(0, 1.43, 0);
  for (const s of SKINS) {
    const c = createCharacter(s.id, decals, { quality: window.__gfx?.lite ? 0.7 : 1, lod: false });
    const anim = new Animator(c);
    anim.update(0.4, { mode: 'ground', speed: 0, dirX: 0, dirZ: 1, onGround: true, vy: 0 });
    scene.add(c.group);
    const k = c.group.scale.y; // o menino é menor: a câmera acompanha
    const big = s.id === 'choraxx'; // o coração é largo: foto de mais longe
    cam.position.set(0.3 * k, 1.58 * k, 2.15 * k * (big ? 1.32 : 1));
    cam.lookAt(0, (big ? 1.27 : 1.43) * k, 0);
    R.render(scene, cam);
    out.portraits[s.id] = R.domElement.toDataURL('image/png');
    scene.remove(c.group);
    c.skeleton.dispose();
  }

  R.setSize(192, 96, false);
  const ortho = new THREE.OrthographicCamera(-0.52, 0.52, 0.26, -0.26, 0.1, 10);
  for (const type of [...Object.keys(WEAPONS), ...Object.keys(SKINS_ARMA)]) {
    const mesh = SKINS_ARMA[type] ? skinMesh(models, type) : weaponMesh(models, type, 0);
    const box = new THREE.Box3().setFromObject(mesh);
    const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    const span = Math.max(size.z, size.y * 2) * 1.06;
    ortho.left = -span / 2; ortho.right = span / 2; ortho.top = span / 4; ortho.bottom = -span / 4;
    ortho.updateProjectionMatrix();
    ortho.position.set(-3, c.y, c.z);
    ortho.lookAt(0, c.y, c.z);
    scene.add(mesh);
    R.render(scene, ortho);
    out.icons[type] = R.domElement.toDataURL('image/png');
    scene.remove(mesh);
  }
  R.setSize(96, 96, false);
  const icam = new THREE.PerspectiveCamera(32, 1, 0.1, 10);
  for (const item of ['coxinha', 'guarana', 'choco', 'marmita']) {
    const mesh = new THREE.Mesh(itemGeometry(models, 'item', item), propMaterial());
    const box = new THREE.Box3().setFromObject(mesh);
    const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
    icam.position.set(c.x + r * 1.4, c.y + r * 2, c.z + r * 3.2);
    icam.lookAt(c);
    scene.add(mesh);
    R.render(scene, icam);
    out.icons[item] = R.domElement.toDataURL('image/png');
    scene.remove(mesh);
  }
  R.setClearColor(0x000000, 1);
  return out;
}

const MODOS = {
  casual: 'Vença e ganhe R.P. para comprar personagens',
  ranqueada: 'Suba de Bronze até Resenhudo',
  x4: '3 minutos na arena, morreu volta: +50 R.P.',
  x1: 'Chame um amigo: mapa e armas à sua escolha, 5 rounds vencem',
  treino: 'Só bots, todos os personagens liberados, sem prêmio',
};

export class Lobby {
  constructor({ scene, camera, lights, world, models, decals, audio, settings, conta, portraits, icons, onPlay, onChange, arquivo, abreReplay, envia, abreFita }) {
    Object.assign(this, { scene, camera, lights, world, models, decals, audio, settings, portraits, icons, onPlay, onChange, arquivo, abreReplay, envia, abreFita });
    this.spot = new THREE.Vector3(-15, 0, 25.5);
    this.spot.y = world.colliders.supportY(this.spot.x, this.spot.z, 0.2, 60, 0.5, world.terrain.heightAt(this.spot.x, this.spot.z));
    this.t = 0;
    this.spin = 0;
    this.off = 0.03;
    this.chars = new Map();
    this.active = false;
    this.mates = [];
    this.dogs = []; this.canil = new Map(); this.verCao = null;
    this.telas = new Telas(this);
    this.setConta(conta);
    this.bindUI();
  }

  setConta(conta) {
    this.conta = conta;
    conta.on('muda', () => this.paint());
    conta.on('amigos', () => { this.paint(); this.telas.refaz('amigos', 'top', 'x1'); });
    conta.on('erro', (x) => this.recado(x));
    conta.on('fila', (f) => this.fila(f));
    conta.on('convite', (c) => this.convite(c));
    conta.on('x1', (c) => this.chamadoX1(c));
    conta.on('x1nao', (n) => { this.fimEspera(); this.recado(n || 'Seu amigo não quis o X1 agora'); });
    conta.on('partida', (cfg) => { if (this.active) this.onPlay(cfg); else cfg.link?.close(); });
    if (this.ready) { this.view(conta.perfil.skin, false); this.paint(); this.telas.refaz(); }
  }

  bindUI() {
    const s = this.settings;
    const tap = (fn) => (e) => { this.audio.unlock(); this.audio.ui(); fn(e); };
    document.querySelectorAll('#lobby [data-tela]').forEach((b) => b.addEventListener('click', tap(() => this.telas.abre(this.telas.aberta === b.dataset.tela ? null : b.dataset.tela))));
    $('bFecha').addEventListener('click', tap(() => this.telas.abre(null)));
    const seg = (id, attr, read, write) => {
      const wrap = $(id), paint = () => wrap.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[attr] === read())));
      wrap.querySelectorAll('button').forEach((b) => b.addEventListener('click', tap(() => { write(b.dataset[attr]); paint(); this.onChange(); this.paint(); })));
      paint();
      return paint;
    };
    seg('diff', 'd', () => s.difficulty, (v) => { s.difficulty = v; });
    seg('modos', 'modo', () => s.modo, (v) => { s.modo = v; });
    if (s.duo != null) { if (s.duo) s.tam = Math.max(2, timeOk(s.tam)); delete s.duo; }
    s.tam = timeOk(s.tam);
    this.pintaTimes = seg('times', 'tam', () => String(s.tam), (v) => { s.tam = Number(v); });
    $('dupla').addEventListener('click', tap(() => this.telas.abre('amigos')));
    $('play').addEventListener('click', tap(() => { if (this.active) this.play(); }));
    $('bCancela').addEventListener('click', tap(() => this.conta.cancela()));
    const view = $('lobbyView');
    let drag = null;
    view.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      this.startMusic();
      drag = { x: e.clientX, y: e.clientY, spin: this.spin, moved: false };
      try { view.setPointerCapture(e.pointerId); } catch { /* ok */ }
    });
    view.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const rot = $('app').classList.contains('rotated');
      const dx = rot ? e.clientY - drag.y : e.clientX - drag.x;
      if (Math.abs(dx) > 4) drag.moved = true;
      this.spin = drag.spin + dx * 0.012;
    });
    view.addEventListener('pointerup', () => {
      if (drag && !drag.moved) { if (this.telas.aberta && this.telas.aberta !== 'loja') this.telas.abre(null); else this.cheer(); }
      drag = null;
    });
    addEventListener('pointerdown', () => { if (this.active) { this.audio.unlock(); this.startMusic(); } }, { once: false });
    this.ready = true;
    this.view(this.conta.perfil.skin, false);
    this.paint();
  }

  async play(skin = null) {
    const s = this.settings, c = this.conta, tam = s.modo === 'x4' ? 4 : s.tam;
    if (this.waiting) return;
    if (s.modo === 'x1' && !skin && !PREVIA) return this.telas.abre('x1');
    if (skin || PREVIA || s.modo === 'treino') return this.onPlay(c.solo({ modo: 'treino', tam: s.tam, bots: s.bots, diff: s.difficulty, skin: skin || this.shown }));
    if (!c.online) return this.onPlay(c.solo({ modo: s.modo, tam, bots: Math.min(23, s.bots) }));
    if (tam > 1 && c.grupo && !c.grupo.sou) return this.recado('Quem montou o time é que começa a partida');
    if (tam > 1 && c.grupo && c.grupo.membros.length > tam) return this.recado(`Seu time tem ${c.grupo.membros.length} pessoas: escolha ${TIMES[c.grupo.membros.length]}`);
    this.waiting = true;
    this.telas.abre(null);
    this.fila({ n: 1, s: null });
    $('fila').classList.remove('hidden');
    const cfg = await c.procura({ modo: s.modo, tam });
    this.waiting = false;
    $('fila').classList.add('hidden');
    if (!cfg) return;
    if (this.active) this.onPlay(cfg); else cfg.link?.close();
  }
  // em time, quem foi convidado também vê a fila que o líder abriu
  fila(f) {
    if (!f) { if (!this.waiting) $('fila').classList.add('hidden'); return; }
    if (!this.waiting && this.conta.grupo && this.active) $('fila').classList.remove('hidden');
    const { n, s } = f, r = $('fila').querySelector('.relogio');
    if (s != null) this.filaMax = Math.max(this.filaMax || 1, s); else this.filaMax = 1;
    r.firstElementChild.textContent = s ?? '…';
    r.style.setProperty('--p', s == null ? '0%' : Math.round((1 - s / this.filaMax) * 100) + '%');
    $('fila').querySelector('p').textContent = n > 1 ? `${n} jogadores na fila · bots completam a ilha` : 'Você está na fila · bots completam a ilha';
  }
  convite(c) {
    const e = $('convite');
    e.querySelector('.sim').textContent = 'Entrar'; e.querySelector('.nao').textContent = 'Agora não';
    e.querySelector('span').textContent = `${c.n} te chamou pro time`;
    e.classList.remove('hidden');
    const [sim, nao] = e.querySelectorAll('button'), fim = () => e.classList.add('hidden');
    sim.onclick = () => { fim(); if (this.settings.tam < 2) { this.settings.tam = 2; this.onChange(); this.pintaTimes(); } this.conta.aceitaConvite(c); this.paint(); };
    nao.onclick = fim;
    clearTimeout(this.conviteT);
    this.conviteT = setTimeout(fim, 20000);
    if (this.active) this.audio.pickup();
  }
  // ---------- X1 amistoso ----------
  x1Solo() { this.telas.abre(null); this.ultimoX1 = null; this.onPlay(this.conta.soloX1(this.settings.x1, this.settings.difficulty)); }
  desafia(a) {
    const v = valorX1(a.v ?? this.settings.x1.v);
    if (v > this.conta.perfil.rp) return this.recado(`Você só tem ${this.conta.perfil.rp.toLocaleString('pt-BR')} R.P.`);
    a = { ...a, v };
    this.ultimoX1 = a; this.esperaX1 = a;
    this.conta.desafia(a.id, { ...this.settings.x1, v });
    clearTimeout(this.x1T); this.x1T = setTimeout(() => { if (this.esperaX1) { this.fimEspera(); this.recado(`${a.n} não respondeu`); } }, 60000);
    this.telas.refaz('x1');
  }
  fimEspera(avisa) { clearTimeout(this.x1T); if (this.esperaX1 && avisa) this.conta.desisteX1?.(this.esperaX1.id); this.esperaX1 = null; this.telas.refaz('x1'); }
  revanche() { if (!this.ultimoX1) return this.x1Solo(); this.settings.modo = 'x1'; this.telas.abre('x1'); this.desafia(this.ultimoX1); }
  chamadoX1(c) {
    const e = $('convite'), [sim, nao] = e.querySelectorAll('button'), fim = () => e.classList.add('hidden');
    const n = (x) => x.toLocaleString('pt-BR'), rp = this.conta.perfil.rp, falta = c.v > rp;
    e.querySelector('span').textContent = `${c.n} te chamou pro X1${c.v ? ` valendo ${n(c.v)} R.P. de cada` : ''} · ${ARENAS[c.arena]?.nome || 'Arena'}${c.hab ? '' : ' · sem habilidades'}${falta ? ` · você só tem ${n(rp)} R.P.` : ''}`;
    sim.textContent = c.v ? `Aceitar (${n(c.v)})` : 'Aceitar'; sim.disabled = falta; nao.textContent = 'Recusar';
    e.classList.remove('hidden');
    sim.onclick = () => { fim(); if (c.v > this.conta.perfil.rp) return this.recado('Você não tem R.P. para esse valor'); this.ultimoX1 = { id: c.id, n: c.n, v: c.v }; this.conta.aceitaX1(c); };
    nao.onclick = () => { fim(); this.conta.recusaX1(c); };
    clearTimeout(this.conviteT); this.conviteT = setTimeout(fim, 60000);
    if (this.active) this.audio.warn(); 
  }

  recado(x) {
    const e = $('recado');
    e.textContent = x;
    e.classList.remove('hidden');
    clearTimeout(this.recadoT);
    this.recadoT = setTimeout(() => e.classList.add('hidden'), 3200);
  }

  startMusic() {
    if (this.active && this.audio.sound && this.audio.musicOn && !this.audio.timer) {
      // o contexto de áudio pode levar um instante para acordar
      setTimeout(() => { if (this.active && !this.audio.timer) this.audio.music(true); }, 60);
    }
  }

  // tudo que depende do perfil: nick, R.P., ranque, dupla e botão de jogar
  paint() {
    if (!this.ready) return;
    const c = this.conta, p = c.perfil, s = this.settings, r = ranqueDe(p.pr), n = nivelDe(p.pr), next = RANQUES[n + 1];
    this.placeDogs();
    $('pFace').src = this.portraits[p.skin];
    $('bPerfil').style.setProperty('--tc', r.cor);
    $('bPerfil').style.setProperty('--pc', SKINS.find((k) => k.id === p.skin).ui);
    $('pNick').textContent = p.nick || 'Escolha seu nick';
    $('pTier').replaceChildren(emblema(n), document.createTextNode(`${r.nome} · ${p.pr}${next ? '/' + next.min : ''}`));
    $('pRp').textContent = p.rp.toLocaleString('pt-BR');
    const ped = c.pedidos.length;
    $('nAmigos').textContent = ped;
    $('nAmigos').classList.toggle('hidden', !ped);
    $('treino').classList.toggle('hidden', s.modo !== 'treino');
    $('times').classList.toggle('hidden', s.modo === 'x4' || s.modo === 'x1');
    $('play').textContent = s.modo === 'x1' ? 'MONTAR X1' : 'JOGAR'; // 4x4 é sempre time de quatro
    const tam = s.modo === 'x4' ? 4 : s.tam;
    $('modoTxt').textContent = MODOS[s.modo];
    const d = $('dupla'), time = c.grupo?.membros.filter((m) => !m.eu) || [];
    // entrou mais gente: o modo acompanha o tamanho do time
    if (c.grupo && time.length !== this.eramos) { if (time.length + 1 > s.tam) { s.tam = timeOk(time.length + 1); this.onChange(); this.pintaTimes(); } }
    this.eramos = time.length;
    d.classList.toggle('hidden', tam < 2 || s.modo === 'treino' || s.modo === 'x1' || !c.online);
    d.classList.toggle('ok', !!time.length);
    d.querySelector('div').replaceChildren(...(time.length ? time : [null]).map((m) => { const i = document.createElement('img'); i.alt = ''; if (m) i.src = this.portraits[m.s] || ''; else i.style.visibility = 'hidden'; return i; }));
    const falta = tam - 1 - time.length;
    d.querySelector('span').textContent = time.length ? `${time.map((m) => m.n).join(', ')}${falta > 0 ? ` · ${falta === 1 ? 'cabe mais 1' : 'cabem mais ' + falta}` : ' · time completo'}` : `Chamar amigos pro ${s.modo === 'x4' ? '4x4' : TIMES[s.tam].toLowerCase()} (vaga vazia vai para a fila ou bot)`;
    $('rede').className = c.online ? 'on' : '';
    $('rede').textContent = c.tipo === 'servidor' ? 'Online: contra jogadores de verdade' : c.tipo === 'sala' ? 'Sala ao vivo do Claude ligada' : 'Offline: partidas contra bots';
    this.setMates(time.map((m) => m.s));
    const np = c.prontos().length;
    $('nPasse').textContent = np;
    $('nPasse').classList.toggle('hidden', !np);
    this.telas.refaz('loja', 'ranque', 'conta', 'passe', 'x1');
    if (this.telas.aberta === 'amigos' && this.telas.amigosAba === 'cla' && !this.telas.criaCla && c.cla?.id !== this.telas.claMeu?.id) this.telas.cla(true);
  }

  character(id) {
    let c = this.chars.get(id);
    if (!c) {
      const char = createCharacter(id, this.decals, { quality: window.__gfx?.lite ? 0.7 : 1, lod: false });
      c = { char, anim: new Animator(char) };
      this.chars.set(id, c);
    }
    return c;
  }

  // mostra um personagem no palco (comprado ou não)
  view(id, fx) {
    const skin = SKINS.find((k) => k.id === id);
    this.shown = id;
    this.placa();
    if (this.current) this.scene.remove(this.current.char.group);
    this.current = this.character(id);
    if (this.naMao) this.current.anim.holder.add(this.naMao.mesh);
    if (this.active) this.scene.add(this.current.char.group);
    this.spin = 0;
    this.emoteT = 0;
    this.emoteI = SKINS.indexOf(skin);
    if (!fx) return;
    this.audio.unlock();
    this.audio.pickup();
    this.effects?.confetti(this.spot, 50);
    this.cheer();
  }

  // nome de quem está no palco
  placa() {
    const c = this.verCao && CACHORROS[this.verCao], s = SKINS.find((k) => k.id === this.shown);
    $('skinName').textContent = c ? c.nome : s.name;
    $('skinTag').textContent = c ? c.hab : s.tag;
    $('who').style.setProperty('--c', c ? '#d98a2b' : s.ui);
  }

  // skin de arma na mão do personagem, para ver de perto
  mostraArma(id) {
    if (this.naMao?.id === id || (!id && !this.naMao)) return;
    this.naMao?.mesh.parent?.remove(this.naMao.mesh);
    this.naMao = null;
    if (!id) return;
    const tipo = SKINS_ARMA[id].arma, mesh = skinMesh(this.models, id), d = WEAPONS[tipo];
    this.naMao = { id, mesh, pose: { hold: d.hold, kick: 1, left: weaponMeta(this.models, tipo).left } };
    this.current.anim.holder.add(mesh);
    this.spin = 0.95; this.emoteT = 0;
  }

  // o time aparece junto no palco
  setMates(ids) {
    ids = ids.filter((id) => SKINS.some((k) => k.id === id)).slice(0, 3);
    if (this.mateIds === ids.join()) return;
    this.mateIds = ids.join();
    for (const m of this.mates) { this.scene.remove(m.char.group); m.char.skeleton.dispose(); }
    this.mates = ids.map((id) => {
      const char = createCharacter(id, this.decals, { quality: window.__gfx?.lite ? 0.6 : 1, lod: false });
      if (this.active) this.scene.add(char.group);
      return { char, anim: new Animator(char) };
    });
  }

  // no palco: os cachorros que vão junto, ou o que está sendo visto na loja
  placeDogs() {
    const l = !this.active ? [] : this.verCao ? [this.verCao] : listaCaes(this.conta.pets), k = l.join();
    if (k === this.caesNoPalco) return;
    this.caesNoPalco = k;
    for (const d of this.dogs) this.scene.remove(d.mesh);
    this.dogs = l.map((id, i) => {
      if (!this.canil.has(id)) this.canil.set(id, fazCao(id));
      const mesh = this.canil.get(id), so = !!this.verCao, dx = so ? 0 : l.length > 1 && !i ? -0.8 : 0.84;
      mesh.scale.setScalar(CAES[id].esc * 1.12 * (so ? 1.62 : 1));
      mesh.position.set(this.spot.x + dx, this.spot.y, this.spot.z + (so ? 0.2 : 0.3));
      mesh.rotation.y = -dx * 0.35;
      this.scene.add(mesh);
      return { id, dx, mesh };
    });
  }
  mostraCao(id) { if (id && id !== this.verCao) this.spin = 0.3; else if (!id && this.verCao) this.spin = 0; this.verCao = id; this.placeDogs(); if (this.ready) this.placa(); }

  cheer() {
    this.emoteI = (this.emoteI + 1) % EMOTES.length;
    this.emoteT = 4.2;
  }

  show() {
    this.active = true;
    $('lobby').classList.remove('hidden');
    this.effects = new Effects(this.scene, this.world.terrain);
    this.view(this.conta.perfil.skin, false);
    for (const m of this.mates) this.scene.add(m.char.group);
    this.placeDogs();
    this.paint();
    this.t = 0;
    this.cheer();
    this.startMusic();
  }

  hide() {
    this.active = false; clearTimeout(this.x1T); this.esperaX1 = null; $('convite').classList.add('hidden');
    this.telas.abre(null);
    $('pix').classList.add('hidden');
    $('lobby').classList.add('hidden');
    $('fila').classList.add('hidden');
    $('pause').classList.add('hidden');
    if (this.effects) { this.effects.dispose(); this.effects = null; }
    this.verCao = null; this.current.char.group.visible = true;
    this.scene.remove(this.current.char.group);
    for (const m of this.mates) this.scene.remove(m.char.group);
    this.placeDogs();
    this.audio.music(false);
    this.camera.clearViewOffset();
  }

  update(dt, size) {
    this.t += dt;
    const { current, spot, camera } = this;
    for (const d of this.dogs) mexeCao(d.mesh, this.t + d.dx, 0);
    const g = current.char.group;
    g.position.copy(spot);
    g.rotation.y = this.spin;
    g.visible = !this.verCao;
    if (this.verCao && this.dogs[0]) this.dogs[0].mesh.rotation.y = this.spin;
    const emote = this.emoteT > 0 && !this.naMao ? EMOTES[this.emoteI] : null;
    this.emoteT -= dt;
    if (this.emoteT < -5) this.cheer();
    const idle = { mode: 'ground', speed: 0, dirX: 0, dirZ: 1, onGround: true, vy: 0, crouching: false, weapon: null, aiming: false, aimPitch: 0, reload: null };
    current.anim.update(dt, { ...idle, weapon: this.naMao?.pose || null, emote, emoteTime: 4.2 - Math.max(0, this.emoteT) });
    this.mates.forEach((m, i) => {
      const [x, z, r] = [[1.15, -0.55, -0.18], [-1.2, -0.6, 0.18], [2.1, -1.2, -0.3]][i];
      m.char.group.visible = !this.verCao;
      m.char.group.position.set(spot.x + x, spot.y, spot.z + z);
      m.char.group.rotation.y = r;
      m.anim.update(dt, { ...idle, emote: null, emoteTime: 0 });
    });

    const portrait = size.w < size.h, sheet = this.telas.aberta;
    camera.fov = portrait ? 40 : 36;
    camera.aspect = size.w / size.h;
    const sway = Math.sin(this.t * 0.22) * 0.16;
    let d = 4.1 + this.mates.length * 0.55, up = 0;
    if (portrait) {
      // o boneco fica entre o título e o nome, sem se esconder atrás dos botões
      const top = 104, bottom = sheet ? size.h * 0.34 - 8 : size.h - $('jogo').offsetHeight - 140;
      const pixels = Math.max(130, bottom - top);
      d = Math.min(12, Math.max(4.6, (2.05 * size.h) / pixels / (2 * Math.tan((camera.fov * Math.PI) / 360))));
      up = size.h / 2 - (top + bottom) / 2;
    }
    // com uma folha aberta, o personagem desliza para o lado que sobra
    const want = portrait ? 0 : sheet ? 0.32 : 0.07;
    this.off += (want - this.off) * Math.min(1, dt * 7);
    $('who').style.left = portrait ? '' : `${Math.round((0.5 - this.off) * 100 - 21)}%`;
    camera.position.set(spot.x + Math.sin(sway) * d, spot.y + 0.98 + d * 0.15 + Math.sin(this.t * 0.4) * 0.04, spot.z + Math.cos(sway) * d);
    camera.lookAt(spot.x + [0, 0.35, 0, 0.35][this.mates.length], spot.y + 0.98, spot.z);
    camera.setViewOffset(size.w, size.h, portrait ? 0 : size.w * this.off, up, size.w, size.h);
    this.effects.update(dt);
    followShadow(this.lights, spot.x, spot.y, spot.z);
  }
}
