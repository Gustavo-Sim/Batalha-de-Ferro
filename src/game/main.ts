// Laço principal (passo fixo de 60 Hz), máquina de estados e telas de menu em estilo fliperama
import { Ctx, W, H, px, text, panel, blit, disc } from './gfx';
import { Input } from './input';
import { Snd } from './audio';
import { Save } from './save';
import { World } from './world';
import { HEROES, heroSpr, vehSpr, foeSpr, boomSpr, BOSS, itemSpr } from './art';
import { bgLayers } from './bg';
import { STAGE_COUNT, STAGE_NAMES } from './levels';
import { Assets } from './assets';

type Scr = 'title' | 'menu' | 'stages' | 'chars' | 'opts' | 'pad' | 'play' | 'pause' | 'inv' | 'clear' | 'over' | 'win';
interface MI { label: string; val?: () => string; go?: () => void; adj?: (d: number) => void }

let scr: Scr = 'title', sel = 0, tick = 0, fpsNow = 60;
let world: World | null = null;
let click: { x: number; y: number } | null = null;
let optsBack: Scr = 'menu', padStep = 0, wipe = 0, items: MI[] = [], my = 0, rowH = 19;
const LH = 19;
const PADS: [keyof typeof Save.d.pad, string][] = [
  ['jump', 'PULAR'],
  ['fire', 'ATIRAR'],
  ['gren', 'GRANADA'],
  ['swap', 'TROCAR ARMA'],
  ['act', 'AÇÃO / VEÍCULO'],
  ['run', 'CORRER'],
  ['heal', 'USAR CURA'],
];
const HEALS: { t: 'B' | 'C' | 'K'; n: string; heal: number }[] = [
  { t: 'B', n: 'BANDAGEM', heal: 1 },
  { t: 'C', n: 'RAÇÃO MILITAR', heal: 2 },
  { t: 'K', n: 'KIT MÉDICO', heal: 4 },
];

/** ponte com a interface React (controles de toque só aparecem durante a ação) */
export const ui = { screen: 'title' as string, onChange: null as null | ((s: string) => void) };

function go(s: Scr, keepSel = false) {
  scr = s; if (!keepSel) sel = 0; tick = 0; click = null;
  ui.screen = s; if (ui.onChange) ui.onChange(s);
  if (s === 'menu' || s === 'title') Snd.music(0);
}
function startStage(i: number, score = 0, lives = -1) { world = new World(i, Save.d.char, score, lives); go('play'); }
interface FsDoc extends Document {
  webkitFullscreenElement?: Element | null;
  mozFullScreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void;
  mozCancelFullScreen?: () => void;
  msExitFullscreen?: () => void;
}
interface FsEl extends HTMLElement {
  webkitRequestFullscreen?: (opts?: object) => Promise<void> | void;
  mozRequestFullScreen?: (opts?: object) => Promise<void> | void;
  msRequestFullscreen?: (opts?: object) => Promise<void> | void;
}
const docFs = document as FsDoc;
const isFs = () => !!(document.fullscreenElement || docFs.webkitFullscreenElement || docFs.mozFullScreenElement || docFs.msFullscreenElement);
function fullscreen() {
  try {
    if (isFs()) {
      const exit = document.exitFullscreen || docFs.webkitExitFullscreen || docFs.mozCancelFullScreen || docFs.msExitFullscreen;
      exit?.call(document);
      return;
    }
    const el = document.documentElement as FsEl;
    const req = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen;
    const r = req?.call(el, { navigationUI: 'hide' });
    if (r && typeof (r as Promise<void>).catch === 'function') (r as Promise<void>).catch(() => { try { req.call(el); } catch { /* sem fs */ } });
    else req?.call(el);
    try { (screen as Screen & { orientation?: { lock?: (o: string) => Promise<void> } }).orientation?.lock?.('landscape')?.catch?.(() => { /* sem lock */ }); } catch { /* sem lock */ }
  } catch { /* não suportado */ }
}
/** entra em tela cheia automaticamente no primeiro gesto (requisito de navegadores e TVs) */
function ensureFullscreen() { if (Save.d.autofull && !isFs()) fullscreen(); }
function saveScore() {
  if (!world) return;
  const d = Save.d;
  d.hi = Math.max(d.hi, world.score);
  d.best[world.stage] = Math.max(d.best[world.stage] || 0, world.score);
  Save.store();
}

