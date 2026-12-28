// Missões do dia, Passe da Resenha e skins de arma: as contas que o jogo e o servidor fazem iguais.
import { sorteio } from './regras.js';

// ---------------------------------------------------------------- skins de arma
// preco: compra com R.P. · passe: só no passe ('g' trilha grátis, 'p' trilha paga)
export const SKINS_ARMA = {
  banana: { arma: 'pistol', nome: 'Pistola Banana', preco: 250 },
  pirulito: { arma: 'pistol', nome: 'Pistola Pirulito', preco: 300 },
  milho: { arma: 'smg', nome: 'Sub de Milho', preco: 350 },
  panela: { arma: 'shotgun', nome: 'Escopeta Panela de Pressão', preco: 400 },
  churrasco: { arma: 'rifle', nome: 'Fuzil Espetinho', preco: 500 },
  coxinhona: { arma: 'shotgun', nome: 'Escopeta de Coxinha', preco: 600 },
  chinelo: { arma: 'sniper', nome: 'Sniper de Chinelo', preco: 700 },
  som: { arma: 'smg', nome: 'Sub Paredão de Som', preco: 750 },
  berimbau: { arma: 'sniper', nome: 'Sniper Berimbau', preco: 800 },
  ouro: { arma: 'rifle', nome: 'Fuzil de Ouro', preco: 900 },
  pao: { arma: 'pistol', nome: 'Pistola Pão de Queijo', passe: 'g' },
  gelo: { arma: 'sniper', nome: 'Sniper de Gelo', passe: 'g' },
  ourop: { arma: 'pistol', nome: 'Pistola de Ouro', passe: 'g' },
  trovao: { arma: 'rifle', nome: 'Fuzil Trovão', passe: 'p' },
  neon: { arma: 'pistol', nome: 'Pistola Neon', passe: 'p' },
  lava: { arma: 'shotgun', nome: 'Escopeta de Lava', passe: 'p' },
  galaxia: { arma: 'smg', nome: 'Sub Galáxia', passe: 'p' },
  dragao: { arma: 'rifle', nome: 'Fuzil Dragão', passe: 'p' },
  ouros: { arma: 'sniper', nome: 'Sniper de Ouro', passe: 'p' },
  cristal: { arma: 'shotgun', nome: 'Escopeta de Cristal', passe: 'p' },
  lenda: { arma: 'rifle', nome: 'Fuzil Lenda da Resenha', passe: 'p' },
};
// lista curta que vai na partida: só ids que existem, uma por tipo de arma
export function armasEmUso(uso) {
  const out = [];
  for (const [t, id] of Object.entries(uso || {})) if (SKINS_ARMA[id]?.arma === t) out.push(id);
  return out;
}

// ---------------------------------------------------------------- temporada e passe
const DIA = 86400e3, FUSO = 3 * 3600e3; // o dia vira à meia-noite de Brasília
export const INICIO = Date.UTC(2026, 11, 28, 3), DIAS = 60;
export const NIVEIS = 50, XP_NIVEL = 100, PRECO_PASSE = 100; // centavos
export const temporadaDe = (t = Date.now()) => Math.max(1, Math.floor((t - INICIO) / (DIAS * DIA)) + 1);
export const fimDa = (n) => INICIO + n * DIAS * DIA;
export const diaDe = (t = Date.now()) => Math.floor((t - FUSO) / DIA);
export const nivelPasse = (xp) => Math.min(NIVEIS, Math.floor(xp / XP_NIVEL));
const GRATIS = { 10: 'pao', 25: 'gelo', 40: 'ourop' };
const PAGA = { 1: 'trovao', 8: 'neon', 15: 'lava', 22: 'galaxia', 30: 'dragao', 38: 'ouros', 45: 'cristal', 50: 'lenda' };
export function premioNivel(n, paga) {
  const arma = (paga ? PAGA : GRATIS)[n];
  if (arma) return { arma };
  if (paga) return { rp: n % 5 ? 30 : 80 };
  return n === NIVEIS ? { rp: 300 } : n % 5 === 0 ? { rp: 50 } : n % 2 === 0 ? { rp: 20 } : null;
}

// ---------------------------------------------------------------- missões do dia
// [chave do feito, texto, meta]; uma de cada nível por dia
const FACIL = [
  ['baus', 'Abra {n} baús', 4], ['curas', 'Use {n} itens de cura', 4], ['partidas', 'Jogue {n} partidas até o fim', 2],
  ['poderes', 'Use sua habilidade {n} vezes', 3], ['paredes', 'Levante {n} paredes', 4], ['metros', 'Dirija {n} metros', 400],
];
const MEDIA = [
  ['abates', 'Elimine {n} jogadores', 5], ['fuzil', 'Elimine {n} com fuzil', 3], ['sub', 'Elimine {n} com submetralhadora', 2], ['escopeta', 'Elimine {n} com escopeta', 2],
  ['top10', 'Fique entre os 10 últimos vivos {n} vezes', 2], ['dano', 'Cause {n} de dano', 700], ['lancador', 'Voe no lançador {n} vezes', 2], ['minutos', 'Sobreviva {n} minutos no total', 10],
];
const DIFICIL = [
  ['cabeca', 'Elimine {n} com tiro na cabeça', 3], ['vitorias', 'Vença {n} partida', 1], ['longe', 'Elimine {n} de mais de 50 metros', 2],
  ['soco', 'Elimine {n} no soco', 1], ['sniper', 'Elimine {n} com sniper', 2], ['chefe', 'Cause {n} de dano no chefão', 400], ['x4', 'Vença {n} partida 4x4', 1],
];
const EM_BREVE = ['chefe', 'x4']; // só entram no sorteio quando o chefão e o 4x4 chegarem
export const PREMIO_MISSAO = [{ rp: 20, xp: 40 }, { rp: 35, xp: 60 }, { rp: 60, xp: 100 }];
export const PREMIO_TODAS = { rp: 50, xp: 50 };
const LISTAS = [FACIL, MEDIA, DIFICIL];
const semear = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export function missoesDo(dia, quem) {
  const R = sorteio(semear(quem) ^ Math.imul(dia, 2654435761));
  return LISTAS.map((l) => { l = l.filter((x) => !EM_BREVE.includes(x[0])); const [k, , n] = l[(R() * l.length) | 0]; return { k, n, p: 0 }; });
}
export const textoMissao = (m, i) => (LISTAS[i].find((x) => x[0] === m.k)?.[1] || '').replace('{n}', m.n.toLocaleString('pt-BR'));

