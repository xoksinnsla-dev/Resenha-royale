// Uma partida ao vivo: repassa posições e eventos entre os aparelhos, conta quem está vivo e entrega o resultado.
// Cada pessoa manda no próprio personagem; os bots ficam com um aparelho por vez. Se ele sumir, outro assume.
import { DurableObject } from 'cloudflare:workers';
import { X4, X1, ILHA, temIlha } from '../public/src/regras.js';

// tipo do evento -> posição do índice de quem precisa ser dono dele (null = qualquer um)
const DONO = { s: 1, j: 1, n: 1, p: 1, c: 1, e: 1, x: 1, l: 1, a: 1, X: 1, G: 1, V: 2, D: 1, F: 1, S: 1, H: 1, W: 1, t: 1, w: 1, k: 1, q: 1, u: 1, d: 2, r: 2, o: null, i: null, h: null, m: null, f: 1, g: 1, v: 1, B: 1, Y: null, A: null, b: null, Z: null };
const FICA = new Set(['o', 't', 'i', 'w', 'k', 'q', 'u', 'e', 'x', 'g', 'v', 'Y', 'Z', 'S', 'W']); // guardados para quem reconectar
const DONOILHA = new Set(['m', 'Y', 'A', 'b', 'Z']); // só de quem cuida dos bots: meteoros e chefão
const GRACA = 8000, MUDO = 2600, MUDO_LONGO = 15000, CHEGAR = 14000;

export class Partida extends DurableObject {
  async abre(d) {
    const n = d.elenco.length;
    this.m = { ...d, t0: Date.now() + 1500 + (temIlha(d.modo) ? ILHA.seg * 1000 : 0), prontos: new Set(), donos: d.elenco.map((e, i) => (e.h ? i : -1)), vivo: Array(n).fill(true), abates: Array(n).fill(0), seq: 0, log: [], lugar: new Map(), pago: new Set() };
    if (d.modo === 'x4') Object.assign(this.m, { placar: [0, 0], caiu: Array(n).fill(0), fim: null });
    if (d.modo === 'x1') Object.assign(this.m, { placar: [0, 0], caiu: Array(n).fill(0), fim: null, rd: { n: 1, ini: X1.ini, t: null } });
    this.con = new Map();   // índice -> { ws, visto, caiu }
    this.caixa = [];
    this.passa(-1, d.elenco.findIndex((e) => e.h));
    this.aberta = Date.now();
    this.timer = setInterval(() => this.vigia(), 500);
  }
  relogio() { return (Date.now() - this.m.t0) / 1000; }
  // troca o dono de tudo que era de "de"
  passa(de, para) { let mudou = false; this.m.donos = this.m.donos.map((x) => (x === de ? ((mudou = true), para) : x)); return mudou; }

  async fetch(req) {
    const url = new URL(req.url), m = this.m;
    const { 0: cli, 1: ws } = new WebSocketPair();
    ws.accept();
    try { ws.binaryType = 'arraybuffer'; } catch { /* já é o padrão */ }
    const eu = m ? m.bilhetes.indexOf(url.searchParams.get('b')) : -1;
    if (eu < 0 || !m.bilhetes[eu] || m.donos[eu] !== eu) { ws.close(4001, 'fora da partida'); return new Response(null, { status: 101, webSocket: cli }); }
    const velho = this.con.get(eu);
    if (velho) { velho.ws = null; }
    const c = { ws, visto: Date.now(), caiu: 0 };
    this.con.set(eu, c);
    ws.addEventListener('message', (e) => { if (c.ws === ws) this.chega(eu, c, e.data); });
    const fim = () => { if (c.ws === ws) { c.ws = null; c.caiu = Date.now(); } };
    ws.addEventListener('close', fim); ws.addEventListener('error', fim);
    const visto = Number(url.searchParams.get('v')) || 0;
    this.manda(c, { t: this.relogio(), o: m.donos, n: this.outros(eu), q: m.seq, ...(m.placar ? { pl: m.placar } : {}), ...(m.fim ? { f: m.fim, ...(m.nulo ? { nulo: 1 } : {}) } : {}) });
    const perdeu = m.log.filter((x) => x.q > visto && x.de !== eu).map((x) => x.e);
    for (let i = 0; i < perdeu.length; i += 80) this.manda(c, { e: perdeu.slice(i, i + 80) });
    if (velho) this.conta();
    return new Response(null, { status: 101, webSocket: cli });
  }
  manda(c, o) { try { c.ws?.send(typeof o === 'string' ? o : JSON.stringify(o)); } catch { /* caiu */ } }
  todos(o, menos = -1) { const s = JSON.stringify(o); for (const [i, c] of this.con) if (i !== menos) this.manda(c, s); }
  // quantas outras pessoas ainda podem estar olhando
  outros(eu) { return this.m.elenco.reduce((n, e, i) => n + (e.h && i !== eu && this.m.donos[i] === i ? 1 : 0), 0); }
  conta() { for (const [i, c] of this.con) this.manda(c, { n: this.outros(i) }); }

