// Os gritos de quando você derruba alguém: CAPA!, NA FACA!, DOBRADINHA!…
const FRASES = {
  'Faca peixeira': ['NA FACA!', 'FATIOU!'], Espada: ['FATIADO!', 'NO FIO DA ESPADA!'], 'Taco de bets': ['TACADA!', 'FOI PRA RUA!'], Marreta: ['AMASSOU!', 'MARRETADA!'], 'Soco-inglês': ['NOCAUTE!', 'NO MURRO!'], Soco: ['NO SOCO!', 'NA MÃO!'],
  Faca: ['FINALIZOU!'], Atropelamento: ['ATROPELOU!'], Sniper: ['NA MOSCA!'], Escopeta: ['À QUEIMA-ROUPA!'],
};
const GERAL = ['JÁ ERA!', 'TCHAU!', 'FOI DE BASE!', 'VOLTOU PRO LOBBY!', 'RESPEITA!'];
const COMBO = [null, null, ['DOBRADINHA', '#8ff0ff'], ['TRIPLETE', '#62f08a'], ['QUARTETO', '#ffb26b'], ['QUINTETO', '#ff5dc8'], ['RESENHA TOTAL', '#ffd23f']];
const ARMAS = new Set(['Pistola', 'Submetralhadora', 'Fuzil', 'Escopeta', 'Sniper', 'Faca peixeira', 'Espada', 'Taco de bets', 'Marreta', 'Soco-inglês', 'Soco', 'Faca', 'Atropelamento']);
const JANELA = 9; // segundos entre um e outro para contar em sequência

// quem: quem caiu; info: como foi; derrubou: em time, ainda dá para levantar
export function grita(game, quem, info = {}, derrubou = false) {
  const u = game.ultCapa, t = game.time, capa = info.head || (u && u.v === quem && t - u.t < 1.2 && u.head), arma = info.weapon, d = Math.round(quem.pos.distanceTo(game.player.pos));
  if (info.weapon === 'eliminou') return; // já tinha caído antes: o grito foi na hora da queda
  const S = (game.seq ||= { n: 0, t: -99 }); S.n = t - S.t < JANELA ? S.n + 1 : 1; S.t = t;
  const sorte = (l) => l[(quem.id + S.n + Math.floor(t)) % l.length], doze = arma === 'Escopeta' || arma === 'Sniper';
  let txt, cor = '#ffffff', sub = '';
  if (capa) { txt = d > 60 ? 'CAPA DE LONGE!' : doze ? 'CAPA SECO!' : 'CAPA!'; cor = '#ffd23f'; } else if (d > 60 && arma !== 'Atropelamento') { txt = 'DE LONGE!'; cor = '#8ff0ff'; }
  else if (arma === 'Escopeta' && d > 9) txt = sorte(GERAL); else if (FRASES[arma]) { txt = sorte(FRASES[arma]); cor = '#ff8a9f'; } else if (arma && !ARMAS.has(arma)) { txt = 'NA HABILIDADE!'; cor = '#c9a0ff'; } else txt = sorte(GERAL);
  if (d > 60) sub = d + ' metros';
  game.hud.grito(txt, cor, sub, S.n > 1 ? [COMBO[Math.min(6, S.n)][0] + (S.n > 6 ? ' ×' + S.n : ''), COMBO[Math.min(6, S.n)][1]] : null, capa);
  if (capa) game.audio.capa();
}
