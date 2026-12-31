// Uma partida: monta os participantes e faz o mundo andar a cada quadro.
import * as THREE from 'three';
import { Actor } from './actor.js';
import { BotBrain } from './bots.js';
import { Loot } from './loot.js';
import { Zone } from './zone.js';
import { Deploy } from './deploy.js';
import { Effects } from './effects.js';
import { PlayerCtl } from './player.js';
import { followShadow, CheapShadows } from './environment.js';
import { DIFFICULTY, DOWN } from './config.js';
import { NOME_TIME, NOME_TIMES } from './regras.js';
import { Eventos } from './eventos.js';
import { Falas } from './falas.js';
import { Dancas } from './danca.js';
import { ZonaAzul } from './azul.js';
import { Roxos } from './roxo.js';
import { Helis } from './heli.js';
import { textoMissao, SKINS_ARMA } from './passe.js';
import { Sync, TYPES } from './sync.js';
import { Powers } from './powers.js';
import { Finaliza, impulso } from './caido.js';
import { Gatos } from './gato.js';
import { Caixas } from './caixas.js';
import { Pets } from './pets.js';
import { Vehicles } from './vehicles.js';
import { Chefe } from './chefe.js';
import { Volta } from './volta.js';
import { Quatro } from './x4.js';
import { UmX1 } from './x1.js';
import { Largada } from './largada.js';
import { grita } from './abates.js';
import { Mochila } from './mochila.js';
import { ILHA, temIlha } from './regras.js';
import { Gravador, Cena, Reprodutor, CamReplay, melhorJogada } from './replay.js';

const _p = new THREE.Vector3();
export class Game {
  constructor({ scene, camera, lights, world, models, decals, audio, input, hud, clima }) {
    Object.assign(this, { scene, camera, lights, world, models, decals, audio, input, hud, clima });
    this.running = false;
    this.ev = new Eventos(audio);
    this.view = 260;
    this.missoes = []; // missões do dia, para avisar na hora em que uma completa
    this.portraits = {};
    this.icons = {};
  }

