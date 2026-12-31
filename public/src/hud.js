// Tela de jogo: vida, armas, mapa, bússola, avisos, marcador de acerto e telas de fim.
import { acha } from './escala.js';
import * as THREE from 'three';
import { WEAPONS, AMMO, ITEMS, RARITY } from './config.js';
import { HALF, POIS } from './layout.js';
import { spreadFor } from './player.js';
import { LANCA } from './vehicles.js';
import { HELI } from './heli.js';
import { DOWN } from './config.js';
import { NOME_TIME } from './regras.js';
import { Gas } from './gas.js';
import { VOLTA } from './volta.js';

const $ = (id) => document.getElementById(id);
const _v = new THREE.Vector3();
const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

const CORES = ['#37d6ff', '#ffb224', '#7dff8a']; // cada parceiro tem a sua cor

// toque que funciona com outro dedo no analógico: o "click" do navegador não sai com dois dedos na tela
export function toque(e, fn) {
  let quando = -1e9;
  e.addEventListener('pointerdown', (ev) => { if (ev.pointerType === 'mouse' || e.disabled) return; ev.preventDefault(); quando = performance.now(); fn(ev); });
  e.addEventListener('click', (ev) => { if (performance.now() - quando > 800) fn(ev); });
}

export class HUD {
  constructor(game) {
    this.game = game;
    this.cache = {};
    this.slots = [...document.querySelectorAll('#slots .slot')];
    this.slots.forEach((b) => toque(b, () => game.input.press('s' + b.dataset.slot)));
    this.mini = $('mini').getContext('2d', { willReadFrequently: true });
    this.compass = $('compass').getContext('2d', { willReadFrequently: true });
    this.mapOpen = false;
    this.nums = [];
    this.dirs = [];
    this.gas = new Gas();
    this.t = 0;
    document.querySelectorAll('#heals [data-heal]').forEach((d) => toque(d, () => this.pickHeal(d.dataset.heal)));
    toque($('mini'), () => this.toggleMap());
    toque($('bCloseMap'), () => this.toggleMap(false));
    toque($('mapc'), () => this.toggleMap(false));
    // barras do lançador: a altura do dedo na barra é o valor
    document.querySelectorAll('#lanca .barra').forEach((bar) => {
      const move = (e) => {
        const p = game.input.point(e);
        let top = 0;
        for (let n = bar; n && n.id !== 'app'; n = n.offsetParent) top += n.offsetTop;
        const k = THREE.MathUtils.clamp(1 - (p.y - top - 8) / (bar.offsetHeight - 16), 0, 1), A = game.vehicles.aim;
        if (bar.dataset.barra === 'alt') A.alt = LANCA.min + (LANCA.max - LANCA.min) * k; else A.forca = k;
      };
      let on = false;
      bar.addEventListener('pointerdown', (e) => { on = true; e.preventDefault(); try { bar.setPointerCapture(e.pointerId); } catch { /* ok */ } move(e); });
      bar.addEventListener('pointermove', (e) => { if (on) move(e); });
      for (const n of ['pointerup', 'pointercancel']) bar.addEventListener(n, () => { on = false; });
    });
    toque($('bLancar'), () => { if (game.running) game.vehicles.launch(game.player); });
  }

  set(id, value, prop = 'textContent') {
    const k = id + prop;
    if (this.cache[k] === value) return;
    this.cache[k] = value;
    const e = $(id);
    if (prop === 'width') e.style.width = value;
    else if (prop === 'show') e.style.display = value;
    else if (prop === 'hidden' || prop === 'sobe') e.classList.toggle(prop, value);
    else e[prop] = value;
  }

  start(player) {
    this.cache = {};
    this.p = player;
    $('feed').textContent = '';
    $('nums').textContent = '';
    $('dmgdir').textContent = '';
    $('toast').textContent = '';
    $('banner').textContent = '';
    this.nums.length = this.dirs.length = 0;
    $('face').src = this.game.portraits[player.skin] || '';
    // cartão e etiqueta de cada um do time
    this.time = this.game.mates(player).map((m, i) => {
      const card = el('div', 'mate'), img = el('img'), box = el('div'), hp = el('i'), sh = el('i'), a = el('p'), b = el('p', 's'), tag = el('div', 'tag');
      img.src = this.game.portraits[m.skin] || ''; img.alt = '';
      a.append(hp); b.append(sh); box.append(el('b', null, m.name), a, b); card.append(img, box);
      card.style.setProperty('--t', CORES[i]); tag.style.setProperty('--t', CORES[i]);
      return { m, card, hp, sh, tag, cor: CORES[i] };
    });
    $('mates').replaceChildren(...this.time.map((t) => t.card));
    $('tags').replaceChildren(...this.time.map((t) => t.tag));
    $('hud').classList.remove('hidden');
    $('end').classList.add('hidden');
    for (const b of document.querySelectorAll('#touch [data-btn]')) b.classList.remove('on', 'down');
    this.toggleMap(false);
  }
  stop() {
    this.gas.update(0, false);
    document.body.classList.remove('cine', 'down', 'voo', 'lanca', 'carona');
    $('hud').classList.add('hidden');
    $('end').classList.add('hidden');
    this.toggleMap(false);
  }

  pickHeal(kind) {
    const p = this.p;
    if (!p?.items[kind]) return;
    p.healSel = kind;
    this.tellHeal(kind);
  }
  tellHeal(kind) {
    const it = ITEMS[kind];
    this.toast(`${it.name}: ${it.shield ? `+${it.shield} de escudo` : it.heal >= 100 ? 'enche a vida' : `+${it.heal} de vida`}`, it.shield ? '#8be3ff' : '#8dffb0');
  }

