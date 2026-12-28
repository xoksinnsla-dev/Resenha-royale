// Regras que o jogo e o servidor usam do mesmo jeito: preços, prêmios, ranques e montagem da partida.
export const VERSAO = 8;
export const VAGAS = 24;

// quanto melhor a habilidade, mais caro; o Enaldinho é de graça e já vem com todo mundo
export const PRECOS = {
  enaldinho: 0, yuri22: 100, sapazana: 200, juliano: 300, otto: 400, break: 500,
  oliver: 650, choraxx: 800, principe: 1000, tomate: 1400, elgato: 1800,
};
export const TODOS = Object.keys(PRECOS);
export const INICIAL = 'enaldinho';

export const HABILIDADES = {
  enaldinho: 'Atira 16 28 com as duas mãos por 10 segundos.',
  yuri22: 'Aposta a vida na moeda: ganha 50 ou perde 50.',
  sapazana: 'Monta uma motinha com recicláveis em meio segundo.',
  juliano: 'Inverte o controle de quem estiver por perto por 6 segundos.',
  otto: 'Bolo de caneca que cura, ou acarajé que arde no inimigo.',
  break: 'Chama um clone azul que cura 25 de vida a cada 3 segundos.',
  oliver: 'Chama um helicóptero e sobrevoa o mapa por 15 segundos.',
  choraxx: 'Chinelo teleguiado: persegue o inimigo, faz curva e volta pro pé.',
  principe: 'Fica invisível 5 segundos e depois dá uma caneta que tira 40% da vida.',
  tomate: 'Canta, e todo mundo por perto fica de joelhos até a música acabar.',
  elgato: 'Veste a armadura do Claude: voa, solta laser e segura 70% do dano.',
};

// ---------------------------------------------------------------- R.P. (resenha points)
// só ganha quem vence a partida
export const RP = { casual: 100, ranqueada: 150, abate: 10 };
export function premioRP({ win, kills = 0, modo }) {
  if (!win || !RP[modo]) return 0;
  return RP[modo] + RP.abate * Math.min(30, Math.max(0, kills | 0));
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

export const NOMES_BOTS = ['Zé Pipoca', 'Mandrake77', 'PastelDeFlango', 'TiagãoDoGás', 'NinjaDoBairro', 'Capivara_GG', 'Juninho.zs', 'ManaBela', 'Biscoito', 'SrCoxinha', 'VóDoGuaraná', 'LuanMiraTorta', 'Gabs2k', 'PedrinXD', 'Marcão_OP', 'TiaDoPavê', 'CaioPlays', 'DudaSniper', 'LipeDaQuebrada', 'PudimNervoso', 'BrunãoDoGrau', 'NatResenha', 'Xaulin', 'ReiDoPão', 'Fê_Turbo', 'Dona_Lurdes', 'Kauê.exe', 'PipaNoAlto', 'Sofi_Raio', 'Cabelin'];

// grupos: [[{n, s, p}], [{...}, {...}]] — cada grupo joga junto. Devolve a lista de quem entra, na mesma ordem para todos.
// cada um: n nome, s skin, h é gente, t time, p pets
export function montaElenco(grupos, { total = VAGAS, duo = false, seed = 1 } = {}) {
  const R = sorteio(seed ^ 0x5e5e), nomes = NOMES_BOTS.slice();
  for (let i = nomes.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [nomes[i], nomes[j]] = [nomes[j], nomes[i]]; }
  const usados = new Set(grupos.flat().map((g) => g.n));
  let k = 0;
  const bot = (t) => {
    let n = nomes[k++ % nomes.length];
    if (usados.has(n)) n = nomes[k++ % nomes.length];
    return { n, s: TODOS[(R() * TODOS.length) | 0], h: 0, t, p: 0 };
  };
  const lista = [];
  if (!duo) {
    for (const g of grupos) for (const j of g) lista.push({ ...j, h: 1, t: lista.length });
    while (lista.length < total) lista.push(bot(lista.length));
    return lista;
  }
  const pares = grupos.filter((g) => g.length > 1).map((g) => g.slice(0, 2)), soltos = grupos.filter((g) => g.length === 1).flat();
  while (soltos.length) pares.push(soltos.splice(0, 2));
  for (const par of pares) {
    const t = lista.length / 2;
    for (const j of par) lista.push({ ...j, h: 1, t });
    if (par.length < 2) lista.push(bot(t));
  }
  while (lista.length < total) lista.push(bot((lista.length / 2) | 0));
  return lista;
}

// apelido curto, sem controle, sem espaço sobrando e sem marcação
export function limpaNick(s) {
  return String(s ?? '').normalize('NFC').replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
}
export const perfilNovo = () => ({ nick: '', rp: 0, total: 0, pr: 0, skins: [INICIAL], skin: INICIAL, partidas: 0, vitorias: 0, abates: 0, melhor: 0 });
