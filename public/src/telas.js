// Folhas do lobby: Personagens (loja), Ranqueada, Top, Amigos e Conta.
import { SKINS } from './characters.js';
import { POWERS } from './powers.js';
import { maisTelas, brasao } from './telas2.js';
import { PRECOS, HABILIDADES, RANQUES, TIMES, nivelDe, limpaNick, RP } from './regras.js';

const $ = (id) => document.getElementById(id);
export const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') e.className = v;
    else if (k === 'style') for (const [n, x] of Object.entries(v)) e.style.setProperty(n, x);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'hidden' || k === 'disabled') e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.filter((x) => x != null));
  return e;
};
const NS = 'http://www.w3.org/2000/svg';
const DENTRO = [
  '<path d="M13 27l11-9 11 9v7l-11-9-11 9z"/>',
  '<path d="M13 22l11-9 11 9v6l-11-9-11 9zM13 34l11-9 11 9v6l-11-9-11 9z"/>',
  '<path d="M24 12l4 9 10 1-7.500 6.500 2.200 9.700L24 33l-8.700 5.200 2.200-9.700L10 22l10-1z"/>',
  '<path d="M15 16h18l6 8-15 18L9 24z"/><path d="M15 16l9 26 9-26M9 24h30" fill="none" stroke="#1a1433" stroke-opacity=".45" stroke-width="1.800"/>',
  '<path d="M12 12c-5 2-7 8-4 14 1-5 3-7 7-7zM36 12c5 2 7 8 4 14-1-5-3-7-7-7z"/><path d="M15 17h18l-2.500 14L24 41l-6.500-10z"/><path d="M19.500 24.500h2.500M26 24.500h2.500M22 35h4" stroke="#1a1433" stroke-width="2.200" stroke-linecap="round" fill="none"/>',
  '<path d="M9 18l8 6 7-13 7 13 8-6-4 17H13z"/><path d="M13 38h22v4H13z"/>',
].map((s) => s.replace(/00(?=\D)/g, ''));
// brasão do ranque: escudo na cor do nível com o símbolo dentro
export function emblema(n) {
  const s = document.createElementNS(NS, 'svg'), c = RANQUES[n].cor;
  s.setAttribute('viewBox', '0 0 48 54');
  s.setAttribute('class', 'emb');
  s.innerHTML = `<path d="M24 1.500 46 8v20c0 13-9 21-22 25C11 49 2 41 2 28V8z" fill="#1a1433" stroke="none"/><path d="M24 5 42.500 10.500V28c0 11-7.500 17.800-18.500 21.400C13 45.800 5.500 39 5.500 28V10.500z" fill="${c}" stroke="none"/><path d="M24 5 5.500 10.500V28c0 11 7.500 17.800 18.500 21.400z" fill="#fff" fill-opacity=".2" stroke="none"/><g fill="#fff7ea" stroke="none">${DENTRO[n]}</g>`;
  return s;
}
const RARO = (p) => (p >= 1000 ? '#ffc23a' : p >= 500 ? '#c58bff' : p >= 200 ? '#7cc0ff' : '#cdd5e0');
const num = (n) => Number(n || 0).toLocaleString('pt-BR');
const LOGINS = { google: 'Google', epic: 'Epic Games', discord: 'Discord' };
const ICONE = {
  google: '<svg viewBox="0 0 24 24" width="18" height="18" style="stroke:none"><path fill="#4285f4" d="M22.500 12.200c0-.800-.100-1.500-.200-2.200H12v4.300h5.900a5 5 0 0 1-2.200 3.300v2.800h3.500c2.100-1.900 3.300-4.800 3.300-8.200z"/><path fill="#34a853" d="M12 23c3 0 5.500-1 7.300-2.600l-3.500-2.800c-1 .700-2.200 1.100-3.800 1.100-2.900 0-5.300-1.900-6.200-4.600H2.200v2.900A11 11 0 0 0 12 23z"/><path fill="#fbbc05" d="M5.800 14.100a6.600 6.600 0 0 1 0-4.200V7H2.200a11 11 0 0 0 0 9.900z"/><path fill="#ea4335" d="M12 5.400c1.600 0 3.100.600 4.200 1.700l3.100-3.100A11 11 0 0 0 2.200 7l3.600 2.900C6.700 7.300 9.100 5.400 12 5.400z"/></svg>',
  epic: '<svg viewBox="0 0 24 24" width="18" height="18" style="stroke:none"><path fill="#fff" d="M4 2h16v15.500L12 22l-8-4.500z"/><path fill="#121212" d="M7 5h4v1.800H9V9h1.800v1.700H9v2.500h2V15H7zM12.500 5H15a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-.600v4h-1.900zm1.900 1.700v2.600h.500c.200 0 .300-.100.300-.300V7c0-.200-.100-.300-.300-.300z"/></svg>',
  discord: '<svg viewBox="0 0 24 24" width="19" height="19" style="stroke:none"><path fill="#fff" d="M19.500 5.300A17 17 0 0 0 15.300 4l-.500 1.100a15 15 0 0 0-5.600 0L8.700 4a17 17 0 0 0-4.200 1.300C1.800 9.300 1.100 13.200 1.500 17a17 17 0 0 0 5.200 2.600l1.100-1.800-1.700-.800.400-.300a12 12 0 0 0 11 0l.400.300-1.700.800 1.100 1.800a17 17 0 0 0 5.200-2.600c.500-4.400-.700-8.300-3-11.700zM8.700 14.700c-1 0-1.800-.900-1.800-2s.800-2 1.800-2 1.900.900 1.800 2c0 1.100-.800 2-1.800 2zm6.600 0c-1 0-1.800-.900-1.800-2s.800-2 1.800-2 1.900.900 1.800 2c0 1.100-.800 2-1.800 2z"/></svg>',
};
for (const k in ICONE) ICONE[k] = ICONE[k].replace(/(\.\d)00/g, '$1');

