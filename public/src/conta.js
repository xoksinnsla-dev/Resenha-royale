// Perfil do jogador (R.P., personagens, ranque), amigos e procura de partida.
// O mesmo lobby funciona de três jeitos: com o servidor do site, na sala ao vivo do Claude ou só neste aparelho.
import { abriu, temporadaDe } from './temporada.js';
import { abreBau, temBau, valorX1, DA_FESTA, compraIlha, temIlha, ILHA, pedidoX1, PRECOS, INICIAL, VAGAS, perfilNovo, premioRP, pontosRanque, limpaNick, montaElenco, cabem, nivelDe, timeOk, DIFICULDADE_RANQUE } from './regras.js';
import { SKINS_ARMA, extrasNovos, emDia, fimDa, somaFeitos, limpaFeitos, pegaPasse, prontos, usaArma, daArma, armasEmUso } from './passe.js';
import { arrumaCaes, mexeCaes, bitsCaes } from './matilha.js';
import { ServidorLink, SalaLink } from './link.js';

const ler = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem armazenamento: vale só nesta visita */ } };
const semente = () => (Math.random() * 0xffffffff) >>> 0;
const difDe = (modo, pr) => (modo === 'ranqueada' ? DIFICULDADE_RANQUE[nivelDe(pr)] : 'medio');

class Conta {
  constructor() { this.fns = {}; this.amigos = []; this.pedidos = []; this.grupo = null; this.logins = []; }
  // aviso que chegou antes de o jogo terminar de abrir espera por quem vai cuidar dele
  on(ev, fn) { (this.fns[ev] ||= []).push(fn); for (const d of this.cedo?.[ev]?.splice(0) || []) fn(d); return this; }
  emit(ev, d) { if (!this.fns[ev] && ['dar', 'abuse', 'vendas'].includes(ev)) { ((this.cedo ||= {})[ev] ||= []).push(d); return; } for (const f of this.fns[ev] || []) f(d); }
  tem(id) { return this.perfil.skins.includes(id); }
  temArma(id) { return this.ex.armas.includes(id); }
  prontos() { return prontos(this.ex); }
  temCao(id) { return !!this.ex.caes?.includes(id); }
  get pets() { return bitsCaes(this.ex.vao); } // os que vão junto, em bits
}