function buildItems(): MI[] {
  const d = Save.d, onoff = (b: boolean) => (b ? 'LIGADO' : 'DESLIGADO');
  const vol = (k: 'music' | 'sfx') => (n: number) => { d[k] = Math.max(0, Math.min(10, d[k] + n)); Snd.applyVol(); Save.store(); if (k === 'sfx') Snd.play('pickup'); };
  switch (scr) {
    case 'menu': return [
      { label: 'CAMPANHA', go: () => startStage(0) },
      { label: 'SELEÇÃO DE FASES', go: () => { go('stages'); sel = Math.min(d.unlocked, STAGE_COUNT) - 1; } },
      { label: 'PERSONAGEM', val: () => HEROES[d.char].name, go: () => { go('chars'); sel = d.char; } },
      { label: 'CONFIGURAÇÕES', go: () => { optsBack = 'menu'; go('opts'); } },
      { label: 'TELA CHEIA', go: fullscreen },
    ];
    case 'opts': return [
      { label: 'MÚSICA', val: () => String(d.music), adj: vol('music') },
      { label: 'EFEITOS SONOROS', val: () => String(d.sfx), adj: vol('sfx') },
      { label: 'SOM', val: () => onoff(!d.mute), adj: () => { d.mute = !d.mute; Snd.applyVol(); Save.store(); } },
      { label: 'EFEITOS VISUAIS', val: () => (d.lowfx ? 'REDUZIDOS' : 'COMPLETOS'), adj: () => { d.lowfx = !d.lowfx; if (world) world.low = d.lowfx; Save.store(); } },
      { label: 'DIFICULDADE', val: () => ['FÁCIL', 'NORMAL', 'DIFÍCIL'][d.diff], adj: (n) => { d.diff = (d.diff + n + 3) % 3; Save.store(); } },
      { label: 'REGENERAÇÃO', val: () => onoff(d.regenOn), adj: () => { d.regenOn = !d.regenOn; Save.store(); } },
      { label: 'ESPERA P/ REGERAR', val: () => d.regenDelay + 'S', adj: (n) => { d.regenDelay = Math.max(1, Math.min(8, d.regenDelay + n)); Save.store(); } },
      { label: 'VELOC. REGENERAÇÃO', val: () => ['LENTA', 'NORMAL', 'RÁPIDA'][d.regenSpeed], adj: (n) => { d.regenSpeed = (d.regenSpeed + n + 3) % 3; Save.store(); } },
      { label: 'DEADZONE CONTROLE', val: () => ['BAIXA', 'NORMAL', 'ALTA'][d.deadzone], adj: (n) => { d.deadzone = (d.deadzone + n + 3) % 3; Save.store(); } },
      { label: 'TAMANHO DOS BOTÕES', val: () => ['PEQUENO', 'NORMAL', 'GRANDE'][d.tsize], adj: (n) => { d.tsize = (d.tsize + n + 3) % 3; Save.store(); } },
      { label: 'MÃO DOMINANTE', val: () => (d.thand ? 'DIREITA' : 'ESQUERDA'), adj: () => { d.thand = d.thand ? 0 : 1; Save.store(); } },
      { label: 'TREMOR DE CÂMERA', val: () => ['DESLIGADO', 'NORMAL', 'FORTE'][d.quake], adj: (n) => { d.quake = (d.quake + n + 3) % 3; Save.store(); } },
      { label: 'EFEITO CRT', val: () => onoff(d.crt), adj: () => { d.crt = !d.crt; Save.store(); } },
      { label: 'MODO TV (ÁREA SEGURA)', val: () => onoff(d.tv), adj: () => { d.tv = !d.tv; Save.store(); } },
      { label: 'TELA CHEIA AUTOMÁTICA', val: () => onoff(d.autofull), adj: () => { d.autofull = !d.autofull; Save.store(); } },
      { label: 'MOSTRAR FPS', val: () => onoff(d.fps), adj: () => { d.fps = !d.fps; Save.store(); } },
      { label: 'CONFIGURAR CONTROLE', go: () => { padStep = 0; go('pad'); } },
      { label: 'TELA CHEIA', go: fullscreen },
      { label: wipe ? 'CONFIRMAR: APAGAR TUDO?' : 'APAGAR PROGRESSO', go: () => { if (wipe) { Save.reset(); wipe = 0; } else wipe = 1; } },
      { label: 'VOLTAR', go: () => { wipe = 0; go(optsBack); } },
    ];
    case 'pause': return [
      { label: 'CONTINUAR', go: () => go('play') },
      { label: 'USAR ITEM DE CURA', go: () => { if (world) world.useHeal(); } },
      { label: 'INVENTÁRIO', go: () => { sel = 0; go('inv'); } },
      { label: 'REINICIAR FASE', go: () => startStage(world!.stage) },
      { label: 'CONFIGURAÇÕES', go: () => { optsBack = 'pause'; go('opts'); } },
      { label: 'SAIR PARA O MENU', go: () => { saveScore(); world = null; go('menu'); } },
    ];
    case 'over': return [
      { label: 'CONTINUAR', go: () => startStage(world!.stage) },
      { label: 'MENU PRINCIPAL', go: () => { world = null; go('menu'); } },
    ];
    default: return [];
  }
}