export class Telas {
  constructor(lobby) { this.l = lobby; this.aberta = null; }

  abre(nome) {
    this.aberta = nome;
    $('folha').classList.toggle('hidden', !nome);
    $('folha').classList.toggle('larga', nome === 'passe');
    $('lobby').classList.toggle('folheando', !!nome);
    $('jogo').classList.toggle('hidden', !!nome && $('app').classList.contains('land'));
    document.querySelectorAll('#menu button').forEach((b) => b.classList.toggle('on', b.dataset.tela === nome));
    // fora da loja, no palco fica quem está em uso
    if (nome !== 'loja') this.l.mostraArma(null);
    else if (this.lojaAba === 'armas') this.l.mostraArma(this.armaSel || 'ouro');
    if (nome !== 'loja' && this.l.active && this.l.shown !== this.l.conta.perfil.skin) this.l.view(this.l.conta.perfil.skin, false);
    if (!nome) return;
    $('folhaT').textContent = { passe: 'Passe da Resenha', loja: 'Loja', ranque: 'Ranqueada', top: 'Top da resenha', replays: 'Replays', amigos: 'Amigos e clã', conta: 'Sua conta' }[nome];
    $('corpo').scrollTop = 0;
    this[nome]();
  }
  // redesenha a folha aberta quando algo muda, sem atrapalhar quem está digitando
  refaz(...nomes) {
    if (!this.aberta || (nomes.length && !nomes.includes(this.aberta))) return;
    if (document.activeElement?.matches?.('#corpo input')) return;
    this[this.aberta]();
  }
  poe(...kids) { const t = $('corpo').scrollTop; $('corpo').replaceChildren(...kids.filter(Boolean)); $('corpo').scrollTop = t; }
  som() { this.l.audio.unlock(); this.l.audio.ui(); }

