// Ponto de entrada: carrega tudo, alterna entre lobby e partida e roda o laço principal.
import * as THREE from 'three';
import { Models, setCheapMaterials } from './assets.js';
import { poeBrancas } from './brancas.js';
import { Fogos } from './fogos.js';
import { FESTA } from './temporada.js';
import { viraAno } from './virada.js';
import { loadDecalImages } from './characters.js';
import { loadHeart } from './coracao.js';
import { buildWorld } from './world.js';
import { makeLights, HORIZON } from './environment.js';
import { Game } from './game.js';
import { Lobby, makeImages } from './lobby.js';
import { HUD, toque } from './hud.js';
import { Input } from './input.js';
import { GameAudio } from './audio.js';
import { SETTINGS, DIFFICULTY } from './config.js';
import { abreConta } from './conta.js';
import { emblema } from './telas.js';
import { RANQUES, nivelDe, compraIlha } from './regras.js';
import { Adm } from './adm.js';
import { Clima } from './clima.js';
import { Arquivo } from './replay.js';
import { Envio, baixaFita, confereFita, ehFita } from './manda.js';
import { Tocador } from './tocador.js';
import { ligaDiscord } from './discord.js';

const $ = (id) => document.getElementById(id);
const PIXELS = [1, 1.25, 1.75];
const VIEW = [170, 220, 290];
const HELP_PC = 'WASD anda · Shift corre · Espaço pula · C agacha (correndo, desliza) · Mouse mira e atira (botão direito aproxima) · R recarrega · E pega e abre baú · Q cura · T troca a cura · 1 a 4 trocam de arma · 5 soco · G habilidade · V parede · E entra e sai de carro, moto e lançador (Espaço freia) · E também levanta o parceiro caído e liga no orelhão com a ficha de quem morreu · M mapa · B dança · Esc pausa. Se o mouse não travar, leve o cursor até a borda para girar.';
const HELP_TOUCH = 'Lado esquerdo: ande (empurre até o fim para correr). Lado direito: arraste para olhar, inclusive por cima do botão de tiro. Correndo, toque em agachar para deslizar. O botão do dançarino abre as danças. Botão roxo usa a habilidade e PAREDE ergue concreto. Perto de carro, moto ou lançador toque em DIRIGIR; o analógico acelera e vira. No lançador, arraste as barras de altura e força e toque em LANÇAR. Em time, chegue perto de quem caiu e toque em LEVANTAR. Morreu? Pegue a ficha dele no chão e toque em LIGAR num orelhão. Toque no minimapa para abrir o mapa e nas armas para trocar.';

