// Sons sintetizados na hora (WebAudio): tiros, passos, avisos e a batida do lobby.
const SHOTS = {
  pistol: { f: 2200, dec: 0.13, thump: 170, td: 0.08, vol: 0.55 },
  smg: { f: 3000, dec: 0.085, thump: 150, td: 0.06, vol: 0.4 },
  rifle: { f: 1800, dec: 0.17, thump: 115, td: 0.1, vol: 0.6 },
  shotgun: { f: 1100, dec: 0.36, thump: 85, td: 0.18, vol: 0.8 },
  sniper: { f: 1500, dec: 0.55, thump: 75, td: 0.22, vol: 0.85 },
};

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.sound = true;
    this.musicOn = true;
    this.lx = 0; this.lz = 0; this.lyaw = 0;
    this.playing = false;
    this.last = new Map();
  }

  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const ctx = (this.ctx = new AC());
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.ratio.value = 5;
        comp.connect(ctx.destination);
        this.master = ctx.createGain();
        this.master.gain.value = 0.8;
        this.master.connect(comp);
        this.musicGain = ctx.createGain();
        this.musicGain.gain.value = 0.22;
        this.musicGain.connect(comp);
        const len = ctx.sampleRate * 1.2;
        this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch { this.ctx = null; }
  }

  // sons gravados (os dos vídeos): busca na abertura, decodifica no primeiro uso
  load(name, url) {
    this.files ||= {};
    this.files[name] = fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
  }
  clip(name, pos, own, max = 60) {
    const h = { stopped: false, src: null, stop() { this.stopped = true; try { this.src?.stop(); } catch { /* já parou */ } } };
    this.unlock();
    if (!this.ctx || !this.sound || !this.files?.[name]) return h;
    const at = own ? { g: 1, p: 0 } : this.place(pos, max);
    if (!at) return h;
    this.decoded ||= {};
    this.decoded[name] ||= this.files[name].then((b) => b && new Promise((ok, no) => this.ctx.decodeAudioData(b.slice(0), ok, no)));
    this.decoded[name].then((buf) => {
      if (!buf || h.stopped) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.chain(at.p, own ? 0.9 : 0.7 * at.g));
      src.start();
      h.src = src;
    }).catch(() => {});
    return h;
  }
  laser(pos, own) {
    const at = own ? { g: 1, p: 0 } : this.place(pos, 70);
    if (at && this.ready('laser' + own, 0.09)) this.tone(this.chain(at.p, 0.22 * at.g), { dur: 0.1, f0: 1500, f1: 620, type: 'sawtooth', vol: 0.5 });
  }
  // miado: sobe e desce, com um fiozinho rouco; bravo é mais agudo e arrastado
  miau(pos, own, bravo = false) {
    const out = this.fx(pos, own, 0.34, 55);
    if (!out) return;
    const k = (bravo ? 1.25 : 1) * (0.94 + Math.random() * 0.12), d = bravo ? 0.5 : 0.34;
    for (const [type, vol, m] of [['triangle', 0.8, 1], ['sawtooth', 0.13, 1], ['sine', 0.3, 2]]) {
      this.tone(out, { dur: 0.17, f0: 480 * k * m, f1: 860 * k * m, type, vol, attack: 0.03 });
      this.tone(out, { t: 0.13, dur: d, f0: 880 * k * m, f1: (bravo ? 620 : 420) * k * m, type, vol, attack: 0.04 });
    }
    if (bravo) this.burst(out, { t: 0.45, dur: 0.35, type: 'highpass', f0: 3400, f1: 2400, vol: 0.35 });
  }
  // um meio tempo da batida das danças
  batida(pos, own, r, i) {
    const out = this.fx(pos, own, own ? 0.2 : 0.26, 28); if (!out || !r) return;
    const k = i % 8, volta = Math.floor(i / 8) % 2;
    if (r.b[k]) this.tone(out, { dur: 0.16, f0: 130, f1: 44, vol: 1.1 });
    if (r.c[k]) this.burst(out, { dur: 0.09, type: 'bandpass', f0: 1700, f1: 1100, q: 0.9, vol: 0.7 });
    if (r.h[k]) this.burst(out, { dur: 0.03, type: 'highpass', f0: 7000, f1: 6000, vol: 0.3 });
    if (r.n[k]) this.tone(out, { dur: 0.17, f0: r.n[k] * (volta ? 1.122 : 1), f1: r.n[k] * (volta ? 1.122 : 1), type: r.w, vol: r.w === 'sine' || r.w === 'triangle' ? 0.5 : 0.16, attack: 0.006 });
  }
  desliza(pos, own) { const out = this.fx(pos, own, 0.3, 30); if (!out) return; this.burst(out, { dur: 0.75, type: 'bandpass', f0: 1500, f1: 380, q: 0.6, vol: 0.8, attack: 0.03 }); this.burst(out, { dur: 0.3, f0: 300, f1: 90, vol: 0.6 }); }
  // pás do helicóptero: um "tchop" por volta
  helice(pos, own) { const out = this.fx(pos, own, own ? 0.13 : 0.3, 75); if (!out) return; this.burst(out, { dur: 0.085, type: 'bandpass', f0: 260, f1: 90, q: 0.8, vol: 1.2, attack: 0.012 }); this.tone(out, { dur: 0.07, f0: 78, f1: 52, type: 'triangle', vol: 0.5, attack: 0.01 }); }
  mola(pos, own) { const out = this.fx(pos, own, 0.3, 34); if (!out) return; this.tone(out, { dur: 0.3, f0: 150, f1: 520, type: 'triangle', vol: 0.8, attack: 0.01 }); this.tone(out, { t: 0.04, dur: 0.22, f0: 300, f1: 900, type: 'sine', vol: 0.3 }); }
  mergulho(pos, own, k = 1) {
    const out = this.fx(pos, own, 0.2 + 0.16 * k, 50); if (!out) return;
    this.burst(out, { dur: 0.32 + 0.2 * k, type: 'bandpass', f0: 1500, f1: 260, q: 0.6, vol: 1 }); this.burst(out, { dur: 0.16, f0: 420, f1: 70, vol: 1.1 }); this.burst(out, { t: 0.14, dur: 0.5, type: 'highpass', f0: 2600, f1: 4200, vol: 0.28 });
    for (let i = 0; i < 4; i++) this.tone(out, { t: 0.18 + i * 0.07 + Math.random() * 0.03, dur: 0.06, f0: 300 + Math.random() * 300, f1: 700 + Math.random() * 500, vol: 0.16 });
  }
  bracada(pos, own) {
    if (!this.ready('bracada' + (own ? 'o' : 'x'), 0.12)) return; const a = own ? { g: 1, p: 0 } : this.place(pos, 32); if (!a) return;
    const out = this.chain(a.p, (own ? 0.15 : 0.26 * a.g)); this.burst(out, { dur: 0.26, type: 'bandpass', f0: 900 + Math.random() * 500, f1: 340, q: 0.7, vol: 1, attack: 0.04 }); this.burst(out, { t: 0.05, dur: 0.22, type: 'highpass', f0: 3000, f1: 4500, vol: 0.2 });
  }
  escala(pos, own) {
    const out = this.fx(pos, own, 0.22, 30); if (!out) return;
    this.burst(out, { dur: 0.09, type: 'bandpass', f0: 900 + Math.random() * 400, f1: 260, q: 1, vol: 1 }); this.burst(out, { t: 0.05, dur: 0.05, f0: 260, f1: 90, vol: 0.9 });
  }
  // crocante na coxinha, macio na marmita
  mastiga(pos, own, croc) {
    const out = this.fx(pos, own, 0.2, 20); if (!out) return;
    for (let i = 0; i < (croc ? 7 : 2); i++) this.burst(out, { t: i * 0.018 + Math.random() * 0.012, dur: 0.025, type: 'bandpass', f0: (croc ? 2600 : 900) + Math.random() * 1400, f1: 700, q: 2, vol: 0.5 + Math.random() * 0.5 });
    for (let i = 0; i < 2; i++) this.burst(out, { t: 0.2 + i * 0.17, dur: 0.05, type: 'bandpass', f0: 700, f1: 380, q: 1.5, vol: 0.35 });
  }
  abreLata(pos, own) {
    const out = this.fx(pos, own, 0.26, 24); if (!out) return;
    this.burst(out, { dur: 0.03, type: 'highpass', f0: 3600, f1: 2400, vol: 0.9 }); this.tone(out, { dur: 0.05, f0: 2100, f1: 1500, type: 'triangle', vol: 0.35 }); this.burst(out, { t: 0.03, dur: 0.42, type: 'highpass', f0: 5200, f1: 7000, vol: 0.42 });
  }
  gole(pos, own, canudo) {
    const out = this.fx(pos, own, 0.24, 18); if (!out) return;
    this.tone(out, { dur: 0.1, f0: 210, f1: 120, vol: 0.8, attack: 0.02 }); this.tone(out, { t: 0.07, dur: 0.07, f0: 150, f1: 290, vol: 0.45, attack: 0.01 });
    if (canudo) for (let i = 0; i < 6; i++) this.burst(out, { t: 0.05 + i * 0.035, dur: 0.03, type: 'bandpass', f0: 600 + Math.random() * 900, f1: 400, q: 3, vol: 0.6 });
  }
  // latido: um "au" curto e rouco; tom maior = cachorro menor
  latido(pos, own, tom = 1, vezes = 1) {
    const out = this.fx(pos, own, 0.42, 60);
    if (!out) return;
    for (let i = 0; i < vezes; i++) {
      const t = i * 0.27 + Math.random() * 0.03, k = tom * (0.95 + Math.random() * 0.1);
      this.tone(out, { t, dur: 0.05, f0: 300 * k, f1: 560 * k, type: 'sawtooth', vol: 0.4, attack: 0.008 });
      this.tone(out, { t: t + 0.04, dur: 0.12, f0: 560 * k, f1: 190 * k, type: 'sawtooth', vol: 0.45, attack: 0.005 });
      this.tone(out, { t: t + 0.03, dur: 0.13, f0: 280 * k, f1: 120 * k, type: 'triangle', vol: 0.7, attack: 0.005 });
      this.burst(out, { t, dur: 0.13, type: 'bandpass', f0: 1500 * k, f1: 700 * k, vol: 0.5 });
    }
  }
  // música presa a um ponto do mapa: o volume muda conforme se chega perto; começa no instante certo
  fonte(name, em = 0) {
    this.unlock();
    if (!this.ctx || !this.sound || !this.files?.[name]) return null;
    const g = this.chain(0, 0), h = { fim: false, src: null, volume: (v) => { g.gain.value += (v - g.gain.value) * 0.2; }, stop() { this.fim = true; try { this.src?.stop(); } catch { /* já parou */ } g.disconnect(); } }, t0 = this.ctx.currentTime;
    this.decoded ||= {};
    this.decoded[name] ||= this.files[name].then((b) => b && new Promise((ok, no) => this.ctx.decodeAudioData(b.slice(0), ok, no)));
    this.decoded[name].then((buf) => {
      const de = em + this.ctx.currentTime - t0;
      if (!buf || h.fim || de >= buf.duration) return;
      const src = this.ctx.createBufferSource(); src.buffer = buf; src.connect(g); src.start(0, Math.max(0, de)); h.src = src;
    }).catch(() => {});
    return h;
  }
  engine(level) {
    if (!this.ctx) return;
    if (!this.eng) {
      if (level <= 0) return;
      const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0;
      o.connect(f).connect(g).connect(this.master);
      o.start();
      this.eng = { o, g };
    }
    const t = this.ctx.currentTime;
    this.eng.g.gain.setTargetAtTime(level > 0 && this.sound ? 0.07 : 0, t, 0.08);
    this.eng.o.frequency.setTargetAtTime(46 + level * 90, t, 0.1);
  }

  setListener(x, z, yaw) { this.lx = x; this.lz = z; this.lyaw = yaw; }

  // ganho e pan de um som no mundo (null = longe demais)
  // lataria encaixando, robô caindo, motores e bola
  fx(pos, own, vol, max = 45) {
    if (!this.ready()) return null;
    const a = own ? { p: 0, g: 1 } : this.place(pos, max);
    return a ? this.chain(a.p, vol * a.g) : null;
  }
  clank(pos, own, k = 1) {
    const out = this.fx(pos, own, 0.3);
    if (!out) return;
    this.burst(out, { dur: 0.05, type: 'highpass', f0: 3200 * k, f1: 1500, vol: 0.9 });
    this.tone(out, { dur: 0.16, f0: 910 * k, f1: 860 * k, type: 'square', vol: 0.12 });
    this.tone(out, { dur: 0.22, f0: 1370 * k, f1: 1340 * k, type: 'triangle', vol: 0.35 });
    this.tone(out, { dur: 0.09, f0: 170, f1: 70, type: 'sine', vol: 0.9 });
  }
  impact(pos, own) {
    const out = this.fx(pos, own, 0.6, 70);
    if (!out) return;
    this.tone(out, { dur: 0.6, f0: 120, f1: 32, type: 'sine', vol: 1.2 });
    this.burst(out, { dur: 0.5, f0: 1600, f1: 90, vol: 1.3 });
  }
  servo(pos, own) {
    const out = this.fx(pos, own, 0.18);
    if (!out) return;
    this.tone(out, { dur: 0.55, f0: 240, f1: 760, type: 'sawtooth', vol: 0.3, attack: 0.05 });
    this.burst(out, { dur: 0.5, type: 'bandpass', f0: 900, f1: 2600, q: 3, vol: 0.5 });
  }
  charge(pos, own) {
    const out = this.fx(pos, own, 0.22);
    if (!out) return;
    this.tone(out, { dur: 0.45, f0: 320, f1: 1500, type: 'sine', vol: 0.8, attack: 0.03 });
    this.tone(out, { dur: 0.45, f0: 323, f1: 1520, type: 'triangle', vol: 0.4, attack: 0.03 });
  }
  blast(pos, own) {
    const out = this.fx(pos, own, 0.5, 70);
    if (!out) return;
    this.burst(out, { dur: 1.1, f0: 2600, f1: 160, vol: 1.3 });
    this.tone(out, { dur: 0.8, f0: 90, f1: 200, type: 'sawtooth', vol: 0.3 });
  }
  kick(pos, own, k = 1) {
    const out = this.fx(pos, own, 0.35 * k, 30);
    if (!out) return;
    this.tone(out, { dur: 0.09, f0: 210, f1: 85, type: 'sine', vol: 1 });
    this.burst(out, { dur: 0.05, f0: 1400, f1: 300, vol: 0.7 });
  }
  crowd(pos, own, k = 1) {
    const out = this.fx(pos, own, 0.22 * k, 40);
    if (!out) return;
    this.burst(out, { dur: 1.3, type: 'bandpass', f0: 700, f1: 1150, q: 0.9, vol: 1.1 });
    this.burst(out, { t: 0.1, dur: 1, type: 'bandpass', f0: 1500, f1: 900, q: 1.4, vol: 0.6 });
  }
  crunch(pos, own) {
    const out = this.fx(pos, own, 0.3, 25);
    if (!out) return;
    for (const [t, f] of [[0, 1900], [0.05, 1200], [0.1, 1600]]) this.burst(out, { t, dur: 0.05, type: 'bandpass', f0: f, f1: f * 0.5, q: 1.2, vol: 1 });
  }
  slap(pos, own) {
    const out = this.fx(pos, own, 0.75, 70);
    if (!out) return;
    this.burst(out, { dur: 0.07, type: 'bandpass', f0: 2300, f1: 900, q: 0.7, vol: 2.4 });
    this.burst(out, { t: 0.012, dur: 0.13, f0: 1400, f1: 220, vol: 1.1 });
    this.tone(out, { dur: 0.07, f0: 260, f1: 120, type: 'triangle', vol: 0.9 });
  }
  splat(pos, own) {
    const out = this.fx(pos, own, 0.5, 55);
    if (!out) return;
    this.burst(out, { dur: 0.22, f0: 1500, f1: 160, vol: 1.3 });
    this.tone(out, { dur: 0.16, f0: 180, f1: 55, type: 'sine', vol: 1.1 });
  }
  place(pos, max) {
    if (!pos) return { g: 1, p: 0, d: 0 };
    const dx = pos.x - this.lx, dz = pos.z - this.lz, d = Math.hypot(dx, dz);
    if (d > max) return null;
    const g = Math.pow(1 - d / max, 1.7);
    const right = d > 0.5 ? (-Math.cos(this.lyaw) * dx + Math.sin(this.lyaw) * dz) / d : 0;
    return { g, p: Math.max(-0.85, Math.min(0.85, right)), d };
  }

  ready(key, gap = 0) {
    if (!this.ctx || !this.sound || this.ctx.state !== 'running') return false;
    if (gap) {
      const now = this.ctx.currentTime, l = this.last.get(key) || 0;
      if (now - l < gap) return false;
      this.last.set(key, now);
    }
    return true;
  }

  chain(pan, gain, dest = this.master) {
    const ctx = this.ctx, g = ctx.createGain();
    g.gain.value = gain;
    if (ctx.createStereoPanner && pan) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      p.connect(dest);
    } else g.connect(dest);
    return g;
  }

  burst(out, { t = 0, dur = 0.1, type = 'lowpass', f0 = 2000, f1 = 300, q = 0.8, vol = 1, rate = 1 }) {
    const ctx = this.ctx, now = ctx.currentTime + t;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = rate;
    const fl = ctx.createBiquadFilter();
    fl.type = type;
    fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, now);
    fl.frequency.exponentialRampToValueAtTime(Math.max(40, f1), now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(fl);
    fl.connect(g);
    g.connect(out);
    src.start(now, Math.random() * 0.5);
    src.stop(now + dur + 0.02);
  }

  tone(out, { t = 0, dur = 0.12, f0 = 440, f1 = f0, type = 'sine', vol = 0.5, attack = 0.004 }) {
    const ctx = this.ctx, now = ctx.currentTime + t;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, now);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + attack);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o.connect(g);
    g.connect(out);
    o.start(now);
    o.stop(now + dur + 0.02);
  }

  shot(type, pos, own) {
    if (!this.ready('shot' + (own ? 'own' : type), own ? 0.03 : 0.045)) return;
    const s = SHOTS[type] || SHOTS.rifle;
    const a = own ? { g: 1, p: 0, d: 0 } : this.place(pos, 150);
    if (!a) return;
    const out = this.chain(a.p, s.vol * (own ? 1 : a.g * 0.9));
    const muffle = a.d > 40 ? 0.45 : 1;
    this.burst(out, { dur: s.dec, f0: s.f * 2.4 * muffle, f1: s.f * 0.22, vol: 0.9 });
    this.tone(out, { dur: s.td, f0: s.thump * 1.6, f1: s.thump * 0.45, type: 'sine', vol: 0.9 });
    if (own) this.burst(out, { dur: 0.03, type: 'highpass', f0: 4200, f1: 3000, vol: 0.35 });
    if (type === 'sniper' || type === 'shotgun') this.burst(out, { t: 0.09, dur: s.dec * 1.3, f0: 700, f1: 120, vol: 0.3 });
  }

  step(pos, own, soft) {
    if (!this.ready('step' + (own ? 'o' : 'x'), own ? 0.05 : 0.09)) return;
    const a = own ? { g: 1, p: 0 } : this.place(pos, 28);
    if (!a) return;
    const out = this.chain(a.p, (own ? 0.12 : 0.3 * a.g) * (soft ? 0.35 : 1));
    this.burst(out, { dur: 0.07, f0: 900 + Math.random() * 300, f1: 200, vol: 1 });
  }

  reload(end) {
    if (!this.ready()) return;
    const out = this.chain(0, 0.3);
    this.burst(out, { dur: 0.05, type: 'bandpass', f0: 2600, f1: 1800, q: 5, vol: 1.5 });
    this.burst(out, { t: end ? 0.09 : 0.14, dur: 0.06, type: 'bandpass', f0: 1500, f1: 900, q: 5, vol: 1.8 });
  }

  empty() { if (this.ready('empty', 0.2)) this.tone(this.chain(0, 0.25), { dur: 0.04, f0: 1400, f1: 900, type: 'square', vol: 0.4 }); }
  swing(pos, own) {
    if (!this.ready('swing', 0.1)) return;
    const a = own ? { g: 1, p: 0 } : this.place(pos, 25);
    if (a) this.burst(this.chain(a.p, 0.35 * a.g), { dur: 0.16, type: 'bandpass', f0: 500, f1: 1800, q: 2, vol: 1 });
  }

  // lâmina cortando o ar: quanto mais pesada, mais grave
  lamina(pos, own, tipo) {
    const k = { faca: 1.5, soqueira: 1.1, espada: 1.05, taco: 0.75, marreta: 0.55 }[tipo] || 1, a = own ? { g: 1, p: 0 } : this.ready('lam', 0.08) && this.place(pos, 28); if (!a) return;
    const o = this.chain(a.p, 0.5 * a.g); this.burst(o, { dur: 0.24 / Math.sqrt(k), type: 'bandpass', f0: 380 * k, f1: 1900 * k, q: 2.4, vol: 1, attack: 0.05 });
    if (tipo === 'espada' || tipo === 'faca') this.tone(o, { t: 0.02, dur: 0.22, f0: 2300 * k, f1: 2900 * k, type: 'sine', vol: 0.09, attack: 0.03 });
  }
  pancada(pos, own, tipo) {
    const a = own ? { g: 1, p: 0 } : this.place(pos, 34); if (!a) return; const o = this.chain(a.p, 0.6 * a.g), corta = tipo === 'faca' || tipo === 'espada';
    if (tipo === 'parede') { this.burst(o, { dur: 0.09, type: 'highpass', f0: 1400, vol: 0.5 }); this.tone(o, { dur: 0.16, f0: 210, f1: 90, type: 'triangle', vol: 0.7 }); return; }
    this.tone(o, { dur: tipo === 'marreta' ? 0.34 : 0.16, f0: tipo === 'marreta' ? 130 : 190, f1: 42, type: 'sine', vol: 1.2 }); this.burst(o, { dur: corta ? 0.13 : 0.08, type: corta ? 'bandpass' : 'lowpass', f0: corta ? 3200 : 900, f1: corta ? 1300 : 200, q: 1.2, vol: 0.9 });
    if (tipo === 'soqueira' || tipo === 'marreta' || tipo === 'espada') for (const [f, v] of [[1780, 0.16], [2630, 0.1]]) this.tone(o, { dur: 0.26, f0: f, f1: f * 0.985, type: 'sine', vol: v });
    if (tipo === 'taco') this.tone(o, { dur: 0.07, f0: 820, f1: 420, type: 'square', vol: 0.3 });
  }

  hit(head) {
    if (!this.ready('hit', 0.04)) return;
    const out = this.chain(0, 0.35);
    this.tone(out, { dur: 0.06, f0: head ? 2100 : 1250, f1: head ? 2400 : 900, type: 'triangle', vol: 0.9 });
    if (head) this.tone(out, { t: 0.05, dur: 0.18, f0: 2800, type: 'sine', vol: 0.5 });
  }
  hurt() {
    if (!this.ready('hurt', 0.12)) return;
    const out = this.chain(0, 0.35);
    this.tone(out, { dur: 0.16, f0: 220, f1: 90, type: 'sawtooth', vol: 0.45 });
    this.burst(out, { dur: 0.08, f0: 700, f1: 150, vol: 0.8 });
  }
  kill() {
    if (!this.ready()) return;
    const out = this.chain(0, 0.32);
    [659, 880, 1319].forEach((f, i) => this.tone(out, { t: i * 0.07, dur: 0.22, f0: f, type: 'triangle', vol: 0.8 }));
  }
  // estouro de fogos: o som chega depois da luz, abafado de longe
  fogo(q, cam, vol = 1, sobe = false) {
    const d = Math.hypot(q.x - cam.x, (q.y || 0) - cam.y, q.z - cam.z); if (d > 230 || !this.ready('fogo', sobe ? 0.25 : 0.09)) return;
    const a = this.place(q, 260) || { g: 0.1, p: 0 }, g = vol * 0.34 * Math.max(0.05, 1 - d / 240) ** 1.4, o = this.chain(a.p, g), t = Math.min(0.55, d / 340);
    if (sobe) { this.tone(o, { t, dur: 0.75, f0: 620, f1: 1750, type: 'sine', vol: 0.4, attack: 0.05 }); return; }
    this.tone(o, { t, dur: 0.5, f0: 105, f1: 34, type: 'sine', vol: 1.3 }); this.burst(o, { t, dur: 0.32, type: 'lowpass', f0: 1500, f1: 160, vol: 1 });
    if (d < 130) for (let i = 0; i < 5; i++) this.burst(o, { t: t + 0.25 + i * 0.07 + Math.random() * 0.05, dur: 0.03, type: 'highpass', f0: 3600, vol: 0.32 });
  }
  mare(pos, own, n) { const o = this.fx(pos, own, 0.42, 40); if (!o) return; this.burst(o, { dur: 0.62, type: 'bandpass', f0: 420, f1: 1500 + n * 90, q: 0.7, vol: 1, attack: 0.16 }); this.tone(o, { t: 0.05, dur: 0.35, f0: [523, 587, 659, 784, 880, 988, 1319][n - 1] || 523, type: 'sine', vol: 0.4, attack: 0.02 }); }
  // CAPA!: panelada na cabeça
  capa() {
    if (!this.ready()) return;
    const o = this.chain(0, 0.4); this.burst(o, { dur: 0.05, type: 'highpass', f0: 2600, vol: 0.8 }); this.tone(o, { dur: 0.3, f0: 150, f1: 48, type: 'sine', vol: 1 });
    for (const [f, v, d] of [[1244, 0.5, 0.7], [1867, 0.34, 0.55], [2960, 0.22, 0.4], [4210, 0.1, 0.25]]) this.tone(o, { dur: d, f0: f, f1: f * 0.992, type: 'sine', vol: v });
  }
  // toque das falas rápidas: cada frase tem o seu
  fala(i) {
    if (!this.ready('fala', 0.05)) return;
    const n = [[660, 880], [300, 220], [520, 392], [440, 330], [784, 988], [587, 698], [494, 740], [880, 1175]][i] || [600, 800], out = this.chain(0, 0.5);
    this.tone(out, { dur: 0.09, f0: n[0], type: 'triangle', vol: 0.5 });
    this.tone(out, { t: 0.09, dur: 0.14, f0: n[1], type: 'triangle', vol: 0.5 });
  }
  pickup() {
    if (!this.ready('pick', 0.08)) return;
    const out = this.chain(0, 0.25);
    this.tone(out, { dur: 0.09, f0: 520, f1: 780, type: 'triangle', vol: 0.8 });
    this.tone(out, { t: 0.07, dur: 0.12, f0: 1040, type: 'triangle', vol: 0.6 });
  }
  chest(pos) {
    if (!this.ready()) return;
    const a = this.place(pos, 30);
    if (!a) return;
    const out = this.chain(a.p, 0.35 * a.g);
    this.burst(out, { dur: 0.2, f0: 900, f1: 150, vol: 1 });
    [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(out, { t: 0.06 + i * 0.055, dur: 0.3, f0: f, type: 'triangle', vol: 0.5 }));
  }
  heal(done) {
    if (!this.ready()) return;
    const out = this.chain(0, 0.25);
    if (done) [784, 988, 1175].forEach((f, i) => this.tone(out, { t: i * 0.06, dur: 0.25, f0: f, type: 'sine', vol: 0.7 }));
    else this.tone(out, { dur: 0.5, f0: 300, f1: 620, type: 'sine', vol: 0.5, attack: 0.1 });
  }
  jump() { if (this.ready('jump', 0.2)) this.burst(this.chain(0, 0.18), { dur: 0.14, type: 'bandpass', f0: 300, f1: 900, q: 1.5, vol: 1 }); }
  land(hard) { if (this.ready('land', 0.2)) this.burst(this.chain(0, hard ? 0.5 : 0.25), { dur: 0.16, f0: 500, f1: 80, vol: 1.2 }); }
  ui() { if (this.ready('ui', 0.05)) this.tone(this.chain(0, 0.22), { dur: 0.08, f0: 660, f1: 990, type: 'triangle', vol: 0.8 }); }
  warn() {
    if (!this.ready()) return;
    const out = this.chain(0, 0.3);
    for (let i = 0; i < 3; i++) this.tone(out, { t: i * 0.22, dur: 0.14, f0: 740, type: 'square', vol: 0.35 });
  }
  horn() {
    if (!this.ready()) return;
    const out = this.chain(0, 0.3);
    for (const f of [220, 277, 330]) this.tone(out, { dur: 0.9, f0: f, f1: f * 0.98, type: 'sawtooth', vol: 0.3, attack: 0.08 });
  }
  victory() {
    if (!this.ready()) return;
    const out = this.chain(0, 0.4);
    const notes = [[523, 0], [659, 0.14], [784, 0.28], [1047, 0.42], [784, 0.7], [1047, 0.86]];
    for (const [f, t] of notes) {
      this.tone(out, { t, dur: 0.34, f0: f, type: 'square', vol: 0.3 });
      this.tone(out, { t, dur: 0.34, f0: f / 2, type: 'triangle', vol: 0.5 });
    }
  }
  defeat() {
    if (!this.ready()) return;
    const out = this.chain(0, 0.35);
    [392, 370, 349, 262].forEach((f, i) => this.tone(out, { t: i * 0.26, dur: i === 3 ? 0.8 : 0.3, f0: f, f1: i === 3 ? f * 0.9 : f, type: 'triangle', vol: 0.7 }));
  }

  // vento da queda livre / paraquedas
  wind(level) {
    if (!this.ctx) return;
    if (!this.windNode) {
      if (level <= 0 || this.ctx.state !== 'running') return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 450;
      f.Q.value = 0.5;
      const g = this.ctx.createGain();
      g.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(this.master);
      src.start();
      this.windNode = { g, f };
    }
    this.windNode.g.gain.setTargetAtTime(this.sound ? level * 0.35 : 0, this.ctx.currentTime, 0.15);
    this.windNode.f.frequency.setTargetAtTime(300 + level * 500, this.ctx.currentTime, 0.2);
  }

  // chuva: chiado contínuo; dentro de casa fica abafado
  chuva(level, dentro) {
    if (!this.ctx) return;
    if (!this.rain) {
      if (level <= 0 || this.ctx.state !== 'running') return;
      const src = this.ctx.createBufferSource(), g = this.ctx.createGain(), a = this.ctx.createBiquadFilter(), b = this.ctx.createBiquadFilter(), gb = this.ctx.createGain();
      src.buffer = this.noise; src.loop = true;
      a.type = 'lowpass'; a.frequency.value = 5200; b.type = 'lowpass'; b.frequency.value = 260; gb.gain.value = 0.9; g.gain.value = 0;
      src.connect(a).connect(g); src.connect(b).connect(gb).connect(g); g.connect(this.master); src.start();
      this.rain = { g, a };
    }
    const t = this.ctx.currentTime;
    this.rain.g.gain.setTargetAtTime(this.sound ? level * (dentro ? 0.085 : 0.12) : 0, t, 0.4);
    this.rain.a.frequency.setTargetAtTime(dentro ? 900 : 5200, t, 0.25);
  }
  trovao(d) {
    if (!this.ready()) return;
    const k = Math.max(0.25, 1 - d / 420), out = this.chain((Math.random() - 0.5) * 1.2, 0.75 * k);
    if (d < 190) this.burst(out, { dur: 0.35, type: 'highpass', f0: 1800, f1: 700, vol: 0.7 });
    for (let i = 0; i < 5; i++) this.burst(out, { t: i * (0.22 + Math.random() * 0.3), dur: 0.9 + Math.random() * 0.9, f0: 420 - i * 45, f1: 50, vol: 1.5 - i * 0.22, rate: 0.6 });
    this.tone(out, { dur: 1.8, f0: 62, f1: 28, type: 'sine', vol: 0.9, attack: 0.04 });
  }
  poca(pos, own, funda) {
    if (!this.ready('poca' + (own ? 'o' : 'x'), 0.09)) return;
    const a = own ? { g: 1, p: 0 } : this.place(pos, 26);
    if (!a) return;
    const out = this.chain(a.p, (own ? 0.16 : 0.3 * a.g) * (funda ? 1.6 : 1));
    this.burst(out, { dur: funda ? 0.2 : 0.1, type: 'bandpass', f0: 1700 + Math.random() * 600, f1: 500, q: 0.8, vol: 1 });
    this.burst(out, { dur: 0.06, f0: 700, f1: 160, vol: 0.8 });
  }

  // batida de funk do lobby (agendada um pouco à frente)
  music(on) {
    this.playing = on;
    if (!on) { clearInterval(this.timer); this.timer = null; return; }
    if (this.timer || !this.ctx) return;
    this.step16 = 0;
    this.next = this.ctx.currentTime + 0.08;
    const spb = 60 / 130 / 4;
    const bass = [55, 0, 0, 55, 0, 0, 65.4, 0, 0, 0, 49, 0, 41.2, 0, 49, 0];
    const lead = [440, 0, 523, 0, 0, 587, 0, 523, 0, 0, 440, 0, 392, 0, 0, 0];
    this.timer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      if (this.next < this.ctx.currentTime - 0.3) this.next = this.ctx.currentTime + 0.05;
      while (this.next < this.ctx.currentTime + 0.18) {
        const i = this.step16 % 16, bar = (this.step16 >> 4) % 8, t = this.next - this.ctx.currentTime;
        if (this.musicOn) {
          const out = this.musicGain;
          if ([0, 3, 6, 10, 12].includes(i)) this.tone(out, { t, dur: 0.16, f0: 150, f1: 42, vol: 1 });
          if ([4, 11, 14].includes(i)) this.burst(out, { t, dur: 0.11, type: 'bandpass', f0: 1800, f1: 1100, q: 1.2, vol: 1.4 });
          if (i % 2 === 0) this.burst(out, { t, dur: 0.035, type: 'highpass', f0: 7000, f1: 6000, vol: 0.35 });
          if ((i === 7 || i === 15) && bar % 2) this.tone(out, { t, dur: 0.12, f0: 320, f1: 200, type: 'triangle', vol: 0.8 });
          if (bass[i]) this.tone(out, { t, dur: 0.22, f0: bass[i] * (bar === 3 || bar === 7 ? 1.122 : 1), type: 'sawtooth', vol: 0.32 });
          if (bar >= 4 && lead[i]) this.tone(out, { t, dur: 0.12, f0: lead[i], type: 'square', vol: 0.09 });
        }
        this.step16++;
        this.next += spb;
      }
    }, 40);
  }
}
