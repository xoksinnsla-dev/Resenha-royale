// Convite do Discord no lobby: pergunta se a pessoa quer entrar, com o nome e a foto do servidor buscados na hora.
const CONVITE = 'jbZ437hTx', URL_CONVITE = 'https://discord.gg/' + CONVITE, CHAVE = 'resenha.discord';
const $ = (id) => document.getElementById(id);
const le = () => { try { return localStorage.getItem(CHAVE) || ''; } catch { return ''; } };
const grava = (v) => { try { localStorage.setItem(CHAVE, v); } catch { /* sem armazenamento: pergunta de novo na próxima visita */ } };
let info = null;

const foto = (g) => (g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=128` : '');
// primeiro pelo servidor do jogo (guarda por meia hora); se não der, direto do Discord
async function busca() {
  if (info) return info;
  const pega = async (u, fn) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 5000); try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw 0; const x = fn(await r.json()); if (!x?.nome) throw 0; return x; } finally { clearTimeout(t); } };
  try { info = await pega('/api/discord', (j) => j); } catch {
    try { info = await pega(`https://discord.com/api/v10/invites/${CONVITE}?with_counts=true`, (j) => ({ nome: j.guild?.name, foto: foto(j.guild || {}), membros: j.approximate_member_count, online: j.approximate_presence_count })); } catch { /* sem internet para fora: fica o cartão simples */ }
  }
  return info;
}
function pinta() {
  const i = info, im = $('dcFoto');
  $('dcNome').textContent = i?.nome || 'Discord da Resenha';
  $('dcGente').textContent = i?.membros ? `${i.membros.toLocaleString('pt-BR')} ${i.membros === 1 ? 'membro' : 'membros'}${i.online ? ` · ${i.online.toLocaleString('pt-BR')} online` : ''}` : 'discord.gg/' + CONVITE;
  if (i?.foto) { im.onload = () => $('dc').classList.add('comfoto'); im.onerror = () => $('dc').classList.remove('comfoto'); im.src = i.foto; }
}
const abre = () => { pinta(); $('dc').classList.remove('hidden'); busca().then(pinta); };
const fecha = () => $('dc').classList.add('hidden');

// pergunta sozinho uma vez por visita; quem disse não só volta a ver depois de uma semana, quem disse sim não vê mais
let perguntou = false;
export function ligaDiscord(noLobby, som) {
  $('dcSim').href = URL_CONVITE;
  $('dcSim').addEventListener('click', () => { som(); grava('sim'); setTimeout(fecha, 200); });
  $('dcNao').addEventListener('click', () => { som(); grava('nao:' + Date.now()); fecha(); });
  $('bDiscord').addEventListener('click', () => { som(); abre(); });
  return () => {
    const v = le();
    if (perguntou || v === 'sim' || (v.startsWith('nao:') && Date.now() - Number(v.slice(4)) < 7 * 864e5)) return;
    perguntou = true;
    busca();
    setTimeout(() => { if (noLobby()) abre(); else perguntou = false; }, 1600);
  };
}