  chega(eu, c, d) {
    c.visto = Date.now();
    if (typeof d !== 'string') {
      if (d.byteLength > 1200 || d.byteLength < 6 || this.outros(eu) < 1) return;
      const u = new Uint8Array(d);
      if (u[0] !== 1) return;
      // só passa o que é dele
      for (let o = 5; o < u.length; o += 19) if (this.m.donos[u[o]] !== eu) return;
      if (this.con.size <= 6) { for (const [i, x] of this.con) if (i !== eu) try { x.ws?.send(u); } catch { /* caiu */ } return; }
      this.caixa.push(u);
      this.carteiro ||= setTimeout(() => this.entrega(), 30);
      return;
    }
    if (d.length > 40000) return;
    let m; try { m = JSON.parse(d); } catch { return; }
    if (m.p != null) return this.manda(c, { p: m.p, s: this.relogio() });
    if (m.x) return this.sai(eu);
    if (Array.isArray(m.e)) this.eventos(eu, m.e.slice(0, 300));
  }
  // partida cheia: junta os pacotes de 30 ms num só
  entrega() {
    this.carteiro = null;
    const l = this.caixa; this.caixa = [];
    const t = l.reduce((n, u) => n + 2 + u.length, 1), b = new Uint8Array(t);
    b[0] = 2;
    let o = 1;
    for (const u of l) { b[o] = u.length & 255; b[o + 1] = u.length >> 8; b.set(u, o + 2); o += 2 + u.length; }
    for (const c of this.con.values()) try { c.ws?.send(b); } catch { /* caiu */ }
  }

  eventos(eu, lista) {
    const m = this.m, sai = [], so = new Map(), n = m.elenco.length, idx = (x) => Number.isInteger(x) && x >= 0 && x < n;
    for (const ev of lista) {
      if (!Array.isArray(ev) || !(ev[0] in DONO)) continue;
      const k = ev[0], d = DONO[k];
      if (d != null && (!idx(ev[d]) || m.donos[ev[d]] !== eu)) continue;
      const ilha = Math.min(...m.donos.filter((x) => x >= 0));
      if (DONOILHA.has(k) && eu !== ilha) continue;
      if (k === 'B') { if (ilha !== eu) so.set(ilha, [...(so.get(ilha) || []), ev]); continue; } // tiro no chefão: só para quem pensa por ele
      if (k === 'd' || k === 'r' || k === 'V') { // só interessa ao dono de quem recebe
        const para = idx(ev[1]) ? m.donos[ev[1]] : -1;
        if (para >= 0 && para !== eu) so.set(para, [...(so.get(para) || []), ev]);
        continue;
      }
      if (k === 'f') { // fala rápida: só para o próprio time
        m.elenco.forEach((e, i) => { if (e.h && i !== eu && m.donos[i] === i && e.t === m.elenco[ev[1]].t) so.set(i, [...(so.get(i) || []), ev]); });
        continue;
      }
      if (k === 'W') { m.prontos.add(ev[1]); this.adianta(); }
      if (k === 'k' && (this.relogio() < -1 || !this.morreu(ev))) continue;
      if (k === 'v' && !this.voltou(ev)) continue;
      sai.push(ev);
      if (FICA.has(k) || (k === 'p' && ev[2]?.x != null)) m.log.push({ q: m.seq + 1, de: eu, e: ev });
    }
    if (sai.length) { m.seq++; this.todos({ q: m.seq, e: sai }, eu); }
    if (m.placar && !m.rd && sai.some((e) => e[0] === 'k')) { this.todos({ pl: m.placar }); this.tempo(); }
    for (const [i, e] of so) { const c = this.con.get(i); if (c) this.manda(c, { e }); }
    if (this.pend?.length) this.paga();
  }

  // na ilha de espera: quando todo mundo está pronto, o dirigível sai logo
  adianta() {
    const m = this.m;
    if (!temIlha(m.modo) || this.relogio() > -4.5 || m.elenco.some((e, i) => e.h && m.donos[i] === i && !m.prontos.has(i))) return;
    m.t0 = Date.now() + 3500;
    this.todos({ o: m.donos, t: this.relogio() });
  }