function menuInput() {
  const n = items.length;
  if (!n) return;
  if (sel >= n) sel = 0;
  if (Input.hit('up')) { sel = (sel + n - 1) % n; Snd.play('move'); }
  if (Input.hit('down')) { sel = (sel + 1) % n; Snd.play('move'); }
  let act = Input.ok() ? 1 : 0, dir = (Input.hit('right') ? 1 : 0) - (Input.hit('left') ? 1 : 0);
  if (click) {
    const i = Math.floor((click.y - my + 5) / rowH);
    if (i >= 0 && i < n && Math.abs(click.x - W / 2) < 170) { sel = i; if (items[i].adj) dir = click.x < W / 2 ? -1 : 1; else act = 1; }
  }
  const it = items[sel];
  if (it.adj && (dir || act)) { it.adj(dir || 1); Snd.play('move'); }
  else if (it.go && act) { Snd.play('select'); it.go(); }
}

function step() {
  Input.update();
  tick++;
  if (Input.ok() || click) { Snd.unlock(); ensureFullscreen(); }
  Snd.tick();
  const back = Input.cancel();
  items = buildItems();
  rowH = scr === 'opts' ? 13 : LH;
  my = scr === 'menu' ? 196 : scr === 'opts' ? 66 : scr === 'pause' ? 130 : 210;
  switch (scr) {
    case 'title':
      if ((Input.ok() || click) && tick > 20) { Snd.play('select'); go('menu'); }
      break;
    case 'menu': menuInput(); break;
    case 'opts': menuInput(); if (back && scr === 'opts') { wipe = 0; Snd.play('back'); go(optsBack); } break;
    case 'pause':
      menuInput();
      if ((Input.hit('back') || (Input.hit('start') && tick > 5)) && scr === 'pause') go('play');
      break;
    case 'over':
      menuInput();
      if (scr === 'over' && tick > 60 * 10) { world = null; go('menu'); }
      break;
    case 'stages': {
      const max = Math.min(Save.d.unlocked, STAGE_COUNT);
      if (Input.hit('left')) { sel = (sel + max - 1) % max; Snd.play('move'); }
      if (Input.hit('right')) { sel = (sel + 1) % max; Snd.play('move'); }
      let ok = Input.ok();
      if (click && click.y > 90 && click.y < 250) { const i = Math.floor((click.x - 22) / 120); if (i >= 0 && i < max) { sel = i; ok = true; } }
      if (ok) { Snd.play('select'); startStage(sel); }
      else if (back || (click && click.y > 300)) { Snd.play('back'); go('menu'); }
      break;
    }
    case 'chars': {
      if (Input.hit('left')) { sel = (sel + 2) % 3; Snd.play('move'); }
      if (Input.hit('right')) { sel = (sel + 1) % 3; Snd.play('move'); }
      let ok = Input.ok();
      if (click && click.y > 64 && click.y < 294) { const i = Math.floor((click.x - 50) / 185); if (i >= 0 && i < 3) { sel = i; ok = true; } }
      if (ok) { Save.d.char = sel; Save.store(); Snd.play('select'); go('menu'); }
      else if (back || (click && click.y > 300)) { Snd.play('back'); go('menu'); }
      break;
    }
    case 'pad': {
      const b = Input.newPadButton();
      if (Input.hit('back') || click) { Snd.play('back'); go('opts'); sel = 6; }
      else if (b >= 0 && b !== 8 && b !== 9 && (b < 12 || b > 15) && tick > 15) {
        Save.d.pad[PADS[padStep][0]] = b; Snd.play('select'); tick = 0;
        if (++padStep >= PADS.length) { Save.store(); go('opts'); sel = 6; }
      }
      break;
    }
    case 'play': {
      const w = world!;
      w.update();
      if (w.over) { saveScore(); Snd.music(-1); Snd.play('over'); go('over'); }
      else if (w.done) {
        Save.d.unlocked = Math.max(Save.d.unlocked, Math.min(STAGE_COUNT, w.stage + 2));
        saveScore(); go('clear');
      } else if (Input.hit('start')) { Snd.play('back'); go('pause'); }
      else if (Input.hit('inventory') || Input.hit('back')) { sel = 0; Snd.play('back'); go('inv'); }
      break;
    }
    case 'inv': {
      const w = world!;
      if (Input.hit('up')) { sel = (sel + HEALS.length - 1) % HEALS.length; Snd.play('move'); }
      if (Input.hit('down')) { sel = (sel + 1) % HEALS.length; Snd.play('move'); }
      if (Input.hit('jump') || Input.hit('fire') || Input.hit('act') || Input.hit('heal')) { w.useHeal(HEALS[sel].t); }
      if (Input.hit('start') || Input.hit('back') || Input.hit('inventory') || (click && click.y > 300)) { Snd.play('back'); go('play'); }
      else if (click && click.y > 100 && click.y < 100 + HEALS.length * 44) { const i = Math.floor((click.y - 100) / 44); if (i >= 0 && i < HEALS.length) { sel = i; w.useHeal(HEALS[i].t); } }
      break;
    }
    case 'clear':
      if ((Input.ok() || click) && tick > 90) {
        const w = world!;
        Snd.play('select');
        if (w.stage + 1 < STAGE_COUNT) startStage(w.stage + 1, w.score, w.lives);
        else { go('win'); Snd.music(1); }
      }
      break;
    case 'win':
      if ((Input.ok() || click) && tick > 150) { world = null; go('menu'); }
      break;
  }
  click = null;
}