  syncToggles() {
    const i = this.game.input;
    document.querySelector('#touch [data-btn="crouch"]').classList.toggle('on', i.crouch);
    document.querySelector('#touch [data-btn="aim"]').classList.toggle('on', i.aim);
  }

  toggleMap(v = !this.mapOpen) {
    this.mapOpen = v;
    $('bigmap').classList.toggle('hidden', !v);
    if (v) { this.game.input.unlock(); this.drawBigMap(); }
  }

  banner(text, sub = '', color = '#ffffff', time = 2.6) {
    const b = $('banner');
    b.textContent = '';
    const h = el('strong', null, text);
    h.style.color = color;
    b.append(h);
    if (sub) b.append(el('span', null, sub));
    b.classList.remove('show');
    void b.offsetWidth;
    b.classList.add('show');
    clearTimeout(this.bannerT);
    this.bannerT = setTimeout(() => b.classList.remove('show'), time * 1000);
  }

  toast(text, color = '#ffffff') {
    const t = $('toast');
    const e = el('div', null, text);
    e.style.color = color;
    t.append(e);
    while (t.children.length > 3) t.firstChild.remove();
    setTimeout(() => e.remove(), 1800);
  }

  missao(txt) {
    const e = $('missaoOk');
    e.lastElementChild.textContent = txt;
    e.classList.remove('hidden', 'entra'); void e.offsetWidth; e.classList.add('entra');
    clearTimeout(this.missaoT);
    this.missaoT = setTimeout(() => e.classList.add('hidden'), 4200);
  }

  feed(killer, victim, how, mine) {
    const f = $('feed');
    const row = el('div', 'row' + (mine ? ' mine' : ''));
    if (killer) row.append(el('b', null, killer), el('i', null, how || 'eliminou'), el('b', 'victim', victim));
    else row.append(el('b', 'victim', victim), el('i', null, how));
    f.append(row);
    while (f.children.length > 4) f.firstChild.remove();
    setTimeout(() => row.remove(), 6000);
  }

  // grito de eliminação, abaixo da mira
  grito(txt, cor, sub, combo, capa) {
    const g = $('grito'), b = el('strong', null, txt); b.style.color = cor; g.replaceChildren(b);
    if (sub) g.append(el('span', null, sub));
    if (combo) { const c = el('em', null, combo[0]); c.style.background = combo[1]; g.append(c); }
    g.className = ''; void g.offsetWidth; g.className = capa ? 'show capa' : 'show';
    clearTimeout(this.gritoT); this.gritoT = setTimeout(() => { g.className = ''; }, 1900);
  }

  hitmarker(head, kill) {
    const h = $('hitmark');
    h.className = kill ? 'kill' : head ? 'head' : '';
    void h.offsetWidth;
    h.classList.add('show');
  }

  number(point, dmg, head, shield) {
    const e = el('span', head ? 'head' : shield ? 'shield' : '', String(Math.round(dmg)));
    $('nums').append(e);
    this.nums.push({ e, p: point.clone().add(_v.set((Math.random() - 0.5) * 0.4, 0.45, 0)), t: 0 });
    if (this.nums.length > 14) this.nums.shift().e.remove();
  }

  damageFrom(pos) {
    let d = this.dirs.find((x) => x.pos.distanceTo(pos) < 3);
    if (!d) {
      d = { e: el('i'), pos: new THREE.Vector3(), t: 0 };
      $('dmgdir').append(d.e);
      this.dirs.push(d);
      if (this.dirs.length > 4) this.dirs.shift().e.remove();
    }
    d.pos.copy(pos);
    d.t = 1.4;
    const v = $('vignette');
    v.classList.remove('show');
    void v.offsetWidth;
    v.classList.add('show');
  }

