// Porta de entrada do site: entrega o jogo e encaminha contas, lobby e partidas.
export { Hub } from './hub.js';
export { Partida } from './partida.js';

const nao = (s, x) => new Response(JSON.stringify({ erro: x }), { status: s, headers: { 'content-type': 'application/json' } });

export default {
  async fetch(req, env) {
    const url = new URL(req.url), rota = url.pathname, ws = req.headers.get('upgrade') === 'websocket';
    // só o próprio site conversa com o servidor
    const origem = req.headers.get('origin');
    // (o aviso do Mercado Pago vem de fora; ele só faz o servidor ir conferir o pagamento)
    if ((ws || req.method === 'POST') && origem !== url.origin && rota !== '/api/mp') return nao(403, 'Origem não permitida');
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
