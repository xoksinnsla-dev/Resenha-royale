// Painéis do dono do jogo: ADM (pessoas, itens, contas) e Admin Abuse (recados e eventos ao vivo).
// Aqui é só a tela: quem confere se a pessoa é mesmo o ADM, a cada pedido, é o servidor.
import { el } from './telas.js';
import { toque } from './hud.js';
import { SKINS } from './characters.js';
import { abriu, PREVIA } from './temporada.js';
import { previa } from './virada.js';
import { ARMAS, BRANCAS, CURAS, MIMOS, PODERES, EVENTOS, PRECOS, nivelDe, RANQUES } from './regras.js';
import { WEAPONS, ITEMS, RARITY } from './config.js';
import { SKINS_ARMA } from './passe.js';

const $ = (id) => document.getElementById(id);
const num = (n) => Number(n || 0).toLocaleString('pt-BR');
const DUR = [[30, '30 s'], [60, '1 min'], [120, '2 min'], [300, '5 min']];
const DOBRO = [[600, '10 min'], [1800, '30 min'], [3600, '1 hora']];
const RAPIDAS = ['BORA RESENHA!', 'Evento começando em 1 minuto!', 'Quem ganhar a próxima ganha R.P. do ADM!', 'Obrigado por jogar!'];

export class Adm {
  constructor({ conta, portraits, icons, ev, audio, abriu, fechou }) {
    Object.assign(this, { conta, portraits, icons, ev, audio, abriu, fechou });
    this.aba = 'adm';
    this.alvo = { id: 'eu' };
    this.rar = 3;
    this.seg = 60;
    this.d = null;
    this.txt = this.busca = this.qtd = '';
    $('bAdm').addEventListener('click', () => this.abre());
    toque($('bAdmJogo'), () => this.abre());
    $('admX').addEventListener('click', () => { this.som(); this.fecha(); });
    document.querySelectorAll('#admAbas button').forEach((b) => b.addEventListener('click', () => { this.som(); this.aba = b.dataset.aba; $('admCorpo').scrollTop = 0; if (this.aba === 'passe') this.pede({ a: 'vendas' }); this.desenha(); }));
    conta.on('admin', (m) => { this.d = m; if (this.aberto) this.desenha(); });
    conta.on('muda', () => this.mostra());
    conta.on('vendas', (m) => { this.fila = m.n; if (m.cfg) { this.v = m; if (this.aberto && this.aba === 'passe') this.desenha(); } this.mostra(); });
    // recado do servidor aparece dentro do painel também
    conta.on('erro', (x) => { if (this.aberto) this.diz(x); });
    this.mostra();
  }
  som() { this.audio.unlock(); this.audio.ui(); }
  mostra() {
    const v = !!this.conta.adm;
    $('bAdm').classList.toggle('hidden', !v);
    $('bAdmJogo').classList.toggle('hidden', !v);
    const n = this.fila ?? this.conta.vendas ?? 0;
    for (const e of document.querySelectorAll('.nVendas')) { e.textContent = n; e.classList.toggle('hidden', !n); }
    if (!v && this.aberto) this.fecha();
  }
  pede(o) { this.conta.pedeAdm(o); }
  abre() {
    if (!this.conta.adm) return;
    this.som();
    this.aberto = true;
    $('adm').classList.remove('hidden');
    this.abriu();
    this.desenha();
    this.pede({ a: 'lista' });
    this.relogio = setInterval(() => { if (!document.activeElement?.matches?.('#adm input')) this.pede({ a: 'lista', busca: this.busca }); }, 6000);
  }
  fecha() {
    clearInterval(this.relogio);
    this.aberto = false;
    document.activeElement?.blur?.();
    $('adm').classList.add('hidden');
    this.fechou();
  }
  diz(x) {
    const e = $('admDiz');
    e.textContent = x;
    e.classList.remove('hidden');
    clearTimeout(this.dizT);
    this.dizT = setTimeout(() => e.classList.add('hidden'), 2600);
  }

