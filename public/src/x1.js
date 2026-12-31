// X1: dois jogadores, arena e armas escolhidas, quem fizer 5 rounds primeiro vence (no máximo 10).
import { WEAPONS } from './config.js';
import { X1, sorteio, armasX1 } from './regras.js';
import { ARENAS, Quatro } from './x4.js';
import { vive } from './volta.js';

const $ = (id) => document.getElementById(id);
const num = (n) => n.toLocaleString('pt-BR');
const VAZIO = { light: 150, medium: 150, shell: 30, heavy: 20 };

export class UmX1 extends Quatro {
  constructor(game, cfg) {
    super(game);
    this.l = { ...(ARENAS[cfg.x1?.arena] || ARENAS[0]), r: 27 };
    this.hab = cfg.x1?.hab !== 0;
    this.v = cfg.link || cfg.replay ? cfg.x1?.v || 0 : 0; // valendo quanto R.P. de cada um
    this.n = 1; this.ini = X1.ini; this.visto = 1;
    this.vale = false; this.prox = null; this.caiu = null;
  }
  get rival() { const g = this.game; return g.actors.find((a) => a.team !== g.player.team); }

  equipa(a) {
    const g = this.game, R = sorteio((g.seed ^ (this.n * 977)) + a.id), tipos = a.isPlayer ? armasX1(g.armasX1) : ['rifle', 'shotgun', 'smg', 'sniper', 'pistol'].sort(() => R() - 0.5).slice(0, X1.armas);
    a.slots = [0, 1, 2, 3].map((i) => (tipos[i] ? { type: tipos[i], rarity: 1, mag: WEAPONS[tipos[i]].mag } : null));
    Object.assign(a.ammo, VAZIO);
    Object.assign(a.items, { coxinha: 1, marmita: 0, guarana: 1, choco: 0 });
    a.hp = 100; a.shield = 50; a.cur = -1; a.equip(0); a.switchCd = 0; a.walls = 2; a.abCd = 0;
  }
  // cada round começa de um ângulo diferente, sempre um de frente para o outro
  lugares() {
    const g = this.game, nav = g.world.nav;
    let par = null;
    // só serve se der para ir de um ao outro sem dar a volta em muro ou cerca
    for (let i = 0; i < 14 && !par; i++) {
      const ang = this.ang + this.n * 1.15 + i * 0.47, d = this.l.r * (i < 8 ? 0.78 : 0.55), [p, q] = [0, 1].map((t) => this.chao(ang + Math.PI * t, d)), reto = Math.hypot(p.x - q.x, p.z - q.z);
      let anda = 0, u = [p.x, p.z];
      for (const w of nav.find(p.x, p.z, q.x, q.z) || [[1e4, 1e4]]) { anda += Math.hypot(w[0] - u[0], w[1] - u[1]); u = w; }
      if (i === 13 || (reto > 18 && anda < reto * 1.3)) par = [p, q];
    }
    for (const a of g.actors) { const q = par[a.team]; this.poe(a, q.x, q.z); this.equipa(a); a.locked = true; }
  }
  comeca() {
    const g = this.game;
    this.lugares();
    document.body.classList.add('x4', 'x1');
    document.body.classList.toggle('semhab', !this.hab);
    g.hud.banner('X1 · ' + this.l.nome.toUpperCase(), this.v ? `Valendo ${num(this.v * 2)} R.P.! Quem fizer ${X1.vence} rounds leva tudo` : `Você contra ${this.rival.name}: quem fizer ${X1.vence} rounds vence`, '#ffd23f', 3.6);
    this.painel(true);
  }
  morreu() { this.caiu ??= this.game.agora(); }

  // ---------- rounds ----------
  // chega de quem decide: o round n começa no instante ini, com este placar
  marca(n, ini, a, b) {
    if (this.fim || !(n > this.visto)) return;
    const g = this.game, eu = g.player.team, d = [a - this.placar[0], b - this.placar[1]];
    this.visto = n; this.placar = [a, b]; this.prox = { n, ini }; this.vale = false; this.caiu = null;
    const meu = d[eu] > 0, dele = d[1 - eu] > 0, pl = `${this.placar[eu]} × ${this.placar[1 - eu]}`;
    g.hud.banner(meu ? 'ROUND SEU!' : dele ? `ROUND DE ${this.rival.name.toUpperCase()}` : 'OS DOIS CAÍRAM!', meu || dele ? pl : 'Ninguém pontua', meu ? '#62f08a' : dele ? '#ff5d7a' : '#ffd23f', 2.4);
    if (meu) g.audio.heal(true); else g.audio.warn();
  }
  hora() { const g = this.game; return g.replay ? g.time + g.net.rec.ini : g.agora(); }
  emDia() { if (this.prox && this.hora() >= this.prox.ini - X1.prepara) this.arma(); }
  arma() {
    const g = this.game, p = g.player, P = g.powers;
    this.n = this.prox.n; this.ini = this.prox.ini; this.prox = null; this.valendo = false; this.conta = null; this.caiu = null;
    for (const c of [...P.cines]) P.endCine(c, false);
    for (const w of P.walls) w.t = 1e3;
    g.helis.limpa();
    for (const a of g.actors) { g.gatos.some(a); vive(g, a); }
    this.lugares();
    g.count();
    if (g.replay) return;
    g.fechaCena();
    g.viveu = undefined; g.ctl.spectate = null;
    g.input.reset(); g.input.enabled = true;
    if (!g.input.touch) g.input.lock();
    this.painel(true);
  }
  julga() {
    const g = this.game, vivo = [0, 1].map((t) => g.actors.some((a) => a.team === t && a.alive)), [a, b] = this.placar, na = a + (vivo[0] && !vivo[1] ? 1 : 0), nb = b + (vivo[1] && !vivo[0] ? 1 : 0), n = this.visto + 1;
    this.caiu = null;
    if (Math.max(na, nb) >= X1.vence || n > X1.max) return this.acaba(na, nb);
    const ini = Math.round((g.agora() + X1.pausa) * 100) / 100;
    g.manda('R', n, ini, na, nb);
    this.marca(n, ini, na, nb);
  }
  acaba(a, b, longe = false) { if (longe && this.caiu == null && !this.game.replay) this.desistiu = true; this.vale = false; this.prox = null; this.painel(false); super.acaba(a, b, longe); }