// ---------- desenho das telas ----------
function backdrop(c: Ctx, th: number, dark = 0.6) {
  const L = bgLayers(th);
  c.drawImage(L[0], 0, 0);
  for (let i = 1; i < 3; i++) { const o = Math.round(tick * (i === 1 ? 0.2 : 0.6)) % W; c.drawImage(L[i], -o, 0); c.drawImage(L[i], W - o, 0); }
  if (dark) px(c, `rgba(8,6,18,${dark})`, 0, 0, W, H);
}
function logo(c: Ctx, y: number) {
  px(c, 'rgba(8,6,18,.6)', 0, y - 18, W, 86); px(c, '#ffd23c', 0, y - 18, W, 1); px(c, '#ffd23c', 0, y + 67, W, 1);
  text(c, 'FÚRIA DE FERRO', W / 2, y, '#ffd23c', 7, 1, '#7a0010');
  c.save(); c.beginPath(); c.rect(0, y - 20, W, 34); c.clip();
  text(c, 'FÚRIA DE FERRO', W / 2, y, '#fff6b8', 7, 1); c.restore();
  px(c, '#e8443c', W / 2 - 150, y + 44, 300, 3);
  text(c, 'ESQUADRÃO FALCÃO VS LEGIÃO CARMESIM', W / 2, y + 52, '#fff', 2, 1, '#000');
}
function drawMenu(c: Ctx) {
  items.forEach((it, i) => {
    const y = my + i * rowH, on = i === sel;
    if (on) { px(c, '#a02030', W / 2 - 160, y - 5, 320, rowH - 2); px(c, '#ff6a7a', W / 2 - 160, y - 5, 320, 1); }
    const s = it.label + (it.val ? ':  ' + (it.adj ? '< ' + it.val() + ' >' : it.val()) : '');
    text(c, s, W / 2, y, on ? '#fff' : '#b8b0c8', scr === 'opts' ? 1 : 2, 1, '#000');
    if (on && tick & 16) text(c, '>', W / 2 - 154, y, '#ffd23c', 2);
  });
}
const hint = (c: Ctx, s: string) => text(c, s, W / 2, H - 20, '#9fe0f0', 2, 1, '#000');

