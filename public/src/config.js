// Números do jogo: armas, itens, raridades, movimento, zona e bots.
export const RARITY = [
  { name: 'Comum', color: '#c9ced6', mult: 1 },
  { name: 'Raro', color: '#3aa0ff', mult: 1.08 },
  { name: 'Épico', color: '#b45cff', mult: 1.16 },
  { name: 'Lendário', color: '#ffb224', mult: 1.25 },
];

// hold: pose das mãos; spread em radianos; kick: coice do braço; recoil: subida da mira
export const WEAPONS = {
  pistol: { name: 'Pistola', hold: 'pistol', dmg: 24, head: 2.2, rate: 4, mag: 12, reload: 1.3, spread: 0.022, aimSpread: 0.009, range: 120, falloff: 35, pellets: 1, kick: 1.15, recoil: 0.016, ammo: 'light' },
  smg: { name: 'Submetralhadora', hold: 'rifle', dmg: 16, head: 2, rate: 11, mag: 30, reload: 2.0, spread: 0.042, aimSpread: 0.024, range: 100, falloff: 22, pellets: 1, kick: 0.75, recoil: 0.008, ammo: 'light' },
  rifle: { name: 'Fuzil', hold: 'rifle', dmg: 26, head: 2.2, rate: 6.5, mag: 30, reload: 2.2, spread: 0.028, aimSpread: 0.009, range: 220, falloff: 55, pellets: 1, kick: 0.9, recoil: 0.012, ammo: 'medium' },
  shotgun: { name: 'Escopeta', hold: 'rifle', dmg: 11, head: 1.6, mata: 20, rate: 1.1, mag: 6, reload: 2.8, spread: 0.075, aimSpread: 0.055, range: 40, falloff: 9, pellets: 8, kick: 1.65, recoil: 0.045, ammo: 'shell' },
  sniper: { name: 'Sniper', hold: 'rifle', dmg: 92, head: 2.5, mata: 999, rate: 0.75, mag: 5, reload: 2.8, spread: 0.05, aimSpread: 0.0012, range: 420, falloff: 400, pellets: 1, kick: 1.7, recoil: 0.055, ammo: 'heavy', scope: true },
};
// dano por parte do corpo: tronco, perna e pé (a cabeça é o `head` de cada arma; `mata` é até onde o tiro na cabeça mata na hora)
export const PARTES = [1, 0.6, 0.4];
// armas brancas: mais raras que as de fogo e com mais dano; arco é o quanto de lado ainda pega, alvos quantos acerta de uma vez
export const BRANCAS = ['soqueira', 'faca', 'taco', 'espada', 'marreta'];
const B = { melee: true, hold: 'branca', head: 1, mag: 1, reload: 1, spread: 0.012, aimSpread: 0.012, falloff: 9, pellets: 1, kick: 0, recoil: 0, ammo: null };
Object.assign(WEAPONS, {
  soqueira: { ...B, name: 'Soco-inglês', dmg: 55, rate: 2.5, range: 2.2, arco: 0.3, alvos: 1, empurra: 2 },
  faca: { ...B, name: 'Faca peixeira', dmg: 65, rate: 2.1, range: 2.4, arco: 0.35, alvos: 1 },
  taco: { ...B, name: 'Taco de bets', dmg: 85, rate: 1.35, range: 2.9, arco: 0.15, alvos: 2, empurra: 8.5 },
  espada: { ...B, name: 'Espada', dmg: 100, rate: 1.35, range: 3.2, arco: 0.1, alvos: 3, empurra: 2.5 },
  marreta: { ...B, name: 'Marreta', dmg: 145, rate: 0.8, range: 3.0, arco: 0.25, alvos: 2, empurra: 6, slow: 1.2, quebra: 2.5 },
});
export const FISTS = { name: 'Soco', dmg: 22, rate: 2.2, range: 2.0 };

export const AMMO = {
  light: { name: 'Munição leve', pack: 36, color: '#ffcf4a', max: 240 },
  medium: { name: 'Munição média', pack: 30, color: '#7ee081', max: 210 },
  shell: { name: 'Cartuchos', pack: 10, color: '#ff6b5b', max: 60 },
  heavy: { name: 'Munição pesada', pack: 8, color: '#7cc6ff', max: 40 },
};

export const ITEMS = {
  coxinha: { name: 'Coxinha', heal: 30, shield: 0, time: 1.5, max: 6 },
  marmita: { name: 'Marmita', heal: 100, shield: 0, time: 3.8, max: 2 },
  guarana: { name: 'Guaraná', heal: 0, shield: 50, time: 2.2, max: 4 },
  choco: { name: 'Achocolatado', heal: 0, shield: 50, time: 2.2, max: 4 },
};

export const MOVE = { run: 5.2, sprint: 6.9, walk: 2.8, gravity: 17, jump: 6.0, step: 0.55, radius: 0.34, height: 1.72, crouchHeight: 1.2 };

export const ZONES = [
  { wait: 55, shrink: 40, r: 185, dps: 1 },
  { wait: 35, shrink: 35, r: 105, dps: 2 },
  { wait: 25, shrink: 30, r: 55, dps: 4 },
  { wait: 20, shrink: 28, r: 20, dps: 6 },
  { wait: 12, shrink: 35, r: 0, dps: 10 },
];
export const ZONE_START = 420;

// em time: quem cai fica de joelhos até o parceiro levantar
export const DOWN = { bleed: 2.2, revive: 3.5, hp: 30, speed: 1.15 };

export const DIFFICULTY = {
  facil: { name: 'Fácil', reaction: 0.85, error: 0.085, damage: 0.55, range: 55 },
  medio: { name: 'Médio', reaction: 0.55, error: 0.055, damage: 0.75, range: 70 },
  dificil: { name: 'Difícil', reaction: 0.3, error: 0.032, damage: 1.0, range: 90, mata: true },
};

export const SETTINGS = {
  difficulty: 'medio', bots: 23, quality: -1, sens: 1, sound: true, music: true,
  modo: 'casual', tam: 1, x1: { arena: 0, hab: 1, armas: ['rifle', 'shotgun', 'sniper'] },
};