  // cfg: { seed, modo, tam, elenco: [{ n, s, h, t, p }], eu, diff, link }
  start(cfg) {
    this.stop();
    this.replay = cfg.replay || null; // assistindo a uma gravação: ninguém é controlado por aqui
    this.rec = null; this.cena = null; this.fila = null; this.viuJogada = false; this.fimGeral = false;
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.time = !cfg.replay && temIlha(cfg.modo) ? -ILHA.seg : 0; // antes do zero todo mundo está na ilha de espera
    this.nivel = cfg.diff; this.largada = null; this.presentes = [];
    this.viveu = undefined; this.rodou = 0;
    this.over = false;
    this.victory = false;
    this.result = null;
    this.endT = 0;
    this.noises = [];
    this.pathBudget = 1;
    this.pickT = 0;
    this.armedHint = false;
    this.seed = cfg.seed >>> 0;
    this.modo = cfg.modo;
    this.tam = cfg.tam || 1;
    this.duo = this.tam > 1; // joga em time (duo, trio ou squad)
    this.net = null;
    this.diff = DIFFICULTY[cfg.diff] || DIFFICULTY.medio;
    this.botDamage = this.diff.damage;
    this.actors = this.alvos = [];
    this.bots = [];
    this.brains = new Map();
    this.effects = new Effects(this.root, this.world.terrain);
    this.x1 = cfg.modo === 'x1' ? new UmX1(this, cfg) : null; // o X1 usa a arena do 4x4
    this.x4 = cfg.modo === 'x4' ? new Quatro(this) : this.x1;
    this.loot = new Loot(this);
    this.zone = new Zone(this);
    this.x4?.zona(this.zone);

    cfg.elenco.forEach((e, i) => {
      const a = new Actor(this, { id: i, name: e.n, skin: e.s, isPlayer: i === cfg.eu && !cfg.replay, human: !!e.h, team: e.t });
      for (const id of e.a || []) if (SKINS_ARMA[id]) a.armas[SKINS_ARMA[id].arma] = id;
      a.petBits = e.p || 0;
      this.actors.push(a);
      if (i === cfg.eu) this.player = a;
      if (!a.human && !cfg.replay) this.giveBrain(a);
    });
    this.alive = this.total = this.actors.length;
    this.teams = this.totalTeams = new Set(this.actors.map((a) => a.team)).size;
    this.fe = {}; // o que o jogador fez nesta partida (missões e passe)
    this.places = new Map();
    this.ctl = cfg.replay ? new CamReplay(this) : new PlayerCtl(this, this.player);
    this.cine = null;
    this.frozen = false;
    this.powers = new Powers(this);
    this.helis = new Helis(this);
    this.packs = this.actors.filter((a) => a.human && a.petBits).map((a) => new Pets(this, a));
    this.pets = this.packs.find((k) => k.a === this.player) || null;
    this.vehicles = new Vehicles(this);
    this.finaliza = new Finaliza(this);
    this.gatos = new Gatos(this);
    this.caixas = new Caixas(this);
    this.azul = new ZonaAzul(this); this.roxos = new Roxos(this);
    this.shadows = new CheapShadows(this);
    this.volta = new Volta(this); // fichas e orelhões
    this.chefe = new Chefe(this);
    this.deploy = new Deploy(this);
    if (!cfg.replay && temIlha(cfg.modo)) this.largada = new Largada(this);
    if (!this.x4 && !this.largada) this.deploy.begin();
    this.ev.comeca(this);
    if (cfg.replay) this.net = new Reprodutor(this, cfg.replay);
    else { this.rec = new Gravador(this, cfg); if (cfg.link) this.net = new Sync(this, cfg.link); }
    this.ctl.yaw = Math.atan2(this.deploy.dir.x, this.deploy.dir.z) + 0.8; // de lado, para ver o dirigível
    this.input.reset();
    this.camera.clearViewOffset();
    this.hud.start(this.player);
    (this.falas ||= new Falas(this).teclas()).comeca(); this.mochila ||= new Mochila(this); this.mochila.abre(false); (this.dancas ||= new Dancas(this)).limpa();
    this.x4?.comeca(); this.largada?.comeca();
    const gente = this.actors.filter((a) => a.human).length, time = this.mates(this.player);
    if (!this.x4 && !this.largada) this.hud.banner(time.length === 1 ? 'VOCÊ E ' + time[0].name.toUpperCase() : time.length ? `SEU ${NOME_TIME[this.tam].toUpperCase()} ESTÁ PRONTO` : 'PREPARE-SE!', time.length > 1 ? time.map((m) => m.name).join(', ') + ' e você' : gente > 1 ? `${gente} jogadores e ${this.total - gente} bots na ilha` : this.input.touch ? 'Toque em PULAR quando quiser saltar' : 'Aperte ESPAÇO para saltar do dirigível', '#ffd23f', 4);
    this.audio.horn();
    this.running = true;
    this.clima.comeca(this);
  }

  // em quem dá para atirar: gente, chefão e helicóptero
  refazAlvos() { const e = [...(this.chefe?.alive ? [this.chefe] : []), ...(this.helis?.l || []).filter((h) => h.fase === 'voa').map((h) => h.alvo)]; this.alvos = e.length ? [...this.actors, ...e] : this.actors; }
  // evento da partida: vai para os outros aparelhos (quando tem gente)
  manda(...ev) { this.rec?.push(ev); this.net?.send(...ev); }
  // cada tiro vai para a gravação; pela rede, só se alguém de fora puder ver
  tirou(a) {
    const e = ['s', a.id, TYPES.indexOf(a.weapon.type), Math.round(a.aimPoint.x * 10) / 10, Math.round(a.aimPoint.y * 10) / 10, Math.round(a.aimPoint.z * 10) / 10];
    this.rec?.push(e);
    if (this.net && (a.isPlayer || this.net.watched(a))) this.net.send(...e);
  }

  // ---------- cenas: replay da eliminação e play da partida ----------
  // op: { tipo, de, ate, foco, alvo, momentos, titulo, sub }
  abreCena(op, depois) {
    this.fechaCena(true);
    if (!this.rec || !op) { depois?.(); return false; }
    this.cena = new Cena(this, this.rec, op);
    this.depois = depois;
    return true;
  }
  fechaCena(calado) {
    const c = this.cena, d = this.depois;
    this.fila = null;
    if (!c) return;
    this.cena = null; this.depois = null;
    c.fecha();
    this.ctl.follow = null;
    if (this.result) this.endT = Math.min(this.endT, 0.4);
    if (!calado) d?.();
  }
  // o que eu vi antes de cair, pelos olhos de quem me eliminou
  cenaMorte(quem, eu, t, curta) {
    if (this.over && this.victory || eu.alive || !this.rec) return;
    this.abreCena({ tipo: 'morte', de: t - (curta ? 2.3 : 4.4), ate: t + (curta ? 0.5 : 1.1), foco: quem.id, alvo: eu.id, momentos: [t], titulo: 'REPLAY DA ELIMINAÇÃO', sub: `Pelos olhos de ${quem.name}` });
  }
  cenaJogada(depois) {
    const j = this.rec && melhorJogada(this.rec);
    this.viuJogada ||= this.fimGeral || !!this.x4; // no meio da partida ainda não é a definitiva
    return this.abreCena(j && { tipo: 'jogada', ...j }, depois);
  }
  agora() { return this.net ? this.net.now() : this.time; }

