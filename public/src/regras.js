// Regras que o jogo e o servidor usam do mesmo jeito: preços, prêmios, ranques e montagem da partida.
import { PREVIA, abriu } from './temporada.js';

export const VERSAO = 17;
export const VAGAS = 24;
// 4x4 rápido: dois times de 4 na arena, 3 minutos, quem morre volta
export const VAGAS_X4 = 8, X4 = { ini: 7, seg: 180, extra: 45, volta: 4, escudo: 2.2 };
// tamanho do time: 1 solo, 2 duo, 3 trio, 4 squad
export const TIMES = ['', 'Solo', 'Duo', 'Trio', 'Squad'];
export const NOME_TIME = ['', 'jogador', 'dupla', 'trio', 'squad'];
export const NOME_TIMES = ['', 'jogadores', 'duplas', 'trios', 'squads'];
export const timeOk = (n) => Math.max(1, Math.min(4, Number(n) | 0 || 1));

// quanto melhor a habilidade, mais caro; o Enaldinho é de graça e já vem com todo mundo
export const PRECOS = {
  enaldinho: 0, yuri22: 100, sapazana: 200, juliano: 300, otto: 400, break: 500,
  oliver: 650, choraxx: 800, pegueogato: 900, principe: 1000, tomate: 1400, elgato: 1800,
  lia: 1300, rojao: 1600,
};
export const DA_FESTA = ['lia', 'rojao']; // só depois da virada
export const TODOS = Object.keys(PRECOS), PRE = TODOS.filter((x) => !DA_FESTA.includes(x));
export const INICIAL = 'enaldinho';

export const HABILIDADES = {
  enaldinho: 'Atira 16 28 com as duas mãos por 10 segundos.',
  yuri22: 'Aposta a vida na moeda: ganha 50 ou perde 50.',
  sapazana: 'Monta uma motinha com recicláveis em meio segundo.',
  juliano: 'Inverte o controle de quem estiver por perto por 6 segundos.',
  otto: 'Bolo de caneca que cura, ou acarajé que arde no inimigo.',
  break: 'Chama um clone azul que cura 25 de vida a cada 3 segundos.',
  oliver: 'Pilota um helicóptero de 4 lugares por 30 segundos: sobe, desce e solta uma corda para o time subir ou atirar pendurado. É resistente, mas dá para derrubar.',
  pegueogato: 'Pega um gato que anda com você e pula em quem te atacar.',
  choraxx: 'Chinelo teleguiado: persegue o inimigo, faz curva e volta pro pé.',
  principe: 'Fica invisível por 3,5 segundos (atirar revela) e dá uma caneta que tira 25 de vida em quem estiver perto.',
  tomate: 'Canta, e os inimigos perto ficam de joelhos por até 8 segundos. Quem leva dano se solta.',
  lia: 'Pula sete ondas: cada uma empurra os inimigos e cura o seu time.',
  rojao: 'Solta cinco rojões que sobem e caem estourando onde você mirou.',
  elgato: 'Veste a armadura do Claude: voa, solta laser e segura 40% do dano.',
};

// ---------------------------------------------------------------- R.P. (resenha points)
// só ganha quem vence a partida
export const RP = { casual: 100, ranqueada: 150, x4: 50, abate: 10 };
export function premioRP({ win, kills = 0, modo, empate }) {
  if (!RP[modo] || !(win || empate)) return 0;
  const n = Math.min(30, Math.max(0, kills | 0));
  if (modo === 'x4') return Math.round((RP.x4 + 3 * n) * (empate ? 0.5 : 1));
  return RP[modo] + RP.abate * n;
}

