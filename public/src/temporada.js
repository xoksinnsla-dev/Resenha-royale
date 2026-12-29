// Temporadas: a virada de 2027 abre sozinha, à meia-noite de Brasília.
const DIA = 86400e3;
// só para testes no servidor: adianta o relógio (variável SALTO); no jogo é sempre zero
let salto = 0;
export const adianta = (ms) => { salto = Number(ms) || 0; };
export const hoje = () => Date.now() + salto;
export const VIRADA = Date.UTC(2027, 0, 1, 3), DIAS = 60;
// 1 é a pré-temporada (até a virada); 2 é a Temporada 1: Ano Novo; depois, uma nova a cada 60 dias
export const temporadaDe = (t = hoje()) => (t < VIRADA ? 1 : Math.floor((t - VIRADA) / (DIAS * DIA)) + 2);
export const fimDa = (n) => VIRADA + (n - 1) * DIAS * DIA;
export const nomeDa = (n) => (n < 2 ? 'Pré-temporada' : n === 2 ? 'Temporada 1 · Ano Novo' : `Temporada ${n - 1}`);
export const abriu = (t = hoje()) => t >= VIRADA; // novidades de 2027 já podem ser compradas
// prévia: o ADM vê tudo antes, só no aparelho dele
export const CHAVE = 'resenha.previa';
const le = () => { try { return localStorage.getItem(CHAVE) === '1'; } catch { return false; } };
export const PREVIA = le() && !abriu();
// decoração de Ano Novo (fogos, enfeites, capa): durante a Temporada 1 inteira
export const FESTA = PREVIA || (abriu() && temporadaDe() === 2);