  // conta para missões e passe; avisa quando uma missão do dia completa
  feito(k, n = 1) {
    if (!(n > 0) || this.modo === 'treino' || this.x1 || this.replay || this.largada?.ativa) return;
    const antes = this.fe[k] || 0, m = this.missoes.findIndex((x) => x.k === k);
    this.fe[k] = antes + n;
    if (m < 0) return;
    const x = this.missoes[m];
    if (x.p + antes < x.n && x.p + antes + n >= x.n) { this.hud.missao(textoMissao(x, m)); this.audio.pickup(); }
  }
  // resumo para o fim da partida
  resumo() {
    const f = { ...this.fe }, r = this.result;
    f.minutos = Math.floor((this.viveu ?? this.time) / 60);
    f.dano = Math.floor(this.player.damageDealt) + (f.chefe || 0);
    if (r) {
      f.partidas = 1;
      f.lugar = Math.max(1, Math.ceil((r.place / Math.max(1, this.totalTeams)) * 24));
      if (this.modo === 'x4') { if (r.win) f.x4 = 1; } else { if (r.win) f.vitorias = 1; if (f.lugar <= 10) f.top10 = 1; }
    }
    return f;
  }

  giveBrain(a) {
    const brain = new BotBrain(this, a);
    this.bots.push(brain);
    this.brains.set(a, brain);
    return brain;
  }
  mates(a) { return this.duo ? this.actors.filter((o) => o !== a && o.team === a.team) : []; }
  // tem parceiro de pé para me levantar?
  partnerUp(a) { return this.duo && !this.x4 && !this.over && this.mates(a).some((o) => o.alive && !o.down); }

  stop() {
    if (!this.root) return;
    if (this.partying) { this.audio.music(false); this.audio.musicGain.gain.value = 0.22; this.partying = false; }
    this.running = false;
    this.replay = null;
    this.fechaCena(true);
    this.clima.acaba();
    this.net?.close();
    this.net = null;
    this.ev.acaba();
    this.powers.dispose(); this.helis.dispose();
    for (const k of this.packs) k.dispose();
    this.vehicles.dispose(); this.gatos.dispose(); this.caixas.dispose(); this.azul.dispose(); this.roxos.dispose();
    this.chefe.dispose(); this.volta.dispose(); this.x4?.dispose(); this.largada?.dispose(); this.mochila?.dispose();
    this.shadows.dispose();
    this.deploy.dispose();
    this.zone.dispose();
    this.loot.dispose();
    for (const a of this.actors) a.dispose();
    this.effects.dispose();
    this.scene.remove(this.root);
    this.root = null;
    this.audio.wind(0);
    this.hud.stop();
  }

  camDist(pos) { return this.camera.position.distanceTo(pos); }

  noise(actor) {
    this.noises.push({ x: actor.pos.x, z: actor.pos.z, t: this.time, who: actor });
    if (this.noises.length > 40) this.noises.shift();
  }

  // parceiro caído ao alcance
  fallen(a) {
    if (!this.duo) return null;
    return this.mates(a).filter((o) => o.alive && o.down && o.pos.distanceToSquared(a.pos) < 4.4).sort((m, n) => m.pos.distanceToSquared(a.pos) - n.pos.distanceToSquared(a.pos))[0] || null;
  }