// ---------------------------------------------------------------- só este aparelho
export class ContaLocal extends Conta {
  constructor(reserva) {
    super();
    this.tipo = 'local';
    this.online = false;
    const salvo = ler('resenha.perfil') || reserva;
    this.perfil = { ...perfilNovo(), ...salvo };
    if (!salvo) {
      // quem já jogava antes não perde as vitórias: cada uma vira R.P.
      const st = ler('resenha.stats') || {}, cfg = ler('resenha.cfg') || {}, rp = (st.wins || 0) * 100;
      Object.assign(this.perfil, { nick: limpaNick(cfg.nick), rp, total: rp, partidas: st.matches || 0, vitorias: st.wins || 0, abates: st.kills || 0, melhor: st.best || 0 });
    }
    const p = this.perfil;
    p.skins = [...new Set([INICIAL, ...(p.skins || [])])].filter((s) => s in PRECOS);
    if (!p.skins.includes(p.skin)) p.skin = INICIAL;
    this.ex = { ...extrasNovos(), ...ler('resenha.extras') };
    if (arrumaCaes(this.ex, !!salvo && p.partidas > 0)) gravar('resenha.extras', this.ex);
    this.emDia();
  }
  // missões, passe e skins de arma ficam neste aparelho
  emDia() { if (emDia(this.ex, 'aqui' + (this.perfil.partidas % 7 ? '' : 'x'))) gravar('resenha.extras', this.ex); this.ex.fim = fimDa(this.ex.passe.t); }
  salvaEx() { gravar('resenha.extras', this.ex); this.salva(); }
  async arma({ a, id, tipo }) {
    const p = this.perfil, s = SKINS_ARMA[id];
    if (a === 'tira') { usaArma(this.ex, tipo, null); this.salvaEx(); return {}; }
    if (!s) return {};
    if (!this.temArma(id)) {
      if ((s.t || 0) > temporadaDe()) return { erro: 'Chega na virada do ano!' };
      if (!s.preco) return { erro: 'Essa skin vem no Passe da Resenha' };
      if (p.rp < s.preco) return { erro: `Faltam ${s.preco - p.rp} R.P.` };
      p.rp -= s.preco; daArma(this.ex, id);
    }
    usaArma(this.ex, s.arma, id);
    this.salvaEx();
    return {};
  }
  async ilha(m, o) {
    const r = compraIlha(this.ex, m, o, this.perfil.rp);
    if (r.erro) return r;
    this.perfil.rp -= r.gasta;
    this.salvaEx();
    return {};
  }
  async bauRoxo(k, m) {
    const r = abreBau(this.ex, m, k, new Date().toDateString());
    this.perfil.rp += r.rp; this.perfil.total += r.rp;
    this.salvaEx();
    return r;
  }
  // X1 valendo R.P. sem servidor: cada aparelho mexe na própria conta
  poeX1(v) { this.perfil.rp = Math.max(0, this.perfil.rp - v); this.salva(); }
  fimX1(v, r) { this.perfil.rp += r.win ? v * 2 : r.empate ? v : 0; this.salva(); }
  async cao({ a, id }) {
    const r = mexeCaes(this.ex, a, id, this.perfil.rp);
    if (r.erro) return r;
    this.perfil.rp -= r.gasta;
    this.salvaEx();
    return {};
  }
  async feitos(f, modo) {
    this.emDia();
    const resumo = somaFeitos(this.ex, limpaFeitos(f), modo);
    this.perfil.rp += resumo.rp; this.perfil.total += resumo.rp;
    this.salvaEx();
    return { resumo };
  }
  async passe({ a }) {
    if (a !== 'pega') return { erro: 'O passe pago só existe no site do jogo' };
    if (!this.prontos().length) return { erro: 'Nada para pegar ainda: jogue e suba de nível' };
    const premios = pegaPasse(this.ex);
    this.perfil.rp += premios.rp;
    this.salvaEx();
    return { premios };
  }
  salva() { gravar('resenha.perfil', this.perfil); this.emit('muda'); }
  async salvaNick(n) { this.perfil.nick = limpaNick(n); this.salva(); return {}; }
  async usa(id) { if (this.tem(id)) { this.perfil.skin = id; this.salva(); } return {}; }
  async compra(id) {
    if (DA_FESTA.includes(id) && !abriu()) return { erro: 'Chega na virada do ano!' };
    const p = this.perfil, preco = PRECOS[id];
    if (preco == null || this.tem(id)) return {};
    if (p.rp < preco) return { erro: `Faltam ${preco - p.rp} R.P.` };
    p.rp -= preco; p.skins.push(id); p.skin = id;
    this.salva();
    return {};
  }
  // fim de partida: R.P. só para quem vence; ranqueada mexe nos pontos sempre
  async premia({ win, place, total, kills, modo, empate }) {
    const p = this.perfil, antes = p.pr, rp = premioRP({ win, kills, modo, empate }), dpr = modo === 'ranqueada' ? pontosRanque({ place, teams: total, kills, pr: p.pr }) : 0;
    p.rp += rp; p.total += rp; p.pr += dpr;
    p.partidas++; if (win) p.vitorias++; p.abates += kills; if (modo !== 'x4') p.melhor = p.melhor ? Math.min(p.melhor, place) : place;
    this.salva();
    return { rp, dpr, antes, pr: p.pr };
  }
  async top() { const p = this.perfil; return [{ n: p.nick || 'Você', s: p.skin, total: p.total, pr: p.pr, v: p.vitorias, eu: true }]; }
  eu(pets) { const p = this.perfil; return { n: (this.cla ? `[${this.cla.sigla}] ` : '') + (p.nick || 'Você'), s: p.skin, p: pets ?? this.pets, a: armasEmUso(this.ex.uso) }; }
  // partida contra bots neste aparelho
  solo({ modo, tam = modo === 'x4' ? 4 : 1, pets, bots = VAGAS - 1, diff, skin }) {
    const seed = semente(), eu = this.eu(pets);
    if (skin) eu.s = skin;
    return { seed, modo, tam, eu: 0, diff: diff || difDe(modo, this.perfil.pr), elenco: montaElenco([[eu]], { modo, ...(modo === 'x4' ? {} : { total: bots + 1 }), tam, seed }), link: null };
  }
  // X1 contra um bot
  soloX1(o, diff) { const seed = semente(); return { seed, modo: 'x1', tam: 1, x1: { ...pedidoX1(o), v: 0 }, eu: 0, diff: diff || 'medio', elenco: montaElenco([[this.eu(0)]], { modo: 'x1', tam: 1, seed }), link: null }; }
  desafia() {}
  async procura(o) { return this.solo(o); }
  cancela() {}
}