  update(dt) {
    const game = this.game, p = this.p, cam = game.camera, app = $('app');
    const W = app.clientWidth, H = app.clientHeight;
    this.t += dt;
    const zone = game.zone;
    this.set('alive', String(game.alive));
    this.set('bottom', !p.alive, 'hidden');
    const link = game.net?.link, ms = link ? (link.perdido ? 'sem conexão' : link.ms != null ? link.ms + ' ms' : 'online') : '';
    this.set('ping', !link, 'hidden');
    if (link && this.cache.ms !== ms) { this.cache.ms = ms; $('ping').textContent = ms; $('ping').classList.toggle('lento', !!link.perdido || link.ms > 220); }
    this.set('kills', String(p.kills));
    this.set('hpval', p.down ? Math.ceil(p.hp / DOWN.bleed) + 's' : String(Math.ceil(p.hp)));
    this.set('shval', String(Math.ceil(p.shield)));
    this.set('hpfill', Math.ceil(p.hp) + '%', 'width');
    this.set('shfill', Math.ceil(p.shield) + '%', 'width');

    const out = p.alive && p.mode !== 'plane' && zone.outside(p.pos);
    this.set('outside', !out, 'hidden');
    this.gas.update(dt, out && !game.over && (p.mode === 'ground' || p.mode === 'drive' || p.mode === 'fly'));
    const espera = game.largada?.ativa;
    this.set('ztext', espera ? 'Dirigível sai em' : zone.done ? 'Zona final' : zone.shrinking ? 'Fechando' : 'Zona fecha em');
    this.set('ztime', espera ? clock(Math.max(0, Math.ceil(game.largada.resta()))) : zone.done ? '' : clock(Math.ceil(zone.timeLeft)));

    // armas
    this.slots.forEach((b) => {
      const i = +b.dataset.slot;
      const w = i >= 0 ? p.slots[i] : null;
      const key = (w ? w.type + w.rarity + ':' + w.mag : i < 0 ? 'fist' : '') + (p.cur === i ? '*' : '');
      if (this.cache['slot' + i] === key) return;
      this.cache['slot' + i] = key;
      b.classList.toggle('on', p.cur === i);
      b.classList.toggle('empty', i >= 0 && !w);
      b.style.setProperty('--r', w ? RARITY[w.rarity].color : 'rgba(255,255,255,.25)');
      if (i >= 0) {
        const img = b.querySelector('img');
        if (w) { img.src = game.icons[p.armas[w.type]] || game.icons[w.type]; img.alt = WEAPONS[w.type].name; }
        img.style.visibility = w ? 'visible' : 'hidden';
        b.querySelector('em').textContent = w ? (WEAPONS[w.type].melee ? '' : w.mag) : '';
      }
    });
    const w = p.weapon;
    this.set('wname', w ? WEAPONS[w.type].name : 'Soco');
    this.set('mag', w && !WEAPONS[w.type].melee ? String(w.mag) : '∞');
    this.set('reserve', w && !WEAPONS[w.type].melee ? '/ ' + p.ammo[WEAPONS[w.type].ammo] : '');
    this.set('nCox', String(p.items.coxinha));
    this.set('nGua', String(p.items.guarana));
    this.set('nMar', String(p.items.marmita));
    this.set('nCho', String(p.items.choco));
    // cura selecionada: aparece no botão e fica marcada na lista
    const kind = p.healKind(), kinds = Object.keys(ITEMS).filter((k) => p.items[k]).length;
    this.set('healN', String(kind ? p.items[kind] : 0));
    this.set('healImg', !kind, 'hidden');
    this.set('healPlus', kind ? 'none' : '', 'show');
    this.set('bHealNext', kinds < 2, 'hidden');
    const mark = kind + Object.values(p.items).map((n) => (n ? 1 : 0)).join('');
    if (this.cache.mark !== mark) {
      this.cache.mark = mark;
      if (kind) $('healImg').src = game.icons[kind];
      document.querySelectorAll('#heals [data-heal]').forEach((d) => { d.classList.toggle('sel', d.dataset.heal === kind); d.classList.toggle('zero', !p.items[d.dataset.heal]); });
    }
    const cine = p.alive && (p.suitT != null || (game.cine && (game.cine.a === p || game.cine.b === p)));
    if (this.cache.cine !== !!cine) { this.cache.cine = !!cine; document.body.classList.toggle('cine', !!cine); }
    this.set('armor', !p.armor || p.suitT != null || !p.alive, 'hidden');

    // barra de progresso (recarga / cura)
    let prog = null, label = '';
    const helper = p.down ? this.time.find((t) => t.m.reviving?.who === p)?.m : null;
    const lig = game.volta.ligando.get(p);
    if (lig) { prog = Math.min(1, lig.t / VOLTA.liga); label = 'Chamando ' + (game.volta.comigo(p)[0]?.a.name || '') + '…'; }
    else if (p.reviving) { prog = p.reviving.t / DOWN.revive; label = 'Levantando ' + p.reviving.who.name; }
    else if (helper) { prog = Math.min(1, helper.reviving.t / DOWN.revive); label = helper.name + ' está te levantando'; }
    else if (p.healing) { prog = p.healing.t / p.healing.dur; label = 'Usando ' + ITEMS[p.healing.kind].name; }
    else if (p.reloadT != null && p.def) { prog = p.reloadT / p.def.reload; label = 'Recarregando'; }
    this.set('progress', prog == null, 'hidden');
    if (prog != null) { this.set('plabel', label); this.set('pfill', Math.round(prog * 100) + '%', 'width'); }

    // mira
    const ctl = game.ctl;
    const ground = p.alive && p.mode === 'ground' && !p.down && !game.over && !p.emote;
    const aiming = p.alive && (p.mode === 'fly' || (p.carona && !!p.weapon)) && !game.over;
    this.set('scope', !ctl.scoped || !p.alive, 'hidden');
    this.set('cross', !(ground || aiming) || p.nada || !!p.sobe || ctl.scoped || this.mapOpen, 'hidden');
    if (ground || p.carona) {
      const half = (cam.fov * Math.PI) / 360;
      const gap = Math.round(THREE.MathUtils.clamp((spreadFor(p) / Math.tan(half)) * (H / 2) + 3, 4, 70));
      const c = $('cross');
      c.style.setProperty('--g', gap + 'px');
      c.classList.toggle('enemy', !!ctl.onEnemy);
      c.classList.toggle('dot', !w);
    }

    // de frente para algo que dá para escalar, o botão de pular avisa
    if ((this.subT = (this.subT || 0) - 1) <= 0) { this.subT = 7; const s = ground && !p.sobe && !p.crouching && acha(p, Math.sin(p.yaw), Math.cos(p.yaw)); this.set('bPula', !!s && s.H > 0.9, 'sobe'); }

    // interação
    let prompt = '', color = '#ffd23f';
    if (ground) {
      const n = game.loot.nearest(p.pos), fallen = game.fallen(p), presa = !fallen && game.finaliza.alvo(p), tel = !fallen && !presa && game.volta.pode(p);
      if (espera) { if (game.largada.pertoDaLoja(p)) prompt = game.largada.aberta ? 'Fechar a loja' : 'Abrir a loja'; }
      else if (fallen) { prompt = p.reviving ? 'Parar de levantar' : 'Levantar ' + fallen.name; color = '#62f08a'; }
      else if (presa) { prompt = 'Finalizar ' + presa.name; color = '#ff5d7a'; }
      else if (tel) { const q = game.volta.comigo(p); prompt = lig ? 'Parar de ligar' : `Ligar e trazer ${q.length > 1 ? 'os ' + q.length : q[0].a.name} de volta`; }
      else if (n) {
        if (n.chest) { prompt = n.chest.roxo != null ? 'Abrir baú roxo · dá R.P.' : 'Abrir baú'; if (n.chest.roxo != null) color = '#c99bff'; }
        else if (n.item.kind === 'weapon') prompt = 'Pegar ' + WEAPONS[n.item.type].name + ' · ' + RARITY[n.item.rarity].name;
        else if (n.item.kind === 'ammo') prompt = 'Pegar ' + AMMO[n.item.type].name;
        else prompt = 'Pegar ' + ITEMS[n.item.type].name;
        if (n.item && n.item.kind === 'weapon') color = RARITY[n.item.rarity].color;
      }
    }
    const hv = ground && !(p.stunT > 0) && game.helis.perto(p);
    if (hv) { prompt = 'Entrar no helicóptero'; color = '#ff86ae'; }
    else if (ground && !(p.stunT > 0) && game.helis.pertoCorda(p)) { prompt = 'Subir na corda'; color = '#ffd98a'; }
    else if (p.alive && !game.over && p.mode === 'heli') { prompt = p.piloto ? 'Sair do helicóptero' : 'Pular do helicóptero'; color = '#8ff0ff'; }
    else if (p.alive && !game.over && p.mode === 'drive') { prompt = 'Sair do veículo'; color = '#8ff0ff'; }
    else if (ground && !prompt && !(p.stunT > 0) && game.caixas.perto(p)) { prompt = 'Ligar o paredão de som'; color = '#ff86ae'; }
    else if (ground && !prompt && !(p.stunT > 0)) {
      const v = game.vehicles.near(p);
      if (v) { prompt = (game.vehicles.vaga ? 'Entrar de carona ' : 'Dirigir ') + (v.kind === 'car' || v.kind === 'lanca' ? 'o ' : 'a ') + v.k.label.toLowerCase(); color = '#8ff0ff'; }
    }
    this.set('bUse', p.corda ? 'SOLTAR' : p.mode === 'drive' || p.mode === 'heli' ? 'SAIR' : prompt === 'Subir na corda' ? 'CORDA' : prompt.endsWith(' a loja') ? 'LOJA' : prompt.startsWith('Finalizar') ? 'FINALIZAR' : prompt.startsWith('Dirigir') ? 'DIRIGIR' : prompt.startsWith('Entrar') ? 'ENTRAR' : prompt.startsWith('Levantar') ? 'LEVANTAR' : prompt.startsWith('Parar') ? 'PARAR' : prompt.startsWith('Ligar') ? 'LIGAR' : 'PEGAR');
    this.equipe(p, W, H, cam);
    game.falas?.update(W, H, cam);
    game.volta.marca(W, H, cam); game.azul.tela(W, H, cam); game.largada?.nomes(W, H, cam);
    this.faro(game.pets?.marcados || [], W, H, cam);
    // lançador
    const gun = p.alive && p.mode === 'drive' && p.vehicle?.kind === 'lanca' && !p.entra && !game.over;
    this.set('lanca', !gun, 'hidden');
    if (gun) {
      const A = game.vehicles.aim, bars = this.bars ||= [...document.querySelectorAll('#lanca .barra')], key = Math.round(A.alt) + ',' + Math.round(A.forca * 100) + ',' + game.vehicles.dist + ',' + (p.vehicle.cool > 0);
      if (this.cache.gun !== key) {
        this.cache.gun = key;
        bars[0].children[0].style.height = Math.round(((A.alt - LANCA.min) / (LANCA.max - LANCA.min)) * 100) + '%';
        bars[0].children[1].textContent = Math.round(A.alt) + '°';
        bars[1].children[0].style.height = Math.round(A.forca * 100) + '%';
        bars[1].children[1].textContent = Math.round(A.forca * 100) + '%';
        $('bLancar').querySelector('small').textContent = p.vehicle.cool > 0 ? 'recarregando' : (game.vehicles.dist || 0) + ' m';
      }
    }
    const pe = $('prompt');
    this.set('prompt', !prompt || p.mode === 'drive' || p.mode === 'heli', 'hidden'); // dirigindo, o botão SAIR já basta
    if (prompt) {
      this.set('promptText', prompt);
      pe.style.borderColor = color;
    }
    this.set('bUse', !prompt || !!p.entra || !!p.fin, 'hidden');
    if (p.down) { $('bImpulso').style.setProperty('--c', Math.round((p.carga || 0) * 360) + 'deg'); this.set('bImpulso', p.boteCd > 0 || !!p.pego, 'wait'); }
    const desc = p.carona && p.mode === 'heli' && !p.corda && p.heli?.corda;
    this.set('bTroca', !(desc || (p.carona && p.vehicle && !p.vehicle.seats?.[0])) || game.over, 'hidden');
    this.set('bTroca', desc ? 'IR PARA A CORDA' : 'PEGAR O VOLANTE');

    // salto
    const air = p.mode === 'plane' || p.mode === 'skydive' || p.mode === 'parachute';
    this.set('deploy', !air || !p.alive, 'hidden');
    if (air) {
      const d = game.deploy;
      this.set('alt', p.mode === 'plane' ? 'No dirigível' : Math.max(0, Math.round(d ? d.altitude(p) : 0)) + ' m');
      this.set('bJumpOut', p.mode === 'parachute' || (p.mode === 'plane' && !d.canJump), 'hidden');
      this.set('bJumpOut', p.mode === 'plane' ? 'PULAR' : 'ABRIR PARAQUEDAS');
      $('bJumpOut').disabled = false;
    }
    document.body.classList.toggle('flying', air || p.piloto);
    document.body.classList.toggle('heli', p.piloto);
    document.body.classList.toggle('nacorda', !!p.corda);
    this.heli(p);
    document.body.classList.toggle('drive', p.mode === 'drive' && !p.carona);
    document.body.classList.toggle('carona', p.carona);
    document.body.classList.toggle('fly', p.mode === 'fly');
    document.body.classList.toggle('voo', p.mode === 'launch');
    document.body.classList.toggle('lanca', !!gun);
    document.body.classList.toggle('down', p.alive && p.down);

    // números de dano
    for (let i = this.nums.length - 1; i >= 0; i--) {
      const n = this.nums[i];
      n.t += dt;
      if (n.t > 0.85) { n.e.remove(); this.nums.splice(i, 1); continue; }
      _v.copy(n.p);
      _v.y += n.t * 0.7;
      _v.project(cam);
      n.e.style.display = _v.z < 1 ? '' : 'none';
      n.e.style.transform = `translate(${((_v.x + 1) / 2) * W}px, ${((1 - _v.y) / 2) * H}px) translate(-50%,-50%) scale(${1 + Math.max(0, 0.15 - n.t) * 3})`;
      n.e.style.opacity = String(Math.min(1, (0.85 - n.t) * 3));
    }
    // direção do dano
    for (let i = this.dirs.length - 1; i >= 0; i--) {
      const d = this.dirs[i];
      d.t -= dt;
      if (d.t <= 0) { d.e.remove(); this.dirs.splice(i, 1); continue; }
      const dx = d.pos.x - p.pos.x, dz = d.pos.z - p.pos.z;
      const yaw = ctl.yaw;
      const fwd = dx * Math.sin(yaw) + dz * Math.cos(yaw), right = -dx * Math.cos(yaw) + dz * Math.sin(yaw);
      d.e.style.transform = `rotate(${Math.atan2(right, fwd)}rad)`;
      d.e.style.opacity = String(Math.min(1, d.t));
    }

    this.drawCompass(ctl.yaw);
    this.frame = (this.frame || 0) + 1;
    if (this.frame % 3 === 0) this.drawMini();
    if (this.mapOpen && this.frame % 10 === 0) this.drawBigMap();
  }

