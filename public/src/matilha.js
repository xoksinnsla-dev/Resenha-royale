// Os cachorros da loja: preço, habilidade e quem tem cada um. Serve para o jogo e para o servidor.
export const CACHORROS = {
  caramelo: { nome: 'Caramelo', preco: 150, bit: 4, hab: 'Farejador', faz: 'A cada 30 segundos acha munição ou comida e traz para você.' },
  salsicha: { nome: 'Linguiça', preco: 250, bit: 8, hab: 'Cavador', faz: 'A cada 40 segundos cava um guaraná: +25 de escudo.' },
  dalmata: { nome: 'Bombeiro', preco: 350, bit: 16, hab: 'Resgate', faz: 'Você leva metade do dano da tempestade e do fogo.' },
  husky: { nome: 'Trenó', preco: 450, bit: 32, hab: 'Puxador', faz: 'Você anda e corre 8% mais rápido.' },
  pastor: { nome: 'K9', preco: 550, bit: 64, hab: 'Faro de polícia', faz: 'Late e mostra onde estão os inimigos a até 28 metros.' },
  golden: { nome: 'Sol', preco: 600, bit: 128, hab: 'Enfermeiro', faz: 'Você se cura 30% mais rápido e levanta os parceiros no dobro da velocidade.' },
  pug: { nome: 'Pão', preco: 700, bit: 256, hab: 'Colinho', faz: 'Depois de 5 segundos sem levar dano, recupera sua vida aos poucos, até 75.' },
  pitbull: { nome: 'Marrento', preco: 850, bit: 512, hab: 'Guarda-costas', faz: 'Morde o inimigo que chegar a menos de 5 metros de você.' },
  adm: { nome: 'Dog do ADM', preco: 1000, bit: 1, hab: 'Fúria', faz: 'Com menos da metade da vida, você dá 25% mais dano.' },
  orelha: { nome: 'Orelha', preco: 1200, bit: 2, hab: 'Anjo', faz: 'Vida abaixo de 75%: vira anjo e cura tudo. Uma vez por partida.' },
};
export const LEVA = 2; // quantos vão juntos para a ilha
export const bitsCaes = (l) => (l || []).slice(0, LEVA).reduce((b, id) => b | (CACHORROS[id]?.bit || 0), 0);
export const listaCaes = (b) => Object.keys(CACHORROS).filter((id) => b & CACHORROS[id].bit);
// quem já jogava antes continua com os dois que tinha; conta nova começa sem nenhum
export function arrumaCaes(e, antigo) {
  if (Array.isArray(e.caes)) return false;
  e.caes = antigo ? ['adm', 'orelha'] : []; e.vao = [...e.caes];
  return true;
}
// a: 'poe' | 'tira' | 'compra' — devolve { erro } ou { gasta }
export function mexeCaes(e, a, id, rp) {
  const c = Object.hasOwn(CACHORROS, String(id)) ? CACHORROS[id] : null;
  if (!c) return { erro: 'Cachorro desconhecido' };
  if (a === 'tira') { e.vao = e.vao.filter((x) => x !== id); return { gasta: 0 }; }
  let gasta = 0;
  if (!e.caes.includes(id)) {
    if (a !== 'compra') return { erro: 'Você ainda não tem esse cachorro' };
    if (rp < c.preco) return { erro: `Faltam ${c.preco - rp} R.P.` };
    e.caes.push(id); gasta = c.preco;
  }
  if (!e.vao.includes(id)) e.vao = [...e.vao, id].slice(-LEVA);
  return { gasta };
}