// ---------------------------------------------------------------- dentro do Claude, com a sala ao vivo
export class ContaSala extends ContaLocal {
  constructor(sala) {
    super();
    this.tipo = 'sala';
    this.sala = sala;
    this.online = true;
    this.lista = [];
    this.jaVi = new Set();
    this.anuncia();
    sala.onPeers(({ peers }) => { this.lista = peers; this.olha(); });
    this.on('muda', () => this.anuncia());
  }
  anuncia() {
    const p = this.perfil;
    this.sala.presence({ n: p.nick || 'Convidado', s: p.skin, r: p.total, pr: p.pr, v: p.vitorias, q: this.q || 0, m: this.m || 0, g: this.g || 0, p: this.pets, w: armasEmUso(this.ex.uso), d: this.d || 0, j: this.jogo ? 1 : 0 }).catch(() => {});
  }
  livre() { if (this.jogo) { this.jogo = false; this.anuncia(); this.olha(); } }
  // por onde a partida conversa: uma sala só dela, se o Claude deixar, ou a sala principal com o código da partida
  async canal(id, propria) {
    const s = propria ? await this.sala.join(id) : this.sala;
    if (propria) return { presence: (o) => s.presence(o).catch(() => {}), onPeers: (f) => s.onPeers(({ peers }) => f(peers.map((p) => ({ sameTab: p.sameTab, d: p.presence })))), leave: () => { Promise.resolve(s.leave()).catch(() => {}); } };
    return { presence: (o) => s.presence({ x: { k: id, ...o } }).catch(() => {}), onPeers: (f) => s.onPeers(({ peers }) => f(peers.map((p) => ({ sameTab: p.sameTab, d: p.presence?.x?.k === id ? p.presence.x : null })))), leave: () => { s.presence({ x: null }).catch(() => {}); } };
  }
  meuId() { return this.lista.find((p) => p.sameTab)?.peer; }
  outros() { return this.lista.filter((p) => !p.sameTab && p.presence?.n); }