  interact(actor) {
    if (this.largada?.ativa) { if (actor.isPlayer && this.largada.pertoDaLoja(actor)) this.largada.abre(!this.largada.aberta); return; }
    const mate = this.fallen(actor);
    if (mate) { this.help(actor, mate); return; }
    const presa = this.finaliza.alvo(actor);
    if (presa) { this.finaliza.comeca(actor, presa); return; }
    if (this.volta.pode(actor)) { this.volta.liga(actor); return; }
    const n = this.loot.nearest(actor.pos), som = !n && this.caixas.perto(actor);
    if (som) { this.caixas.liga(actor, som); return; }
    if (!n) return;
    if (n.chest) { if (this.loot.openChest(n.chest, false, actor) && actor === this.player) this.feito('baus'); return; }
    const r = this.loot.take(actor, n.item, true);
    if (r) { this.hud.toast(r.text, r.color); this.audio.pickup(); }
    else this.hud.toast('Já está cheio', '#ffd1d1');
  }

  // começa a levantar o parceiro; sair de perto, atirar ou pular cancela
  help(a, mate) {
    if (a.reviving) { a.reviving = null; return; }
    a.reviving = { who: mate, t: 0 };
    a.healing = a.reloadT = a.emote = null;
    a.vel.set(0, 0, 0);
    a.yaw = Math.atan2(mate.pos.x - a.pos.x, mate.pos.z - a.pos.z);
  }
  updateDown(a, dt) {
    if (a.down) {
      const helped = this.mates(a).some((m) => m.reviving?.who === a);
      if (!helped && !a.pego) { a.hp -= DOWN.bleed * dt; if (a.hp <= 0.5) { a.hp = 0; a.die(a.downBy, { weapon: 'não deu tempo' }); } }
      return;
    }
    const r = a.reviving;
    if (!r) return;
    const it = a.intent;
    if (!r.who.alive || !r.who.down || a.mode !== 'ground' || a.locked || a.stunT > 0 || it.jump || it.fire || Math.hypot(it.x, it.z) > 0.35 || r.who.pos.distanceToSquared(a.pos) > 7) { a.reviving = null; return; }
    r.t += dt;
    if (r.t < DOWN.revive / (a.isPlayer ? this.pets?.levanta || 1 : 1)) return;
    a.reviving = null;
    if (r.who.remote) this.manda('r', r.who.id, a.id);
    else r.who.getUp();
    if (a === this.player) { this.hud.toast(r.who.name + ' está de pé!', '#62f08a'); this.feito('levantou'); }
  }
  onDown(a, by, info) {
    const p = this.player, mine = a === p || by === p || a.team === p.team;
    if (!a.remote) this.manda('q', a.id, by ? by.id : -1, info.weapon || 0);
    this.hud.feed(by?.name, a.name, by ? 'derrubou' : 'caiu', mine);
    this.effects.burst(_p.set(a.pos.x, a.pos.y + 1, a.pos.z), 14, ['#ff5d7a', '#ffffff'], { speed: 3, up: 2, size: 0.08, life: 0.6, g: 7 });
    if (a === p) { this.audio.defeat(); this.hud.banner('VOCÊ CAIU!', this.tam > 2 ? 'Rasteje até alguém do seu time para te levantar' : 'Rasteje até o seu parceiro: ele pode te levantar', '#ff5d7a', 3); }
    else if (a.team === p.team) { this.audio.warn(); this.hud.banner(a.name.toUpperCase() + ' CAIU!', 'Chegue perto e toque em LEVANTAR', '#8ff0ff', 3); }
    else if (by === p) { this.audio.kill(); if (!this.replay) grita(this, a, info, true); this.hud.banner('DERRUBOU ' + a.name.toUpperCase(), 'Chegue perto e toque em FINALIZAR', '#ffb26b', 1.8); }
  }
  onRevive(a) {
    if (!a.remote) this.manda('u', a.id);
    if (a === this.player) { this.audio.heal(true); this.hud.banner('DE PÉ!', 'De volta à resenha', '#62f08a', 1.6); }
  }

  onHit(attacker, victim, h) {
    if (attacker === this.player) {
      this.ultCapa = { v: victim, head: h.head, t: this.time };
      this.hud.hitmarker(h.head, !victim.alive);
      this.hud.number(h.point, h.dmg, h.head, victim.shield > 0);
      this.audio.hit(h.head);
    }
    if (victim === this.player) {
      this.hud.damageFrom(attacker.pos);
      this.audio.hurt();
    }
  }

