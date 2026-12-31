// Contas, amigos, dupla, fila e prêmios. Uma única "mesa" para o site inteiro, com banco próprio.
import { DurableObject } from 'cloudflare:workers';
import { Extras } from './extras.js';
import { Fitas } from './fitas.js';
import { abriu, adianta } from '../public/src/temporada.js';
import { DA_FESTA, PRE, pedidoX1, valorX1, PRECOS, INICIAL, VAGAS, TODOS, EVENTOS, TIMES, VAGAS_X4, timeOk, mimoOk, cabem, limpaNick, montaElenco, nivelDe, premioRP, pontosRanque, DIFICULDADE_RANQUE } from '../public/src/regras.js';

const DIA = 86400e3, ANO = 365 * DIA;
const json = (o, h = {}) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...h } });
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sorte = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const chaveDe = (n) => n.normalize('NFKC').toLowerCase();
const biscoito = (req, nome) => (req.headers.get('cookie') || '').split(/;\s*/).find((c) => c.startsWith(nome + '='))?.slice(nome.length + 1);

const LOGINS = {
  google: { id: 'GOOGLE_ID', chave: 'GOOGLE_CHAVE', vai: 'https://accounts.google.com/o/oauth2/v2/auth', troca: 'https://oauth2.googleapis.com/token', quem: 'https://openidconnect.googleapis.com/v1/userinfo', escopo: 'openid profile', sub: (u) => u.sub, nome: (u) => u.given_name || u.name },
  epic: { id: 'EPIC_ID', chave: 'EPIC_CHAVE', vai: 'https://www.epicgames.com/id/authorize', troca: 'https://api.epicgames.dev/epic/oauth/v2/token', quem: 'https://api.epicgames.dev/epic/oauth/v2/userInfo', escopo: 'basic_profile', basica: true, sub: (u) => u.sub, nome: (u) => u.preferred_username },
  discord: { id: 'DISCORD_ID', chave: 'DISCORD_CHAVE', vai: 'https://discord.com/oauth2/authorize', troca: 'https://discord.com/api/oauth2/token', quem: 'https://discord.com/api/users/@me', escopo: 'identify', sub: (u) => u.id, nome: (u) => u.global_name || u.username },
};