  olha() {
    if (this.jogo) return; // no meio da partida o lobby não precisa de nada
    const eu = this.meuId();
    const am = this.outros().map((p) => ({ id: p.peer, n: limpaNick(p.presence.n) || 'Convidado', s: PRECOS[p.presence.s] != null ? p.presence.s : INICIAL, on: true, jogando: !!(p.presence.j || p.presence.m), r: p.presence.r | 0, pr: p.presence.pr | 0, v: p.presence.v | 0 }));
    const chave = JSON.stringify(am) + JSON.stringify(this.grupo);
    this.amigos = am;
    // convite de time: quem chama aponta para mim; quem aceita passa a usar o mesmo código
    for (const p of this.outros()) {
      const g = p.presence.g;
      if (g && g.p === eu && g.c !== this.g?.c && !this.jaVi.has('c' + p.peer + g.k)) { this.jaVi.add('c' + p.peer + g.k); this.emit('convite', { id: p.peer, n: limpaNick(p.presence.n) || 'Convidado', c: g.c }); }
    }
    const meus = this.g ? this.outros().filter((p) => p.presence.g?.c === this.g.c).sort((a, b) => (a.peer < b.peer ? -1 : 1)).slice(0, 3) : [];
    if (meus.length) {
      // quem chamou é o líder; se ele sair, vira o próximo da lista
      const todos = [{ id: eu, l: this.g.l }, ...meus.map((p) => ({ id: p.peer, l: p.presence.g.l }))].sort((a, b) => (a.id < b.id ? -1 : 1));
      const lider = (todos.find((x) => x.l) || todos[0]).id;
      const novo = { lider, sou: lider === eu, membros: [this.ficha(eu), ...meus.map((o) => ({ id: o.peer, n: limpaNick(o.presence.n) || 'Convidado', s: o.presence.s }))] };
      if (JSON.stringify(novo) !== JSON.stringify(this.grupo)) { this.grupo = novo; this.emit('muda'); }
    } else if (this.grupo) { this.grupo = null; this.g = null; this.anuncia(); this.emit('muda'); }
    if (this.chave !== chave) { this.chave = chave; this.emit('amigos'); }
    // X1: quem desafia aponta para mim; a resposta volta com o mesmo código
    for (const p of this.outros()) {
      const d = p.presence.d, n = limpaNick(p.presence.n) || 'Convidado';
      if (!d || d.p !== eu) continue;
      if (d.k && this.d?.k && this.d.p === p.peer && valorX1(d.v) === valorX1(this.d.v)) { if (p.peer > eu) return this.montaX1(p); continue; } // os dois se chamaram
      if (d.k && !this.jaVi.has('d' + d.k)) { this.jaVi.add('d' + d.k); this.emit('x1', { id: p.peer, n, k: d.k, ...pedidoX1({ arena: d.a, hab: d.h, v: d.v }) }); }
      if (this.d?.k && d.sim === this.d.k) return this.montaX1(p);
      if (this.d?.k && d.nao === this.d.k) { this.d = null; this.anuncia(); this.emit('x1nao', `${n} não quis o X1 agora`); }
    }
    // alguém montou uma partida comigo dentro
    for (const p of this.outros()) {
      const m = p.presence.m;
      if (!m || !Array.isArray(m.r) || this.jaVi.has(m.i)) continue;
      const i = m.r.findIndex((x) => x[0] === eu);
      if (i >= 0 && (this.q || this.grupo || this.d)) { this.jaVi.add(m.i); this.entra(m, i); }
    }
  }
  ficha(id) { return { id, n: this.perfil.nick || 'Você', s: this.perfil.skin, eu: true }; }
  convida(id) { this.g = { c: this.g?.c || semente(), k: semente(), l: this.g ? this.g.l : 1, p: id }; this.anuncia(); }
  aceitaConvite(c) { this.g = { c: c.c, k: semente(), l: 0, p: 0 }; this.anuncia(); this.olha(); }
  sairGrupo() { this.g = null; this.grupo = null; this.anuncia(); this.emit('muda'); }

  desafia(id, o) { const x = pedidoX1(o); this.d = { p: id, k: semente(), a: x.arena, h: x.hab, v: x.v }; this.anuncia(); this.olha(); }
  desisteX1() { this.d = null; this.anuncia(); }
  aceitaX1(c) { this.d = { p: c.id, sim: c.k }; this.anuncia(); this.olha(); }
  recusaX1(c) { this.d = { p: c.id, nao: c.k }; this.anuncia(); }
  montaX1(o) {
    if (this.montando) return;
    const eu = this.meuId(), seed = semente(), g = [{ peer: eu, pr: this.presenca() }, { peer: o.peer, pr: o.presence }].map((y) => [this.vaga(y)]), elenco = montaElenco(g, { tam: 1, modo: 'x1', seed });
    const m = { i: 'm' + seed.toString(36), s: seed, m: 'x1', d: 1, f: 'medio', x: { arena: this.d.a, hab: this.d.h, v: this.d.v }, r: elenco.map((e, i) => [e.id, e.n, e.s, 0, i, e.a || []]) };
    this.jaVi.add(m.i); this.montando = true;
    this.canal(m.i, true).then((c) => [c, 1], async () => [await this.canal(m.i, false), 0]).then(([c, z]) => { this.montando = false; m.z = z; this.entra(m, m.r.findIndex((x) => x[0] === eu), c); });
  }
  vaga(y) { return { n: limpaNick(y.pr.n) || 'Convidado', s: PRECOS[y.pr.s] != null ? y.pr.s : INICIAL, p: 0, a: (Array.isArray(y.pr.w) ? y.pr.w : []).filter((k) => Object.hasOwn(SKINS_ARMA, k)).slice(0, 5), id: y.peer }; }