// ---------------------------------------------------------------- ranqueada
export const RANQUES = [
  { id: 'bronze', nome: 'Bronze', min: 0, cor: '#c8793f', perde: 5 },
  { id: 'prata', nome: 'Prata', min: 200, cor: '#b9c4d2', perde: 12 },
  { id: 'ouro', nome: 'Ouro', min: 500, cor: '#ffc93c', perde: 18 },
  { id: 'diamante', nome: 'Diamante', min: 900, cor: '#58d6ff', perde: 24 },
  { id: 'goat', nome: 'GOAT', min: 1400, cor: '#b77bff', perde: 30 },
  { id: 'resenhudo', nome: 'Resenhudo', min: 2000, cor: '#ff3d73', perde: 36 },
];
export function nivelDe(pr) {
  let i = 0;
  while (i + 1 < RANQUES.length && pr >= RANQUES[i + 1].min) i++;
  return i;
}
export const ranqueDe = (pr) => RANQUES[nivelDe(pr)];
// pontos de ranque ganhos ou perdidos: colocação + abates
export function pontosRanque({ place, teams, kills = 0, pr = 0 }) {
  const n = nivelDe(pr), pos = place / Math.max(1, teams);
  let d;
  if (place === 1) d = 50;
  else if (place === 2) d = 34;
  else if (pos <= 0.17) d = 26;
  else if (pos <= 0.26) d = 18;
  else if (pos <= 0.45) d = 8;
  else if (pos <= 0.6) d = 0;
  else d = -RANQUES[n].perde;
  if (place > 1 && d > 0) d = Math.max(2, d - n * 2);
  d += Math.min(10, kills) * 3;
  return Math.max(-pr, Math.round(d));
}
export const DIFICULDADE_RANQUE = ['facil', 'medio', 'medio', 'dificil', 'dificil', 'dificil'];

// ---------------------------------------------------------------- Ilha da Largada: espera e loja antes da partida
export const ILHA = { seg: 40, loja: 10 };
export const temIlha = (modo) => modo === 'casual' || modo === 'ranqueada' || modo === 'treino';
export const PRECO_ARMA = [10, 25, 50, 100]; // comum, raro, épico, lendário
export const PRECO_BRANCA = [20, 45, 90, 180]; // mais raras e com mais dano
export const precoArma = (t, r) => (BRANCAS.includes(t) ? PRECO_BRANCA : PRECO_ARMA)[r];
// quanto mais vida ou escudo dá, mais caro: 1 R.P. a cada 5 pontos
export const SUPRIMENTOS = { coxinha: { vale: 30, max: 3 }, guarana: { vale: 50, max: 2 }, choco: { vale: 50, max: 2 }, marmita: { vale: 100, max: 1 } };
export const precoItem = (t) => Math.round(SUPRIMENTOS[t].vale / 5);
// e: extras da pessoa; m: partida. Trocar por uma raridade melhor cobra só a diferença
export function compraIlha(e, m, { k, t, r } = {}, rp = 0) {
  m = String(m);
  const c = e.ilha?.m === m ? structuredClone(e.ilha) : { m, a: {}, i: {} };
  let gasta = 0;
  if (k === 'arma') {
    if ((!ARMAS.includes(t) && !BRANCAS.includes(t)) || !Number.isInteger(r) || r < 0 || r > 3) return { erro: 'Arma desconhecida' };
    const tem = c.a[t];
    if (tem != null && tem >= r) return { erro: 'Você já tem essa arma' };
    if (tem == null && Object.keys(c.a).length >= 4) return { erro: 'Só cabem 4 armas' };
    gasta = precoArma(t, r) - (tem != null ? precoArma(t, tem) : 0); c.a[t] = r;
  } else if (k === 'item' && Object.hasOwn(SUPRIMENTOS, String(t))) {
    if ((c.i[t] || 0) >= SUPRIMENTOS[t].max) return { erro: 'Não cabe mais desse' };
    gasta = precoItem(t); c.i[t] = (c.i[t] || 0) + 1;
  } else return { erro: 'Item desconhecido' };
  if (rp < gasta) return { erro: `Faltam ${gasta - rp} R.P.` };
  e.ilha = c;
  return { gasta };
}

