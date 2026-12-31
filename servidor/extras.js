// Skins de arma, missões, Passe da Resenha (com Pix) e clãs. Entra como uma camada da mesa principal (hub.js).
import { nomeDa } from '../public/src/temporada.js';
import { PRECOS, limpaNick, compraIlha, abreBau, temBau, temIlha, ILHA } from '../public/src/regras.js';
import { SKINS_ARMA, PRECO_PASSE, extrasNovos, emDia, somaFeitos, limpaFeitos, pegaPasse, prontos, usaArma, daArma, armasEmUso, fimDa, temporadaDe } from '../public/src/passe.js';
import { arrumaCaes, mexeCaes, bitsCaes } from '../public/src/matilha.js';
import { chavePix, pixCopia } from '../public/src/pix.js';

export const PRECO_CLA = 200, MAX_CLA = 30;
const agora = () => Date.now();
const codigo = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((x) => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[x & 31]).join('');
const chaveDe = (n) => n.normalize('NFKC').toLowerCase();

export const Extras = (Base) => class extends Base {
  criaExtras() {
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS extras (id TEXT PRIMARY KEY, d TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS jogo (jogador TEXT PRIMARY KEY, m TEXT, modo TEXT, ini INTEGER, ok INTEGER);
      CREATE TABLE IF NOT EXISTS compras (id TEXT PRIMARY KEY, jogador TEXT NOT NULL, valor INTEGER, estado TEXT, criado INTEGER, avisou INTEGER DEFAULT 0, pagador TEXT DEFAULT '', mp TEXT, copia TEXT, fim INTEGER DEFAULT 0);
      CREATE INDEX IF NOT EXISTS compra_de ON compras (jogador, estado);
      CREATE TABLE IF NOT EXISTS clas (id TEXT PRIMARY KEY, nome TEXT, chave TEXT UNIQUE, sigla TEXT UNIQUE, s INTEGER, c INTEGER, lider TEXT, aberto INTEGER DEFAULT 1, pontos INTEGER DEFAULT 0, criado INTEGER);
      CREATE INDEX IF NOT EXISTS cla_pontos ON clas (pontos DESC);
      CREATE TABLE IF NOT EXISTS clamem (jogador TEXT PRIMARY KEY, cla TEXT NOT NULL, pontos INTEGER DEFAULT 0, desde INTEGER);
      CREATE INDEX IF NOT EXISTS mem_cla ON clamem (cla);
      CREATE TABLE IF NOT EXISTS clapede (jogador TEXT, cla TEXT, PRIMARY KEY (jogador, cla));
      CREATE TABLE IF NOT EXISTS apostas (id TEXT PRIMARY KEY, a TEXT NOT NULL, b TEXT NOT NULL, v INTEGER NOT NULL, criado INTEGER NOT NULL);
    `);
  }

  // ---------- guardar e ler ----------
  ex(id) {
    const r = this.um('SELECT d FROM extras WHERE id = ?', id), e = { ...extrasNovos(), ...(r ? JSON.parse(r.d) : {}) };
    const novo = !e.caes && arrumaCaes(e, (this.um('SELECT partidas FROM jogadores WHERE id = ?', id)?.partidas || 0) > 0);
    if (emDia(e, id) || novo) this.poeEx(id, e);
    return e;
  }
  poeEx(id, e) { this.sql.exec('INSERT OR REPLACE INTO extras (id, d) VALUES (?, ?)', id, JSON.stringify(e)); }
  verEx(id) { const e = this.ex(id), v = this.venda(); return { ...e, fim: fimDa(e.passe.t), venda: v.on ? { preco: v.preco, auto: v.auto } : null, espera: !!this.um("SELECT 1 AS x FROM compras WHERE jogador = ? AND estado = 'espera' AND avisou > 0", id) }; }
  armasDe(id) { return armasEmUso(this.ex(id).uso); }
  caesDe(id) { return bitsCaes(this.ex(id).vao); }
  // loja da ilha de espera: só vale na partida em que a pessoa está, antes de o dirigível sair
  ilha(j, c) {
    const g = this.um('SELECT * FROM jogo WHERE jogador = ?', j.id);
    if (!g || g.m !== String(c.m) || !temIlha(g.modo) || agora() - g.ini > (ILHA.seg + 8) * 1000) return { erro: 'A loja já fechou' };
    const e = this.ex(j.id), r = compraIlha(e, g.m, { k: String(c.k), t: String(c.t), r: Number(c.r) }, j.rp);
    if (r.erro) return r;
    if (r.gasta) this.sql.exec('UPDATE jogadores SET rp = rp - ? WHERE id = ?', r.gasta, j.id);
    this.poeEx(j.id, e);
    return this.ficha(this.jogador(j.id));
  }
  // ---------- X1 valendo R.P. ----------
  // tira dos dois antes de a partida abrir; o que está guardado aqui ainda não é de ninguém
  poeAposta(id, a, b, v) {
    const r = this.sql.exec('SELECT id FROM jogadores WHERE id IN (?, ?) AND rp >= ?', a, b, v).toArray();
    if (a === b || r.length !== 2) return false;
    this.sql.exec('UPDATE jogadores SET rp = rp - ? WHERE id IN (?, ?)', v, a, b);
    this.sql.exec('INSERT INTO apostas (id, a, b, v, criado) VALUES (?, ?, ?, ?, ?)', id, a, b, v, agora());
    for (const x of [a, b]) this.atualiza(x);
    return true;
  }
  // quem = id de quem venceu; sem vencedor, cada um recebe o seu de volta. Só funciona uma vez por partida
  fechaAposta(id, quem = null) {
    const x = this.um('SELECT * FROM apostas WHERE id = ?', id);
    if (!x) return;
    this.sql.exec('DELETE FROM apostas WHERE id = ?', id);
    if (quem === x.a || quem === x.b) this.sql.exec('UPDATE jogadores SET rp = rp + ? WHERE id = ?', x.v * 2, quem);
    else this.sql.exec('UPDATE jogadores SET rp = rp + ? WHERE id IN (?, ?)', x.v, x.a, x.b);
    for (const y of [x.a, x.b]) this.atualiza(y);
  }
  // partida que sumiu sem dar resultado (servidor reiniciou): devolve
  devolveVelhas() { for (const { id } of this.sql.exec('SELECT id FROM apostas WHERE criado < ?', agora() - 45 * 60e3).toArray()) this.fechaAposta(id); }
  async fimX1(id, quem) { this.fechaAposta(id, quem); return true; }

  // baú roxo: só quem está na partida, cada baú uma vez, com limite por dia
  bau(j, c) {
    const g = this.um('SELECT * FROM jogo WHERE jogador = ?', j.id), k = c.k | 0;
    if (!g || g.m !== String(c.m) || !temBau(g.modo) || agora() - g.ini > 40 * 60e3 || agora() - g.ini < 12e3) return { rp: 0, erro: 'Este baú roxo não dá R.P.' };
    const l = (this.roxos ||= new Map()), ja = l.get(g.m) || new Set();
    if (ja.has(k)) return { rp: 0, erro: 'Alguém abriu esse baú primeiro' };
    const e = this.ex(j.id), r = abreBau(e, g.m, k, new Date(agora() - 3 * 3600e3).toISOString().slice(0, 10));
    this.poeEx(j.id, e);
    if (!r.rp) return r;
    if (l.size > 400) l.clear();
    ja.add(k); l.set(g.m, ja);
    this.ganhaRp(j.id, r.rp);
    return { ...this.ficha(this.jogador(j.id)), rp: r.rp };
  }
  // cachorros: comprar, levar junto ou deixar em casa
  cao(j, c) {
    const e = this.ex(j.id), r = mexeCaes(e, String(c.a), String(c.id), j.rp);
    if (r.erro) return r;
    if (r.gasta) this.sql.exec('UPDATE jogadores SET rp = rp - ? WHERE id = ?', r.gasta, j.id);
    this.poeEx(j.id, e); this.mudou(j.id);
    return this.ficha(this.jogador(j.id));
  }
  ganhaRp(id, rp, total = rp) { if (rp || total) this.sql.exec('UPDATE jogadores SET rp = rp + ?, total = total + ? WHERE id = ?', rp, total, id); }

  // ---------- skins de arma ----------
  arma(j, c) {
    const e = this.ex(j.id), s = Object.hasOwn(SKINS_ARMA, String(c.id)) ? SKINS_ARMA[c.id] : null;
    if (c.a === 'tira') { usaArma(e, String(c.tipo), null); this.poeEx(j.id, e); return this.ficha(j); }
    if (!s) return { erro: 'Skin desconhecida' };
    if (!e.armas.includes(c.id)) {
      if ((s.t || 0) > temporadaDe()) return { erro: 'Chega na virada do ano!' };
      if (!s.preco) return { erro: 'Essa skin vem no Passe da Resenha' };
      if (j.rp < s.preco) return { erro: `Faltam ${s.preco - j.rp} R.P.` };
      this.sql.exec('UPDATE jogadores SET rp = rp - ? WHERE id = ?', s.preco, j.id);
      daArma(e, c.id);
    }
    usaArma(e, s.arma, c.id);
    this.poeEx(j.id, e);
    return this.ficha(this.jogador(j.id));
  }

  // ---------- missões e XP: cada partida conta uma vez ----------
  comecouJogo(id, m, modo) { this.sql.exec('INSERT OR REPLACE INTO jogo (jogador, m, modo, ini, ok) VALUES (?, ?, ?, ?, 0)', id, m, modo, agora()); }
  feitos(j, c) {
    const g = this.um('SELECT * FROM jogo WHERE jogador = ?', j.id);
    if (!g || g.m !== String(c.m) || g.ok) return { erro: 'Essa partida já foi contada' };
    const min = (agora() - g.ini) / 60e3, f = limpaFeitos(c.f);
    if (min < Number(this.env.MINIMO || 50) / 150) return { erro: 'Partida curta demais' };
    if (f.minutos) f.minutos = Math.min(f.minutos, Math.ceil(min));
    this.sql.exec('UPDATE jogo SET ok = 1 WHERE jogador = ?', j.id);
    const e = this.ex(j.id), resumo = somaFeitos(e, f, g.modo);
    this.poeEx(j.id, e);
    this.ganhaRp(j.id, resumo.rp);
    return { resumo, ...this.ficha(this.jogador(j.id)) };
  }

  // ---------- Passe da Resenha ----------
  venda() { const v = this.ajuste('venda') || {}; return { on: !!v.on && !!(v.chave || this.env.MP_TOKEN), chave: v.chave || '', nome: v.nome || '', preco: v.preco || PRECO_PASSE, auto: !!this.env.MP_TOKEN }; }
  async passe(j, c, origem) {
    if (c.a === 'pega') {
      const e = this.ex(j.id);
      if (!prontos(e).length) return { erro: 'Nada para pegar ainda: jogue e suba de nível' };
      const premios = pegaPasse(e);
      this.poeEx(j.id, e);
      this.ganhaRp(j.id, premios.rp, 0); // R.P. do passe serve para gastar, mas não sobe no Top
      return { premios, ...this.ficha(this.jogador(j.id)) };
    }
    if (c.a === 'comprar') {
      const v = this.venda();
      if (!v.on) return { erro: 'O passe pago ainda não está à venda' };
      if (this.ficha(j).convidado) return { erro: 'Crie sua conta com senha primeiro, para não perder o passe' };
      if (this.ex(j.id).passe.pago) return { erro: 'Você já tem o passe desta temporada' };
      const ja = this.um("SELECT * FROM compras WHERE jogador = ? AND estado = 'espera' AND criado > ? ORDER BY criado DESC LIMIT 1", j.id, agora() - 23 * 3600e3);
      if (ja && ja.valor === v.preco) return { compra: this.verCompra(ja) };
      if (!this.folga('compra' + j.id, 6, 3600e3)) return { erro: 'Muitas tentativas. Espere um pouco.' };
      const k = { id: 'RR' + codigo(8), valor: v.preco, mp: null, copia: null };
      if (v.auto) await this.mpCria(k, origem).catch((x) => console.error('mp', x?.message || x));
      if (!k.copia) { if (!v.chave) return { erro: 'O pagamento não respondeu. Tente de novo.' }; k.copia = pixCopia({ chave: v.chave, nome: v.nome, valor: k.valor, id: k.id }); }
      this.sql.exec("INSERT INTO compras (id, jogador, valor, estado, criado, mp, copia) VALUES (?, ?, ?, 'espera', ?, ?, ?)", k.id, j.id, k.valor, agora(), k.mp, k.copia);
      return { compra: this.verCompra(this.um('SELECT * FROM compras WHERE id = ?', k.id)) };
    }
    const k = this.um('SELECT * FROM compras WHERE id = ? AND jogador = ?', String(c.id || ''), j.id);
    if (!k) return { erro: 'Compra não encontrada' };
    if (c.a === 'ver') { if (k.estado === 'espera' && k.mp) await this.mpVe(k); return { compra: this.verCompra(this.um('SELECT * FROM compras WHERE id = ?', k.id)), ...this.ficha(this.jogador(j.id)) }; }
    if (c.a === 'paguei') {
      if (k.estado !== 'espera') return { compra: this.verCompra(k) };
      const quem = String(c.nome || '').replace(/[^\p{L}\p{N} .'-]/gu, '').trim().slice(0, 40);
      if (quem.length < 3) return { erro: 'Escreva o nome de quem fez o Pix' };
      this.sql.exec('UPDATE compras SET avisou = ?, pagador = ? WHERE id = ?', agora(), quem, k.id);
      const a = this.ajuste('adm');
      if (a && this.ehAdm(a.id)) { this.manda(a.id, { t: 'vendas', n: this.naFila() }); this.manda(a.id, { t: 'aviso', x: `${j.nick} diz que pagou o passe` }); }
      return { compra: this.verCompra(this.um('SELECT * FROM compras WHERE id = ?', k.id)), ...this.ficha(this.jogador(j.id)) };
    }
    return { erro: 'Pedido desconhecido' };
  }
  verCompra(k) { return { id: k.id, valor: k.valor, copia: k.copia, auto: !!k.mp, estado: k.estado, avisou: !!k.avisou }; }
  naFila() { return this.um("SELECT COUNT(*) AS n FROM compras WHERE estado = 'espera' AND avisou > 0 AND mp IS NULL").n; }
  fechaCompra(k, estado) {
    // decidido: o nome de quem pagou não precisa mais ficar guardado
    this.sql.exec("UPDATE compras SET estado = ?, pagador = '', fim = ? WHERE id = ?", estado, agora(), k.id);
    if (estado === 'pago') this.liberaPasse(k.jogador, true);
    else { this.manda(k.jogador, { t: 'aviso', x: 'O dono do jogo não achou o seu Pix. Confira o comprovante e avise de novo.' }); this.atualiza(k.jogador); }
  }
  liberaPasse(id, on) {
    const j = this.jogador(id);
    if (!j) return;
    const e = this.ex(id);
    e.passe.pago = on ? 1 : 0;
    this.poeEx(id, e);
    this.atualiza(id);
    if (on) this.manda(id, { t: 'abuse', k: 'presente', x: 'Passe da Resenha liberado: pegue seus prêmios!' });
  }
  atualiza(id) { const j = this.jogador(id); if (j) this.manda(id, { t: 'perfil', d: this.ficha(j) }); }

  // Mercado Pago (só com MP_TOKEN criado): gera o Pix e confirma sozinho
  mp(caminho, o = {}) { return fetch((this.env.MP_URL || 'https://api.mercadopago.com') + caminho, { ...o, headers: { authorization: 'Bearer ' + this.env.MP_TOKEN, 'content-type': 'application/json', ...o.headers } }); }
  async mpCria(k, origem) {
    const r = await this.mp('/v1/payments', { method: 'POST', headers: { 'x-idempotency-key': k.id }, body: JSON.stringify({
      transaction_amount: k.valor / 100, description: `Passe da Resenha, ${nomeDa(temporadaDe())}`, payment_method_id: 'pix', external_reference: k.id,
      ...(origem.startsWith('https:') ? { notification_url: origem + '/api/mp' } : {}), payer: { email: `${k.id.toLowerCase()}@${new URL(origem).hostname}` },
    }) });
    const d = await r.json().catch(() => ({})), q = d.point_of_interaction?.transaction_data?.qr_code;
    if (!r.ok || !q) throw new Error(`Mercado Pago ${r.status} ${String(d.message || '').slice(0, 160)}`);
    k.mp = String(d.id); k.copia = q;
  }
  // nunca confia no aviso que chega: pergunta ao Mercado Pago com a nossa própria chave
  async mpVe(k) {
    if (!this.folga('mpv' + k.id, 40, 600e3)) return;
    const d = await (await this.mp('/v1/payments/' + encodeURIComponent(k.mp))).json().catch(() => ({}));
    if (d.status === 'approved' && d.external_reference === k.id && Math.round(d.transaction_amount * 100) >= k.valor && this.um('SELECT estado FROM compras WHERE id = ?', k.id).estado === 'espera') this.fechaCompra(k, 'pago');
  }
  async mpAviso(req, url) {
    const c = await req.json().catch(() => ({})), id = String(c?.data?.id || url.searchParams.get('data.id') || url.searchParams.get('id') || '');
    if (/^\d{1,20}$/.test(id) && this.env.MP_TOKEN && this.folga('mp', 300, 60e3)) { const k = this.um("SELECT * FROM compras WHERE mp = ? AND estado = 'espera'", id); if (k) await this.mpVe(k); }
    return new Response('ok');
  }

  // ---------- clãs ----------
  claDe(id) { const m = this.um('SELECT c.* FROM clamem m JOIN clas c ON c.id = m.cla WHERE m.jogador = ?', id); return m ? { id: m.id, nome: m.nome, sigla: m.sigla, s: m.s, c: m.c, pontos: m.pontos, aberto: !!m.aberto, lider: m.lider === id } : null; }
  nomeCom(j) { const c = this.um('SELECT c.sigla FROM clamem m JOIN clas c ON c.id = m.cla WHERE m.jogador = ?', j.id); return (c ? `[${c.sigla}] ` : '') + j.nick; }
  claPontos(id, n) { const m = n > 0 && this.um('SELECT cla FROM clamem WHERE jogador = ?', id); if (!m) return; this.sql.exec('UPDATE clamem SET pontos = pontos + ? WHERE jogador = ?', n, id); this.sql.exec('UPDATE clas SET pontos = pontos + ? WHERE id = ?', n, m.cla); }
  detalheCla(id) {
    const c = this.um('SELECT * FROM clas WHERE id = ?', id);
    if (!c) return null;
    const mem = this.sql.exec('SELECT j.id, j.nick, j.skin, j.pr, m.pontos FROM clamem m JOIN jogadores j ON j.id = m.jogador WHERE m.cla = ? ORDER BY m.pontos DESC', id).toArray();
    return { id: c.id, nome: c.nome, sigla: c.sigla, s: c.s, c: c.c, pontos: c.pontos, aberto: !!c.aberto, pos: this.um('SELECT COUNT(*) AS n FROM clas WHERE pontos > ?', c.pontos).n + 1,
      membros: mem.map((x) => ({ id: x.id, n: x.nick, s: x.skin, pr: x.pr, pontos: x.pontos, on: !!this.sock(x.id), lider: x.id === c.lider })) };
  }
  listaClas(q = '') {
    const n = limpaNick(q), l = n ? this.sql.exec("SELECT * FROM clas WHERE chave LIKE ? ESCAPE '!' OR sigla = ? ORDER BY pontos DESC LIMIT 30", '%' + chaveDe(n).replace(/[!%_]/g, '!$&') + '%', n.toUpperCase()).toArray() : this.sql.exec('SELECT * FROM clas ORDER BY pontos DESC LIMIT 50').toArray();
    return l.map((c, i) => ({ id: c.id, nome: c.nome, sigla: c.sigla, s: c.s, c: c.c, pontos: c.pontos, aberto: !!c.aberto, gente: this.um('SELECT COUNT(*) AS n FROM clamem WHERE cla = ?', c.id).n, ...(n ? {} : { pos: i + 1 }) }));
  }
  entraCla(id, cla) {
    if (this.um('SELECT 1 AS x FROM clamem WHERE jogador = ?', id)) return 'Essa pessoa já está em um clã';
    if (this.um('SELECT COUNT(*) AS n FROM clamem WHERE cla = ?', cla).n >= MAX_CLA) return 'Esse clã está cheio';
    this.sql.exec('INSERT INTO clamem (jogador, cla, desde) VALUES (?, ?, ?)', id, cla, agora());
    this.sql.exec('DELETE FROM clapede WHERE jogador = ?', id);
    this.atualiza(id);
    return null;
  }
  saiCla(id) {
    const c = this.um('SELECT c.* FROM clamem m JOIN clas c ON c.id = m.cla WHERE m.jogador = ?', id);
    if (!c) return;
    this.sql.exec('DELETE FROM clamem WHERE jogador = ?', id);
    if (c.lider !== id) return;
    // o líder saiu: vira quem está há mais tempo; clã vazio some
    const p = this.um('SELECT jogador FROM clamem WHERE cla = ? ORDER BY desde LIMIT 1', c.id);
    if (p) { this.sql.exec('UPDATE clas SET lider = ? WHERE id = ?', p.jogador, c.id); this.atualiza(p.jogador); } else this.apagaCla(c.id);
  }
  apagaCla(id) {
    const l = this.sql.exec('SELECT jogador FROM clamem WHERE cla = ?', id).toArray();
    this.sql.exec('DELETE FROM clamem WHERE cla = ?', id); this.sql.exec('DELETE FROM clapede WHERE cla = ?', id); this.sql.exec('DELETE FROM clafita WHERE cla = ?', id); this.sql.exec('DELETE FROM clas WHERE id = ?', id);
    for (const { jogador } of l) this.atualiza(jogador);
  }
  cla(j, c) {
    const meu = this.claDe(j.id), pronto = (x) => ({ ...x, ...this.ficha(this.jogador(j.id)), cla: this.verCla(j.id) });
    if (c.a === 'ver') return { cla: this.verCla(j.id), lista: meu ? null : this.listaClas(c.q) };
    if (c.a === 'cria') {
      if (meu) return { erro: 'Saia do seu clã primeiro' };
      if (this.ficha(j).convidado) return { erro: 'Crie sua conta com senha primeiro' };
      const nome = limpaNick(c.nome), sigla = String(c.sigla || '').normalize('NFD').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4);
      if (nome.length < 3) return { erro: 'O nome precisa de 3 letras ou mais' };
      if (sigla.length < 2) return { erro: 'A sigla precisa de 2 a 4 letras ou números' };
      if (/^A?DM/.test(sigla) && !this.ehAdm(j.id)) return { erro: 'Essa sigla é só do dono do jogo' };
      if (this.um('SELECT 1 AS x FROM clas WHERE chave = ?', chaveDe(nome))) return { erro: 'Já existe um clã com esse nome' };
      if (this.um('SELECT 1 AS x FROM clas WHERE sigla = ?', sigla)) return { erro: 'Essa sigla já tem dono' };
      if (j.rp < PRECO_CLA) return { erro: `Criar um clã custa ${PRECO_CLA} R.P. Faltam ${PRECO_CLA - j.rp}` };
      this.sql.exec('UPDATE jogadores SET rp = rp - ? WHERE id = ?', PRECO_CLA, j.id);
      const id = codigo(10);
      this.sql.exec('INSERT INTO clas (id, nome, chave, sigla, s, c, lider, criado) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', id, nome, chaveDe(nome), sigla, Math.abs(c.s | 0) % 12, Math.abs(c.c | 0) % 10, j.id, agora());
      this.entraCla(j.id, id);
      return pronto();
    }
    if (c.a === 'entra') {
      if (meu) return { erro: 'Você já está em um clã' };
      const o = this.um('SELECT * FROM clas WHERE id = ?', String(c.id || ''));
      if (!o) return { erro: 'Esse clã não existe mais' };
      if (o.aberto) { const e = this.entraCla(j.id, o.id); return e ? { erro: e } : pronto(); }
      if (this.um('SELECT COUNT(*) AS n FROM clapede WHERE jogador = ?', j.id).n >= 5) return { erro: 'Você já pediu para entrar em 5 clãs' };
      this.sql.exec('INSERT OR IGNORE INTO clapede (jogador, cla) VALUES (?, ?)', j.id, o.id);
      this.manda(o.lider, { t: 'aviso', x: `${j.nick} quer entrar no clã` }); this.atualiza(o.lider);
      return { ok: 'Pedido enviado para o líder' };
    }
    if (!meu) return { erro: 'Você não está em um clã' };
    if (c.a === 'sai') { this.saiCla(j.id); return pronto(); }
    if (!meu.lider) return { erro: 'Só o líder pode fazer isso' };
    const o = String(c.j || ''), membro = o !== j.id && this.um('SELECT cla FROM clamem WHERE jogador = ?', o)?.cla === meu.id;
    if (c.a === 'aceita' || c.a === 'recusa') {
      if (!this.um('SELECT 1 AS x FROM clapede WHERE jogador = ? AND cla = ?', o, meu.id)) return { erro: 'Esse pedido não existe mais' };
      this.sql.exec('DELETE FROM clapede WHERE jogador = ? AND cla = ?', o, meu.id);
      if (c.a === 'aceita') { const e = this.entraCla(o, meu.id); if (e) return { erro: e }; this.manda(o, { t: 'aviso', x: `Você entrou no clã ${meu.nome}` }); }
      return pronto();
    }
    if (c.a === 'expulsa' && membro) { this.sql.exec('DELETE FROM clamem WHERE jogador = ?', o); this.atualiza(o); return pronto(); }
    if (c.a === 'lider' && membro) { this.sql.exec('UPDATE clas SET lider = ? WHERE id = ?', o, meu.id); this.atualiza(o); return pronto(); }
    if (c.a === 'edita') { this.sql.exec('UPDATE clas SET aberto = ?, s = ?, c = ? WHERE id = ?', c.aberto ? 1 : 0, Math.abs(c.s | 0) % 12, Math.abs(c.c | 0) % 10, meu.id); return pronto(); }
    return { erro: 'Pedido desconhecido' };
  }
  verCla(id) {
    const c = this.claDe(id);
    if (!c) return null;
    return { ...this.detalheCla(c.id), fitas: this.fitasDoCla(c.id), lider: c.lider, pedidos: c.lider ? this.sql.exec('SELECT j.id, j.nick, j.skin, j.pr FROM clapede p JOIN jogadores j ON j.id = p.jogador WHERE p.cla = ? LIMIT 30', c.id).toArray().map((x) => ({ id: x.id, n: x.nick, s: x.skin, pr: x.pr })) : [] };
  }
  esquece(id) {
    this.saiCla(id);
    this.sql.exec('DELETE FROM clapede WHERE jogador = ?', id); this.sql.exec('DELETE FROM extras WHERE id = ?', id); this.sql.exec('DELETE FROM jogo WHERE jogador = ?', id);
    this.sql.exec("DELETE FROM compras WHERE jogador = ? AND estado != 'pago'", id); this.sql.exec("UPDATE compras SET jogador = '', pagador = '' WHERE jogador = ?", id);
  }

  // ---------- aba Passe do painel de ADM ----------
  vendas(id) {
    const v = this.venda(), t = this.um("SELECT COUNT(*) AS n, COALESCE(SUM(valor), 0) AS s FROM compras WHERE estado = 'pago'");
    const l = this.sql.exec("SELECT c.*, j.nick, j.skin FROM compras c JOIN jogadores j ON j.id = c.jogador WHERE c.estado = 'espera' AND c.avisou > 0 ORDER BY c.avisou LIMIT 60").toArray();
    this.manda(id, { t: 'vendas', n: this.naFila(), cfg: v, pagos: t.n, soma: t.s, fila: l.map((k) => ({ id: k.id, n: k.nick, s: k.skin, valor: k.valor, quem: k.pagador, t: k.avisou, auto: !!k.mp })) });
  }
  admExtras(id, m, diz) {
    if (m.a === 'vendas') { this.vendas(id); return true; }
    if (m.a === 'venda') {
      const k = m.chave === '' ? '' : chavePix(m.chave);
      if (k == null) { diz('Essa chave Pix não parece certa. Telefone precisa começar com +55'); return true; }
      if (m.on && !k && !this.env.MP_TOKEN) { diz('Coloque a sua chave Pix primeiro'); return true; }
      this.guarda('venda', { on: !!m.on, chave: k, nome: limpaNick(m.nome).slice(0, 25), preco: Math.max(100, Math.min(10000, Math.round(Number(m.preco)) || PRECO_PASSE)) });
      diz(m.on ? 'Salvo: o passe está à venda' : 'Salvo: venda desligada'); this.vendas(id); return true;
    }
    if (m.a === 'pago' || m.a === 'naopago') {
      const k = this.um("SELECT * FROM compras WHERE id = ? AND estado = 'espera'", String(m.id));
      if (k) this.fechaCompra(k, m.a === 'pago' ? 'pago' : 'negado');
      this.vendas(id); return true;
    }
    if (m.a === 'darpasse') { const j = this.jogador(String(m.id === 'eu' ? id : m.id)); if (j) { this.liberaPasse(j.id, !!m.on); diz(m.on ? `Passe pago liberado para ${j.nick}` : `Passe pago tirado de ${j.nick}`); } return true; }
    if (m.a === 'apagacla') { const c = this.claDe(String(m.id)); if (c) { this.apagaCla(c.id); diz(`Clã ${c.nome} apagado`); } else diz('Essa pessoa não está em um clã'); return true; }
    return false;
  }
};