  procura({ modo, tam = 1 }) {
    this.q = { m: modo, d: tam, t: Date.now(), g: this.grupo && tam > 1 ? this.g.c : 0 };
    this.anuncia();
    return new Promise((ok) => { this.achou = ok; this.relogio = setInterval(() => this.fila(modo, tam), 400); this.fila(modo, tam); });
  }
  fila(modo, tam) {
    if (!this.q || this.montando) return;
    const eu = this.meuId(), espera = 9;
    const todos = [{ peer: eu, t: this.q.t, g: this.q.g, pr: this.presenca() }, ...this.outros().filter((p) => p.presence.q && p.presence.q.m === modo && p.presence.q.d === tam).map((p) => ({ peer: p.peer, t: p.presence.q.t, g: p.presence.q.g, pr: p.presence }))]
      .sort((a, b) => a.t - b.t || (a.peer < b.peer ? -1 : 1)).slice(0, VAGAS);
    const resta = Math.max(0, espera - (Date.now() - todos[0].t) / 1000);
    this.emit('fila', { n: todos.length, s: Math.ceil(resta) });
    if (todos[0].peer !== eu || resta > 0) return;
    // sou o primeiro da fila: monto a partida para todos
    const grupos = [], posto = new Set();
    for (const x of todos) {
      if (posto.has(x.peer)) continue;
      // o líder entra na fila pelo time inteiro
      const g = [x];
      if (x.g) for (const o of [{ peer: eu, pr: this.presenca(), c: this.g?.c }, ...this.outros().map((p) => ({ peer: p.peer, pr: p.presence, c: p.presence.g?.c }))]) if (o.c === x.g && o.peer !== x.peer && !posto.has(o.peer) && g.length < tam) g.push(o);
      g.forEach((y) => posto.add(y.peer));
      if (!cabem([...grupos, g], tam, modo)) continue; // ilha cheia: vai na próxima
      grupos.push(g.map((y) => ({ n: limpaNick(y.pr.n) || 'Convidado', s: PRECOS[y.pr.s] != null ? y.pr.s : INICIAL, p: y.pr.p | 0, a: (Array.isArray(y.pr.w) ? y.pr.w : []).filter((k) => Object.hasOwn(SKINS_ARMA, k)).slice(0, 5), id: y.peer })));
    }
    const seed = semente(), elenco = montaElenco(grupos, { tam, modo, seed });
    const m = { i: 'm' + seed.toString(36), s: seed, m: modo, d: tam, f: difDe(modo, this.perfil.pr), r: elenco.filter((e) => e.h).map((e) => [e.id, e.n, e.s, e.p | 0, elenco.indexOf(e), e.a || []]) };
    this.jaVi.add(m.i);
    if (m.r.length < 2) return this.entra(m, 0);
    // testa se dá para abrir uma sala só da partida; os outros seguem a mesma escolha
    this.montando = true;
    this.canal(m.i, true).then((c) => [c, 1], async () => [await this.canal(m.i, false), 0]).then(([c, z]) => { this.montando = false; if (!this.q) return c.leave(); m.z = z; this.entra(m, m.r.findIndex((x) => x[0] === eu), c); });
  }
  presenca() { const p = this.perfil; return { n: p.nick || 'Convidado', s: p.skin, p: this.pets, w: armasEmUso(this.ex.uso) }; }
  async entra(m, i, canal) {
    clearInterval(this.relogio);
    this.q = null; this.d = null; this.m = m; this.jogo = true;
    this.anuncia();
    setTimeout(() => { this.m = null; this.anuncia(); }, 12000);
    // refaz o mesmo elenco que o primeiro da fila montou
    const vaga = new Map(m.r.map((x) => [x[4], x])), tam = timeOk(m.d), seed = m.s, eu = m.r[i][4];
    const grupos = [];
    for (const x of m.r) { const t = (x[4] / tam) | 0; (grupos[t] ||= []).push({ n: x[1], s: x[2], p: x[3], a: x[5] || [] }); }
    const elenco = montaElenco(grupos.filter(Boolean), { tam, modo: m.m, seed });
    let link = null;
    if (vaga.size > 1) { try { link = new SalaLink(canal || await this.canal(m.i, !!m.z), eu, elenco, temIlha(m.m) ? ILHA.seg : 0); } catch { link = null; } }
    const cfg = { seed, modo: m.m, tam, eu, diff: m.f, elenco, link, ...(m.x ? { x1: pedidoX1(m.x) } : {}) };
    if (this.achou) { const f = this.achou; this.achou = null; f(cfg); } else this.emit('partida', cfg);
  }
  cancela() { clearInterval(this.relogio); this.q = null; this.anuncia(); const f = this.achou; this.achou = null; f?.(null); }
  async top() {
    const eu = (await super.top())[0];
    return [eu, ...this.amigos.map((a) => ({ n: a.n, s: a.s, total: a.r, pr: a.pr, v: a.v }))].sort((a, b) => b.total - a.total);
  }
}