  // time: vida de cada um, nome flutuando e aviso de quem caiu
  equipe(p, W, H, cam) {
    const game = this.game, longe = (m) => m.pos.distanceTo(p.pos);
    this.set('caido', !(p.alive && p.down) || game.over, 'hidden');
    if (p.alive && p.down) {
      const m = this.time.map((t) => t.m).filter((x) => x.alive && !x.down).sort((a, b) => longe(a) - longe(b))[0], key = m ? m.name : '';
      if (this.cache.fall !== key) {
        this.cache.fall = key;
        $('caido').querySelector('b').textContent = 'VOCÊ CAIU';
        $('caido').querySelector('span').textContent = `${m?.name || 'Alguém do time'} pode te levantar. ${game.input.touch ? 'Segure IMPULSO' : 'Segure Espaço'} para rastejar forte e solte para pular`;
      }
    }
    const some = game.over || game.ctl.scoped || document.body.classList.contains('cine');
    this.time.forEach((t, i) => {
      const m = t.m, key = m.alive ? (m.down ? 'd' : '') + Math.ceil(m.hp / 4) + ',' + Math.ceil(m.shield / 4) : 'x';
      if (this.cache['mate' + i] !== key) {
        this.cache['mate' + i] = key;
        for (const e of [t.card, t.tag]) e.classList.toggle('caido', m.alive && m.down);
        t.card.classList.toggle('fora', !m.alive);
        t.hp.style.width = (m.alive ? Math.ceil(m.hp) : 0) + '%';
        t.sh.style.width = (m.alive ? Math.ceil(m.shield) : 0) + '%';
      }
      const show = m.alive && m.mode !== 'plane' && !some;
      if (this.cache['tag' + i] !== show) { this.cache['tag' + i] = show; t.tag.style.display = show ? '' : 'none'; }
      if (!show) return;
      const d = m.pos.distanceTo(p.alive ? p.pos : cam.position), dita = game.falas?.texto(m), text = (dita ? dita + ' · ' : '') + m.name + (d > 12 ? ` ${Math.round(d)} m` : '');
      if (this.cache['tagt' + i] !== text) { this.cache['tagt' + i] = text; t.tag.textContent = text; }
      _v.set(m.pos.x, m.pos.y + (m.down ? 1.1 : 2.15), m.pos.z).project(cam);
      let x = _v.x, y = _v.y;
      if (_v.z > 1) { x = -x; y = -0.8; }
      x = THREE.MathUtils.clamp(x, -0.9, 0.9); y = THREE.MathUtils.clamp(y, -0.7, 0.82);
      t.tag.style.transform = `translate(${((x + 1) / 2) * W}px, ${((1 - y) / 2) * H}px) translate(-50%,-100%)`;
    });
  }

