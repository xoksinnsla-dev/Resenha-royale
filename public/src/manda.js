// Enviar um replay: sobe a gravação para o site, ganha um link e manda no WhatsApp, no Discord ou no clã.
// Quem abre o link assiste direto no navegador, sem conta.
import { VERSAO, PRECOS, INICIAL, limpaNick } from './regras.js';

const $ = (id) => document.getElementById(id);
export const ehFita = (c) => /^[2-9A-HJ-NP-Z]{8}$/.test(c || '');
const DISCORD = 'https://discord.gg/jbZ437hTx';

// replay que veio de outra pessoa: só entra o que o jogo conhece
export function confereFita(rec) {
  const c = rec?.cfg, E = c?.elenco;
  if (!Array.isArray(E) || !E.length || E.length > 32 || !Array.isArray(rec.ev) || rec.ev.length > 60000) return false;
  E.forEach((e, i) => { const m = /^\[([A-Z0-9]{2,4})\] /.exec(String(e.n || '')); e.n = ((m ? m[0] : '') + (limpaNick(String(e.n || '').slice(m ? m[0].length : 0, 40)) || 'Jogador ' + (i + 1))).slice(0, 24); if (!Object.hasOwn(PRECOS, e.s)) e.s = INICIAL; e.t = e.t | 0; if (!Array.isArray(e.a)) e.a = []; });
  if (!['casual', 'ranqueada', 'treino', 'x4', 'x1'].includes(c.modo)) return false;
  c.eu = Math.max(0, Math.min(E.length - 1, c.eu | 0)); c.seed = c.seed >>> 0; c.tam = Math.max(1, Math.min(4, c.tam | 0));
  return true;
}
export async function baixaFita(cod) {
  const r = await fetch('/api/fita/' + cod);
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).erro || 'Esse replay não existe mais');
  const m = JSON.parse(decodeURIComponent(r.headers.get('x-meta') || '%7B%7D'));
  if (m.v !== VERSAO) throw new Error('Esse replay é de outra versão do jogo');
  return { m, u: new Uint8Array(await r.arrayBuffer()) };
}

export class Envio {
  constructor({ arquivo, conta, audio, recado }) {
    Object.assign(this, { arquivo, conta, audio, recado });
    const liga = (id, fn) => $(id).addEventListener('click', () => { audio.ui(); fn(); });
    liga('envX', () => this.fecha());
    liga('envZap', () => this.sai(`https://wa.me/?text=${encodeURIComponent(this.texto() + ' ' + this.link)}`));
    liga('envDc', async () => { const ok = await this.copia(); this.diz(ok ? 'Link copiado! É só colar no chat do Discord.' : 'Copie o link abaixo e cole no Discord.'); if (ok) setTimeout(() => this.sai(DISCORD), 700); });
    liga('envCopia', async () => this.diz((await this.copia()) ? 'Link copiado!' : 'Segure o link abaixo para copiar.'));
    liga('envCla', () => this.noCla());
    liga('envMais', async () => { try { await navigator.share({ title: 'Resenha Royale', text: this.texto(), url: this.link }); } catch { /* a pessoa fechou */ } });
    $('envLink').addEventListener('focus', (e) => e.target.select());
  }
  sai(u) { const w = window.open(u, '_blank', 'noopener'); if (w === null && !document.hasFocus()) return; }
  texto() { const m = this.m; return `Olha esse replay da Resenha Royale: ${m.titulo}, ${m.kills} ${m.kills === 1 ? 'abate' : 'abates'} (${m.modo})!`; }
  diz(x, ruim) { const e = $('envDiz'); e.textContent = x; e.classList.toggle('ruim', !!ruim); }
  fecha() { $('envia').classList.add('hidden'); this.m = null; }
  async copia() {
    try { await navigator.clipboard.writeText(this.link); return true; } catch { /* sem permissão: tenta do jeito antigo */ }
    try { const e = $('envLink'); e.focus(); e.select(); return document.execCommand('copy'); } catch { return false; }
  }

  // m: ficha do replay guardado; t: segundos desde o começo (abre já no lance)
  async abre(m, t = 0) {
    const c = this.conta();
    this.m = m; this.link = '';
    $('envia').classList.remove('hidden');
    $('envT').textContent = m ? `${m.titulo} · ${m.kills} ${m.kills === 1 ? 'abate' : 'abates'} · ${m.modo}` : '';
    $('envBot').classList.add('hidden'); $('envLink').classList.add('hidden');
    if (!m) return this.diz('Essa partida foi curta demais para virar replay.', true);
    if (c.tipo !== 'servidor') return this.diz('O link de replay funciona no site do jogo. Abra a Resenha Royale por lá, jogue e toque em Enviar.', true);
    this.diz('Preparando o link…');
    try {
      let cod = m.cod && Date.now() - (m.codT || 0) < 13 * 864e5 ? m.cod : null;
      if (!cod) {
        const u = await this.arquivo.bruto(m.id);
        if (!u) throw new Error('Não achei a gravação desta partida');
        const r = await fetch('/api/fita', { method: 'POST', headers: { 'content-type': 'application/octet-stream', 'x-meta': encodeURIComponent(JSON.stringify({ v: m.v, s: m.s, kills: m.kills, win: !!m.win, modo: m.modo, titulo: m.titulo, dura: m.dura, z: !!u.z })) }, body: u.u }), j = await r.json().catch(() => ({}));
        if (!j.c) throw new Error(j.erro || 'Não deu para enviar agora');
        cod = m.cod = j.c; m.codT = Date.now(); this.arquivo.marca(m);
      }
      if (this.m !== m) return;
      this.cod = cod; this.link = `${location.origin}/?r=${cod}${t > 1 ? '&t=' + Math.floor(t) : ''}`;
      $('envLink').value = this.link;
      $('envCla').classList.toggle('hidden', !c.cla); $('envMais').classList.toggle('hidden', !navigator.share);
      $('envBot').classList.remove('hidden'); $('envLink').classList.remove('hidden');
      this.diz('Pronto! Quem abrir o link assiste na hora, sem conta. Vale por 14 dias.');
    } catch (e) { if (this.m === m) this.diz(e.message || 'Não deu para enviar agora', true); }
  }
  async noCla() {
    const b = $('envCla'); b.disabled = true;
    const r = await this.conta().pedeCla({ a: 'fita', r: this.cod });
    b.disabled = false;
    this.diz(r?.erro || 'Enviado! Está na tela do clã, em "Replays do clã".', !!r?.erro);
  }
}