// ---------------------------------------------------------------- site publicado, com servidor
export class ContaServidor extends Conta {
  constructor(d) {
    super();
    this.tipo = 'servidor';
    this.online = true;
    this.recebe(d);
    this.liga();
  }
  recebe(d) {
    if (!d || d.erro) return d || {};
    if (d.perfil) { this.perfil = d.perfil; this.id = d.id; this.convidado = d.convidado; this.ligados = d.ligados || []; this.adm = !!d.adm; this.vendas = d.vendas | 0; this.ex = d.ex; this.cla = d.cla; }
    if (d.logins) this.logins = d.logins;
    this.emit('muda');
    return d;
  }
  async api(rota, corpo) {
    try {
      const r = await fetch('/api/' + rota, corpo ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) } : {});
      return this.recebe(await r.json());
    } catch { return { erro: 'Sem conexão com o servidor' }; }
  }
  salvaNick(nick) { return this.api('nick', { nick }); }
  arma(o) { return this.api('arma', o); }
  cao(o) { return this.api('cao', o); }
  ilha(m, o) { return this.api('ilha', { m, ...o }); }
  bauRoxo(k) { return this.partida ? this.api('bau', { m: this.partida, k }) : Promise.resolve({ rp: 0, erro: 'O baú roxo só dá R.P. na partida online' }); }
  feitos(f) { return this.partida ? this.api('feitos', { m: this.partida, f }) : Promise.resolve({}); }
  passe(o) { return this.api('passe', o); }
  pedeCla(o) { return this.api('cla', o); }
  usa(skin) { this.perfil.skin = skin; this.emit('muda'); return this.api('usar', { skin }); }
  compra(skin) { return this.api('comprar', { skin }); }
  async cria(nick, senha) { const r = await this.api('conta', { nick, senha }); if (!r.erro) this.religa(); return r; }
  async entraConta(nick, senha) { const r = await this.api('entrar', { nick, senha }); if (!r.erro) this.religa(); return r; }
  async apaga() { const r = await this.api('apagar', {}); this.religa(); return r; }
  async sai() { const r = await this.api('sair', {}); this.religa(); return r; }
  async top(ordem) { const r = await this.api('top?ordem=' + (ordem || 'rp')); return r.lista || []; }

  // ---------- lobby ao vivo: amigos, time e fila ----------
  religa() { const w = this.ws; this.ws = null; w?.close(); this.liga(); }
  liga() {
    const ws = this.ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/ws/lobby');
    ws.onopen = () => { this.tent = 0; };
    ws.onmessage = (e) => this.chega(JSON.parse(e.data));
    ws.onclose = () => {
      if (this.ws !== ws) return;
      if (this.achou) { const f = this.achou; this.achou = null; this.emit('erro', 'A conexão caiu. Tente de novo.'); f(null); }
      setTimeout(() => { if (this.ws === ws) this.liga(); }, Math.min(15000, 800 * 2 ** (this.tent = (this.tent || 0) + 1)));
    };
  }
  manda(o) { if (this.ws?.readyState === 1) { this.ws.send(JSON.stringify(o)); return true; } this.emit('erro', 'Sem conexão com o servidor. Tentando de novo…'); return false; }
  chega(m) {
    if (m.t === 'amigos') { this.amigos = m.amigos; this.pedidos = m.pedidos; this.emit('amigos'); }
    else if (m.t === 'grupo') { this.grupo = m.membros ? { sou: m.lider === this.id, membros: m.membros.map((x) => ({ ...x, eu: x.id === this.id })) } : null; this.emit('muda'); }
    else if (m.t === 'convite') this.emit('convite', m.de);
    else if (m.t === 'x1') this.emit('x1', { ...m.de, ...pedidoX1(m) });
    else if (m.t === 'x1nao') this.emit('x1nao', m.x);
    else if (m.t === 'fila') this.emit('fila', m);
    else if (m.t === 'perfil') this.recebe(m.d);
    else if (m.t === 'aviso') this.emit('erro', m.x);
    else if (m.t === 'saiu') { const f = this.achou; this.achou = null; f?.(null); this.emit('fila', null); }
    else if (m.t === 'partida') this.entra(m);
    else if (m.t === 'dar' || m.t === 'abuse' || m.t === 'admin' || m.t === 'tira' || m.t === 'vendas') this.emit(m.t, m);
  }
  viraAdm(chave) { return this.api('adm', { chave }); }
  pedeAdm(o) { return this.manda({ t: 'adm', ...o }); }
  pedeAmigo(nick) { this.manda({ t: 'amigo', nick }); }
  aceita(id) { this.manda({ t: 'aceita', id }); }
  remove(id) { this.manda({ t: 'remove', id }); }
  convida(id) { this.manda({ t: 'convida', id }); }
  aceitaConvite(c) { this.manda({ t: 'junta', id: c.id }); }
  sairGrupo() { this.manda({ t: 'larga' }); }
  desafia(id, o) { this.manda({ t: 'x1', id, ...pedidoX1(o) }); }
  desisteX1(id) { this.manda({ t: 'x1sai', id }); }
  aceitaX1(c) { this.manda({ t: 'x1sim', id: c.id, v: c.v }); }
  recusaX1(c) { this.manda({ t: 'x1nao', id: c.id }); }
  procura({ modo, tam }) {
    if (!this.manda({ t: 'fila', modo, tam })) return Promise.resolve(null);
    return new Promise((ok) => { this.achou = ok; });
  }
  cancela() { this.manda({ t: 'sai' }); const f = this.achou; this.achou = null; f?.(null); }
  async entra(m) {
    this.partida = m.id;
    const link = new ServidorLink(location.origin.replace(/^http/, 'ws') + `/ws/partida/${m.id}?b=${m.b}`, m.eu, m.elenco.length);
    const ok = await Promise.race([link.pronto, new Promise((r) => setTimeout(r, 9000, false))]), f = this.achou;
    this.achou = null;
    if (!ok) { link.close(); this.emit('erro', 'Não deu para entrar na partida. Tente de novo.'); f?.(null); return; }
    const cfg = { seed: m.seed, modo: m.modo, tam: timeOk(m.tam), eu: m.eu, diff: m.diff, elenco: m.elenco, link, ...(m.x1 ? { x1: pedidoX1(m.x1) } : {}) };
    if (f) f(cfg); else this.emit('partida', cfg);
  }
  // quem dá o prêmio é o servidor
  premia(_, link) {
    if (!link || link.perdido) return Promise.resolve({ rp: 0, dpr: 0, antes: this.perfil.pr, pr: this.perfil.pr, nao: true });
    if (link.resultado) return Promise.resolve(link.resultado);
    return new Promise((ok) => { link.onResultado = ok; setTimeout(ok, 6000, { rp: 0, dpr: 0, antes: this.perfil.pr, pr: this.perfil.pr, nao: true }); });
  }
  solo(o) { return ContaLocal.prototype.solo.call(this, o); }
  soloX1(o, d) { return ContaLocal.prototype.soloX1.call(this, o, d); }
  eu(pets) { return ContaLocal.prototype.eu.call(this, pets); }
}

// descobre onde o jogo está rodando
export async function abreConta(salvo) {
  const claude = window.claude;
  if (claude?.use) {
    const c = new ContaLocal(salvo);
    // a sala pode demorar a responder: o jogo abre na hora e vira online quando ela chegar
    c.chegando = Promise.resolve().then(() => claude.use('room')).then((sala) => (sala ? new ContaSala(sala) : null)).catch(() => null);
    return c;
  }
  if (/^https?:$/.test(location.protocol)) {
    try {
      const r = await Promise.race([fetch('/api/eu'), new Promise((_, no) => setTimeout(no, 5000))]);
      if (r.ok && /json/.test(r.headers.get('content-type') || '')) { const d = await r.json(); if (d.perfil) return new ContaServidor(d); }
    } catch { /* sem servidor: joga neste aparelho */ }
  }
  return new ContaLocal(salvo);
}