// ---------------------------------------------------------------- X1 amistoso
// ini: primeiro round; vence: rounds para ganhar; janela: tempo para contar os dois caindo juntos; pausa: entre rounds; prepara: contagem no lugar; fecha/seg: a área encolhe
export const X1 = { ini: 11, vence: 5, max: 10, janela: 0.9, pausa: 6.4, prepara: 4, fecha: 55, seg: 40, armas: 3, mapas: 6 };
const ARMAS_X1 = ['pistol', 'smg', 'rifle', 'shotgun', 'sniper'];
export function armasX1(l) { const o = [...new Set(Array.isArray(l) ? l : [])].filter((t) => ARMAS_X1.includes(t)).slice(0, X1.armas); return o.length ? o : ['rifle', 'shotgun', 'sniper']; }
// X1 valendo R.P.: cada um põe o mesmo tanto e o vencedor leva tudo
export const VALE = { opcoes: [0, 100, 500, 1000, 5000], min: 10, max: 10000 };
export const valorX1 = (v) => { v = Math.floor(Number(v) || 0); return v >= VALE.min ? Math.min(VALE.max, v) : 0; };
export const pedidoX1 = (o) => ({ arena: Math.max(0, Math.min(X1.mapas - 1, o?.arena | 0)), hab: o?.hab === 0 ? 0 : 1, v: valorX1(o?.v) });
// ---------------------------------------------------------------- baú roxo: três por partida, com limite por dia
export const BAU = { n: 3, min: 40, max: 120, teto: 400 };
export const temBau = (modo) => modo === 'casual' || modo === 'ranqueada';
// mexe em ex.bau e devolve { rp } ou { rp: 0, erro }
export function abreBau(ex, m, k, dia) {
  m = String(m); k = k | 0;
  const b = ex.bau?.d === dia ? ex.bau : { d: dia, n: 0, m: '', l: [] };
  if (b.m !== m) { b.m = m; b.l = []; }
  if (k < 0 || k >= BAU.n || b.l.includes(k)) return { rp: 0, erro: 'Esse baú já foi aberto' };
  b.l.push(k);
  const rp = Math.max(0, Math.min(BAU.teto - b.n, BAU.min + Math.floor(Math.random() * (BAU.max - BAU.min + 1))));
  b.n += rp; ex.bau = b;
  return rp ? { rp } : { rp: 0, erro: `Você já pegou os ${BAU.teto} R.P. de baú roxo de hoje` };
}

const vagasDe = (modo) => (modo === 'x1' ? 2 : modo === 'x4' ? VAGAS_X4 : VAGAS);

