// Mais folhas do lobby: Passe da Resenha e missões, skins de arma, clãs e a tela do Pix.
import { CACHORROS, LEVA } from './matilha.js';
import { SKINS_ARMA, NIVEIS, XP_NIVEL, PREMIO_MISSAO, PREMIO_TODAS, nivelPasse, premioNivel, textoMissao, temporadaDe, armasDaLoja } from './passe.js';
import { FESTA, PREVIA, nomeDa } from './temporada.js';
import { WEAPONS } from './config.js';
import { VERSAO, limpaNick, nivelDe, armasX1, X1, VALE, valorX1 } from './regras.js';
import { ARENAS } from './x4.js';

const $ = (id) => document.getElementById(id);
const num = (n) => Number(n || 0).toLocaleString('pt-BR');
const RARO = (p) => (p >= 1000 ? '#ffc23a' : p >= 500 ? '#c58bff' : p >= 200 ? '#7cc0ff' : '#cdd5e0');
const reais = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const NS = 'http://www.w3.org/2000/svg';

// ---------------------------------------------------------------- brasão de clã
export const CORES_CLA = ['#ff3d73', '#ffd23f', '#3b5bff', '#3fe08f', '#a45cff', '#ff8c42', '#37d6ff', '#e8ecf5', '#8a5a2e', '#2b2b3a'];
export const SIMBOLOS = [
  '<path d="M12 3l2.7 5.6 6.1.8-4.500 4.200 1.100 6.100L12 16.800 6.600 19.700l1.100-6.100L3.200 9.400l6.100-.8z"/>',
  '<path d="M3.500 7l4.500 3.500L12 4l4 6.500L20.500 7l-2 11h-13z"/>', '<path d="M13.500 2.500L5 13.500h5.500L9 21.500 19 9.500h-6z"/>',
  '<path d="M12 2.500c1 3.500 5.500 5.500 5.500 11a5.500 5.500 0 0 1-11 0c0-2.500 1.300-3.700 2.200-5.500.8 1 1.200 1.800 1.300 3C11.800 9 12.500 6 12 2.500z"/>',
  '<path d="M12 3a8 8 0 0 0-8 8c0 3 1.500 5 3.500 6.200V21h9v-3.800C18.500 16 20 14 20 11a8 8 0 0 0-8-8zM9 9.500a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm6 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM12 14l1.300 2.200h-2.600z" fill-rule="evenodd"/>',
  '<path d="M12 20.500S3.500 15 3.500 9.300A4.600 4.600 0 0 1 12 6.700a4.600 4.600 0 0 1 8.500 2.600C20.500 15 12 20.500 12 20.500z"/>',
  '<path d="M20.500 3.500l-1 4.500-9 9 1.500 1.500-1.500 1.500-2-2L5.500 21 3 18.500 6 15.500l-2-2 1.500-1.500L7 13.500l9-9z"/>',
  '<path d="M12 2.500l8 3v6c0 5-3.500 8.500-8 10-4.500-1.500-8-5-8-10v-6z"/>', '<path d="M6.500 4h11L22 9.500 12 21 2 9.500z"/>',
  '<path d="M12 11.500c3 0 5.500 2.800 5.500 5.300 0 2-1.500 3.200-3.300 2.700-1.500-.4-2.900-.4-4.400 0-1.800.5-3.300-.7-3.300-2.700 0-2.500 2.500-5.300 5.500-5.300zM5 8a2 2.600 0 1 1 0 5 2 2.600 0 0 1 0-5zm14 0a2 2.600 0 1 1 0 5 2 2.600 0 0 1 0-5zM9.300 3.500a2 2.700 0 1 1 0 5.400 2 2.700 0 0 1 0-5.400zm5.400 0a2 2.700 0 1 1 0 5.400 2 2.700 0 0 1 0-5.400z"/>',
  '<path d="M15.500 3.200A9 9 0 1 0 20.800 15 7.500 7.500 0 0 1 15.500 3.200z"/>', '<path d="M12 2c3.500 2.500 5 6 5 9.500l2.500 3V19L15 17.500h-6L4.500 19v-4.500l2.500-3C7 8 8.500 4.500 12 2zm0 6.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM10 19h4l-2 3.500z" fill-rule="evenodd"/>',
].map((s) => s.replace(/(\.\d)00(?=\D)/g, '$1').replace(/(\.\d)00/g, '$1'));
export function brasao(s, c, classe = 'bras') {
  const e = document.createElementNS(NS, 'svg'), cor = CORES_CLA[c % 10], claro = [1, 3, 6, 7].includes(c % 10);
  e.setAttribute('viewBox', '0 0 24 24'); e.setAttribute('class', classe);
  e.innerHTML = `<rect x="0" y="0" width="24" height="24" rx="7" fill="${cor}" stroke="none"/><g transform="translate(3.600 3.600) scale(.7)" fill="${claro ? '#1a1433' : '#fff7ea'}" stroke="none">${SIMBOLOS[s % 12]}</g>`;
  return e;
}