  // ---------- personagens ----------
  loja() {
    if (this.lojaAba === 'armas') return this.armas();
    const l = this.l, c = l.conta, p = c.perfil, sel = l.shown;
    const grade = el('div', { id: 'skins', role: 'radiogroup', 'aria-label': 'Personagens' }, ...Object.keys(PRECOS).map((id) => {
      const s = SKINS.find((k) => k.id === id), tem = c.tem(id), uso = p.skin === id;
      return el('button', { type: 'button', class: 'card' + (tem ? '' : ' fechado') + (uso ? ' uso' : ''), role: 'radio', 'aria-checked': String(id === sel), 'data-skin': id, style: { '--c': s.ui, '--r': tem ? '#3fe08f' : RARO(PRECOS[id]) }, onclick: () => { l.view(id, true); this.loja(); } },
        el('img', { src: l.portraits[id], alt: '' }), el('span', {}, s.name), el('em', {}, tem ? 'SEU' : num(PRECOS[id]) + ' R.P.'));
    }));
    const preco = PRECOS[sel], falta = preco - p.rp, tem = c.tem(sel);
    const botao = el('button', { type: 'button', class: 'big', disabled: (tem && p.skin === sel) || (!tem && falta > 0) || !!this.ocupado, onclick: () => this.compra(sel, tem) },
      tem ? (p.skin === sel ? 'EM USO' : 'USAR') : falta > 0 ? `FALTAM ${num(falta)}` : `COMPRAR · ${num(preco)}`);
    const pets = el('div', { class: 'seg', 'aria-label': 'Pets' }, ...[['petAdm', 'Dog do ADM: mais dano com pouca vida'], ['petOrelha', 'Orelha: salva você uma vez']].map(([k, t]) => el('button', { type: 'button', 'aria-pressed': String(l.settings[k] !== false), onclick: () => { this.som(); l.settings[k] = l.settings[k] === false; l.placeDogs(); l.onChange(); l.conta.avisaPets?.(l.pets); this.loja(); } }, t)));
    this.poe(this.lojaAbas('gente'), grade, el('h4', {}, 'Pets que vão com você'), pets,
      el('div', { id: 'ficha' }, el('b', {}, POWERS[sel].name), el('p', {}, HABILIDADES[sel]),
        el('div', {}, botao, tem ? null : el('button', { type: 'button', class: 'mini', onclick: () => { this.som(); l.play(sel); } }, 'Testar no treino'))));
  }
  async compra(id, tem) {
    this.som();
    if (this.ocupado) return;
    this.ocupado = true;
    const r = await (tem ? this.l.conta.usa(id) : this.l.conta.compra(id));
    this.ocupado = false;
    if (r?.erro) this.l.recado(r.erro);
    else if (!tem) { this.l.audio.chest(null); this.l.effects?.confetti(this.l.spot, 90); this.l.cheer(); this.l.recado('Personagem comprado!'); }
    this.refaz('loja');
  }

  // ---------- ranqueada ----------
  ranque() {
    const p = this.l.conta.perfil, n = nivelDe(p.pr), r = RANQUES[n], q = RANQUES[n + 1], k = q ? (p.pr - r.min) / (q.min - r.min) : 1;
    this.poe(
      el('div', { id: 'meuRank', style: { '--tc': r.cor } }, emblema(n), el('b', {}, r.nome), el('div', { class: 'trilho' }, el('i', { style: { width: Math.max(3, Math.round(k * 100)) + '%' } })),
        el('span', {}, q ? `${p.pr} pontos · faltam ${q.min - p.pr} para ${q.nome}` : `${p.pr} pontos · o topo da resenha`)),
      el('div', { id: 'ranques' }, ...RANQUES.map((x, i) => el('div', { class: i === n ? 'on' : '', style: { '--tc': x.cor } }, emblema(i), x.nome, el('small', {}, `${x.min}+`)))),
      el('p', { class: 'nota' }, `Chegar longe e eliminar gente dá pontos; sair cedo tira. Quanto maior o ranque, mais difícil subir. Vencer uma ranqueada também dá ${RP.ranqueada} R.P., mais ${RP.abate} por eliminação.`),
      el('button', { type: 'button', class: 'big', onclick: () => { this.som(); document.querySelector('#modos [data-modo="ranqueada"]').click(); this.abre(null); this.l.play(); } }, 'JOGAR RANQUEADA'));
  }

