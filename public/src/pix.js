// Pix copia e cola (padrão BR Code do Banco Central): o dinheiro vai direto para a chave do dono do jogo.
const campo = (id, v) => id + String(v.length).padStart(2, '0') + v;
const limpo = (s, n) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ]/g, '').trim().slice(0, n);
export function crc16(s) {
  let c = 0xffff;
  for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let k = 0; k < 8; k++) c = (c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1) & 0xffff; }
  return c.toString(16).toUpperCase().padStart(4, '0');
}
// devolve a chave no formato que o Pix espera, ou null se não parecer uma chave
export function chavePix(x) {
  const s = String(x || '').trim(), n = s.replace(/\D/g, '');
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length <= 77) return s.toLowerCase();
  if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s)) return s.toLowerCase();
  if (/^\+55\d{10,11}$/.test(s.replace(/[\s()-]/g, ''))) return s.replace(/[\s()-]/g, '');
  if (/^[\d.\-/]+$/.test(s) && (n.length === 11 || n.length === 14)) return n;
  return null;
}
// valor em centavos; id aparece no comprovante de quem recebe, em muitos bancos
export function pixCopia({ chave, nome, cidade, valor, id }) {
  const s = campo('00', '01') + campo('26', campo('00', 'br.gov.bcb.pix') + campo('01', chave)) + campo('52', '0000') + campo('53', '986')
    + campo('54', (valor / 100).toFixed(2)) + campo('58', 'BR') + campo('59', limpo(nome, 25) || 'RESENHA ROYALE') + campo('60', limpo(cidade, 15) || 'BRASIL')
    + campo('62', campo('05', limpo(id, 25).replace(/ /g, '') || '***')) + '6304';
  return s + crc16(s);
}
