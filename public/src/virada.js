// Contagem para a virada, página que se atualiza sozinha à meia-noite e aviso da temporada nova.
import { VIRADA, FESTA, PREVIA, CHAVE, abriu, temporadaDe } from './temporada.js';

const $ = (id) => document.getElementById(id);
const guarda = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* sem espaço */ } };
const le = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

export const previa = (on) => { guarda(CHAVE, on ? '1' : null); location.reload(); };

export function viraAno({ lobby, audio, estado }) {
  const v = $('virada'), antes = !abriu(), espera = 2000 + Math.random() * 14000; let hora = 0;
  if (PREVIA) { v.replaceChildren('PRÉVIA DE 2027 · toque para sair'); v.classList.remove('hidden'); v.addEventListener('click', () => previa(false)); } else if (antes) {
    v.addEventListener('click', () => { audio.ui(); lobby.recado('A Temporada 1 abre sozinha no dia 1º de janeiro, à meia-noite'); });
  }
  const conta = () => {
    if (!antes) return;
    const f = VIRADA - Date.now();
    if (f <= 0) { // virou: abre a temporada sem atrapalhar quem está jogando ou na fila
      if (!hora) hora = Date.now();
      v.replaceChildren('FELIZ 2027! ', Object.assign(document.createElement('b'), { textContent: 'Abrindo a temporada…' })); v.classList.remove('hidden');
      if (estado() === 'lobby' && !lobby.waiting && Date.now() - hora > espera) { guarda(CHAVE, null); location.reload(); }
      return;
    }
    if (PREVIA) return;
    const d = Math.floor(f / 86400e3), h = Math.floor(f / 3600e3) % 24, m = Math.floor(f / 60e3) % 60, s = Math.floor(f / 1e3) % 60, z = (n) => String(n).padStart(2, '0');
    const b = document.createElement('b'); b.textContent = d ? `${d} ${d === 1 ? 'dia' : 'dias'} e ${h} h` : `${z(h)}:${z(m)}:${z(s)}`;
    v.replaceChildren('TEMPORADA 1 · ANO NOVO em ', b); v.classList.remove('hidden');
  };
  conta(); setInterval(conta, 1000);
  // uma vez por aparelho, o que chegou
  if (FESTA && (PREVIA || (temporadaDe() === 2 && le('resenha.viu27') !== '1'))) {
    const n = $('novo27'); n.classList.remove('hidden');
    n.querySelector('button').addEventListener('click', () => { n.classList.add('hidden'); if (!PREVIA) guarda('resenha.viu27', '1'); audio.unlock(); audio.victory(); lobby.effects?.confetti(lobby.spot, 120); lobby.cheer(); });
  }
}