  // inimigos que o K9 farejou: patinha vermelha em cima deles, mesmo atrás da parede
  faro(l, W, H, cam) {
    const p = (this.patas ||= []), some = this.game.over || document.body.classList.contains('cine');
    l.forEach((m, i) => {
      const e = (p[i] ||= (() => { const d = document.createElement('div'); d.className = 'pata'; d.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="5.2" cy="10.6" rx="2.2" ry="2.9"/><ellipse cx="9.4" cy="6.2" rx="2.2" ry="3"/><ellipse cx="14.6" cy="6.2" rx="2.2" ry="3"/><ellipse cx="18.8" cy="10.6" rx="2.2" ry="2.9"/><path d="M12 11c3 0 6 3.6 6 6.3 0 2-1.500 2.900-3.200 2.700-1-.1-1.800-.5-2.800-.5s-1.800.4-2.800.5C7.500 20.200 6 19.300 6 17.300 6 14.600 9 11 12 11z"/></svg>'; $('tags').append(d); return d; })());
      _v.set(m.a.pos.x, m.a.pos.y + 1.1, m.a.pos.z).project(cam);
      const vai = !some && _v.z < 1 && Math.abs(_v.x) < 1 && Math.abs(_v.y) < 1;
      e.style.display = vai ? '' : 'none';
      if (vai) { e.style.opacity = Math.min(1, (m.ate - this.game.time) * 1.5); e.style.transform = `translate(${((_v.x + 1) / 2) * W}px, ${((1 - _v.y) / 2) * H}px) translate(-50%,-50%)`; }
    });
    for (let i = l.length; i < p.length; i++) p[i].style.display = 'none';
  }

  drawCompass(yaw) {
    const g = this.compass, W = g.canvas.width, H = g.canvas.height;
    const heading = (Math.atan2(Math.sin(yaw), -Math.cos(yaw)) * 180) / Math.PI;
    g.clearRect(0, 0, W, H);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const names = { 0: 'N', 45: 'NE', 90: 'L', 135: 'SE', 180: 'S', 225: 'SO', 270: 'O', 315: 'NO' };
    const ppd = W / 130;
    const start = Math.ceil((heading - 65) / 15) * 15;
    for (let a = start; a <= heading + 65; a += 15) {
      const x = W / 2 + (a - heading) * ppd;
      const n = ((a % 360) + 360) % 360;
      g.globalAlpha = 1 - Math.pow(Math.abs(a - heading) / 68, 2);
      if (names[n]) {
        g.font = (n % 90 ? '700 20px' : '900 28px') + ' system-ui, sans-serif';
        g.fillStyle = n === 0 ? '#ff5d7a' : '#ffffff';
        g.fillText(names[n], x, H / 2 + 1);
      } else {
        g.fillStyle = 'rgba(255,255,255,.75)';
        g.fillRect(x - 1, H / 2 - 7, 2, 14);
      }
    }
    g.globalAlpha = 1;
    g.fillStyle = '#ffd23f';
    g.beginPath();
    g.moveTo(W / 2 - 7, 0);
    g.lineTo(W / 2 + 7, 0);
    g.lineTo(W / 2, 9);
    g.fill();
  }

  drawZone(g, toX, toY, k, lw) {
    const z = this.game.zone;
    g.lineWidth = lw;
    if (z.r < 400) {
      g.save();
      g.fillStyle = 'rgba(130,50,210,.38)';
      g.beginPath();
      g.rect(0, 0, g.canvas.width, g.canvas.height);
      g.arc(toX(z.cx), toY(z.cz), Math.max(0, z.r * k), 0, Math.PI * 2, true);
      g.fill();
      g.restore();
      g.strokeStyle = '#c67bff';
      g.beginPath(); g.arc(toX(z.cx), toY(z.cz), Math.max(0, z.r * k), 0, Math.PI * 2); g.stroke();
    }
    if (!z.done) {
      g.strokeStyle = '#ffffff';
      g.setLineDash([lw * 3, lw * 2]);
      g.beginPath(); g.arc(toX(z.nx), toY(z.nz), Math.max(1, z.nr * k), 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
    }
  }

  arrow(g, x, y, yaw, s, color) {
    g.save();
    g.translate(x, y);
    g.rotate(Math.atan2(Math.sin(yaw), -Math.cos(yaw)));
    g.fillStyle = color;
    g.strokeStyle = '#1b1530';
    g.lineWidth = s * 0.22;
    g.beginPath();
    g.moveTo(0, -s);
    g.lineTo(s * 0.75, s * 0.8);
    g.lineTo(0, s * 0.4);
    g.lineTo(-s * 0.75, s * 0.8);
    g.closePath();
    g.stroke();
    g.fill();
    g.restore();
  }

  drawMini() {
    const g = this.mini, S = g.canvas.width, game = this.game;
    const focus = game.ctl.spectate && !this.p.alive ? game.ctl.spectate.pos : this.p.pos;
    const span = this.p.mode === 'ground' ? 150 : 420, k = S / span;
    const map = game.world.minimap, mk = map.width / (HALF * 2);
    g.fillStyle = '#2f7fa8';
    g.fillRect(0, 0, S, S);
    g.drawImage(map, (focus.x - span / 2 + HALF) * mk, (focus.z - span / 2 + HALF) * mk, span * mk, span * mk, 0, 0, S, S);
    const toX = (x) => (x - focus.x) * k + S / 2, toY = (z) => (z - focus.z) * k + S / 2;
    this.drawZone(g, toX, toY, k, 3);
    // tiros ouvidos
    for (const n of game.noises) {
      const age = game.time - n.t;
      if (n.who === this.p || age > 2.2) continue;
      if (Math.hypot(n.x - focus.x, n.z - focus.z) > 90) continue;
      g.fillStyle = `rgba(255,70,70,${1 - age / 2.2})`;
      g.beginPath(); g.arc(toX(n.x), toY(n.z), 5, 0, 7); g.fill();
    }
    for (const m of game.pets?.marcados || []) { const h = S / 2 - 10; g.fillStyle = '#ff4646'; g.strokeStyle = '#1b1530'; g.lineWidth = 3; g.beginPath(); g.arc(S / 2 + THREE.MathUtils.clamp((m.a.pos.x - focus.x) * k, -h, h), S / 2 + THREE.MathUtils.clamp((m.a.pos.z - focus.z) * k, -h, h), 7, 0, 7); g.stroke(); g.fill(); }
    if (game.deploy && this.p.mode === 'plane') {
      const d = game.deploy;
      g.strokeStyle = '#ffd23f';
      g.setLineDash([8, 6]);
      g.beginPath(); g.moveTo(toX(d.start.x), toY(d.start.z)); g.lineTo(toX(d.start.x + d.dir.x * d.length), toY(d.start.z + d.dir.z * d.length)); g.stroke();
      g.setLineDash([]);
    }
    this.icons(g, toX, toY, 5, (v) => Math.hypot(v.pos.x - focus.x, v.pos.z - focus.z) < span * 0.7);
    game.volta.mapa(g, toX, toY, 9, (o) => Math.hypot(o.x - focus.x, o.z - focus.z) < span * 0.7, false);
    game.azul.mapa(g, toX, toY, k, 9);
    game.caixas.mapa(g, toX, toY, 9, (o) => Math.hypot(o.x - focus.x, o.z - focus.z) < span * 0.7);
    game.roxos.mapa(g, toX, toY, 7, (o) => Math.hypot(o.x - focus.x, o.z - focus.z) < 85);
    if (game.chefe.alive) { const c = game.chefe.pos, h = S / 2 - 14; this.coroa(g, S / 2 + THREE.MathUtils.clamp((c.x - focus.x) * k, -h, h), S / 2 + THREE.MathUtils.clamp((c.z - focus.z) * k, -h, h), 11); }
    for (const { m, cor } of this.time) if (m.alive) { const h = S / 2 - 12; this.arrow(g, S / 2 + THREE.MathUtils.clamp((m.pos.x - focus.x) * k, -h, h), S / 2 + THREE.MathUtils.clamp((m.pos.z - focus.z) * k, -h, h), m.yaw, 9, m.down ? '#ff3d73' : cor); }
    for (const m of game.falas?.marcas || []) { // marcas do time
      const h = S / 2 - 9, x = S / 2 + THREE.MathUtils.clamp((m.x - focus.x) * k, -h, h), y = S / 2 + THREE.MathUtils.clamp((m.z - focus.z) * k, -h, h), pul = 7 + Math.sin(game.time * 7) * 2;
      g.fillStyle = m.f.cor; g.strokeStyle = '#1b1530'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, pul, 0, 7); g.stroke(); g.fill();
    }
    this.arrow(g, toX(focus.x), toY(focus.z), game.ctl.yaw, 11, '#ffd23f');
  }

  // veículos parados no mapa: quadradinho para carro, bolinha para moto, alvo rosa para o lançador
  icons(g, toX, toY, s, near) {
    for (const v of this.game.vehicles.list) {
      if (v.seats.some((o) => o) || !near(v)) continue;
      const x = toX(v.pos.x), y = toY(v.pos.z);
      g.strokeStyle = '#1b1530'; g.lineWidth = s * 0.5;
      g.beginPath();
      if (v.kind === 'car') { g.fillStyle = '#ffffff'; g.rect(x - s * 0.8, y - s * 0.8, s * 1.6, s * 1.6); }
      else if (v.kind === 'lanca') { g.fillStyle = '#ff3d73'; g.moveTo(x, y - s * 1.7); g.lineTo(x + s * 1.4, y + s); g.lineTo(x - s * 1.4, y + s); g.closePath(); }
      else { g.fillStyle = '#ffffff'; g.arc(x, y, s * 0.75, 0, 7); }
      g.stroke(); g.fill();
    }
  }

  // voo do Oliver: tempo, vida da lataria e o botão de subir ou descer
  heli(p) {
    const h = p.mode === 'heli' ? p.heli : null, e = $('heliBar');
    this.set('heliBar', !h || this.game.over || !!this.game.replay, 'hidden');
    if (!h) return;
    if (p.piloto) this.set('bCorda', h.corda ? 'RECOLHER' : 'CORDA');
    const s = !p.piloto || h.dono.remote ? `Carona com ${h.dono.name}` : !h.mexeu ? 'Esperando o time' : `${Math.max(0, Math.ceil(HELI.dur - h.t))} s de voo · altura ${Math.max(0, Math.round(p.pos.y - Math.max(0, this.game.world.terrain.heightAt(p.pos.x, p.pos.z))))} m`, k = Math.max(0, h.hp / HELI.vida);
    if (e.dataset.s !== s) { e.dataset.s = s; e.firstElementChild.textContent = s; }
    const i = e.querySelector('i'); i.style.width = (k * 100).toFixed(0) + '%'; i.style.background = k > 0.5 ? '#62f08a' : k > 0.25 ? '#ffd23f' : '#ff4d5f';
  }
  // onde está o chefão
  coroa(g, x, y, s) {
    g.fillStyle = '#ffb224'; g.strokeStyle = '#1b1530'; g.lineWidth = s * 0.35; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x - s, y + s * 0.7); g.lineTo(x - s, y - s * 0.6); g.lineTo(x - s * 0.45, y); g.lineTo(x, y - s * 0.95); g.lineTo(x + s * 0.45, y); g.lineTo(x + s, y - s * 0.6); g.lineTo(x + s, y + s * 0.7); g.closePath(); g.stroke(); g.fill();
  }

  drawBigMap() {
    const c = $('mapc'), g = c.getContext('2d', { willReadFrequently: true }), S = c.width, game = this.game;
    const k = S / (HALF * 2);
    const toX = (x) => (x + HALF) * k, toY = (z) => (z + HALF) * k;
    g.drawImage(game.world.minimap, 0, 0, S, S);
    this.drawZone(g, toX, toY, k, 3);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.font = '400 29px "Lilita One", system-ui, sans-serif';
    for (const p of POIS) {
      g.strokeStyle = 'rgba(27,21,48,.9)';
      g.lineWidth = 7;
      g.strokeText(p.name, toX(p.x), toY(p.z));
      g.fillStyle = '#ffffff';
      g.fillText(p.name, toX(p.x), toY(p.z));
    }
    this.icons(g, toX, toY, 8, () => true);
    game.volta.mapa(g, toX, toY, 13, () => true, true);
    game.azul.mapa(g, toX, toY, k, 13);
    game.caixas.mapa(g, toX, toY, 12, () => true);
    if (game.chefe.alive) this.coroa(g, toX(game.chefe.pos.x), toY(game.chefe.pos.z), 17);
    for (const { m, cor } of this.time) if (m.alive) this.arrow(g, toX(m.pos.x), toY(m.pos.z), m.yaw, 12, m.down ? '#ff3d73' : cor);
    const d = game.deploy;
    if (d && this.p.mode === 'plane') {
      g.strokeStyle = '#ffd23f';
      g.lineWidth = 4;
      g.setLineDash([12, 9]);
      g.beginPath(); g.moveTo(toX(d.start.x), toY(d.start.z)); g.lineTo(toX(d.start.x + d.dir.x * d.length), toY(d.start.z + d.dir.z * d.length)); g.stroke();
      g.setLineDash([]);
      this.arrow(g, toX(d.pos.x), toY(d.pos.z), Math.atan2(d.dir.x, d.dir.z), 16, '#ff3d73');
    } else this.arrow(g, toX(this.p.pos.x), toY(this.p.pos.z), game.ctl.yaw, 14, '#ffd23f');
  }

  end({ win, place, total, kills, damage, time, by, tam = 1, modo, placar, empate }) {
    const duo = tam > 1, meu = tam === 2 ? 'a sua dupla' : 'o seu ' + NOME_TIME[tam];
    const e = $('end');
    e.classList.toggle('win', win);
    $('endPlace').textContent = '#' + place;
    $('endTitle').textContent = win ? (duo ? 'VOCÊS SÃO OS REIS DA RESENHA!' : 'VOCÊ É O REI DA RESENHA!') : duo ? (tam === 2 ? 'Sua dupla foi eliminada' : `Seu ${NOME_TIME[tam]} foi eliminado`) : 'Você foi eliminado';
    $('endBy').textContent = (win ? (duo ? `Sobrou só ${meu} entre ${total}` : `Sobrou só você entre ${total}`) : by) + (modo === 'treino' ? ' · treino não dá prêmio' : '');
    if (placar) {
      $('endPlace').textContent = `${placar[0]} × ${placar[1]}`;
      $('endTitle').textContent = empate ? 'EMPATE NA RESENHA' : win ? 'SEU TIME VENCEU!' : 'Seu time perdeu';
      $('endBy').textContent = `4x4 · ${this.game.x4?.l.nome || 'Arena'}`;
      const x1 = this.game.x1;
      if (x1) { $('endTitle').textContent = empate ? 'EMPATOU O X1' : win ? `VOCÊ GANHOU O X1!` : `${x1.rival.name} ganhou o X1`; $('endBy').textContent = x1.desistiu ? (this.game.net?.link?.perdido ? 'Sua conexão caiu' : `${x1.rival.name} saiu do X1`) : `${x1.v ? 'X1 valendo R.P.' : 'X1 amistoso'} · ${x1.l.nome}`; }
    }
    $('bAgain').textContent = modo === 'x1' ? 'REVANCHE' : 'JOGAR DE NOVO';
    $('premio').classList.add('hidden');
    if (this.game.x1?.v) this.game.telaX1?.({ win, empate });
    $('sKills').textContent = kills;
    $('sDmg').textContent = Math.round(damage);
    $('sTime').textContent = clock(time);
    $('bWatch').classList.toggle('hidden', win || !!placar);
    $('bJogada').textContent = this.game.fimGeral || placar ? 'Play da partida' : 'Melhor jogada';
    $('bJogada').classList.toggle('hidden', !this.game.rec?.ev.some((x) => x[1] === 'k' && x[3] >= 0));
    e.classList.remove('hidden');
  }
}