export class Hub extends Fitas(Extras(DurableObject)) {
  constructor(ctx, env) {
    super(ctx, env); adianta(env.SALTO);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS jogadores (id TEXT PRIMARY KEY, nick TEXT NOT NULL, chave TEXT NOT NULL UNIQUE, senha TEXT, rp INTEGER DEFAULT 0, total INTEGER DEFAULT 0, pr INTEGER DEFAULT 0,
        skins TEXT NOT NULL, skin TEXT NOT NULL, partidas INTEGER DEFAULT 0, vitorias INTEGER DEFAULT 0, abates INTEGER DEFAULT 0, melhor INTEGER DEFAULT 0, criado INTEGER, visto INTEGER);
      CREATE INDEX IF NOT EXISTS por_total ON jogadores (total DESC);
      CREATE INDEX IF NOT EXISTS por_pr ON jogadores (pr DESC);
      CREATE TABLE IF NOT EXISTS sessoes (hash TEXT PRIMARY KEY, jogador TEXT NOT NULL, vence INTEGER);
      CREATE TABLE IF NOT EXISTS logins (tipo TEXT, sub TEXT, jogador TEXT NOT NULL, PRIMARY KEY (tipo, sub));
      CREATE INDEX IF NOT EXISTS login_de ON logins (jogador);
      CREATE TABLE IF NOT EXISTS amigos (a TEXT, b TEXT, ok INTEGER, PRIMARY KEY (a, b));
      CREATE INDEX IF NOT EXISTS pedido_para ON amigos (b, ok);
      CREATE TABLE IF NOT EXISTS estados (estado TEXT PRIMARY KEY, dados TEXT, vence INTEGER);
      CREATE TABLE IF NOT EXISTS ajustes (k TEXT PRIMARY KEY, v TEXT);
      CREATE TABLE IF NOT EXISTS banidos (jogador TEXT PRIMARY KEY, ate INTEGER);
    `);
    this.criaExtras(); this.criaFitas();
    this.eventos = new Map(Object.entries(this.ajuste('eventos') || {}));
    this.dobro = this.ajuste('dobro') || 0;
    // o ADM vale enquanto a chave secreta do site for a mesma que ele usou para entrar
    ctx.blockConcurrencyWhile(async () => { this.marca = env.ADM_CHAVE ? await sha('adm:' + env.ADM_CHAVE) : null; });
    this.fila = new Map();
    this.tentativas = new Map();
    this.faxina = 0;
  }

  ajuste(k) { const r = this.um('SELECT v FROM ajustes WHERE k = ?', k); return r ? JSON.parse(r.v) : null; }
  guarda(k, v) { this.sql.exec('INSERT OR REPLACE INTO ajustes (k, v) VALUES (?, ?)', k, JSON.stringify(v)); }
  ehAdm(id) { const a = this.ajuste('adm'); return !!(this.marca && a && a.id === id && a.marca === this.marca); }
  banido(id) { const b = this.um('SELECT ate FROM banidos WHERE jogador = ?', id); return b && b.ate > Date.now() ? b.ate : 0; }
  um(q, ...p) { return this.sql.exec(q, ...p).toArray()[0] || null; }
  jogador(id) { return this.um('SELECT * FROM jogadores WHERE id = ?', id); }
  perfil(j) { return { nick: j.nick, rp: j.rp, total: j.total, pr: j.pr, skins: JSON.parse(j.skins), skin: j.skin, partidas: j.partidas, vitorias: j.vitorias, abates: j.abates, melhor: j.melhor }; }
  ficha(j) {
    const lig = this.sql.exec('SELECT tipo FROM logins WHERE jogador = ?', j.id).toArray().map((x) => x.tipo);
    return { id: j.id, convidado: !j.senha && !lig.length, ligados: j.senha ? ['senha', ...lig] : lig, perfil: this.perfil(j), ex: this.verEx(j.id), cla: this.claDe(j.id), ...(this.ehAdm(j.id) ? { adm: true, vendas: this.naFila() } : {}) };
  }
  // trava simples contra tentativa em massa
  folga(chave, max, janela = 600e3) {
    const t = Date.now(), l = (this.tentativas.get(chave) || []).filter((x) => t - x < janela);
    l.push(t); this.tentativas.set(chave, l);
    if (this.tentativas.size > 5000) this.tentativas.clear();
    return l.length <= max;
  }

  // ---------- sessão ----------
  async quem(req) {
    const s = biscoito(req, 'sid');
    if (!s || s.length !== 64) return null;
    const r = this.um('SELECT jogador, vence FROM sessoes WHERE hash = ?', await sha(s));
    if (!r || r.vence < Date.now()) return null;
    return this.jogador(r.jogador);
  }
  async abreSessao(req, id) {
    const s = sorte(32), antigo = biscoito(req, 'sid');
    if (antigo) this.sql.exec('DELETE FROM sessoes WHERE hash = ?', await sha(antigo));
    this.sql.exec('INSERT INTO sessoes (hash, jogador, vence) VALUES (?, ?, ?)', await sha(s), id, Date.now() + ANO);
    return { 'set-cookie': `sid=${s}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${new URL(req.url).protocol === 'https:' ? '; Secure' : ''}` };
  }
  novo(nick) {
    const id = sorte(8), agora = Date.now();
    let n = limpaNick(nick), i = 0;
    while (!n || this.um('SELECT 1 AS x FROM jogadores WHERE chave = ?', chaveDe(n))) { n = (limpaNick(nick).slice(0, 9) || 'Convidado') + ((Math.random() * (i++ > 20 ? 1e5 : 1e4)) | 0); }
    this.sql.exec('INSERT INTO jogadores (id, nick, chave, skins, skin, criado, visto) VALUES (?, ?, ?, ?, ?, ?, ?)', id, n, chaveDe(n), JSON.stringify([INICIAL]), INICIAL, agora, agora);
    return this.jogador(id);
  }
  async cripto(senha, sal) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(sal), iterations: 100000 }, k, 256));
  }
  logins() { return Object.entries(LOGINS).filter(([, l]) => this.env[l.id] && this.env[l.chave]).map(([k]) => k); }

  // ---------- pedidos comuns ----------
  async fetch(req) {
    const url = new URL(req.url), rota = url.pathname;
    try {
      if (rota === '/ws/lobby') return await this.entraLobby(req);
      if (rota.startsWith('/api/login/')) return await this.login(req, url, rota.slice(11));
      if (rota.startsWith('/api/volta/')) return await this.volta(req, url, rota.slice(11));
      if (rota === '/api/mp') return await this.mpAviso(req, url);
      if (rota === '/api/eu') return await this.eu(req);
      const j = await this.quem(req);
      if (!j) return json({ erro: 'Abra o jogo de novo para entrar' });
      if (rota === '/api/top') return json({ lista: url.searchParams.get('ordem') === 'cla' ? this.listaClas() : this.top(url.searchParams.get('ordem') === 'pr' ? 'pr' : 'total', j) });
      if (req.method !== 'POST') return json({ erro: 'Pedido desconhecido' });
      if (Number(req.headers.get('content-length') || 0) > 2000) return json({ erro: 'Pedido grande demais' });
      const c = await req.json().catch(() => ({})), ip = req.headers.get('cf-connecting-ip') || 'local';
      if (rota === '/api/nick') return json(this.nick(j, c.nick));
      if (rota === '/api/comprar') return json(this.compra(j, c.skin));
      if (rota === '/api/usar') return json(this.usa(j, c.skin));
      if (rota === '/api/arma') return json(this.arma(j, c));
      if (rota === '/api/cao') return json(this.cao(j, c));
      if (rota === '/api/ilha') return json(this.ilha(j, c));
      if (rota === '/api/bau') return json(this.bau(j, c));
      if (rota === '/api/feitos') return json(this.feitos(j, c));
      if (rota === '/api/passe') return json(await this.passe(j, c, url.origin));
      if (rota === '/api/cla') return this.folga('cla' + j.id, 60, 60e3) ? json(c.a === 'fita' ? await this.fitaCla(j, c) : this.cla(j, c)) : json({ erro: 'Calma: espere um pouquinho' });
      if (rota === '/api/conta') return await this.conta(req, j, c, ip);
      if (rota === '/api/entrar') return await this.entrar(req, j, c, ip);
      if (rota === '/api/sair') { const n = this.novo(''); return json(this.ficha(n), await this.abreSessao(req, n.id)); }
      if (rota === '/api/adm') return await this.viraAdm(j, c, ip);
      if (rota === '/api/apagar') {
        for (const w of this.ctx.getWebSockets(j.id)) { try { w.close(4000, 'conta apagada'); } catch { /* já fechou */ } }
        this.esquece(j.id);
        this.sql.exec('DELETE FROM clafita WHERE jogador = ?', j.id);
        await this.gaveta().apagaFitasDe(j.id).catch(() => {});
        this.sql.exec('DELETE FROM amigos WHERE a = ? OR b = ?', j.id, j.id);
        this.sql.exec('DELETE FROM logins WHERE jogador = ?', j.id);
        if (!this.banido(j.id)) this.sql.exec('DELETE FROM banidos WHERE jogador = ?', j.id);
        this.sql.exec('DELETE FROM sessoes WHERE jogador = ?', j.id);
        this.sql.exec('DELETE FROM jogadores WHERE id = ?', j.id);
        const n = this.novo('');
        return json(this.ficha(n), await this.abreSessao(req, n.id));
      }
      return json({ erro: 'Pedido desconhecido' });
    } catch (e) {
      console.error(rota, e?.stack || e);
      return json({ erro: 'O servidor tropeçou. Tente de novo.' });
    }
  }

  async eu(req) {
    let j = await this.quem(req), h = {};
    if (!j) { j = this.novo(''); h = await this.abreSessao(req, j.id); }
    this.sql.exec('UPDATE jogadores SET visto = ? WHERE id = ?', Date.now(), j.id);
    if (Date.now() - (this.velhas || 0) > 300e3) { this.velhas = Date.now(); this.devolveVelhas(); j = this.jogador(j.id); }
    if (Date.now() - this.faxina > DIA) {
      // convidado que nunca jogou e sumiu há um mês sai do banco
      this.faxina = Date.now();
      this.sql.exec('DELETE FROM jogadores WHERE senha IS NULL AND partidas = 0 AND visto < ? AND id NOT IN (SELECT jogador FROM logins)', Date.now() - 30 * DIA);
      this.sql.exec('DELETE FROM sessoes WHERE vence < ? OR jogador NOT IN (SELECT id FROM jogadores)', Date.now());
      this.sql.exec('DELETE FROM extras WHERE id NOT IN (SELECT id FROM jogadores)');
      this.sql.exec("DELETE FROM compras WHERE estado = 'espera' AND ((avisou = 0 AND criado < ?) OR criado < ?)", Date.now() - 2 * DIA, Date.now() - 30 * DIA);
      this.sql.exec('DELETE FROM estados WHERE vence < ?', Date.now());
    }
    return json({ ...this.ficha(j), logins: this.logins() }, h);
  }
  nick(j, nick) {
    const n = limpaNick(nick);
    if (n.length < 2) return { erro: 'Nick muito curto' };
    if (n === j.nick) return this.ficha(j);
    if (/(^|[^a-z])[a4]dm(in|inistrador)?([^a-z]|$)/i.test(n) && !this.ehAdm(j.id)) return { erro: 'Esse nick é só do dono do jogo' };
    const o = this.um('SELECT id FROM jogadores WHERE chave = ?', chaveDe(n));
    if (o && o.id !== j.id) return { erro: 'Esse nick já tem dono' };
    this.sql.exec('UPDATE jogadores SET nick = ?, chave = ? WHERE id = ?', n, chaveDe(n), j.id);
    this.mudou(j.id);
    return this.ficha(this.jogador(j.id));
  }
  compra(j, skin) {
    const preco = PRECOS[skin], tem = JSON.parse(j.skins);
    if (preco == null) return { erro: 'Personagem desconhecido' };
    if (DA_FESTA.includes(skin) && !tem.includes(skin) && !abriu()) return { erro: 'Chega na virada do ano!' };
    if (!tem.includes(skin)) {
      if (j.rp < preco) return { erro: `Faltam ${preco - j.rp} R.P.` };
      this.sql.exec('UPDATE jogadores SET rp = rp - ?, skins = ?, skin = ? WHERE id = ?', preco, JSON.stringify([...tem, skin]), skin, j.id);
    } else this.sql.exec('UPDATE jogadores SET skin = ? WHERE id = ?', skin, j.id);
    this.mudou(j.id);
    return this.ficha(this.jogador(j.id));
  }
  usa(j, skin) {
    if (!JSON.parse(j.skins).includes(skin)) return { erro: 'Você ainda não tem esse personagem' };
    this.sql.exec('UPDATE jogadores SET skin = ? WHERE id = ?', skin, j.id);
    this.mudou(j.id);
    return this.ficha(this.jogador(j.id));
  }
  async conta(req, j, c, ip) {
    const senha = String(c.senha || '');
    if (senha.length < 6 || senha.length > 64) return json({ erro: 'A senha precisa de 6 a 64 letras ou números' });
    if (!this.folga('cria' + ip, 12)) return json({ erro: 'Muitas tentativas. Espere uns minutos.' });
    if (j.senha) return json({ erro: 'Você já está em uma conta' });
    if (c.nick && limpaNick(c.nick) !== j.nick) { const r = this.nick(j, c.nick); if (r.erro) return json(r); }
    const sal = sorte(16);
    this.sql.exec('UPDATE jogadores SET senha = ? WHERE id = ?', sal + ':' + await this.cripto(senha, sal), j.id);
    return json(this.ficha(this.jogador(j.id)), await this.abreSessao(req, j.id));
  }
  async entrar(req, j, c, ip) {
    const n = chaveDe(limpaNick(c.nick)), senha = String(c.senha || '').slice(0, 64);
    if (!this.folga('entra' + ip, 20) || !this.folga('nick' + n, 8)) return json({ erro: 'Muitas tentativas. Espere uns minutos.' });
    const o = this.um('SELECT * FROM jogadores WHERE chave = ?', n), [sal, certo] = (o?.senha || sorte(16) + ':').split(':');
    const veio = await this.cripto(senha, sal);
    let dif = veio.length ^ certo.length; for (let i = 0; i < certo.length; i++) dif |= veio.charCodeAt(i) ^ certo.charCodeAt(i);
    if (dif) return json({ erro: 'Nick ou senha não conferem' });
    return json(this.ficha(o), await this.abreSessao(req, o.id));
  }
  // vira o dono do painel: precisa de conta (não pode ser convidado) e da chave secreta guardada na Cloudflare
  async viraAdm(j, c, ip) {
    if (!this.env.ADM_CHAVE) return json({ erro: 'A chave de ADM ainda não foi criada na Cloudflare' });
    if (this.env.ADM_CHAVE.length < 10) return json({ erro: 'A chave de ADM da Cloudflare é curta: use 10 ou mais letras e números' });
    if (this.ficha(j).convidado) return json({ erro: 'Crie sua conta com senha primeiro' });
    if (!this.folga('adm' + ip, 6, 3600e3) || !this.folga('adm', 40, 3600e3)) return json({ erro: 'Muitas tentativas. Espere uma hora.' });
    const veio = await sha('adm:' + String(c.chave || '').trim().slice(0, 200));
    let dif = 0; for (let i = 0; i < 64; i++) dif |= veio.charCodeAt(i) ^ this.marca.charCodeAt(i);
    if (dif) return json({ erro: 'Chave errada' });
    const antes = this.ajuste('adm')?.id;
    this.guarda('adm', { id: j.id, marca: this.marca });
    if (antes && antes !== j.id && this.jogador(antes)) this.manda(antes, { t: 'perfil', d: this.ficha(this.jogador(antes)) }); // só existe um ADM
    return json(this.ficha(j));
  }
  top(por, eu) {
    const t = Date.now(), k = (this.listas ||= {});
    if (!k[por] || t - k[por].t > 8000) k[por] = { t, l: this.sql.exec(`SELECT id, nick, skin, total, pr, vitorias FROM jogadores WHERE ${por} > 0 ORDER BY ${por} DESC LIMIT 100`).toArray() };
    const l = k[por].l.map((x, i) => ({ pos: i + 1, n: this.nomeCom({ id: x.id, nick: x.nick }), s: x.skin, total: x.total, pr: x.pr, v: x.vitorias, ...(x.id === eu.id ? { eu: true } : {}) }));
    if (!l.some((x) => x.eu)) l.push({ pos: eu[por] > 0 ? this.um(`SELECT COUNT(*) AS n FROM jogadores WHERE ${por} > ?`, eu[por]).n + 1 : '—', n: this.nomeCom(eu), s: eu.skin, total: eu.total, pr: eu.pr, v: eu.vitorias, eu: true });
    return l;
  }

  // ---------- Google, Epic Games e Discord ----------
  async login(req, url, tipo) {
    const l = LOGINS[tipo], id = l && this.env[l.id];
    if (!id) return json({ erro: 'Esse login ainda não foi ligado' });
    const j = await this.quem(req), estado = sorte(24);
    this.sql.exec('INSERT INTO estados (estado, dados, vence) VALUES (?, ?, ?)', estado, JSON.stringify({ tipo, j: j?.id || null }), Date.now() + 600e3);
    const vai = new URL(l.vai);
    for (const [k, v] of Object.entries({ client_id: id, redirect_uri: `${url.origin}/api/volta/${tipo}`, response_type: 'code', scope: l.escopo, state: estado })) vai.searchParams.set(k, v);
    return new Response(null, { status: 302, headers: { location: vai.href, 'set-cookie': `volta=${estado}; Path=/api/volta; HttpOnly; SameSite=Lax; Max-Age=600${url.protocol === 'https:' ? '; Secure' : ''}` } });
  }
  async volta(req, url, tipo) {
    const l = LOGINS[tipo], estado = url.searchParams.get('state') || '', casa = (h = {}) => new Response(null, { status: 302, headers: { location: '/', ...h } });
    const e = this.um('SELECT * FROM estados WHERE estado = ?', estado);
    this.sql.exec('DELETE FROM estados WHERE estado = ?', estado);
    if (!l || !e || e.vence < Date.now() || biscoito(req, 'volta') !== estado || JSON.parse(e.dados).tipo !== tipo || !url.searchParams.get('code')) return casa();
    const id = this.env[l.id], chave = this.env[l.chave];
    const corpo = new URLSearchParams({ grant_type: 'authorization_code', code: url.searchParams.get('code'), redirect_uri: `${url.origin}/api/volta/${tipo}` });
    if (!l.basica) { corpo.set('client_id', id); corpo.set('client_secret', chave); }
    const r = await fetch(l.troca, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json', ...(l.basica ? { authorization: 'Basic ' + btoa(`${id}:${chave}`) } : {}) }, body: corpo });
    const t = await r.json().catch(() => ({}));
    if (!t.access_token) { console.error('login', tipo, r.status, t.error || t.errorCode || ''); return casa(); }
    const u = await (await fetch(l.quem, { headers: { authorization: 'Bearer ' + t.access_token } })).json().catch(() => ({})), sub = String(l.sub(u) || '');
    if (!sub) return casa();
    // já tem conta com esse login: entra nela; senão, liga na conta em que a pessoa está
    let dono = this.um('SELECT jogador FROM logins WHERE tipo = ? AND sub = ?', tipo, sub)?.jogador;
    if (!dono) {
      const atual = JSON.parse(e.dados).j && this.jogador(JSON.parse(e.dados).j), j = atual || this.novo(l.nome(u));
      if (atual && /^Convidado\d*$/.test(atual.nick) && l.nome(u)) this.nick(atual, l.nome(u));
      dono = j.id;
      this.sql.exec('INSERT INTO logins (tipo, sub, jogador) VALUES (?, ?, ?)', tipo, sub, dono);
    }
    return casa(await this.abreSessao(req, dono));
  }

  // ---------- lobby ao vivo ----------
  async entraLobby(req) {
    if (req.headers.get('upgrade') !== 'websocket') return json({ erro: 'Só conexão ao vivo' });
    const j = await this.quem(req);
    if (!j) return new Response('sem sessão', { status: 401 });
    const ban = this.banido(j.id);
    for (const w of this.ctx.getWebSockets(j.id)) { try { w.close(4000, 'outra aba'); } catch { /* já fechou */ } }
    const { 0: cli, 1: ws } = new WebSocketPair();
    this.ctx.acceptWebSocket(ws, [j.id]);
    ws.serializeAttachment({ id: j.id, g: null, l: false, m: null, p: 3 });
    if (ban) this.manda(j.id, { t: 'aviso', x: this.textoBan(ban) });
    this.mandaAmigos(j.id);
    this.avisaAmigos(j.id);
    for (const e of this.ativos()) this.manda(j.id, { t: 'abuse', ...e, volta: 1 });
    return new Response(null, { status: 101, webSocket: cli });
  }
  sock(id) { return this.ctx.getWebSockets(id).find((w) => w.readyState === 1) || null; }
  att(id) { return this.sock(id)?.deserializeAttachment() || null; }
  poe(id, o) { const w = this.sock(id); if (w) w.serializeAttachment({ ...w.deserializeAttachment(), ...o }); }
  manda(id, o) { try { this.sock(id)?.send(JSON.stringify(o)); } catch { /* caiu agora */ } }

  amigosDe(id) {
    const rows = this.sql.exec('SELECT j.id, j.nick, j.skin, j.pr FROM amigos a JOIN jogadores j ON j.id = a.b WHERE a.a = ? AND a.ok = 1', id).toArray();
    return rows.map((x) => { const at = this.att(x.id); return { id: x.id, n: x.nick, s: x.skin, pr: x.pr, on: !!at, jogando: !!at?.m }; }).sort((a, b) => b.on - a.on || a.n.localeCompare(b.n));
  }
  mandaAmigos(id) {
    if (!this.sock(id)) return;
    const pedidos = this.sql.exec('SELECT j.id, j.nick, j.skin, j.pr FROM amigos a JOIN jogadores j ON j.id = a.a WHERE a.b = ? AND a.ok = 0', id).toArray().map((x) => ({ id: x.id, n: x.nick, s: x.skin, pr: x.pr, on: !!this.sock(x.id) }));
    this.manda(id, { t: 'amigos', amigos: this.amigosDe(id), pedidos });
  }
  avisaAmigos(id) { for (const { b } of this.sql.exec('SELECT b FROM amigos WHERE a = ? AND ok = 1', id).toArray()) this.mandaAmigos(b); }
  mudou(id) { this.avisaAmigos(id); const at = this.att(id); if (at?.g) this.mandaGrupo(at.g); }

  // time: todos guardam o mesmo código de grupo (até 4)
  grupo(g) { return this.ctx.getWebSockets().filter((w) => w.readyState === 1).map((w) => w.deserializeAttachment()).filter((a) => a?.g === g); }
  mandaGrupo(g) {
    const ms = this.grupo(g);
    if (ms.length < 2) { for (const a of ms) { this.poe(a.id, { g: null, l: false }); this.manda(a.id, { t: 'grupo' }); } return; }
    const membros = ms.map((a) => { const j = this.jogador(a.id); return { id: a.id, n: j.nick, s: j.skin }; }), lider = ms.find((a) => a.l)?.id || ms[0].id;
    for (const a of ms) this.manda(a.id, { t: 'grupo', lider, membros });
  }
  larga(id) { const g = this.att(id)?.g; if (!g) return; this.poe(id, { g: null, l: false }); this.manda(id, { t: 'grupo' }); this.mandaGrupo(g); }

  webSocketMessage(ws, msg) {
    const at = ws.deserializeAttachment(), id = at?.id;
    if (!id || typeof msg !== 'string' || msg.length > 600 || !this.folga('ws' + id, 120, 60e3)) return;
    let m; try { m = JSON.parse(msg); } catch { return; }
    const eu = this.jogador(id), aviso = (x) => this.manda(id, { t: 'aviso', x });
    if (!eu) return;
    const saoAmigos = (b) => !!this.um('SELECT 1 AS x FROM amigos WHERE a = ? AND b = ? AND ok = 1', id, b);
    if (m.t === 'amigo') {
      const o = this.um('SELECT id, nick FROM jogadores WHERE chave = ?', chaveDe(limpaNick(m.nick)));
      if (!o) return aviso('Ninguém com esse nick');
      if (o.id === id) return aviso('Esse é você');
      if (saoAmigos(o.id)) return aviso('Vocês já são amigos');
      if (this.um('SELECT 1 AS x FROM amigos WHERE a = ? AND b = ? AND ok = 0', o.id, id)) return this.aceita(id, o.id);
      if (this.um('SELECT COUNT(*) AS n FROM amigos WHERE a = ?', id).n >= 200) return aviso('Lista de amigos cheia');
      this.sql.exec('INSERT OR IGNORE INTO amigos (a, b, ok) VALUES (?, ?, 0)', id, o.id);
      this.mandaAmigos(o.id);
      return aviso(`Pedido enviado para ${o.nick}`);
    }
    if (m.t === 'aceita') return this.aceita(id, String(m.id));
    if (m.t === 'remove') { const b = String(m.id); this.sql.exec('DELETE FROM amigos WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)', id, b, b, id); this.mandaAmigos(id); this.mandaAmigos(b); return; }
    if (m.t === 'convida') {
      const b = String(m.id), o = this.att(b);
      if (!saoAmigos(b)) return aviso('Adicione como amigo primeiro');
      if (!o) return aviso('Seu amigo saiu do jogo');
      if (o.m) return aviso('Seu amigo está numa partida');
      (this.convites ||= new Map()).set(id + b, Date.now());
      return this.manda(b, { t: 'convite', de: { id, n: eu.nick } });
    }
    if (m.t === 'junta') {
      const a = String(m.id), o = this.att(a), quando = this.convites?.get(a + id);
      if (!o || !quando || Date.now() - quando > 120e3) return aviso('Esse convite venceu');
      this.convites.delete(a + id);
      this.saiFila(a); this.saiFila(id);
      let g = o.g;
      if (g && this.att(id)?.g === g) return;
      if (g && this.grupo(g).length >= 4) return aviso('Esse time já está cheio');
      this.larga(id);
      if (!g) { g = sorte(6); this.poe(a, { g, l: true }); }
      this.poe(id, { g, l: false });
      return this.mandaGrupo(g);
    }
    // X1 amistoso: um chama, o outro aceita (ou chama de volta) e a partida abre na hora
    if (m.t === 'x1') {
      const b = String(m.id), o = this.att(b), ban = this.banido(id), nao = (x) => this.manda(id, { t: 'x1nao', x });
      if (ban) return nao(this.textoBan(ban));
      if (!saoAmigos(b)) return nao('Adicione como amigo primeiro');
      if (!o) return nao('Seu amigo saiu do jogo');
      if (o.m) return nao('Seu amigo está numa partida');
      const la = (this.desafios ||= new Map()).get(b + id), pd = pedidoX1(m);
      if (pd.v > eu.rp) return nao(`Você só tem ${eu.rp} R.P.`);
      if (pd.v > (this.jogador(b)?.rp || 0)) return nao('Seu amigo não tem R.P. para esse valor');
      if (la && Date.now() - la.q < 90e3 && la.v === pd.v) return this.abreX1(b, id, la);
      if (la) this.desafios.delete(b + id); // valor diferente: vira contraproposta
      this.desafios.set(id + b, { ...pd, q: Date.now() });
      if (this.desafios.size > 2000) this.desafios.clear();
      return this.manda(b, { t: 'x1', de: { id, n: this.nomeCom(eu) }, ...pd });
    }
    if (m.t === 'x1sai') return this.desafios?.delete(id + String(m.id));
    if (m.t === 'x1nao') { const a = String(m.id); if (this.desafios?.delete(a + id)) this.manda(a, { t: 'x1nao', x: `${eu.nick} não quis o X1 agora` }); return; }
    if (m.t === 'x1sim') {
      const a = String(m.id), d = this.desafios?.get(a + id), o = this.att(a);
      if (!d || Date.now() - d.q > 90e3) return aviso('Esse desafio venceu');
      if (!o) return aviso('Seu amigo saiu do jogo');
      if (o.m) return aviso('Seu amigo já entrou em outra partida');
      if (valorX1(m.v) !== d.v) return aviso('O valor do X1 mudou: peça para chamar de novo');
      if (d.v > eu.rp) { this.desafios.delete(a + id); this.manda(a, { t: 'x1nao', x: `${eu.nick} não tem R.P. para esse valor` }); return aviso(`Você só tem ${eu.rp} R.P.`); }
      if (this.banido(id)) return aviso(this.textoBan(this.banido(id)));
      return this.abreX1(a, id, d);
    }
    if (m.t === 'larga') { this.saiFila(id); return this.larga(id); }
    if (m.t === 'fila') return this.entraFila(id, eu, m);
    if (m.t === 'sai') return this.saiFila(id, true);
    if (m.t === 'adm') return this.ehAdm(id) ? this.adm(id, m) : aviso('Só o ADM pode fazer isso');
  }
  aceita(id, b) {
    if (!this.um('SELECT 1 AS x FROM amigos WHERE a = ? AND b = ? AND ok = 0', b, id)) return;
    this.sql.exec('INSERT OR REPLACE INTO amigos (a, b, ok) VALUES (?, ?, 1), (?, ?, 1)', id, b, b, id);
    this.mandaAmigos(id); this.mandaAmigos(b);
  }
  webSocketClose(ws) { this.saiu(ws); }
  webSocketError(ws) { this.saiu(ws); }
  saiu(ws) {
    const at = ws.deserializeAttachment();
    if (!at?.id || this.sock(at.id)) return; // abriu de novo em outra conexão
    this.saiFila(at.id);
    if (at.g) this.mandaGrupo(at.g);
    this.avisaAmigos(at.id);
  }

  // ---------- fila: junta quem chegar em poucos segundos e completa com bots ----------
  entraFila(id, eu, m) {
    const modo = ['ranqueada', 'x4'].includes(m.modo) ? m.modo : 'casual', tam = modo === 'x4' ? 4 : timeOk(m.tam ?? (m.duo ? 2 : 1)), chave = modo + tam, at = this.att(id), ban = this.banido(id);
    if (ban) { this.manda(id, { t: 'aviso', x: this.textoBan(ban) }); return this.manda(id, { t: 'saiu' }); }
    this.saiFila(id);
    this.poe(id, { m: null });
    let ids = [id];
    if (tam > 1 && at?.g) {
      const g = this.grupo(at.g), nao = (x) => { this.manda(id, { t: 'aviso', x }); this.manda(id, { t: 'saiu' }); };
      if (g.length > 1) {
        if (!at.l && g.some((x) => x.l)) return nao('Quem montou o time é que começa a partida');
        if (g.length > tam) return nao(`Seu time tem ${g.length} pessoas: escolha ${TIMES[g.length]}`);
        ids = [id, ...g.filter((x) => x.id !== id && !this.banido(x.id)).map((x) => x.id)];
        for (const x of ids.slice(1)) this.saiFila(x);
      }
    } else if (at?.g) this.larga(id);
    let f = this.fila.get(chave);
    const agora = Date.now(), espera = Number(this.env.ESPERA || 11) * 1000;
    if (!f) { f = { modo, tam, grupos: [], ini: agora, fim: agora + espera }; this.fila.set(chave, f); f.timer = setInterval(() => this.passo(chave), 1000); }
    f.grupos.push(ids);
    f.fim = Math.min(Math.max(f.fim, agora + Math.min(4000, espera)), f.ini + espera * 2); // chegou gente: segura mais um pouco
    this.passo(chave);
  }
  saiFila(id, avisa) {
    for (const [k, f] of this.fila) {
      const i = f.grupos.findIndex((g) => g.includes(id));
      if (i < 0) continue;
      for (const x of f.grupos[i]) if (x !== id || avisa) this.manda(x, { t: 'saiu' });
      f.grupos.splice(i, 1);
      if (!f.grupos.length) { clearInterval(f.timer); this.fila.delete(k); }
    }
  }
  passo(chave) {
    const f = this.fila.get(chave);
    if (!f) return;
    const n = f.grupos.flat().length, s = Math.max(0, Math.ceil((f.fim - Date.now()) / 1000));
    if (n >= (f.modo === 'x4' ? VAGAS_X4 : VAGAS) || s <= 0) return this.comeca(chave, f);
    for (const id of f.grupos.flat()) this.manda(id, { t: 'fila', n, s });
  }
  // quem entra na partida: nick, personagem, cachorros e skins de arma
  vaga(id, semCao) { const j = this.jogador(id); return { n: this.nomeCom(j), s: j.skin, p: semCao ? 0 : this.caesDe(id), a: this.armasDe(id), uid: id, pr: j.pr }; }
  abreX1(a, b, d) {
    this.desafios.delete(a + b); this.desafios.delete(b + a);
    this.saiFila(a, true); this.saiFila(b, true);
    const id = sorte(8);
    if (d.v && !this.poeAposta(id, a, b, d.v)) { for (const x of [a, b]) { this.manda(x, { t: 'x1nao', x: 'Alguém ficou sem R.P. para esse valor' }); } return; }
    return this.lanca([[this.vaga(a, true)], [this.vaga(b, true)]], { modo: 'x1', tam: 1, diff: 'medio', x1: { arena: d.arena, hab: d.hab, v: d.v }, id });
  }
  // abre a sala da partida e avisa todo mundo
  async lanca(grupos, { modo, tam, diff, x1, id = sorte(8) }) {
    const todos = grupos.flat(), seed = crypto.getRandomValues(new Uint32Array(1))[0], elenco = montaElenco(grupos, { tam, modo, seed }), bilhetes = elenco.map((e) => (e.h ? sorte(12) : null));
    try {
      await this.env.PARTIDA.get(this.env.PARTIDA.idFromName(id), { locationHint: 'sam' }).abre({ id, seed, modo, v: x1?.v || 0, bilhetes, elenco: elenco.map((e) => ({ t: e.t, h: e.h, uid: e.uid || null })) });
    } catch (e) {
      console.error('partida', e?.stack || e);
      if (x1?.v) this.fechaAposta(id);
      for (const x of todos) { this.manda(x.uid, { t: 'aviso', x: 'Não deu para abrir a partida. Tente de novo.' }); this.manda(x.uid, { t: 'saiu' }); }
      return false;
    }
    const publico = elenco.map((e) => ({ n: e.n, s: e.s, h: e.h, t: e.t, p: e.p, a: e.a }));
    elenco.forEach((e, i) => { if (e.h) { this.poe(e.uid, { m: id }); if (modo !== 'x1') this.comecouJogo(e.uid, id, modo); this.manda(e.uid, { t: 'partida', id, b: bilhetes[i], eu: i, seed, modo, tam, diff, elenco: publico, ...(x1 ? { x1 } : {}) }); this.avisaAmigos(e.uid); } });
    return true;
  }
  async comeca(chave, f) {
    clearInterval(f.timer);
    this.fila.delete(chave);
    const grupos = [], sobra = [];
    let n = 0;
    for (const g of f.grupos) {
      const vivos = g.filter((id) => this.sock(id));
      if (!vivos.length) continue;
      if (n + vivos.length > (f.modo === 'x4' ? VAGAS_X4 : VAGAS) || !cabem([...grupos, vivos], f.tam, f.modo)) { sobra.push(g); continue; }
      n += vivos.length;
      grupos.push(vivos.map((id) => this.vaga(id)));
    }
    if (!grupos.length) return;
    const todos = grupos.flat(), media = todos.reduce((a, x) => a + x.pr, 0) / todos.length;
    if (!(await this.lanca(grupos, { modo: f.modo, tam: f.tam, diff: f.modo === 'ranqueada' ? DIFICULDADE_RANQUE[nivelDe(media)] : 'medio' }))) return;
    for (const g of sobra) { const j = this.jogador(g[0]); this.entraFila(g[0], j, { modo: f.modo, tam: f.tam }); }
  }

  // ---------- painel do ADM e Admin Abuse ----------
  textoBan(ate) { return ate > Date.now() + 5 * ANO ? 'Sua conta foi banida pelo ADM' : `Conta suspensa pelo ADM até ${new Date(ate).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })}`; }
  online() { const v = new Map(); for (const w of this.ctx.getWebSockets()) if (w.readyState === 1) { const a = w.deserializeAttachment(); if (a?.id) v.set(a.id, a); } return v; }
  todos(o) { const s = JSON.stringify(o); for (const w of this.ctx.getWebSockets()) try { w.send(s); } catch { /* caiu */ } }
  // eventos que ainda estão valendo, com o tempo que falta
  ativos() {
    const t = Date.now(), l = [];
    for (const [k, fim] of this.eventos) if (fim > t) l.push({ k, s: Math.ceil((fim - t) / 1000) }); else this.eventos.delete(k);
    if (this.dobro > t) l.push({ k: 'dobro', s: Math.ceil((this.dobro - t) / 1000) });
    return l;
  }
  painel(id, busca = '') {
    const on = this.online(), n = limpaNick(busca), ver = (j) => ({ id: j.id, n: j.nick, s: j.skin, rp: j.rp, total: j.total, pr: j.pr, on: on.has(j.id), jogando: !!on.get(j.id)?.m, ban: this.banido(j.id) || undefined, eu: j.id === id || undefined });
    const lista = n ? this.sql.exec("SELECT * FROM jogadores WHERE chave LIKE ? ESCAPE '!' ORDER BY visto DESC LIMIT 40", '%' + chaveDe(n).replace(/[!%_]/g, '!$&') + '%').toArray() : [...on.keys()].slice(0, 80).map((x) => this.jogador(x)).filter(Boolean);
    const contas = this.um('SELECT COUNT(*) AS n FROM jogadores WHERE partidas > 0').n;
    this.manda(id, { t: 'admin', lista: lista.map(ver), on: on.size, jogando: [...on.values()].filter((a) => a.m).length, contas, busca: n, eventos: this.ativos() });
  }
  adm(id, m) {
    const diz = (x) => this.manda(id, { t: 'aviso', x }), num = (v, max) => Math.max(-max, Math.min(max, Math.round(Number(v)) || 0));
    if (m.a === 'lista') return this.painel(id, m.busca);
    if (this.admExtras(id, m, diz)) return;
    // quem recebe: uma pessoa ou todo mundo que está com o jogo aberto
    const alvo = m.id === 'todos' ? [...this.online().keys()] : [m.id === 'eu' ? id : String(m.id || '')], gente = () => alvo.map((x) => this.jogador(x)).filter(Boolean);
    const conta = (j, x) => { this.manda(j.id, { t: 'perfil', d: this.ficha(this.jogador(j.id)) }); if (x) this.manda(j.id, { t: 'abuse', k: 'presente', x }); };
    const quem = m.id === 'todos' ? `todos (${alvo.length})` : this.jogador(alvo[0])?.nick;
    if (['rp', 'top', 'pr', 'skin', 'dar', 'nick', 'ban', 'tira'].includes(m.a) && !quem) return diz('Jogador não encontrado');
    if (m.a === 'rp' || m.a === 'top' || m.a === 'pr') {
      const n = num(m.n, 1e6), col = { rp: 'rp', top: 'total', pr: 'pr' }[m.a], nome = { rp: 'R.P.', top: 'pontos no Top', pr: 'pontos de ranque' }[m.a];
      if (!n) return diz('Escolha uma quantidade');
      for (const j of gente()) { this.sql.exec(`UPDATE jogadores SET ${col} = MAX(0, MIN(100000000, ${col} + ?)) WHERE id = ?`, n, j.id); conta(j, n > 0 ? `+${n.toLocaleString('pt-BR')} ${nome}` : null); }
      this.listas = {};
      return diz(`${n > 0 ? '+' : ''}${n.toLocaleString('pt-BR')} ${nome} para ${quem}`);
    }
    if (m.a === 'skin') {
      const quais = m.skin === 'todas' ? (abriu() ? TODOS : PRE) : TODOS.includes(m.skin) ? [m.skin] : null;
      if (!quais) return;
      for (const j of gente()) { this.sql.exec('UPDATE jogadores SET skins = ? WHERE id = ?', JSON.stringify([...new Set([...JSON.parse(j.skins), ...quais])]), j.id); conta(j, quais.length > 1 ? 'Todos os personagens' : 'Personagem novo na sua conta'); }
      return diz(`Personagem entregue para ${quem}`);
    }
    if (m.a === 'dar') {
      const x = mimoOk(m.x);
      if (!x) return;
      let n = 0;
      for (const a of alvo) if (this.sock(a)) { this.manda(a, { t: 'dar', x }); n++; }
      return diz(n ? `Enviado para ${quem}` : `${quem} não está com o jogo aberto`);
    }
    if (m.a === 'tira') {
      const at = this.att(alvo[0]);
      if (m.id === 'todos' || !at?.m) return diz('Essa pessoa não está em partida online');
      this.env.PARTIDA.get(this.env.PARTIDA.idFromName(at.m)).expulsa(alvo[0]).catch(() => {});
      this.manda(alvo[0], { t: 'tira', x: 'O ADM tirou você da partida' });
      return diz(`${quem} saiu da partida`);
    }
    if (m.a === 'ban') {
      if (m.id === 'todos' || alvo[0] === id) return diz('Escolha uma pessoa que não seja você');
      const h = Number(m.h) || 0;
      if (h <= 0) { this.sql.exec('DELETE FROM banidos WHERE jogador = ?', alvo[0]); diz(`${quem} pode jogar de novo`); this.manda(alvo[0], { t: 'aviso', x: 'O ADM liberou sua conta' }); return this.painel(id, m.busca); }
      const ate = Date.now() + Math.min(h, 24 * 365 * 20) * 3600e3, at = this.att(alvo[0]);
      this.sql.exec('INSERT OR REPLACE INTO banidos (jogador, ate) VALUES (?, ?)', alvo[0], ate);
      this.saiFila(alvo[0], true); this.larga(alvo[0]);
      if (at?.m) this.env.PARTIDA.get(this.env.PARTIDA.idFromName(at.m)).expulsa(alvo[0]).catch(() => {});
      this.manda(alvo[0], { t: 'tira', x: this.textoBan(ate) });
      diz(`${quem} foi banido`);
      return this.painel(id, m.busca);
    }
    if (m.a === 'nick') {
      if (m.id === 'todos') return;
      const j = this.jogador(alvo[0]);
      let n; do n = 'Convidado' + ((Math.random() * 1e5) | 0); while (this.um('SELECT 1 AS x FROM jogadores WHERE chave = ?', chaveDe(n)));
      this.sql.exec('UPDATE jogadores SET nick = ?, chave = ? WHERE id = ?', n, chaveDe(n), j.id);
      this.listas = {};
      conta(this.jogador(j.id)); this.mudou(j.id);
      this.manda(j.id, { t: 'aviso', x: `O ADM trocou seu nick. Para entrar na conta, use ${n}` });
      diz(`${j.nick} agora se chama ${n}`);
      return this.painel(id, m.busca);
    }
    if (m.a === 'msg') {
      const x = String(m.x || '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, ' ').trim().slice(0, 140);
      if (!x) return diz('Escreva a mensagem');
      return this.todos({ t: 'abuse', k: 'msg', x, de: this.jogador(id).nick });
    }
    if (m.a === 'evento') {
      const e = Object.hasOwn(EVENTOS, m.k) && EVENTOS[m.k];
      if (!e && m.k !== 'dobro') return;
      const s = e?.fixo ?? Math.max(10, Math.min(m.k === 'dobro' ? 7200 : 600, Number(m.s) | 0 || 60));
      if (m.k === 'dobro') { this.dobro = Date.now() + s * 1000; this.guarda('dobro', this.dobro); }
      else if (s) { this.eventos.set(m.k, Date.now() + s * 1000); this.guarda('eventos', Object.fromEntries(this.eventos)); }
      this.todos({ t: 'abuse', k: m.k, s });
      return this.painel(id, m.busca);
    }
    if (m.a === 'para') {
      const quais = m.k ? [String(m.k)] : [...this.eventos.keys(), 'dobro'];
      for (const k of quais) { if (k === 'dobro') { this.dobro = 0; this.guarda('dobro', 0); } this.eventos.delete(k); this.todos({ t: 'abuse', k, s: 0, fim: 1 }); }
      this.guarda('eventos', Object.fromEntries(this.eventos));
      return this.painel(id, m.busca);
    }
  }

  // ---------- chamado pela partida ----------
  // cada resultado: { uid, win, place, teams, kills, modo, vale }
  async resultado(lista) {
    return lista.map((r) => {
      const j = this.jogador(r.uid);
      if (!j) return { uid: r.uid, rp: 0, dpr: 0, antes: 0, pr: 0 };
      const rp = (r.vale ? premioRP(r) : 0) * (this.dobro > Date.now() ? 2 : 1), dpr = r.modo === 'ranqueada' && (r.vale || !r.win) ? pontosRanque({ ...r, pr: j.pr }) : 0;
      this.sql.exec('UPDATE jogadores SET rp = rp + ?, total = total + ?, pr = MAX(0, pr + ?), partidas = partidas + 1, vitorias = vitorias + ?, abates = abates + ?, melhor = CASE WHEN ? = 1 THEN melhor WHEN melhor = 0 OR melhor > ? THEN ? ELSE melhor END, visto = ? WHERE id = ?',
        rp, rp, dpr, r.win ? 1 : 0, Math.min(40, r.kills), r.modo === 'x4' ? 1 : 0, r.place, r.place, Date.now(), r.uid);
      const n = this.jogador(r.uid);
      this.claPontos(r.uid, r.vale ? rp + Math.min(23, r.kills) * 5 : 0);
      this.manda(r.uid, { t: 'perfil', d: this.ficha(n) });
      return { uid: r.uid, rp, dpr, antes: j.pr, pr: n.pr };
    });
  }
  async livre(uid, partida) { if (this.att(uid)?.m === partida) { this.poe(uid, { m: null }); this.avisaAmigos(uid); } }
}
