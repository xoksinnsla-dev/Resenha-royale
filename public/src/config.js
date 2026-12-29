// Números do jogo: armas, itens, raridades, movimento, zona e bots.
export const RARITY = [
  { name: 'Comum', color: '#c9ced6', mult: 1 },
  { name: 'Raro', color: '#3aa0ff', mult: 1.08 },
  { name: 'Épico', color: '#b45cff', mult: 1.16 },
  { name: 'Lendário', color: '#ffb224', mult: 1.25 },
];

// hold: pose das mãos; spread em radianos; kick: coice do braço; recoil: subida da mira
export const WEAPONS = {
  pistol: { name: 'Pistola', hold: 'pistol', dmg: 24, head: 1.8, rate: 4, mag: 12, reload: 1.3, spread: 0.022, aimSpread: 0.009, range: 120, falloff: 35, pellets: 1, kick: 1.15, recoil: 0.016, ammo: 'light' },
  smg: { name: 'Submetralhadora', hold: 'rifle', dmg: 16, head: 1.6, rate: 11, mag: 30, reload: 2.0, spread: 0.042, aimSpread: 0.024, range: 100, falloff: 22, pellets: 1, kick: 0.75, recoil: 0.008, ammo: 'light' },
  rifle: { name: 'Fuzil', hold: 'rifle', dmg: 26, head: 1.8, rate: 6.5, mag: 30, reload: 2.2, spread: 0.028, aimSpread: 0.009, range: 220, falloff: 55, pellets: 1, kick: 0.9, recoil: 0.012, ammo: 'medium' },
  shotgun: { name: 'Escopeta', hold: 'rifle', dmg: 11, head: 1.4, rate: 1.1, mag: 6, reload: 2.8, spread: 0.075, aimSpread: 0.055, range: 40, falloff: 9, pellets: 8, kick: 1.65, recoil: 0.045, ammo: 'shell' },
  sniper: { name: 'Sniper', hold: 'rifle', dmg: 92, head: 2, rate: 0.75, mag: 5, reload: 2.8, spread: 0.05, aimSpread: 0.0012, range: 420, falloff: 400, pellets: 1, kick: 1.7, recoil: 0.055, ammo: 'heavy', scope: true },
};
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
  dificil: { name: 'Difícil', reaction: 0.3, error: 0.032, damage: 1.0, range: 90 },
};

export const SETTINGS = {
  difficulty: 'medio', bots: 23, quality: -1, sens: 1, sound: true, music: true,
  modo: 'casual', tam: 1, x1: { arena: 0, hab: 1, armas: ['rifle', 'shotgun', 'sniper'] },
};
