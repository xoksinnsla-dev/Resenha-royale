// Porta de entrada do site: entrega o jogo e encaminha contas, lobby e partidas.
export { Hub } from './hub.js';
export { Partida } from './partida.js';

const nao = (s, x) => new Response(JSON.stringify({ erro: x }), { status: s, headers: { 'content-type': 'application/json' } });

// nome, foto e tamanho do servidor do Discord, para o convite do lobby; guardado por meia hora
const DISCORD = 'jbZ437hTx';
async function discord(env, req) {
  const cache = caches.default, chave = new Request(new URL('/api/discord', req.url)), tem = await cache.match(chave);
  if (tem) return tem;
  try {
    const r = await fetch(`${env.DISCORD_API || 'https://discord.com/api/v10'}/invites/${DISCORD}?with_counts=true`, { headers: { 'user-agent': 'ResenhaRoyale (site do jogo, 1.0)', accept: 'application/json' }, signal: AbortSignal.timeout(4000) });
    const j = r.ok && await r.json(), g = j?.guild;
    if (!g?.name) return nao(502, 'Discord não respondeu');
    const x = new Response(JSON.stringify({ nome: String(g.name).slice(0, 100), foto: g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=128` : '', membros: j.approximate_member_count || 0, online: j.approximate_presence_count || 0 }), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=1800' } });
    await cache.put(chave, x.clone());
    return x;
  } catch { return nao(502, 'Discord não respondeu'); }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), rota = url.pathname, ws = req.headers.get('upgrade') === 'websocket';
    // só o próprio site conversa com o servidor
    const origem = req.headers.get('origin');
    // (o aviso do Mercado Pago vem de fora; ele só faz o servidor ir conferir o pagamento)
    if ((ws || req.method === 'POST') && origem !== url.origin && rota !== '/api/mp') return nao(403, 'Origem não permitida');
    if (rota === '/api/discord') return discord(env, req);
    if (rota.startsWith('/api/') || rota === '/ws/lobby') {
      const sul = req.cf?.continent === 'SA' ? 'sam' : undefined;
      return env.HUB.get(env.HUB.idFromName('hub'), sul && { locationHint: sul }).fetch(req);
    }
    const p = /^\/ws\/partida\/([a-f0-9]{16})$/.exec(rota);
    if (p && ws) return env.PARTIDA.get(env.PARTIDA.idFromName(p[1])).fetch(req);
    if (rota.startsWith('/ws/')) return nao(404, 'Nada aqui');
    return env.ASSETS.fetch(req);
  },
};
