// Tela de assistir a partida inteira: tocar, pausar, pular, velocidade, trocar de jogador e câmera livre.
import { melhorJogada } from './replay.js';

const $ = (id) => document.getElementById(id);
const rel = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const VEL = [0.5, 1, 2, 4];

export class Tocador {
  constructor({ game, input, camera, audio, sai, envia }) {
    Object.assign(this, { game, input, camera, audio, sai, envia, vel: 1, para: false });
    const t = (id, fn) => game.toque($(id), () => { audio.ui(); fn(); });
    t('repPlay', () => { if (this.net.t >= this.rec.fim - 0.05) this.vai(this.rec.ini); this.para = !this.para; });
    t('repMenos', () => this.vai(this.net.t - 10)); t('repMais', () => this.vai(this.net.t + 10));
    t('repVel', () => { this.vel = VEL[(VEL.indexOf(this.vel) + 1) % VEL.length]; });
    t('repAnt', () => game.ctl.troca(-1)); t('repProx', () => game.ctl.troca(1));
    t('repCam', () => { const c = game.ctl; c.livre = !c.livre; if (c.livre) c.pos.copy(camera.position); else c.oy = c.op = 0; });
    t('repSai', () => sai()); t('repEnvia', () => { this.para = true; this.envia(this.rec, this.net.t - this.rec.ini); }); t('repJog', () => this.jogada());
    // linha do tempo: arrasta e solta onde quiser
    const l = $('repLinha');
    const onde = (e) => { const p = input.point(e); let esq = 0; for (let n = l; n && n.id !== 'app'; n = n.offsetParent) esq += n.offsetLeft; return Math.max(0, Math.min(1, (p.x - esq) / l.offsetWidth)); };
    l.addEventListener('pointerdown', (e) => { e.preventDefault(); this.puxa = onde(e); try { l.setPointerCapture(e.pointerId); } catch { /* ok */ } });
    l.addEventListener('pointermove', (e) => { if (this.puxa != null) this.puxa = onde(e); });
    for (const n of ['pointerup', 'pointercancel']) l.addEventListener(n, () => { if (this.puxa == null) return; const u = this.puxa; this.puxa = null; this.vai(this.rec.ini + u * this.rec.dura); });
    addEventListener('keydown', (e) => { if (!this.rec || !game.replay) return; const f = { Space: () => { this.para = !this.para; }, ArrowLeft: () => this.vai(this.net.t - 10), ArrowRight: () => this.vai(this.net.t + 10) }[e.code]; if (f) { e.preventDefault(); e.stopImmediatePropagation(); f(); } }, true);
  }
  get net() { return this.game.net; }

  abre(rec) {
    this.rec = rec; this.vel = 1; this.para = false; this.puxa = null; this.fimJog = null;
    this.j = melhorJogada(rec);
    document.body.classList.add('replay');
    $('rep').classList.remove('hidden');
    // marcas: minhas eliminações, minha morte e a play da partida
    const eu = rec.cfg.eu, m = $('repLinha').querySelector('.marcas'), poe = (t, c) => { const i = document.createElement('i'); i.className = c; i.style.left = ((t - rec.ini) / rec.dura) * 100 + '%'; return i; };
    m.replaceChildren(...rec.ev.filter((e) => e[1] === 'k' && (e[3] === eu || e[2] === eu)).map((e) => poe(e[0], e[2] === eu ? 'morri' : 'fiz')), ...(this.j ? [poe(this.j.momentos[this.j.momentos.length - 1], 'jog')] : []));
    $('repJog').classList.toggle('hidden', !this.j);
    this.ui = {};
  }
  fecha() { this.rec = null; document.body.classList.remove('replay'); $('rep').classList.add('hidden'); }
  // vai direto para a melhor jogada, seguindo quem fez
  jogada() { if (!this.j) return; this.vai(this.j.de - 0.5); this.para = false; this.vel = 1; const c = this.game.ctl; c.segue = this.game.actors[this.j.foco]; c.livre = false; c.oy = c.op = 0; }

  // muda o instante: para trás recomeça a partida e corre até lá, sem som
  vai(t) {
    const g = this.game, r = this.rec, alvo = Math.max(r.ini, Math.min(r.fim, t)), som = this.audio.sound, c = g.ctl, era = { s: c.segue?.id, l: c.livre, p: c.pos.clone(), y: c.yaw, i: c.pitch };
    this.audio.sound = false;
    if (alvo < this.net.t - 0.02) {
      g.start({ ...r.cfg, replay: r });
      const n = g.ctl; if (era.s != null) n.segue = g.actors[era.s]; n.livre = era.l; n.pos.copy(era.p); n.yaw = era.y; n.pitch = era.i;
      this.ui = {};
    }
    const n = this.net, antes = Math.max(n.t, alvo - 2.4);
    n.ate(antes, true); n.t = antes;
    const falta = alvo - n.t;
    for (let i = 0; i < 12; i++) g.update(falta / 12);
    g.time = Math.max(g.time, alvo - r.ini);
    g.effects.clear();
    this.audio.sound = som;
  }

  quadro(dt) {
    const g = this.game, n = this.net;
    if (this.para || this.puxa != null) { g.ctl.update(dt); g.ctl.camera(dt, this.camera); }
    else { g.update(dt * this.vel); if (n.t >= this.rec.fim - 0.01) this.para = true; }
    // a tela mostra a vida e a arma de quem está sendo seguido
    const a = g.ctl.alvo(), t = (this.puxa != null ? this.puxa * this.rec.dura : n.t - this.rec.ini), u = this.ui, set = (k, v, fn) => { if (u[k] !== v) { u[k] = v; fn(v); } };
    g.hud.p = a;
    set('q', g.ctl.livre ? 'Câmera livre' : a.name, (v) => { $('repQuem').textContent = v; $('face').src = g.portraits[a.skin] || ''; });
    set('t', rel(t) + ' / ' + rel(this.rec.dura), (v) => { $('repTempo').textContent = v; });
    set('w', ((t / this.rec.dura) * 100).toFixed(1), (v) => { $('repLinha').style.setProperty('--p', v + '%'); });
    set('v', this.vel, (v) => { $('repVel').textContent = String(v).replace('.', ',') + '×'; });
    set('p', this.para, (v) => { $('repPlay').innerHTML = v ? '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>'; $('repPlay').setAttribute('aria-label', v ? 'Tocar' : 'Pausar'); });
    set('l', g.ctl.livre, (v) => { $('repCam').textContent = v ? 'Seguir' : 'Livre'; document.body.classList.toggle('replivre', v); });
  }
}
