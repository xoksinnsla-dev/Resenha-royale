// Replays enviados por link. Ficam numa "gaveta" separada (outra cópia da mesa, chamada replays), para não pesar no jogo.
import { PRECOS, INICIAL } from '../public/src/regras.js';

const DIAS = 14 * 86400e3, PEDACO = 1 << 20, MAX = 3 << 20, TETO_KB = 3e6, POR_PESSOA = 10;
const codigo = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((x) => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[x & 31]).join('');
const texto = (x, n) => String(x || '').replace(/[^\p{L}\p{N} #×!ºª.,·-]/gu, '').slice(0, n);
export const ehCodigo = (c) => /^[2-9A-HJ-NP-Z]{8}$/.test(c || '');
export const limpaMeta = (m, n) => ({ v: m?.v | 0, n: String(n || '').slice(0, 16), s: Object.hasOwn(PRECOS, m?.s) ? m.s : INICIAL, kills: Math.max(0, Math.min(99, m?.kills | 0)), win: !!m?.win, modo: texto(m?.modo, 12) || 'Casual', titulo: texto(m?.titulo, 40) || 'Partida', dura: Math.max(0, Math.min(3600, m?.dura | 0)), z: !!m?.z });

export const Fitas = (Base) => class extends Base {
  criaFitas() {
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS fitas (id TEXT PRIMARY KEY, dono TEXT NOT NULL, m TEXT NOT NULL, kb INTEGER, criado INTEGER, vistas INTEGER DEFAULT 0);
      CREATE INDEX IF NOT EXISTS fita_de ON fitas (dono, criado);
      CREATE INDEX IF NOT EXISTS fita_velha ON fitas (criado);
      CREATE TABLE IF NOT EXISTS fitap (id TEXT, n INTEGER, d BLOB, PRIMARY KEY (id, n));
      CREATE TABLE IF NOT EXISTS clafita (cla TEXT, id TEXT, jogador TEXT, n TEXT, m TEXT, criado INTEGER, PRIMARY KEY (cla, id));
    `);
  }
  // ---------- na mesa principal: quem está mandando ----------
  async quemManda(cookie) {
    const j = await this.quem({ headers: { get: () => cookie || '' } });
    if (!j) return { erro: 'Abra o jogo de novo para entrar' };
    if (!this.folga('fita' + j.id, 12, 3600e3)) return { erro: 'Você já mandou muitos replays agora. Espere um pouco.' };
    return { id: j.id, n: j.nick };
  }
  gaveta() { return this.env.HUB.get(this.env.HUB.idFromName('replays')); }
  // replay no mural do clã
  async fitaCla(j, c) {
    const meu = this.claDe(j.id), id = String(c.r || '');
    if (!meu) return { erro: 'Você não está em um clã' };
    const m = ehCodigo(id) && await this.gaveta().metaFita(id);
    if (!m) return { erro: 'Esse replay não existe mais' };
    if (this.um('SELECT 1 AS x FROM clafita WHERE cla = ? AND id = ?', meu.id, id)) return { erro: 'Esse replay já está no clã' };
    this.sql.exec('INSERT INTO clafita (cla, id, jogador, n, m, criado) VALUES (?, ?, ?, ?, ?, ?)', meu.id, id, j.id, j.nick, JSON.stringify(m), Date.now());
    this.sql.exec('DELETE FROM clafita WHERE cla = ? AND id NOT IN (SELECT id FROM clafita WHERE cla = ? ORDER BY criado DESC LIMIT 12)', meu.id, meu.id);
    for (const { jogador } of this.sql.exec('SELECT jogador FROM clamem WHERE cla = ? AND jogador != ?', meu.id, j.id).toArray()) this.manda(jogador, { t: 'aviso', x: `${j.nick} mandou um replay no clã` });
    return { ok: 1 };
  }
  fitasDoCla(cla) { this.sql.exec('DELETE FROM clafita WHERE criado < ?', Date.now() - DIAS); return this.sql.exec('SELECT id, n, m, criado FROM clafita WHERE cla = ? ORDER BY criado DESC', cla).toArray().map((x) => ({ r: x.id, n: x.n, q: x.criado, ...(({ s, kills, win, modo, titulo, v }) => ({ s, kills, win, modo, titulo, v }))(JSON.parse(x.m)) })); }

  // ---------- na gaveta ----------
  someFita(id) { this.sql.exec('DELETE FROM fitap WHERE id = ?', id); this.sql.exec('DELETE FROM fitas WHERE id = ?', id); }
  async poeFita(eu, meta, buf) {
    const u = new Uint8Array(buf), t = Date.now();
    if (u.length < 200 || u.length > MAX) return { erro: 'Essa gravação é grande demais para enviar' };
    for (const { id } of this.sql.exec('SELECT id FROM fitas WHERE criado < ? LIMIT 200', t - DIAS).toArray()) this.someFita(id);
    for (const { id } of this.sql.exec('SELECT id FROM fitas WHERE dono = ? ORDER BY criado DESC LIMIT 100 OFFSET ?', eu.id, POR_PESSOA - 1).toArray()) this.someFita(id);
    for (let k = 0; k < 40 && (this.um('SELECT SUM(kb) AS n FROM fitas')?.n || 0) > TETO_KB; k++) for (const { id } of this.sql.exec('SELECT id FROM fitas ORDER BY criado LIMIT 20').toArray()) this.someFita(id);
    const c = codigo(8);
    for (let i = 0, n = 0; i < u.length; i += PEDACO, n++) this.sql.exec('INSERT INTO fitap (id, n, d) VALUES (?, ?, ?)', c, n, u.slice(i, i + PEDACO).buffer);
    this.sql.exec('INSERT INTO fitas (id, dono, m, kb, criado) VALUES (?, ?, ?, ?, ?)', c, eu.id, JSON.stringify(limpaMeta(meta, eu.n)), Math.ceil(u.length / 1024), t);
    return { c };
  }
  async metaFita(id) { const f = this.um('SELECT m FROM fitas WHERE id = ? AND criado > ?', id, Date.now() - DIAS); return f ? JSON.parse(f.m) : null; }
  async leFita(id) {
    const m = await this.metaFita(id);
    if (!m) return null;
    const l = this.sql.exec('SELECT d FROM fitap WHERE id = ? ORDER BY n', id).toArray().map((x) => new Uint8Array(x.d)), u = new Uint8Array(l.reduce((a, x) => a + x.length, 0));
    let o = 0; for (const x of l) { u.set(x, o); o += x.length; }
    this.sql.exec('UPDATE fitas SET vistas = vistas + 1 WHERE id = ?', id);
    return { m, u };
  }
  async apagaFitasDe(dono) { for (const { id } of this.sql.exec('SELECT id FROM fitas WHERE dono = ?', dono).toArray()) this.someFita(id); }
};