  onDeath(victim, killer, info) {
    const p = this.player;
    this.count();
    this.loot.dropAll(victim, info.drops);
    this.volta.morreu(victim);
    this.x4?.morreu(victim);
    this.effects.burst(_p.set(victim.pos.x, victim.pos.y + 1.4, victim.pos.z), 18, ['#ffd23f', '#fff275', '#ffffff'], { speed: 3, up: 2.5, size: 0.09, life: 0.7, g: 7 });
    if (killer && killer !== victim) killer.kills++;
    const mine = victim === p || killer === p || victim.team === p.team;
    if (killer) this.hud.feed(killer.name, victim.name, info.head ? 'deu capa em' : info.weapon === 'Soco' ? 'socou' : info.weapon === 'Faca' ? 'finalizou' : info.weapon || 'eliminou', mine);
    else this.hud.feed(null, victim.name, info.weapon && info.weapon !== 'eliminou' ? info.weapon : 'caiu na tempestade', mine);

    if (victim === p) this.viveu ??= this.time;
    if (killer === p && victim !== p) {
      this.feito('abates');
      this.feito({ Fuzil: 'fuzil', Submetralhadora: 'sub', Escopeta: 'escopeta', Sniper: 'sniper', Soco: 'soco' }[info.weapon] || 'outros');
      if (info.head) this.feito('cabeca');
      if (victim.pos.distanceTo(p.pos) > 50) this.feito('longe');
      this.audio.kill(); if (!this.replay) grita(this, victim, info);
      this.hud.banner('ELIMINOU ' + victim.name.toUpperCase(), this.x1 ? '' : this.x4 ? `${this.x4.placar[p.team]} × ${this.x4.placar[1 - p.team]}` : this.teams > 1 ? (this.duo ? `Restam ${this.teams} ${NOME_TIMES[this.tam]}` : `Restam ${this.alive} na resenha`) : '', '#ff5d7a', 1.8);
    }
    if (victim === p) {
      this.deathBy = killer ? `Eliminado por ${killer.name}` + (info.weapon ? ` (${info.weapon})` : '') : /meteoro/.test(info.weapon || '') ? 'Um meteoro te acertou' : 'A tempestade te pegou';
      if (!this.x4) this.audio.defeat();
      this.input.unlock();
      if (killer && killer !== victim && !this.replay) { const t = this.agora(), curta = !!this.x4; this.fila = { t: curta ? 0.55 : 1.5, faz: () => this.cenaMorte(killer, victim, t, curta) }; }
    }
    if (this.x4) return; // no 4x4 quem morre volta
    // sem ninguém de pé no time, quem está caído também sai
    if (!this.mates(victim).some((m) => m.alive && !m.down)) for (const m of this.mates(victim)) if (m.alive && m.down && !m.remote) m.die(m.downBy, { weapon: 'eliminou' });
    if (this.mates(victim).some((m) => m.alive)) {
      if (victim === p) this.hud.banner(this.tam > 2 ? 'SEU TIME CONTINUA' : 'SEU PARCEIRO CONTINUA', 'Se o time vencer, você vence junto', '#8ff0ff', 3.4);
      return;
    }
    if (this.places.has(victim.team)) return;
    this.places.set(victim.team, this.teams + 1);
    if (victim.team === p.team) this.finish(false, this.teams + 1, this.deathBy);
    if (this.teams === 1) this.crown(this.actors.find((a) => a.alive).team);
  }

  count() {
    const left = new Set();
    this.alive = 0;
    for (const a of this.actors) if (a.alive) { this.alive++; left.add(a.team); }
    this.teams = left.size;
  }

  crown(team) {
    this.places.set(team, 1);
    this.fimGeral = true;
    if (this.result && !this.viuJogada && !this.replay) this.fila = { t: 3, faz: () => { if (document.getElementById('end').classList.contains('hidden')) this.cenaJogada(() => { if (this.dados) this.hud.end(this.dados); }); } }; // assistiu até o fim
    for (const a of this.actors) if (a.alive && a.team === team) {
      if (a.down) a.setDown(false);
      a.emote = a === this.player ? 'vitoria' : 'samba';
      a.emoteTime = 0;
      a.intent.fire = false;
    }
    if (team === this.player.team) this.finish(true, 1);
    else this.hud.toast(this.actors.filter((a) => a.team === team).map((a) => a.name).join(' e ') + (this.duo ? ' venceram' : ' venceu') + ' a partida', '#ffd23f');
  }