  desenha() {
    // não atrapalha quem está digitando
    if (document.activeElement?.matches?.('#adm input')) return;
    document.querySelectorAll('#admAbas button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.aba === this.aba)));
    $('adm').classList.toggle('abuse', this.aba === 'abuse');
    const c = $('admCorpo'), t = c.scrollTop, l = c.querySelector('.admGente'), lt = l?.scrollTop || 0;
    c.replaceChildren(...(this.aba === 'adm' ? this.telaAdm() : this.aba === 'abuse' ? this.telaAbuse() : this.telaPasse()));
    c.scrollTop = t;
    const l2 = c.querySelector('.admGente');
    if (l2) l2.scrollTop = lt;
  }
  bt(t, fn, k = '', extra = {}) { return el('button', { type: 'button', class: 'mini ' + k, ...extra, onclick: (e) => { this.som(); fn(e); } }, t); }
  // ação forte pede um segundo toque
  certeza(t, fn) {
    return this.bt(t, (e) => {
      const b = e.currentTarget;
      if (b.dataset.certeza) { fn(); return; }
      b.dataset.certeza = '1'; b.textContent = 'Toque de novo';
      setTimeout(() => { if (b.isConnected) { delete b.dataset.certeza; b.textContent = t; } }, 3000);
    }, 'nao');
  }
  campo(props, aoEntrar) {
    const i = el('input', { type: 'text', autocomplete: 'off', ...props });
    i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { i.blur(); aoEntrar(); } });
    return i;
  }

  // ---------- painel de ADM ----------
  telaAdm() {
    const d = this.d, a = this.alvo, id = a.id, um = id !== 'eu' && id !== 'todos', p = um ? d?.lista.find((x) => x.id === id) || a : null;
    const eu = this.conta.perfil, nome = id === 'eu' ? 'você' : id === 'todos' ? 'todos online' : p.n;
    const escolhe = (x) => () => { this.som(); this.alvo = x; this.desenha(); };
    const busca = this.campo({ placeholder: 'procurar nick', maxlength: '14', value: this.busca, enterkeyhint: 'search' }, () => { this.busca = busca.value.trim(); this.pede({ a: 'lista', busca: this.busca }); });
    const gente = el('div', { class: 'admEsq' },
      el('div', { class: 'admQuem' },
        el('button', { type: 'button', class: id === 'eu' ? 'on' : '', onclick: escolhe({ id: 'eu' }) }, el('img', { src: this.portraits[eu.skin], alt: '' }), 'Eu'),
        el('button', { type: 'button', class: id === 'todos' ? 'on' : '', onclick: escolhe({ id: 'todos' }) }, el('b', {}, String(d?.on ?? '…')), 'Todos online')),
      el('div', { class: 'busca' }, busca, this.bt('Buscar', () => { this.busca = busca.value.trim(); this.pede({ a: 'lista', busca: this.busca }); }, 'sim')),
      el('div', { class: 'admGente' }, ...(d?.lista || []).filter((x) => !x.eu).map((x) => el('button', { type: 'button', class: 'linha semn' + (x.id === id ? ' eu' : ''), onclick: escolhe({ id: x.id, ...x }) }, el('img', { src: this.portraits[x.s] || '', alt: '' }),
        el('div', {}, el('b', {}, x.n), el('small', {}, x.ban ? 'banido' : x.jogando ? 'jogando agora' : x.on ? 'no lobby' : 'offline', ` · ${num(x.rp)} R.P.`)), el('i', { class: x.on ? 'on' : '' })))),
      el('p', { class: 'nota' }, d ? `${d.on} online · ${d.jogando} em partida · ${num(d.contas)} já jogaram` : 'Buscando jogadores…'));

    const dar = (x) => () => this.pede({ a: 'dar', id, x });
    const armas = el('div', { class: 'admGrade' }, ...[...ARMAS, ...BRANCAS].map((t) => el('button', { type: 'button', style: { '--c': RARITY[this.rar].color }, onclick: () => { this.som(); dar({ k: 'arma', t, r: this.rar })(); } }, el('img', { src: this.icons[t], alt: '' }), WEAPONS[t].name)));
    const rar = el('div', { class: 'seg' }, ...RARITY.map((r, i) => el('button', { type: 'button', 'aria-pressed': String(i === this.rar), onclick: () => { this.som(); this.rar = i; this.desenha(); } }, r.name)));
    const curas = el('div', { class: 'admGrade' }, ...CURAS.map((t) => el('button', { type: 'button', style: { '--c': '#62f08a' }, onclick: () => { this.som(); dar({ k: 'cura', t })(); } }, el('img', { class: 'q', src: this.icons[t], alt: '' }), ITEMS[t].name)));
    const mimos = el('div', { class: 'admBts' }, ...Object.entries(MIMOS).map(([k, t]) => this.bt(t, dar({ k }), k === 'kit' ? 'sim' : '')));
    const liga = this.ligados ||= {}, chave = (t) => id + t;
    const poderes = el('div', { class: 'admBts' }, ...Object.entries(PODERES).map(([t, n]) => {
      const on = id === 'eu' ? this.ev.poderes.has(t) : !!liga[chave(t)];
      return this.bt(n, () => { liga[chave(t)] = !on; dar({ k: 'poder', t, on: on ? 0 : 1 })(); setTimeout(() => this.desenha(), 260); }, on ? 'on' : '', { 'aria-pressed': String(on) });
    }));
    const qtd = this.campo({ inputmode: 'numeric', placeholder: 'quantidade', maxlength: '7', value: this.qtd }, () => {});
    const manda = (a, s) => () => { const n = parseInt(qtd.value.replace(/\D/g, ''), 10) || 0; this.qtd = qtd.value; this.pede({ a, id, n: n * s }); setTimeout(() => this.pede({ a: 'lista', busca: this.busca }), 300); };
    const conta = el('div', {},
      el('div', { class: 'admBts' }, ...[100, 500, 1000, 10000].map((n) => this.bt(`+${num(n)} R.P.`, () => { this.pede({ a: 'rp', id, n }); setTimeout(() => this.pede({ a: 'lista', busca: this.busca }), 300); }, 'ouro'))),
      el('div', { class: 'admQtd' }, qtd, this.bt('Dar R.P.', manda('rp', 1), 'sim'), this.bt('Tirar R.P.', manda('rp', -1), 'nao'), this.bt('Dar no Top', manda('top', 1)), this.bt('Tirar do Top', manda('top', -1)), this.bt('Dar ranque', manda('pr', 1)), this.bt('Tirar ranque', manda('pr', -1))));
    const skins = el('div', { class: 'admSkins' }, ...Object.keys(PRECOS).map((s) => el('button', { type: 'button', 'aria-label': 'Dar ' + SKINS.find((k) => k.id === s).name, onclick: () => { this.som(); this.pede({ a: 'skin', id, skin: s }); } }, el('img', { src: this.portraits[s], alt: '' }))), this.bt('Todos', () => this.pede({ a: 'skin', id, skin: 'todas' }), 'sim'));

    const dir = el('div', { class: 'admDir' },
      el('h4', {}, 'Mandando para ', el('strong', {}, nome), p ? el('small', {}, ` ${RANQUES[nivelDe(p.pr | 0)].nome} · ${num(p.rp)} R.P. · ${num(p.total)} no Top`) : null),
      el('h5', {}, 'Armas'), rar, armas, el('h5', {}, 'Curas e reforços'), curas, mimos,
      el('h5', {}, 'Poderes nesta partida'), poderes, el('h5', {}, 'Na conta'), conta, el('h5', {}, 'Dar personagem'), skins,
      ...(um ? [el('h5', {}, 'Cuidar da resenha'), el('div', { class: 'admBts' }, this.certeza('Tirar da partida', () => this.pede({ a: 'tira', id })), ...(p.ban ? [this.bt('Desbanir', () => this.pede({ a: 'ban', id, h: 0, busca: this.busca }), 'sim')] : [this.certeza('Banir 1 hora', () => this.pede({ a: 'ban', id, h: 1, busca: this.busca })), this.certeza('Banir 1 dia', () => this.pede({ a: 'ban', id, h: 24, busca: this.busca })), this.certeza('Banir para sempre', () => this.pede({ a: 'ban', id, h: 24 * 365 * 20, busca: this.busca }))]), this.certeza('Trocar nick feio', () => this.pede({ a: 'nick', id, busca: this.busca })), this.certeza('Apagar o clã dela', () => this.pede({ a: 'apagacla', id })))] : []),
      ...(id !== 'todos' ? [el('h5', {}, 'Passe da Resenha'), el('div', { class: 'admBts' }, this.bt('Liberar passe pago', () => this.pede({ a: 'darpasse', id, on: 1 }), 'ouro'), this.certeza('Tirar passe pago', () => this.pede({ a: 'darpasse', id, on: 0 })))] : []),
      ...(abriu() ? [] : [el('h5', {}, 'Temporada 1: Ano Novo'), el('p', { class: 'nota' }, 'Abre sozinha para todo mundo no dia 1º de janeiro, à meia-noite. Na prévia, só você vê, neste aparelho, e joga contra bots.'), el('div', { class: 'admBts' }, this.bt(PREVIA ? 'Sair da prévia' : 'Ver a prévia de 2027', () => previa(!PREVIA), 'ouro'))]));
    return [gente, dir];
  }

  // ---------- Admin Abuse ----------
  telaAbuse() {
    const vivos = new Map((this.d?.eventos || []).map((e) => [e.k, e.s]));
    const msg = this.campo({ placeholder: 'recado para todo mundo, ao vivo', maxlength: '140', value: this.txt, enterkeyhint: 'send' }, () => vai());
    msg.addEventListener('input', () => { this.txt = msg.value; });
    const vai = (x = msg.value) => { if (!x.trim()) return this.diz('Escreva a mensagem'); this.pede({ a: 'msg', x }); this.txt = msg.value = ''; };
    const dur = el('div', { class: 'seg' }, ...DUR.map(([s, t]) => el('button', { type: 'button', 'aria-pressed': String(s === this.seg), onclick: () => { this.som(); this.seg = s; this.desenha(); } }, t)));
    const evs = el('div', { class: 'admEvs' }, ...Object.entries(EVENTOS).map(([k, e]) => {
      const on = vivos.has(k);
      return el('button', { type: 'button', class: on ? 'on' : '', style: { '--c': e.cor }, onclick: () => { this.som(); this.pede(on ? { a: 'para', k } : { a: 'evento', k, s: this.seg }); } },
        el('b', {}, e.nome), el('span', {}, on ? `valendo: toque para parar (${vivos.get(k)} s)` : e.txt), e.fixo != null ? el('small', {}, e.fixo ? e.fixo + ' s' : 'na hora') : null);
    }));
    const dob = vivos.has('dobro');
    return [el('div', { class: 'admEsq' },
      el('p', { class: 'admVivo' }, el('b', {}, String(this.d?.on ?? '…')), ' com o jogo aberto agora'),
      el('div', { class: 'busca' }, msg, this.bt('ENVIAR', () => vai(), 'sim')),
      el('div', { class: 'admBts' }, ...RAPIDAS.map((x) => this.bt(x, () => vai(x)))),
      el('h5', {}, 'Presente para todos online'),
      el('div', { class: 'admBts' }, ...[50, 100, 500].map((n) => this.certeza(`+${n} R.P.`, () => this.pede({ a: 'rp', id: 'todos', n }))), this.bt('Kit lendário', () => this.pede({ a: 'dar', id: 'todos', x: { k: 'kit' } }), 'sim')),
      el('h5', {}, 'R.P. em dobro'),
      el('div', { class: 'admBts' }, ...(dob ? [this.bt(`Parar (faltam ${Math.ceil(vivos.get('dobro') / 60)} min)`, () => this.pede({ a: 'para', k: 'dobro' }), 'nao')] : DOBRO.map(([s, t]) => this.bt(t, () => this.pede({ a: 'evento', k: 'dobro', s }), 'ouro'))))),
    el('div', { class: 'admDir' }, el('h5', {}, 'Quanto tempo dura'), dur, el('h5', {}, 'Eventos ao vivo para todos'), evs, this.bt('PARAR TUDO', () => this.pede({ a: 'para' }), 'nao'))];
  }

  // ---------- vendas do passe ----------
  telaPasse() {
    const v = this.v, reais = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    if (!v) return [el('div', { class: 'admEsq' }, el('p', { class: 'nota' }, 'Buscando as vendas…')), el('div', { class: 'admDir' })];
    const k = v.cfg, chave = this.campo({ placeholder: 'sua chave Pix', maxlength: '80', value: this.pixC ?? k.chave }, () => {}), nome = this.campo({ placeholder: 'nome que aparece no Pix', maxlength: '25', value: this.pixN ?? k.nome }, () => {});
    chave.addEventListener('input', () => { this.pixC = chave.value; }); nome.addEventListener('input', () => { this.pixN = nome.value; });
    const salva = (on) => { this.pede({ a: 'venda', on, chave: chave.value.trim(), nome: nome.value, preco: k.preco }); this.pixC = this.pixN = undefined; };
    return [el('div', { class: 'admEsq' },
      el('p', { class: 'admVivo' }, el('b', {}, String(v.pagos)), ` ${v.pagos === 1 ? 'passe vendido' : 'passes vendidos'} · ${reais(v.soma)}`),
      el('h5', {}, 'Para onde vai o dinheiro'), chave, nome,
      el('div', { class: 'admBts' }, this.bt(k.on ? 'Salvar' : `Salvar e vender por ${reais(k.preco)}`, () => salva(true), 'sim'), k.on ? this.certeza('Parar de vender', () => salva(false)) : null),
      el('p', { class: 'nota' }, k.auto ? 'Mercado Pago ligado: o passe libera sozinho e o dinheiro cai na sua conta do Mercado Pago.' : k.on ? 'À venda. O dinheiro cai direto na sua chave Pix. Quando alguém avisar que pagou, confira no app do banco e aprove aqui.' : 'Ainda não está à venda. A chave aparece para quem for pagar. Telefone: comece com +55.')),
    el('div', { class: 'admDir' }, el('h5', {}, v.fila.length ? 'Dizem que pagaram: confira no banco antes de aprovar' : 'Nenhum pagamento para conferir'),
      ...v.fila.map((x) => {
        const quando = new Date(x.t).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
        return el('div', { class: 'linha semn' }, el('img', { src: this.portraits[x.s] || '', alt: '' }),
          el('div', {}, el('b', {}, x.n), el('small', {}, `${reais(x.valor)} de ${x.quem || '?'} · ${quando} · ${x.id}`)),
          el('div', {}, ...(x.auto ? [el('small', {}, 'automático')] : [this.bt('Recebi', () => this.pede({ a: 'pago', id: x.id }), 'sim'), this.certeza('Não caiu', () => this.pede({ a: 'naopago', id: x.id }))])));
      }))];
  }
}