  // ---------- top ----------
  async top() {
    const c = this.l.conta, ordem = this.ordem ||= 'rp', vez = (this.vez = (this.vez || 0) + 1);
    const abas = el('div', { class: 'seg' }, ...[['rp', 'Mais R.P.'], ['pr', 'Maior ranque'], ['cla', 'Clãs']].map(([o, t]) => el('button', { type: 'button', 'aria-pressed': String(o === ordem), onclick: () => { this.som(); this.ordem = o; this.lista = null; this.top(); } }, t)));
    if (!this.lista) this.poe(abas, el('p', { class: 'nota' }, 'Buscando a lista…'));
    const lista = await c.top(ordem);
    if (vez !== this.vez || this.aberta !== 'top') return;
    this.lista = lista;
    if (ordem === 'cla') return this.poe(abas, el('div', { class: 'lista' }, ...lista.filter((x) => x.sigla).map((x, i) => el('div', { class: 'linha' + (c.cla?.id === x.id ? ' eu' : '') }, el('i', {}, String(i + 1)), brasao(x.s, x.c), el('div', {}, el('b', {}, `${x.nome} [${x.sigla}]`), el('small', {}, `${x.gente}/30 pessoas`)), el('strong', {}, num(x.pontos))))), el('p', { class: 'nota' }, c.tipo === 'servidor' ? 'Os pontos somam o que cada pessoa ganhou em partida depois de entrar no clã.' : 'O Top de clãs aparece no site do jogo.'));
    lista.sort((a, b) => (ordem === 'pr' ? b.pr - a.pr : b.total - a.total));
    this.poe(abas, el('div', { class: 'lista' }, ...lista.slice(0, 100).map((x, i) => {
      const n = nivelDe(x.pr | 0);
      return el('div', { class: 'linha' + (x.eu ? ' eu' : '') }, el('i', {}, String(x.pos || i + 1)), el('img', { src: this.l.portraits[x.s] || '', alt: '' }),
        el('div', {}, el('b', {}, x.n), el('small', {}, emblema(n), `${RANQUES[n].nome} · ${num(x.v)} ${x.v === 1 ? 'vitória' : 'vitórias'}`)), el('strong', {}, ordem === 'pr' ? num(x.pr) : num(x.total)));
    })),
      lista.length < 2 && c.tipo !== 'servidor' ? el('p', { class: 'nota' }, 'O Top com todos os jogadores aparece no site do jogo. Aqui entram você e quem estiver na mesma sala.') : null,
      el('p', { class: 'nota' }, 'O Top soma todo R.P. que você já ganhou. Comprar personagem não derruba a sua posição.'));
  }