  finish(win, place, by = '', mais = {}) {
    if (this.result || this.replay) return;
    this.over = true;
    this.victory = win;
    this.result = { win, place, by, ...mais };
    this.onAcabou?.(this.result);
    this.endT = win ? 3 : 2.4;
    this.input.unlock();
    const x4 = mais.placar && `${mais.placar[0]} × ${mais.placar[1]}`;
    if (x4 && !win) { this.endT = 3; this.audio[mais.empate ? 'horn' : 'defeat'](); this.hud.banner(mais.empate ? 'EMPATE!' : 'DERROTA', x4, mais.empate ? '#ffd23f' : '#ff5d7a', 3); }
    if (!win) return;
    if (this.player.alive) this.player.pose = null;
    this.audio.victory();
    this.hud.banner(x4 ? 'VITÓRIA!' : '#1 VITÓRIA!', x4 ? x4 : this.duo ? 'Vocês são os reis da resenha' : 'Você é o rei da resenha', '#ffd23f', 3);
  }

  update(dt) {
    const { world, player: p, camera } = this;
    if (this.frozen) return;
    this.time += dt;
    this.pathBudget = 1;
    const ct = this.net ? this.net.tick(dt) : this.largada?.ativa ? 0 : dt; // tempestade e dirigível andam no relógio da partida
    this.ctl.update(dt);
    this.ev.antes();
    const parado = this.x4 && (this.x4.fim || !this.x4.valendo);
    for (const b of this.bots) {
      if (this.largada?.ativa) { if (!b.a.remote && b.a.mode === 'ground') this.largada.bot(b, dt); continue; }
      if (parado) { b.a.intent.x = b.a.intent.z = 0; b.a.intent.fire = b.a.intent.jump = false; continue; }
      if (b.a.alive && !b.a.remote && (b.a.mode === 'drive' || (b.a.mode === 'heli' && b.a.hseat > 0))) { b.carona(dt); continue; }
      if (b.a.alive && !b.a.remote && b.a.mode === 'ground' && !b.a.locked && !b.a.stunT && !b.a.fin) {
        if (b.a.emote) { b.a.intent.x = b.a.intent.z = 0; b.a.intent.fire = false; }
        else b.update(dt);
      }
    }
    this.deploy.update(dt, ct);
    for (const a of this.actors) {
      if (!a.alive || a.remote) continue;
      if (this.duo) this.updateDown(a, dt);
      if (a.fin || (a.pego && a.alive)) continue; // na cena da finalização
      if (a.down && !a.isPlayer && a.alive) impulso(a, this.time % 3.4 < 0.7 && Math.hypot(a.intent.x, a.intent.z) > 0.3, dt);
      if (a.alive && a.carona) { a.updateWeapon(dt); continue; }
      if (!a.alive || a.mode !== 'ground' || a.locked || a.stunT > 0) continue;
      const before = a.onGround;
      a.physics(dt);
      a.updateWeapon(dt);
      if (a === p && !before && a.onGround && !a.weapon && !this.armedHint) {
        this.armedHint = true;
        this.hud.toast('Procure armas nas casas e nos baús dourados', '#ffd23f');
      }
    }
    this.separate();
    this.powers.update(dt);
    this.helis.update(dt);
    this.vehicles.update(dt);
    this.finaliza.update(dt);
    this.gatos.update(dt);
    this.caixas.update(dt); this.roxos.update(dt);
    this.chefe.update(dt);
    this.volta.update(dt);
    this.x4?.update(dt); this.largada?.update(dt); this.dancas?.update(dt); if (!this.replay) this.mochila?.update();
    if (p.alive && p.mode === 'drive' && p.vehicle) { this.rodou = (this.rodou || 0) + Math.abs(p.vehicle.speed) * dt; if (this.rodou >= 5) { this.feito('metros', Math.floor(this.rodou)); this.rodou %= 1; } }
    this.ev.update(dt);

    let ev = null;
    for (let left = ct; left > 1e-4; left -= 0.5) ev = this.zone.update(Math.min(left, 0.5)) || ev; // quem ficou fora alcança os outros
    this.azul.update(ct);
    if (ev === 'shrink') { this.hud.banner('A TEMPESTADE ESTÁ FECHANDO', 'Vá para dentro do círculo branco', '#d99bff', 3.2); this.audio.warn(); }
    else if (ev === 'phase' && !this.zone.done) this.hud.toast('Nova zona marcada no mapa', '#d99bff');
    for (const a of this.actors) {
      if (!a.alive || a.remote || (a.mode !== 'ground' && a.mode !== 'drive' && a.mode !== 'fly')) continue;
      if (this.zone.outside(a.pos)) {
        a.zoneT = (a.zoneT || 0) + dt;
        if (a.zoneT >= 1) {
          a.zoneT -= 1;
          a.damage(this.zone.dps * (a.human ? 1 : 0.8), null, { zone: true });
          if (a === p) { this.audio.hurt(); }
        }
      } else a.zoneT = 0.6;
    }

    this.pickT -= dt;
    if (this.pickT <= 0) {
      this.pickT = 0.12;
      for (const a of this.actors) {
        if (!a.alive || a.remote || a.down || a.fin || a.mode !== 'ground') continue;
        const r = this.loot.autoPickup(a);
        if (r && a === p) { this.hud.toast(r.text, r.color); this.audio.pickup(); }
      }
    }

    this.rec?.passo();
    if (this.fila && (this.fila.t -= dt) <= 0) { const f = this.fila; this.fila = null; f.faz(); }
    for (const a of this.actors) a.animate(dt, this.camDist(a.pos), this.view);
    for (const k of this.packs) k.update(dt);
    if (this.cena?.update(dt)) this.fechaCena();
    if (this.cena) { this.cena.camera(dt, camera); this.ctl.shake = 0; } else this.ctl.camera(dt, camera);
    this.shadows.update(!this.lights.sun.castShadow);

    const focus = this.cena ? this.cena.foco.pos : this.replay ? this.ctl.onde() : this.ctl.spectate && !p.alive && p.deadTime > 2.2 ? this.ctl.spectate.pos : p.mode === 'plane' ? this.deploy.pos : p.pos;
    this.loot.update(dt, this.time, focus, 65);
    this.effects.update(dt);
    this.audio.setListener(camera.position.x, camera.position.z, this.ctl.yaw);
    this.audio.wind(p.alive && (p.mode === 'skydive' || p.mode === 'parachute') ? Math.min(1, Math.abs(p.vel.y) / 28 + 0.15) : p.mode === 'plane' ? 0.12 : 0);
    followShadow(this.lights, focus.x, focus.y, focus.z);
    this.clima.update(dt, focus);
    this.hud.update(dt);
    this.party(focus);
    this.net?.flush(dt);

    if (this.result && this.endT > 0 && !this.cena && !this.fila) {
      this.endT -= dt;
      if (this.endT <= 0) {
        const r = this.result;
        const data = { ...r, total: this.duo ? this.totalTeams : this.total, tam: this.tam, modo: this.modo, kills: p.kills, damage: p.damageDealt, time: this.time };
        this.dados = data;
        this.onEnd?.(data);
        // acabou para todo mundo: primeiro a play da partida, depois o placar
        if ((this.fimGeral || this.x4) && !this.viuJogada && this.cenaJogada(() => this.hud.end(data))) return;
        this.hud.end(data);
      }
    }
  }