// o que uma partida pode render, no máximo (o servidor corta o que passar disso)
const TETO = { baus: 30, curas: 40, partidas: 1, poderes: 60, paredes: 60, metros: 12000, abates: 40, fuzil: 40, sub: 40, escopeta: 40, sniper: 40, top10: 1, dano: 9000, lancador: 25, minutos: 40, cabeca: 40, vitorias: 1, longe: 40, soco: 40, chefe: 4000, x4: 1, lugar: 24, levantou: 20 };
export function limpaFeitos(f) {
  const o = {};
  for (const k in TETO) { const v = Math.floor(Number(f?.[k]) || 0); if (v > 0) o[k] = Math.min(TETO[k], v); }
  return o;
}
// XP de jogar: tempo, eliminações e colocação
export function xpPartida(f, modo) {
  if (modo === 'x4') return Math.min(45, 10 + (f.abates || 0) * 2 + (f.x4 ? 15 : 0));
  const lugar = f.vitorias ? 35 : f.lugar && f.lugar <= 3 ? 20 : f.lugar && f.lugar <= 10 ? 10 : 0;
  return Math.min(100, Math.min(24, (f.minutos || 0) * 3) + Math.min(36, (f.abates || 0) * 4) + lugar + 4);
}

// ---------------------------------------------------------------- o que fica guardado de cada pessoa
export const extrasNovos = () => ({ armas: [], uso: {}, passe: { t: 0, xp: 0, g: 0, p: 0, pago: 0 }, mis: { d: 0, l: [], fim: 0 } });
// vira o dia e a temporada; devolve true se mudou
export function emDia(e, quem, agora = Date.now()) {
  let mudou = false;
  const t = temporadaDe(agora), d = diaDe(agora);
  if (e.passe.t !== t) { e.passe = { t, xp: 0, g: 0, p: 0, pago: 0 }; mudou = true; }
  if (e.mis.d !== d) { e.mis = { d, l: missoesDo(d, quem), fim: 0 }; mudou = true; }
  return mudou;
}
export function somaFeitos(e, f, modo) {
  const r = { missoes: [], rp: 0, xp: xpPartida(f, modo), antes: nivelPasse(e.passe.xp) };
  e.mis.l.forEach((m, i) => {
    if (m.p >= m.n || !f[m.k]) return;
    m.p = Math.min(m.n, m.p + f[m.k]);
    if (m.p >= m.n) { r.missoes.push(textoMissao(m, i)); r.rp += PREMIO_MISSAO[i].rp; r.xp += PREMIO_MISSAO[i].xp; }
  });
  if (!e.mis.fim && e.mis.l.every((m) => m.p >= m.n)) { e.mis.fim = 1; r.todas = true; r.rp += PREMIO_TODAS.rp; r.xp += PREMIO_TODAS.xp; }
  e.passe.xp = Math.min(NIVEIS * XP_NIVEL, e.passe.xp + r.xp);
  r.nivel = nivelPasse(e.passe.xp);
  return r;
}
export function daArma(e, id) { if (e.armas.includes(id)) return false; e.armas.push(id); return true; }
// prêmios do passe prontos para pegar
export function prontos(e) {
  const n = nivelPasse(e.passe.xp), l = [];
  for (let i = e.passe.g + 1; i <= n; i++) { const p = premioNivel(i, false); if (p) l.push({ n: i, ...p }); }
  if (e.passe.pago) for (let i = e.passe.p + 1; i <= n; i++) l.push({ n: i, paga: 1, ...premioNivel(i, true) });
  return l;
}
export function pegaPasse(e) {
  const l = prontos(e), n = nivelPasse(e.passe.xp), r = { rp: 0, armas: [] };
  for (const p of l) if (p.rp) r.rp += p.rp; else if (daArma(e, p.arma)) r.armas.push(p.arma); else r.rp += 150; // já tinha: vira R.P.
  e.passe.g = n;
  if (e.passe.pago) e.passe.p = n;
  return r;
}
export function usaArma(e, tipo, id) {
  if (id == null) { delete e.uso[tipo]; return true; }
  if (SKINS_ARMA[id]?.arma !== tipo || !e.armas.includes(id)) return false;
  e.uso[tipo] = id;
  return true;
}