  // ---------- amigos ----------
  amigosLinha(a, ...acoes) {
    const n = nivelDe(a.pr | 0);
    return el('div', { class: 'linha semn' }, el('img', { src: this.l.portraits[a.s] || '', alt: '' }),
      el('div', {}, el('b', {}, a.n), el('small', {}, emblema(n), a.on ? el('span', { class: 'ok' }, a.jogando ? 'jogando agora' : 'online') : 'offline')), el('div', {}, ...acoes));
  }
  amigos() {
    if (this.amigosAba === 'cla') return this.cla();
    const c = this.l.conta, kids = [this.amigosAbas('amigos')], bt = (t, k, fn) => el('button', { type: 'button', class: 'mini ' + k, onclick: () => { this.som(); fn(); } }, t);
    const time = c.grupo?.membros.filter((m) => !m.eu) || [], junto = new Set(time.map((m) => m.id));
    const chama = (a) => (junto.has(a.id) ? el('span', { class: 'ok' }, 'no seu time') : a.on && !a.jogando && time.length < 3 ? bt('Chamar pro time', 'sim', () => { c.convida(a.id); this.l.recado(`Convite enviado para ${a.n}`); }) : null);
    if (time.length) kids.push(el('div', { class: 'convida' }, el('span', {}, `Seu ${TIMES[time.length + 1].toLowerCase()}: você, ${time.map((m) => m.n).join(', ')}`), bt('Sair do time', 'nao', () => { c.sairGrupo(); this.refaz('amigos'); })));
    if (c.tipo === 'local') {
      kids.push(el('p', {}, 'Amigos, convites e time com gente de verdade precisam do jogo online.'), el('p', { class: 'nota' }, 'No site do jogo você adiciona pelo nick, vê quem está online e chama pro time. Offline, seu time é completado com bots.'));
    } else if (c.tipo === 'sala') {
      kids.push(el('h4', {}, c.amigos.length ? 'Com o jogo aberto agora' : 'Ninguém mais com o jogo aberto agora'), el('div', { class: 'lista' }, ...c.amigos.map((a) => this.amigosLinha(a, chama(a)))),
        el('div', { class: 'convida' }, el('span', {}, 'Convidar alguém para este jogo:'), document.createElement('claude-share')),
        el('p', { class: 'nota' }, 'Aqui no Claude aparece quem você convidou por e-mail e está logado, ou outro aparelho seu. Para jogar com todo mundo, use o site do jogo.'));
    } else {
      const campo = el('input', { type: 'text', id: 'buscaNick', maxlength: '14', placeholder: 'nick do amigo', autocomplete: 'off', enterkeyhint: 'send' });
      const pede = () => { const n = limpaNick(campo.value); if (!n) return; c.pedeAmigo(n); campo.value = ''; campo.blur(); };
      campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') pede(); });
      kids.push(el('div', { class: 'busca' }, campo, el('button', { type: 'button', class: 'mini sim', onclick: () => { this.som(); pede(); } }, 'Adicionar')));
      if (c.pedidos.length) kids.push(el('h4', {}, 'Querem ser seus amigos'), el('div', { class: 'lista' }, ...c.pedidos.map((a) => this.amigosLinha(a, bt('Aceitar', 'sim', () => c.aceita(a.id)), bt('Recusar', 'nao', () => c.remove(a.id))))));
      kids.push(el('h4', {}, c.amigos.length ? 'Seus amigos' : 'Adicione pelo nick para jogarem juntos'), el('div', { class: 'lista' }, ...c.amigos.map((a) => this.amigosLinha(a, chama(a), bt('Tirar', 'nao', () => c.remove(a.id))))));
      if (c.convidado) kids.push(el('p', { class: 'nota' }, 'Você está como convidado. Crie uma conta para não perder os amigos se trocar de aparelho.'));
    }
    this.poe(...kids);
  }