function render(c: Ctx) {
  const d = Save.d;
  switch (scr) {
    case 'title': {
      backdrop(c, 0, 0.25);
      px(c, '#3e2a1a', 0, 300, W, 60); px(c, '#4aa83a', 0, 296, W, 6);
      const f = (tick >> 3) & 3;
      for (let i = 0; i < 3; i++) blit(c, heroSpr(i, 1, (f + i) & 3, 0, [1, 5, 4][i], (tick + i * 5) % 14 < 4 ? 1 : 0), 150 + i * 44, 244);
      blit(c, vehSpr('tank', (tick >> 2) & 1, false), 60, 260);
      for (let i = 0; i < 3; i++) blit(c, foeSpr(i, 1, (f + i) & 3, 0, 0), 440 + i * 46, 244, true);
      logo(c, 60);
      if (tick & 32) text(c, 'PRESSIONE START / ENTER  OU  TOQUE NA TELA', W / 2, 200, '#fff', 2, 1, '#000');
      text(c, 'RECORDE ' + String(d.hi).padStart(7, '0'), W / 2, 226, '#ffd23c', 2, 1, '#000');
      text(c, 'JOGO ORIGINAL - 1 JOGADOR - FUNCIONA OFFLINE', W / 2, H - 18, '#fff', 2, 1, '#000');
      if (!Assets.ready && !Assets.failed && tick > 30) text(c, 'CARREGANDO ARTE...', W / 2, H - 34, '#ffd23c', 1, 1, '#000');
      break;
    }
    case 'menu':
      backdrop(c, 0, 0.55); logo(c, 50);
      panel(c, W / 2 - 172, my - 14, 344, items.length * rowH + 20, 'rgba(14,12,28,.9)');
      drawMenu(c);
      text(c, 'RECORDE ' + String(d.hi).padStart(7, '0'), W / 2, 150, '#ffd23c', 2, 1, '#000');
      hint(c, Input.usedTouch ? 'TOQUE EM UMA OPÇÃO PARA ESCOLHER' : Input.padName ? 'CONTROLE: ' + Input.padName : 'WASD/SETAS MOVER  ESPAÇO PULAR  J TIRO  K GRANADA  L AÇÃO');
      break;
    case 'opts':
      if (world) { world.draw(c); px(c, 'rgba(8,6,18,.8)', 0, 0, W, H); } else backdrop(c, 2, 0.7);
      text(c, 'CONFIGURAÇÕES', W / 2, 24, '#ffd23c', 3, 1, '#7a0010');
      panel(c, W / 2 - 172, my - 14, 344, items.length * rowH + 20, 'rgba(14,12,28,.9)');
      drawMenu(c);
      hint(c, Input.usedTouch ? 'TOQUE À ESQUERDA OU DIREITA DO ITEM PARA AJUSTAR' : 'CIMA/BAIXO ESCOLHER  ESQ/DIR AJUSTAR  K/ESC VOLTAR');
      break;
    case 'pad': {
      backdrop(c, 2, 0.75);
      text(c, 'CONFIGURAR CONTROLE', W / 2, 40, '#ffd23c', 4, 1, '#7a0010');
      panel(c, 90, 90, 460, 196);
      text(c, Input.padName ? Input.padName : 'NENHUM CONTROLE - APERTE UM BOTÃO NELE', W / 2, 102, Input.padName ? '#8fe0b0' : '#ff8a5a', 2, 1);
      text(c, 'PRESSIONE O BOTÃO PARA:', W / 2, 130, '#fff', 2, 1);
      if (tick & 16) text(c, PADS[padStep][1], W / 2, 154, '#ffd23c', 4, 1, '#7a0010');
      PADS.forEach((p, i) => text(c, p[1] + ': BOTÃO ' + d.pad[p[0]], W / 2, 192 + i * 16, i === padStep ? '#fff' : i < padStep ? '#8fe0b0' : '#777', 2, 1));
      hint(c, 'DIRECIONAL E START SÃO AUTOMÁTICOS  ESC/TOQUE CANCELA');
      break;
    }
    case 'stages': {
      backdrop(c, 2, 0.7);
      text(c, 'SELEÇÃO DE FASES', W / 2, 36, '#ffd23c', 4, 1, '#7a0010');
      for (let i = 0; i < STAGE_COUNT; i++) {
        const x = 22 + i * 120, on = i === sel, open = i < d.unlocked, y = on ? 92 : 98;
        panel(c, x, y, 112, 150, '#12121f', on ? '#ffd23c' : '#55506a');
        const L = bgLayers(i);
        c.drawImage(L[0], 0, 0, W, H, x + 4, y + 4, 104, 58); c.drawImage(L[1], 0, 0, W, H, x + 4, y + 4, 104, 58); c.drawImage(L[2], 0, 0, W, H, x + 4, y + 4, 104, 58);
        text(c, 'FASE ' + (i + 1), x + 56, y + 68, !open ? '#77728a' : on ? '#ffd23c' : '#fff', 2, 1);
        if (open) {
          const nm = STAGE_NAMES[i].split(' ');
          text(c, nm[0], x + 56, y + 86, '#9fe0f0', 2, 1); text(c, nm.slice(1).join(' '), x + 56, y + 100, '#9fe0f0', 2, 1);
          text(c, 'MELHOR', x + 56, y + 120, '#ff8a5a', 1, 1); text(c, String(d.best[i] || 0).padStart(7, '0'), x + 56, y + 130, '#fff', 2, 1);
        } else {
          px(c, 'rgba(0,0,0,.72)', x + 4, y + 4, 104, 58);
          px(c, '#b8b0c8', x + 46, y + 30, 20, 16); px(c, '#b8b0c8', x + 49, y + 20, 3, 12); px(c, '#b8b0c8', x + 60, y + 20, 3, 12); px(c, '#b8b0c8', x + 49, y + 18, 14, 3); px(c, '#12121f', x + 54, y + 35, 4, 6);
          text(c, 'BLOQUEADA', x + 56, y + 92, '#77728a', 2, 1); text(c, 'VENÇA A FASE ' + i, x + 56, y + 112, '#77728a', 1, 1);
        }
      }
      text(c, 'CHEFE: ' + BOSS[sel].name, W / 2, 270, '#ff6a7a', 2, 1, '#000');
      hint(c, Input.usedTouch ? 'TOQUE NA FASE PARA JOGAR  -  TOQUE AQUI PARA VOLTAR' : 'ESQ/DIR ESCOLHER  PULO/TIRO CONFIRMAR  K/ESC VOLTAR');
      break;
    }
    case 'chars': {
      backdrop(c, 0, 0.7);
      text(c, 'ESCOLHA SEU SOLDADO', W / 2, 26, '#ffd23c', 4, 1, '#7a0010');
      HEROES.forEach((h, i) => {
        const x = 50 + i * 185, on = i === sel;
        panel(c, x, 66, 170, 226, on ? '#241a30' : '#12121f', on ? '#ffd23c' : '#55506a');
        const s = heroSpr(i, on ? 1 : 0, on ? (tick >> 3) & 3 : 0, 0, 1, 0);
        c.drawImage(s, 0, 0, 48, 56, x + 37, 68, 96, 112);
        text(c, h.name, x + 85, 188, on ? '#fff' : '#b8b0c8', 2, 1, '#000');
        text(c, h.desc, x + 85, 204, h.acc, 2, 1);
        const st: [string, number][] = [['VELOCIDADE', h.sp * 5 - 1], ['SALTO', h.jp * 5 - 1], ['ENERGIA', 3 + h.hp * 2], ['GRANADAS', h.gr / 2.5]];
        st.forEach(([n, v], k) => { text(c, n, x + 8, 224 + k * 16, '#b8b0c8', 2); for (let b = 0; b < 6; b++) px(c, b < Math.round(v) ? h.acc : '#33304a', x + 92 + b * 12, 225 + k * 16, 10, 8); });
        if (i === d.char) text(c, 'ATUAL', x + 8, 74, '#8fe0b0', 2);
      });
      hint(c, Input.usedTouch ? 'TOQUE NO SOLDADO PARA ESCOLHER  -  TOQUE AQUI PARA VOLTAR' : 'ESQ/DIR ESCOLHER  PULO/TIRO CONFIRMAR  K/ESC VOLTAR');
      break;
    }
    case 'play': world!.draw(c); break;
    case 'pause':
      world!.draw(c); px(c, 'rgba(8,6,18,.72)', 0, 0, W, H);
      text(c, 'PAUSA', W / 2, 56, '#ffd23c', 6, 1, '#7a0010');
      panel(c, W / 2 - 172, my - 14, 344, items.length * rowH + 20, 'rgba(14,12,28,.9)');
      drawMenu(c);
      hint(c, Input.usedTouch ? 'TOQUE EM UMA OPÇÃO' : 'ENTER/ESPAÇO OU A CONFIRMA  ESC/K VOLTA/CONTINUA');
      break;
    case 'inv': {
      const w = world!, p = w.p;
      w.draw(c); px(c, 'rgba(8,6,18,.8)', 0, 0, W, H);
      panel(c, 120, 34, 400, 296);
      text(c, 'INVENTÁRIO', W / 2, 44, '#ffd23c', 4, 1, '#7a0010');
      // vida atual grande
      const hm = p.mhp, x0 = W / 2 - (hm * 22) / 2 + 6;
      for (let i = 0; i < hm; i++) {
        const hx = x0 + i * 22, col = i < p.hp ? '#ff4a5a' : '#4a2a30';
        px(c, col, hx, 74, 6, 4); px(c, col, hx + 8, 74, 6, 4); px(c, col, hx, 78, 14, 4); px(c, col, hx + 2, 82, 10, 2); px(c, col, hx + 4, 84, 6, 2);
      }
      HEALS.forEach((h, i) => {
        const y = 104 + i * 44, on = i === sel, n = p.invH[h.t];
        if (on) { px(c, '#a02030', 132, y - 3, 376, 40); px(c, '#ff6a7a', 132, y - 3, 376, 1); }
        const s = itemSpr(h.t);
        c.drawImage(s, 0, 0, 16, 14, 148, y + 2, 32, 28);
        text(c, h.n, 196, y + 1, on ? '#fff' : '#b8b0c8', 2);
        text(c, '+' + h.heal + ' VIDA', 196, y + 16, '#7af07a', 1);
        text(c, 'X' + n, 452, y + 8, n > 0 ? '#ffd23c' : '#5a5a6a', 2, 2);
      });
      text(c, 'GRANADAS: ' + p.gren, 148, 236, '#ffd23c', 2, 0);
      text(c, 'Q/LT: CURA RÁPIDA   E/Y: TROCAR ARMA', 148, 262, '#9fe0f0', 1);
      text(c, 'ESC/START VOLTAR', 148, 278, '#9fe0f0', 1);
      hint(c, Input.usedTouch ? 'TOQUE NO ITEM PARA USAR  -  TOQUE AQUI PARA VOLTAR' : 'CIMA/BAIXO ESCOLHER  A/TIRO USAR  ESC VOLTAR');
      break;
    }
    case 'over': {
      world!.draw(c); px(c, 'rgba(40,0,8,.78)', 0, 0, W, H);
      text(c, 'GAME OVER', W / 2, 70, tick & 16 ? '#ff4a5a' : '#fff', 8, 1, '#3a0008');
      text(c, 'PONTOS ' + String(world!.score).padStart(7, '0'), W / 2, 140, '#ffd23c', 3, 1, '#000');
      text(c, 'CONTINUAR?  ' + Math.max(0, 9 - Math.floor(tick / 60)), W / 2, 172, '#fff', 3, 1, '#000');
      panel(c, W / 2 - 172, my - 14, 344, items.length * rowH + 20, 'rgba(14,12,28,.9)');
      drawMenu(c);
      break;
    }
    case 'clear': {
      const w = world!;
      w.draw(c); px(c, 'rgba(8,6,18,.75)', 0, 0, W, H);
      panel(c, 130, 60, 380, 240);
      text(c, 'FASE ' + (w.stage + 1) + ' CONCLUÍDA', W / 2, 78, '#ffd23c', 4, 1, '#7a0010');
      text(c, w.lv.name, W / 2, 108, '#9fe0f0', 2, 1);
      const rows: [string, string][] = [['CHEFE DERROTADO', BOSS[w.stage].name], ['BÔNUS DE MISSÃO', '5000'], ['BÔNUS DE VIDAS', w.lives + ' X 1000'], ['PONTUAÇÃO TOTAL', String(w.score).padStart(7, '0')]];
      rows.forEach(([a, b], i) => { if (tick > 20 + i * 18) { text(c, a, 160, 140 + i * 24, '#fff', 2); text(c, b, 480, 140 + i * 24, i === 3 ? '#ffd23c' : '#8fe0b0', 2, 2); } });
      if (tick > 90 && tick & 16) text(c, w.stage + 1 < STAGE_COUNT ? 'PRESSIONE START PARA A PRÓXIMA FASE' : 'PRESSIONE START', W / 2, 262, '#fff', 2, 1, '#000');
      break;
    }
    case 'win': {
      backdrop(c, 0, 0.35);
      for (let i = 0; i < 5; i++) { const ph = (tick + i * 37) % 70, r = Math.min(24, ((ph / 2) >> 2) << 2) + 4; if (ph < 50) blit(c, boomSpr(r, Math.min(4, (ph / 10) | 0)), 60 + ((i * 131 + ((tick / 70) | 0) * 97) % 520) - r, 40 + ((i * 53) % 90) - r); }
      text(c, 'VITÓRIA!', W / 2, 50, '#ffd23c', 8, 1, '#7a0010');
      text(c, 'A FORTALEZA TITÃ CAIU. A LEGIÃO CARMESIM FOI DERROTADA', W / 2, 112, '#fff', 2, 1, '#000');
      text(c, 'E O ESQUADRÃO FALCÃO VOLTA PARA CASA.', W / 2, 128, '#fff', 2, 1, '#000');
      text(c, 'PONTUAÇÃO FINAL ' + String(world ? world.score : 0).padStart(7, '0'), W / 2, 160, '#ffd23c', 3, 1, '#000');
      px(c, '#3e2a1a', 0, 300, W, 60); px(c, '#4aa83a', 0, 296, W, 6);
      for (let i = 0; i < 3; i++) blit(c, heroSpr(i, (tick + i * 20) % 60 < 30 ? 2 : 0, 0, 1, 0, 0), 250 + i * 46, 244 - ((tick + i * 20) % 60 < 30 ? Math.round(Math.sin((((tick + i * 20) % 60) / 30) * Math.PI) * 14) : 0));
      disc(c, '#ffd23c', W / 2, 212, 10); text(c, '1', W / 2 - 2, 208, '#7a0010', 2);
      if (tick > 150 && tick & 16) text(c, 'PRESSIONE START', W / 2, 330, '#fff', 2, 1, '#000');
      text(c, 'OBRIGADO POR JOGAR!', W / 2, 346, '#9fe0f0', 1, 1);
      break;
    }
  }
  if (d.fps) text(c, fpsNow + ' FPS', W - 4, H - 8, '#8fe0b0', 1, 2, '#000');
}