// junta estes métodos aos das outras folhas
export function maisTelas(Telas, el, emblema) {
  const abas = (t, atual, lista) => el('div', { class: 'seg abas' }, ...lista.map(([k, nome, fn]) => el('button', { type: 'button', 'aria-pressed': String(k === atual), onclick: () => { t.som(); fn(); } }, nome)));

  Object.assign(Telas.prototype, {
    // ---------- replays guardados neste aparelho ----------
    async replays() {
      const L = this.l, corpo = $('corpo');
      $('folhaT').textContent = 'Replays';
      if (!corpo.querySelector('.repLinhaL')) corpo.replaceChildren(el('p', { class: 'vazio' }, 'Procurando…'));
      const l = await L.arquivo.lista();
      if (this.aberta !== 'replays') return;
      const quando = (t) => { const d = new Date(t), h = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? 'hoje, ' + h : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ', ' + h; };
      corpo.replaceChildren(...(l.length ? l.map((m) => el('div', { class: 'repLinhaL' + (m.win ? ' win' : '') },
        el('img', { src: L.portraits[m.s] || '', alt: '' }),
        el('div', {}, el('b', {}, m.titulo), el('span', {}, `${m.kills} ${m.kills === 1 ? 'abate' : 'abates'} · ${m.modo} · ${Math.floor(m.dura / 60)}:${String(m.dura % 60).padStart(2, '0')} · ${quando(m.id)}`)),
        el('button', { type: 'button', class: 'mini sim', onclick: (e) => { this.som(); e.target.disabled = true; e.target.textContent = 'Abrindo…'; L.abreReplay(m.id, m); } }, 'Assistir'),
        el('button', { type: 'button', class: 'mini', onclick: () => { this.som(); L.envia(m); } }, 'Enviar'),
        el('button', { type: 'button', class: 'mini fora', 'aria-label': 'Apagar replay', onclick: async () => { this.som(); await L.arquivo.apaga(m.id); this.replays(); } }, '×')))
        : [el('p', { class: 'vazio' }, 'Jogue uma partida: ela aparece aqui para você rever inteira, com câmera livre.')]),
        el('p', { class: 'nota' }, 'As 6 últimas partidas ficam guardadas neste aparelho. Em Enviar você manda no WhatsApp, no Discord ou no clã.'));
    },
    abas(atual, lista) { return abas(this, atual, lista); },

    // ---------- loja: skins de arma ----------
    armas() {
      const l = this.l, c = l.conta, ex = c.ex, sel = (this.armaSel ||= 'ouro'), s = SKINS_ARMA[sel], tem = c.temArma(sel), uso = ex.uso[s.arma] === sel, falta = (s.preco || 0) - c.perfil.rp;
      const cartao = (id) => {
        const k = SKINS_ARMA[id], meu = c.temArma(id), usa = ex.uso[k.arma] === id;
        return el('button', { type: 'button', class: 'warma' + (meu ? '' : ' fechado') + (usa ? ' uso' : ''), role: 'radio', 'aria-checked': String(id === sel), style: { '--r': meu ? '#3fe08f' : k.passe ? (k.passe === 'p' ? '#ffd23f' : '#37d6ff') : '#cdd5e0' }, onclick: () => { this.som(); this.armaSel = id; l.mostraArma(id); this.armas(); } },
          el('img', { src: l.icons[id] || '', alt: '' }), el('span', {}, k.nome), el('em', {}, meu ? (usa ? 'EM USO' : 'SUA') : k.passe ? (k.passe === 'p' ? 'PASSE PAGO' : 'PASSE') : num(k.preco) + ' R.P.'));
      };
      const botao = tem ? el('button', { type: 'button', class: 'big', onclick: () => this.pegaArma(uso ? { a: 'tira', tipo: s.arma } : { a: 'usa', id: sel }) }, uso ? 'TIRAR' : 'USAR')
        : s.passe ? el('button', { type: 'button', class: 'big', onclick: () => { this.som(); this.abre('passe'); } }, 'VER O PASSE')
          : el('button', { type: 'button', class: 'big', disabled: falta > 0 || !!this.ocupado, onclick: () => this.pegaArma({ a: 'compra', id: sel }, true) }, falta > 0 ? `FALTAM ${num(falta)}` : `COMPRAR · ${num(s.preco)}`);
      this.poe(this.lojaAbas('armas'), el('div', { id: 'armas', role: 'radiogroup', 'aria-label': 'Skins de arma' }, ...armasDaLoja(FESTA ? 99 : undefined).map(cartao)),
        el('div', { id: 'ficha' }, el('b', {}, s.nome), el('p', {}, `Aparece sempre que você pegar ${{ pistol: 'uma pistola', smg: 'uma submetralhadora', rifle: 'um fuzil', shotgun: 'uma escopeta', sniper: 'uma sniper' }[s.arma]}. Só muda o visual: o dano é o mesmo.`), el('div', {}, botao)));
    },
    async pegaArma(o, comprou) {
      this.som();
      if (this.ocupado) return;
      this.ocupado = true;
      const r = await this.l.conta.arma(o);
      this.ocupado = false;
      if (r?.erro) this.l.recado(r.erro);
      else if (comprou) { this.l.audio.chest(null); this.l.effects?.confetti(this.l.spot, 90); this.l.recado('Skin comprada!'); }
      this.refaz('loja');
    },
    lojaAbas(a) { return this.abas(a, [['gente', 'Personagens', () => { this.lojaAba = 'gente'; this.l.mostraArma(null); this.l.mostraCao(null); this.loja(); }], ['armas', 'Skins de arma', () => { this.lojaAba = 'armas'; this.l.mostraCao(null); this.l.mostraArma(this.armaSel || 'ouro'); this.armas(); }],
      ['caes', 'Cachorros', () => { this.lojaAba = 'caes'; this.l.mostraArma(null); this.l.mostraCao(this.caoSel || 'caramelo'); this.caes(); }]]); },

    // ---------- X1 amistoso: mapa, armas e quem chamar ----------
    x1() {
      const l = this.l, c = l.conta, s = l.settings.x1, armas = s.armas = armasX1(s.armas), muda = (fn) => () => { this.som(); fn(); l.onChange(); this.refaz('x1'); }, esp = l.esperaX1;
      const mapas = el('div', { id: 'mapas', role: 'radiogroup', 'aria-label': 'Mapa' }, ...ARENAS.map((a, i) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(i === s.arena), onclick: muda(() => { s.arena = i; }) }, el('img', { src: `./assets/arenas/${i}.webp`, alt: '' }), el('span', {}, a.nome))));
      const arm = el('div', { id: 'pegaArmas' }, ...['pistol', 'smg', 'rifle', 'shotgun', 'sniper'].map((t) => el('button', { type: 'button', 'aria-pressed': String(armas.includes(t)), onclick: () => { this.som(); if (!armas.includes(t) && armas.length >= X1.armas) return l.recado(`São ${X1.armas} armas: tire uma para trocar`); if (armas.includes(t) && armas.length < 2) return l.recado('Leve pelo menos uma arma'); s.armas = armas.includes(t) ? armas.filter((x) => x !== t) : [...armas, t]; l.onChange(); this.refaz('x1'); } }, el('img', { src: l.icons[t] || '', alt: '' }), el('span', {}, WEAPONS[t].name))));
      const hab = el('div', { class: 'seg', 'aria-label': 'Habilidades' }, ...[[1, 'Com habilidades'], [0, 'Sem habilidades']].map(([v, t]) => el('button', { type: 'button', 'aria-pressed': String((s.hab === 0 ? 0 : 1) === v), onclick: muda(() => { s.hab = v; }) }, t)));
      // valendo R.P.: os dois põem o mesmo tanto, quem vence leva tudo
      const rp = c.perfil.rp, v = s.v = c.online ? valorX1(s.v) : 0, outro = v && !VALE.opcoes.includes(v);
      const campo = el('input', { type: 'text', inputmode: 'numeric', maxlength: 5, id: 'x1Outro', placeholder: `até ${num(Math.min(VALE.max, rp))}`, value: outro ? String(v) : '', 'aria-label': 'Outro valor em R.P.', onchange: (e) => { const q = valorX1(e.target.value.replace(/\D/g, '')); if (q > rp) l.recado(`Você só tem ${num(rp)} R.P.`); else s.v = q; l.onChange(); this.refaz('x1'); } });
      const vale = el('div', { id: 'x1Vale', role: 'radiogroup', 'aria-label': 'Valendo' }, ...VALE.opcoes.map((q) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(v === q), disabled: q > rp || !c.online || !!esp, onclick: muda(() => { s.v = q; }) }, q ? num(q) : 'Amistoso')), campo);
      campo.disabled = !c.online || !!esp || rp < VALE.min;
      const livres = c.amigos.filter((a) => a.on), linha = (a) => this.amigosLinha(a, a.jogando ? null : el('button', { type: 'button', class: 'mini sim', disabled: !!esp || v > rp, onclick: () => { this.som(); l.desafia({ id: a.id, n: a.n }); } }, v ? `Desafiar · ${num(v)}` : 'Desafiar'));
      const quem = esp ? el('div', { class: 'convida' }, el('span', {}, `Esperando ${esp.n} aceitar…`), el('button', { type: 'button', class: 'mini nao', onclick: () => { this.som(); l.fimEspera(true); } }, 'Cancelar'))
        : !c.online ? el('p', { class: 'nota' }, 'Para chamar um amigo, abra o jogo online.') : livres.length ? el('div', { class: 'lista' }, ...livres.map(linha))
          : el('div', { class: 'convida' }, el('span', {}, 'Nenhum amigo online agora'), el('button', { type: 'button', class: 'mini sim', onclick: () => { this.som(); this.abre('amigos'); } }, 'Ver amigos'));
      this.poe(el('h4', {}, 'Mapa'), mapas, el('h4', {}, `Suas armas (${armas.length} de ${X1.armas})`), arm, hab, el('h4', {}, v ? `Valendo ${num(v * 2)} R.P. para quem vencer` : 'Valendo R.P.'), vale, el('p', { class: 'nota' }, v ? `Cada um põe ${num(v)} R.P. quando os dois aceitarem. Quem sair no meio perde; empate devolve. Você tem ${num(rp)} R.P.` : `Escolha quanto cada um põe, ou jogue amistoso. Você tem ${num(rp)} R.P.`), el('h4', {}, 'Quem você vai desafiar'), quem,
        el('div', { class: 'convida' }, el('span', {}, 'Sem ninguém agora? Treine contra um bot'), el('button', { type: 'button', class: 'mini', disabled: !!esp, onclick: () => { this.som(); l.x1Solo(); } }, 'X1 com bot')),
        el('p', { class: 'nota' }, `Até ${X1.max} rounds: quem fizer ${X1.vence} primeiro vence. Seu amigo escolhe as armas dele, e entre os rounds os dois podem trocar. Contra bot é sempre amistoso.`));
    },

    // ---------- cachorros ----------
    caes() {
      const l = this.l, c = l.conta, sel = (this.caoSel ||= 'caramelo'), k = CACHORROS[sel], tem = c.temCao(sel), vai = c.ex.vao.includes(sel), falta = k.preco - c.perfil.rp;
      const cartao = (id) => {
        const d = CACHORROS[id], meu = c.temCao(id), junto = c.ex.vao.includes(id);
        return el('button', { type: 'button', class: 'cao' + (meu ? '' : ' fechado') + (junto ? ' uso' : ''), role: 'radio', 'aria-checked': String(id === sel), style: { '--r': junto ? '#ffd23f' : meu ? '#3fe08f' : RARO(d.preco) }, onclick: () => { l.audio.ui(); this.caoSel = id; l.mostraCao(id); this.caes(); } },
          el('img', { src: `./assets/caes/${id}.webp`, alt: '', loading: 'lazy' }), el('span', {}, d.nome), el('em', {}, junto ? 'VAI JUNTO' : meu ? 'SEU' : num(d.preco) + ' R.P.'));
      };
      const botao = tem ? el('button', { type: 'button', class: 'big', disabled: !!this.ocupado, onclick: () => this.pegaCao({ a: vai ? 'tira' : 'poe', id: sel }) }, vai ? 'DEIXAR EM CASA' : 'LEVAR JUNTO')
        : el('button', { type: 'button', class: 'big', disabled: falta > 0 || !!this.ocupado, onclick: () => this.pegaCao({ a: 'compra', id: sel }, true) }, falta > 0 ? `FALTAM ${num(falta)}` : `COMPRAR · ${num(k.preco)}`);
      this.poe(this.lojaAbas('caes'), el('p', { class: 'nota' }, `Leve até ${LEVA} cachorros para a partida. ${c.ex.vao.length ? 'Vão com você: ' + c.ex.vao.map((x) => CACHORROS[x].nome).join(' e ') + '.' : 'Nenhum vai com você agora.'}`),
        el('div', { id: 'canil', role: 'radiogroup', 'aria-label': 'Cachorros' }, ...Object.keys(CACHORROS).map(cartao)),
        el('div', { id: 'ficha' }, el('b', {}, `${k.nome} · ${k.hab}`), el('p', {}, k.faz), el('div', {}, botao)));
    },
    async pegaCao(o, comprou) {
      this.som();
      if (this.ocupado) return;
      this.ocupado = true;
      const r = await this.l.conta.cao(o);
      this.ocupado = false;
      if (r?.erro) this.l.recado(r.erro);
      else if (comprou) { this.l.audio.latido(null, true, 1.1, 2); this.l.effects?.confetti(this.l.spot, 90); this.l.recado(CACHORROS[o.id].nome + ' agora é seu!'); }
      this.refaz('loja');
    },

    // ---------- passe ----------
    passe() {
      const c = this.l.conta, ex = c.ex, p = ex.passe, n = nivelPasse(p.xp), aba = (this.passeAba ||= 'passe'), dias = PREVIA ? 60 : Math.max(0, Math.ceil((ex.fim - Date.now()) / 86400e3));
      const topo = this.abas(aba, [['passe', 'Passe', () => { this.passeAba = 'passe'; this.passe(); }], ['mis', `Missões do dia (${ex.mis.l.filter((m) => m.p >= m.n).length}/3)`, () => { this.passeAba = 'mis'; this.passe(); }]]);
      if (aba === 'mis') return this.missoes(topo);
      const prontos = c.prontos(), resto = n >= NIVEIS ? 100 : p.xp % XP_NIVEL;
      const coluna = (i) => {
        const casa = (paga) => {
          const x = premioNivel(i, paga, PREVIA ? 2 : p.t || undefined);
          if (!x) return el('div', { class: 'casa nada' });
          const pego = i <= (paga ? p.p : p.g), pode = i <= n && !pego && (!paga || p.pago);
          return el('div', { class: `casa${pego ? ' pego' : pode ? ' pode' : ''}${paga && !p.pago ? ' tranca' : ''}${x.arma ? ' arma' : ''}` }, ...(x.arma ? [el('img', { src: this.l.icons[x.arma] || '', alt: '' }), el('small', {}, SKINS_ARMA[x.arma].nome)] : [el('b', {}, String(x.rp)), el('small', {}, 'R.P.')]));
        };
        return el('div', { class: 'niv' + (i <= n ? ' feito' : '') + (i === n + 1 ? ' prox' : '') }, casa(false), el('i', {}, String(i)), casa(true));
      };
      const trilho = el('div', { id: 'trilho' }, el('div', { class: 'niv rot' }, el('div', {}, 'GRÁTIS'), el('i'), el('div', {}, 'PAGO')), ...Array.from({ length: NIVEIS }, (_, i) => coluna(i + 1)));
      this.poe(topo,
        el('div', { id: 'passeTopo' }, el('div', { class: 'hex' }, el('b', {}, String(n)), el('small', {}, 'nível')),
          el('div', {}, el('strong', {}, nomeDa(PREVIA ? 2 : p.t || temporadaDe())), el('div', { class: 'trilho', style: { '--tc': '#ffd23f' } }, el('i', { style: { width: Math.max(2, resto) + '%' } })), el('small', {}, n >= NIVEIS ? 'Passe completo!' : `${resto}/${XP_NIVEL} XP para o nível ${n + 1}`, ` · acaba em ${dias} ${dias === 1 ? 'dia' : 'dias'}`)),
          el('button', { type: 'button', class: 'big', disabled: !prontos.length || !!this.ocupado, onclick: () => this.pegaPremios() }, prontos.length ? `PEGAR (${prontos.length})` : 'NADA AINDA'),
          p.pago ? el('span', { class: 'temPasse' }, 'PASSE PAGO ATIVO') : ex.venda ? el('button', { type: 'button', class: 'big ouro', onclick: () => { this.som(); this.pix(); } }, ex.espera ? 'CONFERINDO PIX' : `PASSE PAGO ${reais(ex.venda.preco)}`) : null),
        trilho,
        el('p', { class: 'nota' }, c.tipo !== 'servidor' ? 'O passe pago só existe no site do jogo. Aqui você sobe a trilha grátis.' : p.pago ? 'Suba de nível jogando e fazendo as missões do dia.' : ex.venda ? 'O passe pago libera a trilha de baixo até o fim da temporada, inclusive os níveis que você já passou.' : 'Suba de nível jogando e fazendo as missões. O passe pago ainda não está à venda.'));
      const t = $('trilho'), alvo = t.children[Math.min(NIVEIS, Math.max(1, (prontos[0]?.n || n + 1)))];
      if (alvo && this.rolouEm !== this.aberta + n) { this.rolouEm = this.aberta + n; t.scrollLeft = Math.max(0, alvo.offsetLeft - 190); this.trilhoX = t.scrollLeft; } else t.scrollLeft = this.trilhoX || 0;
      t.addEventListener('scroll', () => { this.trilhoX = t.scrollLeft; }, { passive: true });
    },
    async pegaPremios() {
      this.som();
      if (this.ocupado) return;
      this.ocupado = true;
      const r = await this.l.conta.passe({ a: 'pega' });
      this.ocupado = false;
      if (r.erro) { this.l.recado(r.erro); return this.refaz('passe'); }
      const { rp, armas } = r.premios;
      this.l.audio.victory(); this.l.effects?.confetti(this.l.spot, 120); this.l.cheer();
      this.festa([rp ? el('div', {}, el('b', {}, '+' + num(rp)), 'R.P.') : null, ...armas.map((a) => el('div', {}, el('img', { src: this.l.icons[a] || '', alt: '' }), SKINS_ARMA[a].nome))].filter(Boolean));
      this.refaz('passe');
    },
    festa(itens) {
      const f = $('ganhou');
      f.querySelector('.box>div').replaceChildren(...itens);
      f.classList.remove('hidden');
    },
    missoes(topo) {
      const ex = this.l.conta.ex, falta = Math.max(0, (Math.floor((Date.now() - 3 * 3600e3) / 86400e3) + 1) * 86400e3 + 3 * 3600e3 - Date.now()), h = Math.floor(falta / 3600e3), m = Math.floor(falta / 60e3) % 60;
      const linha = (t, p, n, pr, ok) => el('div', { class: 'missao' + (ok ? ' ok' : '') }, el('div', {}, el('b', {}, t), el('div', { class: 'trilho', style: { '--tc': ok ? '#3fe08f' : '#ffd23f' } }, el('i', { style: { width: Math.max(2, Math.round((p / n) * 100)) + '%' } })), el('small', {}, ok ? 'Completa!' : `${num(p)} de ${num(n)}`)), el('span', {}, el('b', {}, `+${pr.rp}`), ' R.P.', el('br'), el('b', {}, `+${pr.xp}`), ' XP'));
      this.poe(topo, ...ex.mis.l.map((x, i) => linha(textoMissao(x, i), x.p, x.n, PREMIO_MISSAO[i], x.p >= x.n)),
        linha('Complete as três missões', ex.mis.l.filter((x) => x.p >= x.n).length, 3, PREMIO_TODAS, !!ex.mis.fim),
        el('p', { class: 'nota' }, `Missões novas em ${h}h${String(m).padStart(2, '0')}. O prêmio cai sozinho no fim da partida. Treino não conta.`));
    },

    // ---------- pagamento por Pix ----------
    async pix() {
      const c = this.l.conta, m = $('pix'), corpo = m.querySelector('.miolo');
      m.classList.remove('hidden');
      corpo.replaceChildren(el('p', {}, 'Gerando o seu Pix…'));
      const r = await c.passe({ a: 'comprar' });
      if (r.erro) { corpo.replaceChildren(el('p', {}, r.erro), c.convidado ? el('button', { type: 'button', class: 'big', onclick: () => { m.classList.add('hidden'); this.abre('conta'); } }, 'CRIAR CONTA') : null); return; }
      this.pintaPix(r.compra);
    },
    async pintaPix(k) {
      const c = this.l.conta, m = $('pix'), corpo = m.querySelector('.miolo');
      this.compra = k;
      clearTimeout(this.pixT);
      if (k.estado === 'pago' || c.ex.passe.pago) {
        corpo.replaceChildren(el('h4', {}, 'Pagamento confirmado!'), el('p', {}, 'O Passe da Resenha é seu até o fim da temporada.'), el('button', { type: 'button', class: 'big', onclick: () => { m.classList.add('hidden'); this.abre('passe'); } }, 'PEGAR PRÊMIOS'));
        this.l.audio.victory();
        return;
      }
      if (k.estado !== 'espera') { corpo.replaceChildren(el('p', {}, 'Esse Pix não foi encontrado. Se você pagou, confira o comprovante e tente de novo.'), el('button', { type: 'button', class: 'big', onclick: () => this.pix() }, 'TENTAR DE NOVO')); return; }
      const qr = el('div', { class: 'qr' });
      import('./qr.js').then(({ default: q }) => { // desenha o QR Code
        const z = q(0, 'M'); z.addData(k.copia); z.make();
        const n = z.getModuleCount(); let d = '';
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (z.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
        qr.innerHTML = `<svg viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges" role="img" aria-label="QR Code do Pix"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path fill="#000" d="${d}"/></svg>`;
      }).catch(() => qr.remove());
      const cod = el('input', { type: 'text', readonly: '', value: k.copia, 'aria-label': 'Código Pix copia e cola', onclick: (e) => e.target.select() });
      const copia = el('button', { type: 'button', class: 'big', onclick: async (e) => {
        this.som();
        const b = e.currentTarget;
        try { await navigator.clipboard.writeText(k.copia); } catch { cod.focus(); cod.select(); document.execCommand?.('copy'); cod.blur(); }
        b.textContent = 'COPIADO!'; setTimeout(() => { b.textContent = 'COPIAR CÓDIGO PIX'; }, 2500);
      } }, 'COPIAR CÓDIGO PIX');
      const nome = el('input', { type: 'text', maxlength: '40', placeholder: 'nome de quem fez o Pix', autocomplete: 'off' });
      const avisa = el('button', { type: 'button', class: 'mini sim', onclick: async () => {
        this.som(); nome.blur();
        const r = await c.passe({ a: 'paguei', id: k.id, nome: nome.value });
        if (r.erro) this.l.recado(r.erro); else this.pintaPix(r.compra);
      } }, 'Já paguei');
      corpo.replaceChildren(el('div', { class: 'pixDois' }, qr, el('div', {},
        el('h4', {}, `Passe da Resenha · ${reais(k.valor)}`),
        el('ol', {}, el('li', {}, 'Copie o código e abra o app do seu banco.'), el('li', {}, 'Escolha Pix, depois "Pix copia e cola", e confira o valor.'), el('li', {}, k.auto ? 'Volte para cá: o passe libera sozinho.' : 'Volte para cá e avise que pagou.')),
        copia, cod,
        k.auto ? el('p', { class: 'espera' }, 'Esperando o Pix cair…') : k.avisou ? el('p', { class: 'espera' }, `Avisado! O dono do jogo está conferindo (código ${k.id}). Pode fechar: o passe libera sozinho.`) : el('div', { class: 'busca' }, nome, avisa))),
      el('p', { class: 'nota' }, 'Vale até o fim da temporada, só nesta conta. Se você tem menos de 18 anos, peça para um responsável pagar.'));
      if (k.auto) this.pixT = setTimeout(async () => { if (m.classList.contains('hidden')) return; const r = await c.passe({ a: 'ver', id: k.id }); if (r.compra) this.pintaPix(r.compra); }, 5000);
    },

    // ---------- clãs ----------
    amigosAbas(a) { return this.abas(a, [['amigos', 'Amigos', () => { this.amigosAba = 'amigos'; this.amigos(); }], ['cla', 'Clã', () => { this.amigosAba = 'cla'; this.claLista = null; this.cla(); }]]); },
    async cla(vai) {
      const c = this.l.conta, topo = this.amigosAbas('cla');
      if (c.tipo !== 'servidor') return this.poe(topo, el('p', {}, 'Clãs precisam do jogo online.'), el('p', { class: 'nota' }, 'No site do jogo você cria um clã com nome, sigla e símbolo, chama os amigos e disputa o Top de clãs.'));
      if (!this.claLista || vai) {
        if (!this.claLista) this.poe(topo, el('p', { class: 'nota' }, 'Buscando…'));
        const r = await c.pedeCla({ a: 'ver', q: this.claBusca || '' });
        if (r.erro) this.l.recado(r.erro);
        this.claLista = r.lista || []; this.claMeu = r.cla;
        if (this.aberta !== 'amigos' || this.amigosAba !== 'cla') return;
      }
      if (this.claMeu) return this.meuCla(topo);
      const bt = (t, k, fn) => el('button', { type: 'button', class: 'mini ' + k, onclick: () => { this.som(); fn(); } }, t), kids = [topo];
      if (this.criaCla) {
        const e = this.criaCla, nome = el('input', { type: 'text', maxlength: '14', placeholder: 'nome do clã', autocomplete: 'off', value: e.nome || '' }), sig = el('input', { type: 'text', maxlength: '4', placeholder: 'sigla', autocomplete: 'off', value: e.sigla || '' });
        nome.addEventListener('input', () => { e.nome = nome.value; }); sig.addEventListener('input', () => { e.sigla = sig.value; });
        const pinta = () => { prev.replaceChildren(brasao(e.s, e.c, 'bras g')); sim.querySelectorAll('button').forEach((b, i) => { b.setAttribute('aria-pressed', String(i === e.s)); b.replaceChildren(brasao(i, e.c)); }); cor.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === e.c))); };
        const prev = el('div', { class: 'prev' }), sim = el('div', { class: 'escolhe' }, ...SIMBOLOS.map((_, i) => el('button', { type: 'button', 'aria-label': 'símbolo ' + (i + 1), onclick: () => { this.som(); e.s = i; pinta(); } }))), cor = el('div', { class: 'escolhe cor' }, ...CORES_CLA.map((k, i) => el('button', { type: 'button', 'aria-label': 'cor ' + (i + 1), style: { background: k }, onclick: () => { this.som(); e.c = i; pinta(); } })));
        pinta();
        kids.push(el('div', { class: 'novoCla' }, prev, el('div', { class: 'form' }, nome, sig), sim, cor), el('div', { class: 'admBts' }, bt('Criar · 200 R.P.', 'sim', async () => { nome.blur(); sig.blur(); const r = await c.pedeCla({ a: 'cria', nome: nome.value, sigla: sig.value, s: e.s, c: e.c }); if (r.erro) return this.l.recado(r.erro); this.criaCla = null; this.l.audio.victory(); this.cla(true); }), bt('Voltar', '', () => { this.criaCla = null; this.cla(); })));
        return this.poe(...kids);
      }
      const q = el('input', { type: 'text', maxlength: '14', placeholder: 'nome ou sigla', autocomplete: 'off', value: this.claBusca || '', enterkeyhint: 'search' }), busca = () => { this.claBusca = q.value; q.blur(); this.cla(true); };
      q.addEventListener('keydown', (e) => { if (e.key === 'Enter') busca(); });
      kids.push(bt('Criar meu clã', 'sim', () => { this.criaCla = { s: (Math.random() * 12) | 0, c: (Math.random() * 10) | 0 }; this.cla(); }), el('div', { class: 'busca' }, q, bt('Buscar', '', busca)),
        el('div', { class: 'lista' }, ...this.claLista.map((k) => el('div', { class: 'linha semn' }, brasao(k.s, k.c), el('div', {}, el('b', {}, `${k.nome} [${k.sigla}]`), el('small', {}, `${k.gente}/30 pessoas · ${num(k.pontos)} pontos`)), el('div', {}, bt(k.aberto ? 'Entrar' : 'Pedir', 'sim', async () => { const r = await c.pedeCla({ a: 'entra', id: k.id }); this.l.recado(r.erro || r.ok || `Bem-vindo ao ${k.nome}!`); this.cla(true); }))))),
        this.claLista.length ? null : el('p', { class: 'nota' }, this.claBusca ? 'Nenhum clã com esse nome.' : 'Ainda não existe nenhum clã. Crie o primeiro!'));
      this.poe(...kids);
    },
    meuCla(topo) {
      const c = this.l.conta, k = this.claMeu, bt = (t, cl, fn) => el('button', { type: 'button', class: 'mini ' + cl, onclick: (e) => { this.som(); fn(e); } }, t);
      const faz = (o, msg) => async () => { const r = await c.pedeCla(o); this.l.recado(r.erro || msg || 'Pronto'); if ('cla' in r) this.claMeu = r.cla; this.cla(true); };
      const certeza = (t, o, msg) => bt(t, 'nao', (e) => { const b = e.currentTarget; if (b.dataset.ok) return faz(o, msg)(); b.dataset.ok = 1; b.textContent = 'Certeza?'; setTimeout(() => { if (b.isConnected) { delete b.dataset.ok; b.textContent = t; } }, 3000); });
      this.poe(topo, el('div', { class: 'claTopo' }, brasao(k.s, k.c, 'bras g'), el('div', {}, el('b', {}, `${k.nome} [${k.sigla}]`), el('small', {}, `#${k.pos} no Top de clãs · ${num(k.pontos)} pontos · ${k.membros.length}/30`)), certeza('Sair do clã', { a: 'sai' }, 'Você saiu do clã')),
        ...(k.lider ? [el('div', { class: 'admBts' }, bt(k.aberto ? 'Entrada livre' : 'Só com pedido', k.aberto ? 'sim' : '', faz({ a: 'edita', aberto: !k.aberto, s: k.s, c: k.c }, k.aberto ? 'Agora só entra quem você aceitar' : 'Agora qualquer um pode entrar')), bt('Trocar símbolo', '', faz({ a: 'edita', aberto: k.aberto, s: k.s + 1, c: k.c })), bt('Trocar cor', '', faz({ a: 'edita', aberto: k.aberto, s: k.s, c: k.c + 1 })))] : []),
        ...(k.pedidos.length ? [el('h4', {}, 'Querem entrar'), el('div', { class: 'lista' }, ...k.pedidos.map((x) => this.amigosLinha({ ...x, on: true }, bt('Aceitar', 'sim', faz({ a: 'aceita', j: x.id })), bt('Recusar', 'nao', faz({ a: 'recusa', j: x.id }))))) ] : []),
        el('h4', {}, 'Replays do clã'), ...(k.fitas?.length ? k.fitas.map((x) => el('div', { class: 'repLinhaL' + (x.win ? ' win' : '') }, el('img', { src: this.l.portraits[x.s] || '', alt: '' }),
          el('div', {}, el('b', {}, `${x.n}: ${x.titulo}`), el('span', {}, `${x.kills} ${x.kills === 1 ? 'abate' : 'abates'} · ${x.modo}`)),
          el('button', { type: 'button', class: 'mini sim', disabled: x.v !== VERSAO, onclick: () => { this.som(); this.l.abreFita(x.r); } }, x.v === VERSAO ? 'Assistir' : 'Antigo'))) : [el('p', { class: 'nota' }, 'Mande um replay seu para cá: Replays, Enviar, Meu clã.')]), el('h4', {}, 'Quem é do clã'),
        el('div', { class: 'lista' }, ...k.membros.map((x, i) => el('div', { class: 'linha' + (x.id === c.id ? ' eu' : '') }, el('i', {}, String(i + 1)), el('img', { src: this.l.portraits[x.s] || '', alt: '' }), el('div', {}, el('b', {}, x.n + (x.lider ? ' (líder)' : '')), el('small', {}, emblema(nivelDe(x.pr | 0)), x.on ? el('span', { class: 'ok' }, 'online') : 'offline', ` · ${num(x.pontos)} pontos`)),
          el('div', {}, ...(k.lider && x.id !== c.id ? [certeza('Líder', { a: 'lider', j: x.id }, `${x.n} é o novo líder`), certeza('Tirar', { a: 'expulsa', j: x.id })] : []))))),
        el('p', { class: 'nota' }, 'Cada R.P. ganho em partida e cada eliminação somam pontos para o clã. A sigla aparece antes do seu nick.'));
    },
  });
}