  // ---------- conta ----------
  conta() {
    const c = this.l.conta, p = c.perfil, kids = [];
    const nick = el('input', { type: 'text', id: 'nick', maxlength: '14', placeholder: 'como te chamam?', autocomplete: 'off', value: p.nick || '' });
    const salva = async () => { const v = limpaNick(nick.value); if (!v || v === p.nick) return; const r = await c.salvaNick(v); this.l.recado(r?.erro || 'Nick salvo'); };
    nick.addEventListener('change', salva);
    nick.addEventListener('keydown', (e) => { if (e.key === 'Enter') nick.blur(); });
    kids.push(el('h4', {}, 'Nick'), el('div', { class: 'busca' }, nick, el('button', { type: 'button', class: 'mini sim', onclick: () => { this.som(); nick.blur(); } }, 'Salvar')));
    if (c.tipo === 'servidor') {
      if (c.convidado) {
        const n = el('input', { type: 'text', id: 'cNick', maxlength: '14', placeholder: 'nick', autocomplete: 'username' }), s = el('input', { type: 'password', id: 'cSenha', maxlength: '64', placeholder: 'senha (6 ou mais)', autocomplete: 'current-password' });
        const vai = (f) => async () => { this.som(); const r = await c[f](limpaNick(n.value || p.nick), s.value); s.value = ''; this.l.recado(r.erro || (f === 'cria' ? 'Conta criada: seu progresso está salvo' : 'Bem-vindo de volta!')); if (!r.erro) { document.activeElement?.blur?.(); this.conta(); this.l.view(c.perfil.skin, false); } };
        kids.push(el('h4', {}, 'Entre para salvar seu progresso'), this.botoesLogin(c), el('h4', {}, 'Ou crie uma conta com senha'), el('div', { class: 'form' }, n, s, el('button', { type: 'button', class: 'mini sim', onclick: vai('cria') }, 'Criar conta'), el('button', { type: 'button', class: 'mini', onclick: vai('entraConta') }, 'Já tenho conta')),
          el('p', { class: 'nota' }, 'Não pedimos e-mail, então não dá para recuperar a senha: guarde bem.'));
      } else kids.push(el('p', { class: 'ok' }, 'Conta ligada' + (c.ligados.length ? ': ' + c.ligados.map((x) => LOGINS[x] || 'senha').join(', ') : '')), this.botoesLogin(c), this.dono(c), el('button', { type: 'button', class: 'mini nao', onclick: async () => { this.som(); await c.sai(); this.conta(); this.l.view(c.perfil.skin, false); } }, 'Sair da conta'));
    } else kids.push(el('h4', {}, 'Entrar com'), this.botoesLogin(c), el('p', { class: 'nota' }, 'Google, Epic Games e conta com senha funcionam no site do jogo. Aqui o progresso fica salvo neste aparelho.'));
    kids.push(el('h4', {}, 'Suas partidas'), el('div', { class: 'stats' }, ...[[p.partidas, 'partidas'], [p.vitorias, 'vitórias'], [p.abates, 'abates'], [p.melhor ? '#' + p.melhor : '—', 'melhor']].map(([v, t]) => el('div', {}, el('b', {}, String(v)), t))),
      c.tipo === 'servidor' ? el('div', { class: 'busca' }, el('a', { href: '/privacidade.html', class: 'nota' }, 'O que o jogo guarda sobre você'), el('button', { type: 'button', class: 'mini nao', onclick: async (e) => {
        this.som();
        const b = e.currentTarget;
        if (!b.dataset.certeza) { b.dataset.certeza = '1'; b.textContent = 'Apagar TUDO mesmo?'; setTimeout(() => { delete b.dataset.certeza; b.textContent = 'Apagar conta'; }, 4000); return; }
        const r = await c.apaga(); this.l.recado(r?.erro || 'Conta apagada'); this.conta(); this.l.view(c.perfil.skin, false);
      } }, 'Apagar conta')) : null,
      el('p', { class: 'nota' }, 'Fan game não oficial, feito para a resenha. Sem ligação com os criadores nem com as marcas citadas.'));
    this.poe(...kids);
  }
  // entrada do dono do jogo: a chave secreta fica na Cloudflare e o servidor confere
  dono(c) {
    if (c.adm) return el('p', { class: 'ok' }, 'Você é o ADM: use a coroa ADM no topo do lobby e dentro da partida.');
    if (!this.pedeChave) return el('button', { type: 'button', class: 'mini', onclick: () => { this.som(); this.pedeChave = true; this.conta(); } }, 'Sou o dono do jogo');
    const s = el('input', { type: 'password', maxlength: '200', placeholder: 'chave de ADM', autocomplete: 'off' });
    const vai = async () => { const v = s.value; if (!v) return; s.value = ''; s.blur(); const r = await c.viraAdm(v); this.l.recado(r.erro || 'Pronto: você é o ADM!'); if (!r.erro) { this.pedeChave = false; this.l.audio.victory(); this.conta(); } };
    s.addEventListener('keydown', (e) => { if (e.key === 'Enter') vai(); });
    return el('div', { class: 'busca' }, s, el('button', { type: 'button', class: 'mini sim', onclick: () => { this.som(); vai(); } }, 'Entrar como ADM'));
  }
  botoesLogin(c) {
    return el('div', { class: 'lig' }, ...Object.entries(LOGINS).map(([k, t]) => {
      const pode = c.tipo === 'servidor' && c.logins.includes(k), ja = c.ligados?.includes(k);
      const b = el('button', { type: 'button', 'data-l': k, disabled: !pode || ja, onclick: () => { this.som(); location.href = '/api/login/' + k; } });
      b.innerHTML = ICONE[k];
      b.append(el('span', {}, t, c.tipo === 'servidor' && !pode ? el('small', {}, 'em breve') : ja ? el('small', {}, 'ligado') : null));
      return b;
    }));
  }
}
maisTelas(Telas, el, emblema);