  update(dt) {
    const g = this.game, c = g.agora();
    this.emDia();
    if (!this.valendo && !this.prox && !this.fim) {
      const f = Math.ceil(this.ini - c);
      if (f > 0 && f <= 3 && this.conta !== f) { this.conta = f; g.hud.banner(String(f), f === 3 ? `Round ${this.n}` : '', '#ffffff', 0.9); g.audio.ui(); }
      if (c >= this.ini) {
        this.valendo = this.vale = true;
        for (const a of g.actors) a.locked = false;
        this.painel(false);
        if (c - this.ini < 2) { g.hud.banner('VALENDO!', `Round ${this.n}`, '#62f08a', 1.2); g.audio.horn(); }
      }
    }
    // a área fecha se o round demorar, para ninguém ficar escondido
    const t = c - this.ini, r = !this.valendo || t < X1.fecha ? this.l.r : Math.max(4, this.l.r - ((t - X1.fecha) / X1.seg) * (this.l.r - 4));
    if (Math.abs(g.zone.r - r) > 0.02) { g.zone.r = g.zone.nr = r; g.zone.apply(); if (r < this.l.r && this.avisouN !== this.n) { this.avisouN = this.n; g.hud.toast('A área está fechando!', '#d99bff'); g.audio.warn(); } }
    if (!this.fim && !g.replay && this.decide) {
      const o = this.rival;
      if (g.net && this.humano === undefined) this.humano = o.human;
      if (this.humano && !o.remote) { // o amigo saiu
        const eu = g.player.team, pl = [...this.placar]; pl[eu] = Math.max(pl[eu], X1.vence);
        this.desistiu = true; this.acaba(...pl);
      } else if (this.vale && this.caiu != null && g.agora() - this.caiu > X1.janela) this.julga();
    }
    this.pinta();
  }
  pinta() {
    const g = this.game, eu = g.player.team, k = `${this.placar}|${this.n}|${this.visto}`, e = $('placar');
    if (this.k === k) return;
    this.k = k;
    e.children[0].firstChild.textContent = 'VOCÊ'; e.children[2].firstChild.textContent = this.rival.name.slice(0, 11).toUpperCase();
    e.children[0].lastChild.textContent = this.placar[eu]; e.children[2].lastChild.textContent = this.placar[1 - eu];
    e.children[1].textContent = 'R' + this.visto; e.classList.toggle('vale', !!this.v); e.dataset.v = this.v ? `${num(this.v * 2)} R.P.` : '';
    e.classList.remove('fim');
  }
  // antes de cada round dá para trocar de arma
  painel(on) {
    const g = this.game, e = $('x1armas');
    e.classList.toggle('hidden', !on || !!g.replay);
    if (on && !g.replay) this.pintaArmas();
  }
  pintaArmas() {
    const g = this.game, l = armasX1(g.armasX1), d = $('x1armas').lastElementChild;
    d.replaceChildren(...['pistol', 'smg', 'rifle', 'shotgun', 'sniper'].map((t) => {
      const b = document.createElement('button'), i = document.createElement('img');
      b.type = 'button'; b.setAttribute('aria-pressed', String(l.includes(t))); b.setAttribute('aria-label', WEAPONS[t].name); i.src = g.icons?.[t] || ''; i.alt = ''; b.append(i);
      b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.troca(t); });
      return b;
    }));
  }
  troca(t) {
    const g = this.game, l = armasX1(g.armasX1);
    if (this.valendo) return;
    g.armasX1 = armasX1(l.includes(t) ? (l.length > 1 ? l.filter((x) => x !== t) : l) : [...l, t].slice(-X1.armas));
    g.onArmasX1?.(g.armasX1);
    g.audio.ui(); this.equipa(g.player); this.pintaArmas();
  }
  dispose() {
    super.dispose();
    document.body.classList.remove('x1', 'semhab');
    $('x1armas').classList.add('hidden');
    const e = $('placar'); e.children[0].firstChild.textContent = 'SEU TIME'; e.children[2].firstChild.textContent = 'RIVAIS'; e.classList.remove('vale');
  }
}