const get = (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const set = (k, v) => { try { localStorage.setItem(k, v); return localStorage.getItem(k) === String(v); } catch { return false; } };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
function load(key, def) {
  try { return { ...def, ...JSON.parse(localStorage.getItem(key) || '{}') }; } catch { return { ...def }; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* sem armazenamento: vale só nesta visita */ }
}
function progress(p, label) {
  $('loadBar').style.width = Math.round(p * 100) + '%';
  if (label) $('loadText').textContent = label;
}

async function boot(data = {}) {
  const settings = Object.assign(load('resenha.cfg', SETTINGS), data.settings);
  if (settings.x1) settings.x1.v = 0; // o X1 sempre volta a ser amistoso ao abrir o jogo
  let conta = null;
  if (!DIFFICULTY[settings.difficulty]) settings.difficulty = 'medio';
  if (![15, 23, 31].includes(settings.bots)) settings.bots = 23;
  settings.landscape = settings.landscape !== false;
  window.claude?.hot?.snapshot?.(() => ({ settings, perfil: conta?.perfil }));

  const app = $('app'), canvas = $('view');
  const input = new Input($('touch'), canvas);
  document.body.classList.toggle('touch', input.touch);
  const memory = navigator.deviceMemory || 4;
  const auto = input.touch ? 0 : (memory <= 2 ? 0 : 2);
  // celular começa no modo leve; se o 3D travou (ou o app fechou) na última vez, desce mais um degrau
  let level = Math.min(2, Number(get('resenha.gfx')) || 0);
  if (get('resenha.boot')) level = Math.min(2, level + 1);
  set('resenha.gfx', level); set('resenha.boot', '1');
  addEventListener('pagehide', () => set('resenha.boot', ''));
  let quality = level ? 0 : settings.quality >= 0 ? settings.quality : auto;
  let lite = quality === 0;
  if (level) settings.bots = 15;
  window.__gfx = { level, lite };
  setCheapMaterials(lite);

  // no celular em pé o jogo inteiro é desenhado deitado
  function layout() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const rot = settings.landscape && input.touch && vh > vw;
    const w = rot ? vh : vw, h = rot ? vw : vh;
    app.classList.toggle('rotated', rot);
    app.classList.toggle('land', w > h);
    app.classList.toggle('port', w <= h);
    app.classList.toggle('short', h < 520);
    app.classList.toggle('tiny', h < 345);
    app.style.width = w + 'px';
    app.style.height = h + 'px';
    input.rotated = rot;
    return { w, h };
  }
  layout();

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, alpha: true, stencil: true, powerPreference: lite ? 'default' : 'high-performance' });
  const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  let stage = 'carregando', healthyAt = 0;
  canvas.addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault();
    renderer.setAnimationLoop(null);
    set('resenha.boot', '');
    $('loading').classList.remove('hidden');
    if (level < 2 && set('resenha.gfx', level + 1)) {
      $('loadText').textContent = 'O 3D travou. Reabrindo mais leve…';
      setTimeout(() => location.reload(), 1200);
    } else $('loadText').textContent = `O 3D travou mesmo no modo mínimo. Me manda este print: ${stage} · ${gpu}`;
  });
  renderer.toneMapping = THREE.CustomToneMapping;
  renderer.shadowMap.enabled = quality > 0;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  progress(0.02, 'Baixando os modelos…');
  const [models, decals, aberta] = await Promise.all([Models.load('assets/models.json'), loadDecalImages('assets/decals/'), abreConta(data.perfil), loadHeart('assets/')]);
  conta = aberta;
  // as placas e o dirigível são pintados em canvas: espera a fonte, sem travar se ela não vier
  await Promise.race([Promise.resolve(document.fonts?.load('40px "Lilita One"')).catch(() => {}), pause(2000)]);
  const world = await buildWorld(models, quality, progress);
  progress(0.97, 'Tirando a foto da galera…');
  stage = 'fotos';
  await pause(30);
  poeBrancas(models);
  const images = makeImages(renderer, models, decals);

  const scene = new THREE.Scene();
  scene.background = HORIZON;
  scene.fog = new THREE.Fog(HORIZON, 100, 400);
  scene.add(world.group);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.15, 2600);
  const lights = makeLights(scene, quality);

  const audio = new GameAudio();
  audio.sound = settings.sound;
  audio.load('claude', 'assets/sfx/claude.mp3');
  audio.load('tomate', 'assets/sfx/tomate.mp3');
  audio.load('choraxx', 'assets/sfx/choraxx.mp3');
  audio.musicOn = settings.music;

  const clima = new Clima({ scene, camera, lights, world, audio, quality });
  const game = new Game({ scene, camera, lights, world, models, decals, audio, input, hud: null, clima });
  game.portraits = images.portraits;
  game.icons = images.icons;
  game.view = lite ? [140, 120, 100][level] : VIEW[quality];
  const fogos = FESTA ? new Fogos({ scene, audio, camera, leve: lite }) : null;
  const hud = new HUD(game);
  game.hud = hud;
  game.toque = toque;
  $('iCox').src = images.icons.coxinha;
  $('iGua').src = images.icons.guarana;
  $('iMar').src = images.icons.marmita;
  $('iCho').src = images.icons.choco;

  let state = 'lobby', paused = false, pausedAt = 0, scale = 1;
  const size = { w: 1, h: 1 };
  const persist = () => save('resenha.cfg', settings);
  const arquivo = new Arquivo(); // últimas partidas, para rever
  const envio = new Envio({ arquivo, conta: () => conta, audio });
  const lobby = new Lobby({ arquivo, abreReplay: async (id, ficha) => { const r = await arquivo.le(id).catch(() => null); if (r) { r.ficha = ficha; r.salvo = Promise.resolve(ficha); abreReplay(r); } else { lobby.recado('Não deu para abrir esse replay'); lobby.telas.replays(); } }, envia: (m) => envio.abre(m), abreFita: (c) => abreFita(c), scene, camera, lights, world, models, decals, audio, settings, conta, portraits: images.portraits, icons: images.icons, onPlay: (cfg) => startMatch(cfg), onChange: persist });
  // dentro do Claude, a sala ao vivo pode chegar depois: o lobby passa a ser online na hora
  conta.chegando?.then((c) => { if (c) { conta = c; lobby.setConta(c); } });

  // eventos ao vivo e presentes do ADM chegam pela conexão do lobby, mesmo no meio da partida
  conta.on('abuse', (m) => game.ev.recebe(m)).on('dar', (m) => game.ev.da(m.x)).on('tira', (m) => { if (state === 'match') goHome(); lobby.conta.cancela(); lobby.recado(m.x); });
  if (conta.tipo === 'servidor') new Adm({
    conta, portraits: images.portraits, icons: images.icons, ev: game.ev, audio,
    abriu: () => { if (state === 'match') { input.enabled = false; input.reset(); hud.syncToggles(); input.unlock(); } },
    fechou: () => { if (state === 'match' && !paused) { input.reset(); input.enabled = true; if (!input.touch && !game.over) input.lock(); } },
  });

  // ---------- tamanho da tela ----------
  function pixels() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? [1, 0.8, 0.65][level] : PIXELS[quality]) * (lite ? scale : Math.min(1, scale)));
    renderer.setSize(size.w, size.h, false);
  }
  function resize() {
    // o teclado do apelido encolhe a tela: não vira o jogo no meio da digitação
    if (document.activeElement?.matches?.('input[type="text"], input[type="password"]')) return;
    Object.assign(size, layout());
    camera.aspect = size.w / size.h;
    camera.updateProjectionMatrix();
    pixels();
  }
  addEventListener('resize', resize);
  // teclado aberto com a tela girada: o painel vai para o lado que continua visível
  const digita = (e) => e.target.matches?.('input[type="text"],input[type="password"]');
  addEventListener('focusin', (e) => { if (digita(e)) app.classList.add('typing'); });
  addEventListener('focusout', (e) => { if (digita(e)) { app.classList.remove('typing'); setTimeout(resize, 300); } });
  new ResizeObserver(() => $('lobby').style.setProperty('--panel-h', $('jogo').offsetHeight + 'px')).observe($('jogo'));

  async function fullscreen(landscape) {
    const el = document.documentElement;
    try {
      if (!document.fullscreenElement) await (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
      if (landscape) await screen.orientation?.lock?.('landscape');
    } catch { /* o navegador não deixou: o jogo gira o desenho sozinho */ }
  }

  // ---------- partida ----------
  let contou = true;
  // missões e XP do passe: uma vez por partida, no fim ou ao sair
  async function contaFeitos() {
    if (contou || !game.running || game.modo === 'treino' || game.modo === 'x1') return null;
    contou = true;
    const f = game.resumo();
    if (!Object.keys(f).some((k) => f[k] > 0) || (game.time < 20 && !game.result)) return null;
    const r = await conta.feitos(f, game.modo);
    return r?.resumo || null;
  }
  // baú roxo: o prêmio cai na conta na hora (no treino, só o saque)
  game.premioBau = async (k) => {
    if (game.modo === 'treino') return game.roxos.recebeu(0, 'No treino o baú roxo não dá R.P.');
    const r = await conta.bauRoxo(k, 's' + game.seed);
    if (game.running) game.roxos.recebeu(r?.rp | 0, r?.erro);
  };
  const tocador = new Tocador({ game, input, camera, audio, sai: () => goHome(), envia: async (rec, t) => envio.abre(rec.ficha || (await rec.salvo), t) });
  // guarda a partida que acabou de ser gravada
  function guarda() {
    const rec = game.rec, p = game.player;
    if (!rec || game.replay) return null;
    if (rec.salvo) return rec.salvo;
    const r = game.result, x4 = r?.placar, lugar = r ? r.place : game.teams;
    const sv = arquivo.salva(rec, { s: p.skin, kills: p.kills, win: !!r?.win, modo: { casual: 'Casual', ranqueada: 'Ranqueada', treino: 'Treino', x4: '4x4', x1: 'X1' }[game.modo] || 'Casual', titulo: x4 ? `${r.win ? 'Vitória' : r.empate ? 'Empate' : 'Derrota'} ${x4[0]} × ${x4[1]}` : r?.win ? '#1 Vitória!' : r ? `#${lugar} de ${game.duo ? game.totalTeams : game.total}` : 'Saiu antes do fim' });
    sv?.then(() => { if (state === 'lobby') lobby.telas.refaz('replays'); }).catch((e) => console.warn('replay', e));
    return sv || null;
  }
  async function abreReplay(rec, t = 0) {
    if (state === 'loading') return;
    if (state === 'match') { contaFeitos(); guarda(); }
    state = 'loading';
    audio.unlock();
    if (input.touch) fullscreen(settings.landscape);
    lobby.hide(); closeMenu();
    contou = true;
    game.stop(); conta.livre?.();
    progress(0.9, 'Voltando no tempo…');
    $('loading').classList.remove('hidden');
    await pause(60);
    try { game.start({ ...rec.cfg, replay: rec }); } catch (e) { console.error(e); $('loading').classList.add('hidden'); state = 'match'; goHome(); lobby.recado('Não deu para abrir esse replay'); return; }
    $('loading').classList.add('hidden');
    $('touch').classList.add('live');
    input.enabled = true; paused = false; state = 'match';
    tocador.abre(rec);
    if (t > 1) tocador.vai(rec.ini + Math.min(t, rec.dura - 2));
  }
  // replay que alguém mandou por link ou pelo clã
  async function abreFita(cod, t = 0) {
    lobby.recado('Baixando o replay…');
    try {
      const { m, u } = await baixaFita(cod), rec = await Arquivo.de(u, m.z);
      if (!confereFita(rec)) throw new Error('Esse replay veio com defeito');
      rec.ficha = { ...m, cod, codT: Date.now() }; rec.salvo = Promise.resolve(rec.ficha);
      await abreReplay(rec, t);
    } catch (e) { console.warn('replay', e); lobby.recado(e.message?.length < 80 && e.name === 'Error' ? e.message : 'Não deu para abrir esse replay'); }
  }
  async function startMatch(cfg) {
    if (state === 'loading') { cfg.link?.close(); return; }
    stage = 'partida'; set('resenha.boot', '1'); healthyAt = time + 10;
    document.activeElement?.blur?.();
    audio.unlock();
    if (input.touch) fullscreen(settings.landscape);
    else input.lock();
    state = 'loading';
    lobby.hide(); $('dc').classList.add('hidden');
    abandona();
    guarda();
    closeMenu();
    game.stop();
    resize();
    progress(0.9, 'Embarcando no dirigível…');
    $('loading').classList.remove('hidden');
    await pause(60);
    try {
      input.sens = settings.sens;
      conta.emDia?.();
      game.missoes = structuredClone(conta.ex.mis.l);
      game.armasX1 = [...settings.x1.armas];
      // compras da ilha de espera: no treino é tudo grátis; no site quem cobra é o servidor
      const gratis = cfg.modo === 'treino', id = String((conta.tipo === 'servidor' && conta.partida) || 's' + cfg.seed), solta = {};
      game.ilhaConta = () => { const e = gratis ? solta : conta.ex, c = e.ilha?.m === id ? e.ilha : { a: {}, i: {} }; return { rp: conta.perfil.rp, gratis, a: c.a, i: c.i }; };
      game.compraIlha = async (o) => (gratis ? compraIlha(solta, id, o, 1e9) : conta.ilha(id, o));
      contou = false;
      if (cfg.modo === 'x1' && cfg.link && cfg.x1?.v && conta.tipo !== 'servidor') conta.poeX1(cfg.x1.v);
      game.start(cfg);
    } catch (e) {
      console.error(e);
      $('loadText').textContent = 'Algo deu errado ao começar: ' + e.message;
      cfg.link?.close();
      return;
    }
    $('loading').classList.add('hidden');
    $('touch').classList.add('live');
    input.enabled = true;
    paused = false;
    state = 'match';
    canvas.focus({ preventScroll: true });
  }

  // saiu no meio de uma ranqueada: conta como a colocação daquele momento (com servidor, é ele quem decide)
  function abandona() {
    if (game.running && !game.replay && !game.result && !game.net && game.modo === 'ranqueada' && game.time > 20) conta.premia({ win: false, place: game.teams, total: game.totalTeams, kills: game.player.kills, modo: game.modo });
  }

  function goHome() {
    abandona();
    contaFeitos().then((r) => { if (r?.missoes.length) lobby.recado(`Missão completa: ${r.missoes[0]} (+${r.rp} R.P.)`); });
    guarda();
    if (game.replay) tocador.fecha();
    closeMenu();
    game.stop();
    conta.livre?.();
    state = 'lobby';
    input.enabled = false;
    input.unlock();
    input.reset();
    $('touch').classList.remove('live');
    document.body.classList.remove('flying');
    try { screen.orientation?.unlock?.(); } catch { /* nada */ }
    resize();
    lobby.show();
    perguntaDiscord();
  }

  game.onArmasX1 = (l) => { settings.x1.armas = [...l]; lobby.onChange(); };
  // X1 valendo R.P.: o que aconteceu com o valor, na tela do fim
  game.telaX1 = (r) => {
    const v = game.x1.v, link = game.net?.link, caiu = !!link?.perdido && conta.tipo === 'servidor', nulo = !!link?.nulo, g = $('ganho'), n = v.toLocaleString('pt-BR');
    g.classList.toggle('nada', !r.win || nulo || caiu);
    g.querySelector('b').textContent = caiu || nulo || r.empate ? '' : r.win ? `+${n} R.P.` : `−${n} R.P.`;
    g.querySelector('span').textContent = caiu ? 'A conexão caiu: o servidor decide quem leva' : nulo ? `O X1 foi anulado: seus ${n} R.P. voltaram` : r.empate ? `Empate: seus ${n} R.P. voltaram` : r.win ? 'Você levou tudo!' : `${game.x1.rival.name} levou. Peça revanche!`;
    $('ptRank').classList.add('hidden'); $('premio').classList.remove('hidden');
  };
  game.onAcabou = (r) => { if (game.x1?.v && conta.tipo !== 'servidor') conta.fimX1(game.x1.v, r); }; // no site quem paga é o servidor
  game.onEnd = async (r) => {
    $('premio').classList.add('hidden');
    $('xpGanho').classList.add('hidden');
    if (r.modo === 'treino' || r.modo === 'x1') return;
    const link = game.net?.link, fez = contaFeitos(), p = await conta.premia(r, link);
    if (state !== 'match') return;
    // prêmio: R.P. da vitória e o caminho no ranque
    const g = $('ganho');
    g.classList.toggle('nada', !p.rp);
    g.querySelector('b').textContent = p.rp ? `+${p.rp} R.P.` : '';
    g.querySelector('span').textContent = p.rp ? 'para gastar na Loja' : p.nao ? 'A conexão caiu: esta partida não contou' : 'R.P. só para quem vence. Bora de novo?';
    if (r.empate && p.rp) g.querySelector('span').textContent = 'metade do prêmio pelo empate';
    const rk = $('ptRank'), ranked = r.modo === 'ranqueada' && !p.nao;
    rk.classList.toggle('hidden', !ranked);
    if (ranked) {
      const n = nivelDe(p.pr), a = RANQUES[n], b = RANQUES[n + 1], subiu = n - nivelDe(p.antes);
      const pct = (v) => (b ? Math.max(2, Math.min(100, ((v - a.min) / (b.min - a.min)) * 100)) : 100) + '%';
      rk.style.setProperty('--tc', a.cor);
      rk.querySelector('.emb').replaceWith(emblema(n));
      rk.querySelector('p').textContent = (subiu > 0 ? `Subiu para ${a.nome}! ` : subiu < 0 ? `Caiu para ${a.nome}. ` : `${a.nome} · `) + `${p.dpr >= 0 ? '+' : ''}${p.dpr} pontos`;
      const bar = rk.querySelector('.trilho i');
      bar.style.width = pct(p.antes);
      setTimeout(() => { bar.style.width = pct(p.pr); }, 250);
      if (subiu > 0) audio.victory();
    }
    $('premio').classList.remove('hidden');
    const x = await fez;
    if (!x || state !== 'match') return;
    const e = $('xpGanho');
    e.replaceChildren(Object.assign(document.createElement('b'), { textContent: `+${x.xp} XP` }), document.createTextNode(x.nivel > x.antes ? ` · Passe subiu para o nível ${x.nivel}!` : ' no Passe da Resenha'), ...x.missoes.map((t) => Object.assign(document.createElement('span'), { textContent: `Missão completa: ${t}` })), ...(x.rp ? [Object.assign(document.createElement('span'), { textContent: `+${x.rp} R.P. das missões` })] : []));
    e.classList.remove('hidden');
  };

  // ---------- menu de pausa e ajustes ----------
  function openMenu() {
    const inMatch = state === 'match';
    $('pauseTitle').textContent = inMatch ? 'Pausado' : 'Ajustes';
    $('bResume').textContent = inMatch ? 'VOLTAR PRO JOGO' : 'FECHAR';
    $('bQuit').classList.toggle('hidden', !inMatch);
    $('rotField').classList.toggle('hidden', !input.touch);
    $('help').textContent = input.touch ? HELP_TOUCH : HELP_PC;
    $('pause').classList.remove('hidden');
    if (!inMatch) return;
    paused = true; // online o jogo continua por trás do menu
    if (game.net) $('pauseTitle').textContent = 'A partida continua!';
    pausedAt = performance.now();
    input.enabled = false;
    input.reset();
    hud.syncToggles();
    input.unlock();
    audio.wind(0);
  }
  function closeMenu() {
    $('pause').classList.add('hidden');
    if (state !== 'match' || !paused) return;
    paused = false;
    input.reset();
    input.enabled = true;
    if (!input.touch && !game.over) input.lock();
  }
  input.onLockLost = () => { if (state === 'match' && !paused && !game.over && !hud.mapOpen && $('adm').classList.contains('hidden')) openMenu(); };
  addEventListener('keydown', (e) => {
    if (paused && (e.code === 'KeyP' || e.code === 'Escape') && performance.now() - pausedAt > 300) closeMenu();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (state === 'match' && !paused && !game.over && !game.net) openMenu();
      audio.ctx?.suspend();
    } else audio.ctx?.resume();
  });
  addEventListener('pointerdown', () => audio.unlock(), true);

  // nos menus tem que ser "click" de verdade: tela cheia e som só são liberados por ele
  const click = (id, fn) => $(id).addEventListener('click', () => { audio.unlock(); audio.ui(); fn(); });
  click('bSettings', openMenu);
  toque($('bPause'), () => { audio.ui(); openMenu(); });
  click('bResume', closeMenu);
  click('bQuit', goHome);
  const perguntaDiscord = ligaDiscord(() => state === 'lobby', () => { audio.unlock(); audio.ui(); });
  click('bFull', () => fullscreen(false));
  click('bAgain', () => { const x1 = game.modo === 'x1'; goHome(); if (x1) lobby.revanche(); else lobby.play(); });
  click('bHome', goHome);
  toque($('bPronto'), () => game.largada?.confirma());
  $('lojaIlha').addEventListener('click', (e) => { if (e.target.closest('.fecha')) game.largada?.abre(false); });
  click('bReplay', () => { if (game.rec) abreReplay(game.rec); });
  click('bEnvia', async () => { if (game.rec) envio.abre(await guarda()); });
  click('bJogada', () => { $('end').classList.add('hidden'); if (!game.cenaJogada(() => $('end').classList.remove('hidden'))) $('end').classList.remove('hidden'); });
  toque($('pulaCena'), () => { if (game.cena) game.cena.pulou = true; });
  click('bWatch', () => {
    $('end').classList.add('hidden');
    hud.toast(input.touch ? 'Assistindo: PULAR troca de jogador' : 'Assistindo: Espaço troca de jogador', '#ffd23f');
    canvas.focus({ preventScroll: true });
  });
  toque($('bJumpOut'), () => input.press('jump'));
  click('pixX', () => $('pix').classList.add('hidden'));
  click('ganhouOk', () => $('ganhou').classList.add('hidden'));
  if (!document.documentElement.requestFullscreen && !document.documentElement.webkitRequestFullscreen) $('bFull').classList.add('hidden');

  const bind = (id, key, event, read) => {
    const el = $(id);
    if (el.type === 'checkbox') el.checked = !!settings[key];
    else el.value = String(settings[key]);
    el.addEventListener(event, () => { settings[key] = read(el); persist(); apply(key); });
  };
  function apply(key) {
    input.sens = settings.sens;
    audio.sound = settings.sound;
    audio.musicOn = settings.music;
    if (key === 'music' && settings.music && state === 'lobby') lobby.startMusic();
    if (key === 'landscape') resize();
    if (key === 'quality') {
      quality = settings.quality >= 0 ? settings.quality : auto;
      lite = quality === 0;
      scale = 1;
      game.view = lite ? [140, 120, 100][level] : VIEW[quality];
      renderer.shadowMap.enabled = quality > 0;
      lights.sun.castShadow = quality > 0;
      scene.traverse((o) => { for (const m of [o.material].flat()) if (m) m.needsUpdate = true; });
      resize();
    }
  }
  bind('sens', 'sens', 'input', (el) => Number(el.value));
  bind('sound', 'sound', 'change', (el) => el.checked);
  bind('music', 'music', 'change', (el) => el.checked);
  bind('quality', 'quality', 'change', (el) => Number(el.value));
  bind('landscape', 'landscape', 'change', (el) => el.checked);

  // ---------- laço principal ----------
  let last = performance.now(), time = 0, frames = 0, span = 0, resample = false, ceiling = Math.min(1.7, window.devicePixelRatio || 1);
  function frame(now) {
    const raw = Math.max(0, (now - last) / 1000);
    last = now;
    const dt = Math.min(0.05, raw);
    time += dt;
    if (state === 'lobby') { lobby.update(dt, size); game.ev.update(dt); }
    else if (state === 'match') {
      if (input.take('pause') && !paused) openMenu();
      if (input.take('map') && !paused) hud.toggleMap();
      if (game.replay) { if (!paused) tocador.quadro(dt); }
      else if (!paused || game.net) game.update(dt);
    } else return;
    if (fogos) { // no lobby toca baixinho; na partida, o relógio é o mesmo para todos
      const lob = state === 'lobby', x4 = game.x4?.l; fogos.alto = renderer.domElement.height; fogos.vol = lob ? 0.55 : 0.8;
      if (lob) fogos.update(now / 1000, 2027, { cx: -15, cz: -125, lobby: true }, 1); else fogos.update(game.replay ? game.time : game.agora(), game.seed, x4 ? { cx: x4.x || 0, cz: x4.z || 0 } : { ilha: !!game.largada }, clima.e.noite);
    }
    if (resample) { resample = false; pixels(); }
    world.update(time, dt, camera, game.view, scene.fog);
    renderer.render(scene, camera);
    if (healthyAt && time > healthyAt) { healthyAt = 0; set('resenha.boot', ''); }

    // resolução dinâmica: alivia a placa de vídeo quando a taxa de quadros cai
    if (raw < 0.5) { span += raw; frames++; }
    if (span > 2) {
      const fps = frames / span;
      span = frames = 0;
      // sobrando desempenho, o celular ganha nitidez aos poucos; se pesar, volta e não insiste
      const top = lite && level === 0 && state === 'match' ? ceiling : Math.min(1, ceiling);
      if (fps < 40 && scale > 0.65) { if (scale > 1) ceiling = Math.max(1, scale - 0.15); scale = Math.max(0.65, scale - (scale > 1 ? 0.2 : 0.1)); resample = true; }
      else if (fps > 54 && scale < top) { scale = Math.min(top, scale + 0.12); resample = true; }
    }
  }

  resize();
  lobby.show();
  viraAno({ lobby, audio, estado: () => state });
  // veio por um link de replay
  const pede = new URLSearchParams(location.search), cod = pede.get('r');
  if (ehFita(cod) && conta.tipo === 'servidor') {
    try { history.replaceState(null, '', location.pathname); } catch { /* segue com o link na barra */ }
    const t = Math.max(0, Math.min(3600, Number(pede.get('t')) || 0)), fecha = () => $('fita').classList.add('hidden');
    $('fita').classList.remove('hidden');
    $('fitaSim').onclick = () => { fecha(); abreFita(cod, t); }; $('fitaNao').onclick = fecha;
  } else  perguntaDiscord();
  // manda a ilha para a placa de vídeo aos poucos, sem um primeiro quadro gigante
  stage = 'montando a ilha';
  const parts = world.group.children.filter((o) => o.visible);
  for (const o of parts) o.visible = false;
  lobby.update(0.016, size);
  for (let i = 0; i < parts.length; i += 6) {
    for (const o of parts.slice(i, i + 6)) o.visible = true;
    renderer.render(scene, camera);
    await pause(16);
  }
  if (gl.isContextLost()) return;
  stage = 'lobby';
  healthyAt = 5;
  // um erro num quadro não pode congelar o jogo: anota e segue no próximo
  let falhas = 0;
  renderer.setAnimationLoop((now) => { try { frame(now); } catch (e) { if (falhas++ < 8) console.error('quadro', e); } });
  progress(1, 'Bora!');
  await pause(120);
  $('loading').classList.add('hidden');
  window.__dbg = { fogos, game, tocador, arquivo, abreReplay, clima, lobby, hud, input, camera, renderer, scene, world, startMatch, goHome, get state() { return state; } };
  window.__ready = true;
}

const run = (data) => boot(data).catch((e) => {
  console.error(e);
  $('loading').classList.remove('hidden');
  $('loadText').textContent = /webgl|context/i.test(e.message)
    ? 'O navegador bloqueou o 3D depois da trava. Reinicie o celular e abra de novo. (' + e.message + ')'
    : 'Não deu para abrir o jogo: ' + e.message;
});
if (window.claude?.hot?.ready) window.claude.hot.ready(run);
else run(window.claude?.hot?.data ?? {});