  // ---------- vida, colocação e resultado ----------
  times() { const s = new Set(); this.m.vivo.forEach((v, i) => { if (v) s.add(this.m.elenco[i].t); }); return s; }
  morreu(ev) {
    const m = this.m, v = ev[1], k = ev[2];
    if (!m.vivo[v]) return false;
    if (m.rd) { // X1: só vale durante o round; espera um instante para ver se os dois caem juntos
      if (m.fim || m.rd.fechado || this.relogio() < m.rd.ini - 0.3) return false;
      m.vivo[v] = false; m.rd.t ||= setTimeout(() => this.round(), X1.janela * 1000);
      return true;
    }
    m.vivo[v] = false;
    if (Number.isInteger(k) && m.elenco[k] && m.elenco[k].t !== m.elenco[v].t) m.abates[k]++;
    if (m.placar) { m.caiu[v] = Date.now(); if (!m.fim) m.placar[1 - m.elenco[v].t]++; return !m.fim; } // 4x4: ponto para o outro time
    const left = this.times(), t = m.elenco[v].t;
    if (!left.has(t) && !m.lugar.has(t)) { m.lugar.set(t, left.size + 1); this.deve(t, left.size + 1, false); }
    if (left.size === 1) { const w = [...left][0]; if (!m.lugar.has(w)) { m.lugar.set(w, 1); this.deve(w, 1, true); } }
    return true;
  }
  // alguém voltou: no 4x4 é o próprio, depois da espera; no resto, é o time que traz pelo orelhão
  voltou(ev) {
    const m = this.m, [, a, b] = ev;
    if (m.rd || !Number.isInteger(b) || !m.elenco[b] || m.vivo[b] || m.fim) return false;
    if (m.placar) { if (a !== b || Date.now() - m.caiu[b] < X4.volta * 1000 - 900) return false; }
    else if (a === b || !m.vivo[a] || m.elenco[a].t !== m.elenco[b].t || m.lugar.size && m.lugar.has(m.elenco[b].t)) return false;
    m.vivo[b] = true;
    return true;
  }
  // X1: conta o ponto e marca a hora do próximo round, ou acaba
  round() {
    const m = this.m;
    if (!m || m.fim) return;
    const [a, b] = [0, 1].map((t) => m.vivo.some((v, i) => v && m.elenco[i].t === t));
    if (a !== b) m.placar[a ? 0 : 1]++;
    const n = m.rd.n + 1;
    if (Math.max(...m.placar) >= X1.vence || n > X1.max) return this.acabaX1();
    m.rd = { n, ini: Math.round((this.relogio() + X1.pausa) * 100) / 100, t: null };
    m.vivo.fill(true);
    const e = ['R', n, m.rd.ini, ...m.placar];
    m.seq++; m.log.push({ q: m.seq, de: -1, e });
    this.todos({ q: m.seq, e: [e] });
  }
  acabaX1() {
    const m = this.m;
    clearTimeout(m.rd.t);
    m.fim = [...m.placar];
    this.todos({ f: m.fim, ...(m.nulo ? { nulo: 1 } : {}) });
    if (m.v) this.pagaX1(m);
    // amistoso não paga nada; os dois já ficam livres para a revanche
    m.elenco.forEach((e) => this.hub().livre(e.uid, m.id).catch(() => {}));
  }
  // valendo R.P.: quem venceu leva; empate ou partida anulada devolve
  async pagaX1(m) {
    const [a, b] = m.fim, t = m.nulo || a === b ? -1 : a > b ? 0 : 1, uid = t < 0 ? null : m.elenco.find((e) => e.t === t)?.uid || null;
    for (let k = 0; k < 4; k++) try { await this.hub().fimX1(m.id, uid); return; } catch (e) { console.error('fimX1', e?.stack || e); await new Promise((ok) => setTimeout(ok, 500 * (k + 1))); }
  }
  // relógio do 4x4: 3 minutos e, no empate, morte súbita
  tempo() {
    const m = this.m;
    if (!m?.placar || m.fim || m.rd) return;
    const c = this.relogio() - X4.ini - X4.seg, [a, b] = m.placar;
    if (c < 0 || (a === b && c < X4.extra)) return;
    m.fim = [a, b];
    this.todos({ f: m.fim });
    m.elenco.forEach((e, i) => {
      if (!e.h || m.pago.has(i)) return;
      m.pago.add(i);
      (this.pend ||= []).push({ i, uid: e.uid, win: m.placar[e.t] > m.placar[1 - e.t], empate: a === b, place: m.placar[e.t] > m.placar[1 - e.t] ? 1 : 2, teams: 2, kills: m.abates[i], modo: m.modo, vale: true });
    });
    this.paga();
  }
  deve(t, place, win) {
    const m = this.m, total = new Set(m.elenco.map((e) => e.t)).size;
    m.elenco.forEach((e, i) => { if (e.h && e.t === t && !m.pago.has(i)) { m.pago.add(i); (this.pend ||= []).push({ i, uid: e.uid, win, place, teams: total, kills: m.abates[i], modo: m.modo, vale: this.relogio() >= Number(this.env.MINIMO || 50) }); } });
  }
  async paga() {
    const l = this.pend; this.pend = [];
    let r = [];
    for (let k = 0; k < 3; k++) try { r = await this.hub().resultado(l); break; } catch (e) { console.error('resultado', e?.stack || e); await new Promise((ok) => setTimeout(ok, 400)); }
    l.forEach((x, k) => { const c = this.con.get(x.i); if (c && r[k]) this.manda(c, { r: { ...r[k], uid: undefined, win: x.win, place: x.place } }); });
  }
  hub() { return this.env.HUB.get(this.env.HUB.idFromName('hub')); }