let running = false;
export function start(canvas: HTMLCanvasElement) {
  if (running) return () => { /* já iniciado */ };
  running = true;
  const c = canvas.getContext('2d', { alpha: false })!;
  c.imageSmoothingEnabled = false;
  Save.load(); Input.init();
  Snd.music(0);
  const unlock = () => Snd.unlock();
  const onPtr = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    click = { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height };
    Snd.unlock();
  };
  const onVis = () => { if (document.hidden && scr === 'play') go('pause'); };
  window.addEventListener('keydown', unlock);
  window.addEventListener('touchstart', unlock, { passive: true });
  canvas.addEventListener('pointerdown', onPtr);
  document.addEventListener('visibilitychange', onVis);
  const STEP = 1000 / 60;
  let last = performance.now(), acc = 0, raf = 0, frames = 0, ft = last;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    acc += Math.max(0, Math.min(100, now - last)); last = now;
    let n = 0;
    while (acc >= STEP && n < 4) { step(); acc -= STEP; n++; }
    if (n === 4) acc = 0; // aparelho lento: descarta atraso em vez de travar
    if (n) { render(c); frames++; }
    if (now - ft >= 1000) { fpsNow = frames; frames = 0; ft = now; }
  };
  raf = requestAnimationFrame(loop);
  return () => {
    running = false; cancelAnimationFrame(raf);
    window.removeEventListener('keydown', unlock); window.removeEventListener('touchstart', unlock);
    canvas.removeEventListener('pointerdown', onPtr); document.removeEventListener('visibilitychange', onVis);
  };
}