  // chegando perto da The Choice dá pra ouvir o batidão
  party(pos) {
    const c = this.world.club, a = this.audio;
    if (!c || !a.musicGain) return;
    const d = Math.min(Math.hypot(pos.x - c.x, pos.z - c.z), this.largada?.pista(pos) ?? 999), festa = this.ev.on('festa'), on = (d < 38 || festa) && a.sound && a.musicOn && !this.over;
    if (on) { a.musicGain.gain.value = 0.22 * (festa ? 1 : Math.min(1, (38 - d) / 26)); if (!a.timer) a.music(true); this.partying = true; }
    else if (this.partying) { a.music(false); a.musicGain.gain.value = 0.22; this.partying = false; }
  }

  separate() {
    const list = this.actors;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.alive || a.mode !== 'ground' || a.locked || a.sobe) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (!b.alive || b.mode !== 'ground' || b.locked || b.sobe) continue;
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d2 = dx * dx + dz * dz;
        if (d2 > 0.46 || Math.abs(a.pos.y - b.pos.y) > 1.4) continue;
        const d = Math.sqrt(d2) || 0.01, push = (0.68 - d) / 2 / d;
        if (a.down || b.down) continue; // dá para chegar em cima de quem caiu
        if (!a.remote) this.world.colliders.moveXZ(a.pos, -dx * push, -dz * push, 0.3, 1.6, 0.4);
        if (!b.remote) this.world.colliders.moveXZ(b.pos, dx * push, dz * push, 0.3, 1.6, 0.4);
      }
    }
  }
}