// ---------------------------------------------------------------- partida
export function sorteio(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SKINS_BOT = ['banana', 'pirulito', 'milho', 'panela', 'churrasco', 'coxinhona', 'chinelo', 'som', 'berimbau', 'ouro'];
export const NOMES_BOTS = ['Zé Pipoca', 'Mandrake77', 'PastelDeFlango', 'TiagãoDoGás', 'NinjaDoBairro', 'Capivara_GG', 'Juninho.zs', 'ManaBela', 'Biscoito', 'SrCoxinha', 'VóDoGuaraná', 'LuanMiraTorta', 'Gabs2k', 'PedrinXD', 'Marcão_OP', 'TiaDoPavê', 'CaioPlays', 'DudaSniper', 'LipeDaQuebrada', 'PudimNervoso', 'BrunãoDoGrau', 'NatResenha', 'Xaulin', 'ReiDoPão', 'Fê_Turbo', 'Dona_Lurdes', 'Kauê.exe', 'PipaNoAlto', 'Sofi_Raio', 'Cabelin'];

// grupo maior primeiro; cada um entra no primeiro time em que couber inteiro
function juntaTimes(grupos, tam, modo) {
  if (modo === 'x4') { // 4x4: cada grupo vai para o lado com menos gente
    const dois = [[], []];
    for (const g of grupos.map((x) => x.slice(0, 4)).sort((a, b) => b.length - a.length)) {
      const t = [...dois].sort((a, b) => a.length - b.length).find((x) => x.length + g.length <= 4);
      if (!t) return [[], [], []];
      t.push(...g);
    }
    return dois.sort((a, b) => b.length - a.length);
  }
  const times = [];
  for (const g of grupos.map((x) => x.slice(0, tam)).sort((a, b) => b.length - a.length)) {
    const t = times.find((x) => x.length + g.length <= tam);
    if (t) t.push(...g); else times.push([...g]);
  }
  return times.sort((a, b) => b.length - a.length);
}
export const cabem = (grupos, tam, modo) => juntaTimes(grupos, tam, modo).length * tam <= vagasDe(modo);

// grupos: [[{n, s, p}], [{...}, {...}]] — cada grupo joga junto. Devolve a lista de quem entra, na mesma ordem para todos.
// cada um: n nome, s skin, h é gente, t time, p pets. Quem veio sozinho completa os times; bots ocupam o resto.
export function montaElenco(grupos, { modo, total = vagasDe(modo), tam = 1, seed = 1 } = {}) {
  const R = sorteio(seed ^ 0x5e5e), nomes = NOMES_BOTS.slice();
  for (let i = nomes.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [nomes[i], nomes[j]] = [nomes[j], nomes[i]]; }
  const usados = new Set(grupos.flat().map((g) => g.n)), gente = PREVIA || abriu() ? TODOS : PRE;
  let k = 0;
  const bot = (t) => {
    let n = nomes[k++ % nomes.length];
    if (usados.has(n)) n = nomes[k++ % nomes.length];
    return { n, s: gente[(R() * gente.length) | 0], h: 0, t, p: 0, a: R() < 0.4 ? [SKINS_BOT[(R() * SKINS_BOT.length) | 0]] : [] };
  };
  const times = juntaTimes(grupos, tam, modo);
  const lista = [];
  times.forEach((g, t) => { for (const j of g) lista.push({ ...j, h: 1, t }); while (lista.length < (t + 1) * tam) lista.push(bot(t)); });
  while (lista.length < Math.ceil(total / tam) * tam) lista.push(bot((lista.length / tam) | 0));
  return lista;
}

// ---------------------------------------------------------------- painel do ADM
// o servidor confere cada pedido com estas listas antes de mandar para alguém
export const ARMAS = ['pistol', 'smg', 'rifle', 'shotgun', 'sniper'];
export const BRANCAS = ['soqueira', 'faca', 'taco', 'espada', 'marreta']; // iguais às do config.js
export const CURAS = ['coxinha', 'marmita', 'guarana', 'choco'];
export const MIMOS = { kit: 'Kit lendário completo', municao: 'Munição cheia', curas: 'Curas cheias', vida: 'Vida cheia', escudo: 'Escudo cheio', hab: 'Habilidade pronta', parede: '+3 paredes', levanta: 'Levantar do chão' };
export const PODERES = { imortal: 'Imortal', turbo: 'Super velocidade', pulao: 'Super pulo', infinita: 'Munição infinita', sempre: 'Habilidade sem espera' };
export function mimoOk(x) {
  if (!x || typeof x !== 'object') return null;
  if (x.k === 'arma' && (ARMAS.includes(x.t) || BRANCAS.includes(x.t))) return { k: 'arma', t: x.t, r: Math.max(0, Math.min(3, x.r | 0)) };
  if (x.k === 'cura' && CURAS.includes(x.t)) return { k: 'cura', t: x.t };
  if (x.k === 'poder' && Object.hasOwn(PODERES, x.t)) return { k: 'poder', t: x.t, on: x.on ? 1 : 0 };
  if (Object.hasOwn(MIMOS, x.k)) return { k: x.k };
  return null;
}
// eventos ao vivo do Admin Abuse. seg 0: acontece na hora; fixo: duração que não muda
export const EVENTOS = {
  festa: { nome: 'Festa na resenha', txt: 'Som na caixa e confete na ilha inteira', cor: '#ff5dc8' },
  lua: { nome: 'Gravidade da lua', txt: 'Pulem muito mais alto', cor: '#9fd0ff' },
  turbo: { nome: 'Todo mundo turbo', txt: 'Todos correm bem mais rápido', cor: '#ffd23f' },
  infinita: { nome: 'Munição infinita', txt: 'Ninguém precisa recarregar', cor: '#ff8c42' },
  cabecao: { nome: 'Modo cabeção', txt: 'Todo mundo de cabeça gigante', cor: '#62f08a' },
  apagao: { nome: 'Apagão', txt: 'Só dá para ver de perto', cor: '#8d7bff' },
  itens: { nome: 'Chuva de itens', txt: 'Armas e curas caindo do céu', cor: '#3fe08f' },
  meteoro: { nome: 'Chuva de meteoros', txt: 'Saia de cima dos círculos vermelhos', cor: '#ff5d4a' },
  chefe: { nome: 'Chamar o Capivarão', txt: 'O chefão caiu no mapa: quem derrotar ganha arma lendária', cor: '#ffb224', fixo: 0 },
  chuva: { nome: 'Tempestade', txt: 'Chuva forte, raios, lama e alagamento', cor: '#6fb7ff' },
  noite: { nome: 'Virar noite', txt: 'Escureceu: as luzes da ilha acenderam', cor: '#7d8bff' },
  danca: { nome: 'Todo mundo dança', txt: 'Ninguém atira, só samba', cor: '#ff9df0', fixo: 8 },
  cura: { nome: 'Cura geral', txt: 'Vida e escudo cheios para todos', cor: '#7dffb2', fixo: 0 },
};

// apelido curto, sem controle, sem espaço sobrando e sem marcação
export function limpaNick(s) {
  return String(s ?? '').normalize('NFC').replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
}
export const perfilNovo = () => ({ nick: '', rp: 0, total: 0, pr: 0, skins: [INICIAL], skin: INICIAL, partidas: 0, vitorias: 0, abates: 0, melhor: 0 });