  // ---------- quem saiu, caiu ou ficou mudo ----------
  sai(i, veio = true) {
    const m = this.m, c = this.con.get(i);
    this.con.delete(i);
    try { c?.ws?.close(1000); } catch { /* já fechou */ }
    if (m.donos[i] !== i) return;
    if (m.rd) { // X1: quem sai entrega a vitória
      if (!m.fim) { const o = 1 - m.elenco[i].t; m.nulo = !veio || (m.rd.n === 1 && this.relogio() < m.rd.ini); m.placar[o] = Math.max(m.placar[o], X1.vence); this.acabaX1(); } // nem começou: ninguém perde R.P.
      this.hub().livre(m.elenco[i].uid, m.id).catch(() => {});
      return this.herda(i);
    }
    // largou antes do fim: vale a colocação de agora (se morreu e alguém do time é gente, espera o time terminar)
    const par = m.elenco.some((e, k) => k !== i && e.h && e.t === m.elenco[i].t && m.donos[k] === k);
    if (!veio) m.pago.add(i);
    else if (m.placar && !m.fim) { m.pago.add(i); (this.pend ||= []).push({ i, uid: m.elenco[i].uid, win: false, place: 2, teams: 2, kills: m.abates[i], modo: m.modo, vale: true }); this.paga(); } // largou o 4x4 no meio: sem prêmio
    else if (!m.pago.has(i) && (m.vivo[i] || !par)) { m.pago.add(i); (this.pend ||= []).push({ i, uid: m.elenco[i].uid, win: false, place: this.times().size, teams: new Set(m.elenco.map((e) => e.t)).size, kills: m.abates[i], modo: m.modo, vale: true }); this.paga(); }
    this.hub().livre(m.elenco[i].uid, m.id).catch(() => {});
    this.herda(i);
  }
  // chamado pelo ADM
  async expulsa(uid) { const i = this.m ? this.m.elenco.findIndex((e) => e.h && e.uid === uid) : -1; if (i >= 0) this.sai(i); }
  herda(i) {
    const agora = Date.now(), vivos = [...this.con].filter(([k, c]) => k !== i && c.ws && this.m.donos[k] === k).sort((a, b) => (agora - a[1].visto > 1200) - (agora - b[1].visto > 1200) || a[0] - b[0]);
    this.passa(i, vivos.length ? vivos[0][0] : -1);
    this.todos({ o: this.m.donos });
    this.conta(); this.adianta();
  }
  vigia() {
    const m = this.m, agora = Date.now();
    this.tempo();
    m.elenco.forEach((e, i) => {
      if (!e.h || m.donos[i] !== i) return;
      const c = this.con.get(i);
      if (!c) { if (agora - this.aberta > CHEGAR) this.sai(i, false); return; }    // nunca chegou
      if (!c.ws && agora - c.caiu > GRACA) return this.sai(i);                      // caiu e não voltou
      if (c.ws && agora - c.visto > MUDO_LONGO) return this.sai(i);                 // app em segundo plano
      const cuida = m.donos.some((d, k) => d === i && k !== i);
      const mudo = c.ws ? agora - c.visto > MUDO : agora - c.caiu > 1500;
      if (cuida && mudo) {                                                          // os bots não podem congelar
        const outro = [...this.con].find(([k, x]) => k !== i && x.ws && m.donos[k] === k && agora - x.visto < 1500);
        if (outro) { m.donos = m.donos.map((d, k) => (d === i && k !== i ? outro[0] : d)); this.todos({ o: m.donos }); }
      }
    });
    const gente = m.elenco.some((e, i) => e.h && m.donos[i] === i);
    if (!gente || agora - this.aberta > 40 * 60e3) this.fecha();
  }
  fecha() {
    clearInterval(this.timer);
    for (const c of this.con.values()) try { c.ws?.close(1000, 'fim'); } catch { /* ok */ }
    this.con.clear();
    this.m = null;
  }
}
