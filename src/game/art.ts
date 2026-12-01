// Pixel art procedural original. Tudo é desenhado uma vez em canvases offscreen (cache) e reutilizado.
import { Ctx, px, spr, sprOutlined, disc, text } from './gfx';

export interface Pal { skin: string; skin2: string; hair: string; vest: string; vest2: string; vest3: string; pants: string; pants2: string; acc: string; acc2: string; pack: string; head: number }
export interface Hero extends Pal { name: string; desc: string; sp: number; jp: number; hp: number; gr: number }

export const HEROES: Hero[] = [
  { name: 'REX FALCÃO', desc: 'EQUILIBRADO', skin: '#e8b088', skin2: '#c98a5e', hair: '#3a2a20', vest: '#2f8d5a', vest2: '#1f5a38', vest3: '#4ab87a', pants: '#6a7a44', pants2: '#4a552e', acc: '#e8443c', acc2: '#8a1f18', pack: '#7a6048', head: 0, sp: 1, jp: 1, hp: 0, gr: 10 },
  { name: 'MAYA TORMENTA', desc: 'VELOZ E ÁGIL', skin: '#c98a62', skin2: '#a05f3e', hair: '#33215e', vest: '#2b77d4', vest2: '#1d4e8c', vest3: '#4a96e8', pants: '#44446a', pants2: '#2e2e4a', acc: '#ffd23c', acc2: '#a8840c', pack: '#404060', head: 1, sp: 1.18, jp: 1.07, hp: 0, gr: 8 },
  { name: 'BRUNO TROVÃO', desc: 'RESISTENTE', skin: '#8a5a3c', skin2: '#5e3a24', hair: '#2a2a22', vest: '#d0822b', vest2: '#8c541d', vest3: '#e8a040', pants: '#50505a', pants2: '#38383f', acc: '#3ce0c8', acc2: '#1a8a78', pack: '#5a4632', head: 2, sp: 0.9, jp: 0.96, hp: 1, gr: 14 },
];
// Legião Carmesim (inimigos): soldado, metralhador, fogueteiro, paraquedista
const FOES: Pal[] = [
  { skin: '#d9a27a', skin2: '#b07a54', hair: '#7a1420', vest: '#b0242e', vest2: '#6e1420', vest3: '#d84a54', pants: '#3a3a48', pants2: '#26262e', acc: '#ffd23c', acc2: '#a8840c', pack: '#4a3630', head: 3 },
  { skin: '#d9a27a', skin2: '#b07a54', hair: '#26262e', vest: '#6a2a80', vest2: '#3e1a50', vest3: '#8a44a8', pants: '#2e2e3a', pants2: '#1e1e26', acc: '#ff5a3c', acc2: '#a83216', pack: '#33263e', head: 4 },
  { skin: '#c9906a', skin2: '#a06844', hair: '#3a4a5e', vest: '#3a6080', vest2: '#26405a', vest3: '#527a9e', pants: '#33333f', pants2: '#22222a', acc: '#ff9a3c', acc2: '#b85c14', pack: '#2e3a48', head: 5 },
  { skin: '#d9a27a', skin2: '#b07a54', hair: '#55551a', vest: '#8a8a2e', vest2: '#5a5a1c', vest3: '#b0b048', pants: '#3a3a48', pants2: '#26262e', acc: '#f0f0f0', acc2: '#a8a8a8', pack: '#3e3e22', head: 3 },
];
const BOOT = '#241a16', BOOT2 = '#3e2c22', SH = 'rgba(0,0,0,.28)', GLOVES = '#2a2a22';
const GL = [8, 14, 12, 13, 16, 13, 12, 15, 13];
const GC = ['#9a9aa6', '#5a5a66', '#8a5a30', '#d8582b', '#4f7048', '#3cc8e0', '#30303a', '#30303a', '#4a5e4a'];
const GLC = ['#d0d0da', '#7a7a88', '#a87848', '#f07840', '#6a9058', '#6ae0f0', '#484854', '#484854', '#6a7a68']; // cano iluminado

/** pose: 0 parado, 1 correndo, 2 no ar, 3 agachado | aim: 0 frente, 1 cima, 2 baixo */
function man(c: Ctx, P: Pal, pose: number, f: number, aim: number, gun: number, fl: number) {
  c.translate(0, 8);
  const cr = pose === 3, ty = (cr ? 27 : 18) + (pose === 1 && f & 1 ? 1 : 0);
  const dot = (x: number, y: number, w = 1, h = 1) => px(c, '#00000040', x, y, w, h); // sombra suave
  // ===== mochila (atrás do corpo): caixa, rolo de cobertor, alça com fivela =====
  px(c, P.pack, 8, ty + 1, 7, 12); px(c, P.pack, 8, ty + 1, 7, 2); px(c, 'rgba(255,255,255,.18)', 8, ty + 1, 7, 1);
  px(c, '#14100c', 9, ty + 3, 5, 1); px(c, '#14100c', 9, ty + 8, 5, 1); px(c, GOLD, 11, ty + 2, 2, 2); px(c, GOLD, 11, ty + 8, 2, 2);
  px(c, BOOT2, 6, ty - 3, 11, 3); px(c, 'rgba(255,255,255,.22)', 6, ty - 3, 11, 1); dot(6, ty - 1, 11, 1);
  px(c, P.pack, 7, ty + 3, 1, 9); // perfil escuro
  // ===== pernas: 2 tons + joelheiras + caneleiras + botas com biqueira =====
  if (cr) {
    const kx = pose === 3 ? 12 : 12;
    px(c, P.pants2, kx, 39, 15, 5); px(c, P.pants, kx, 38, 6, 3); px(c, P.pants, kx + 9, 38, 6, 3);
    px(c, BOOT, 9, 44, 8, 4); px(c, BOOT2, 9, 44, 8, 1); px(c, BOOT2, 9, 46, 8, 2); px(c, 'rgba(255,255,255,.18)', 10, 44, 3, 1);
    px(c, BOOT, 22, 44, 9, 4); px(c, BOOT2, 22, 44, 9, 1); px(c, BOOT2, 22, 46, 9, 2); px(c, 'rgba(255,255,255,.18)', 23, 44, 3, 1);
    dot(13, 41, 1, 1); dot(22, 41, 1, 1); px(c, P.pants2, 12, 41, 2, 2); px(c, P.pants2, 25, 41, 2, 2);
  } else if (pose === 2) {
    px(c, P.pants2, 13, 30, 6, 8); px(c, P.pants, 13, 29, 6, 2); px(c, P.pants2, 13, 33, 6, 2); px(c, P.pants, 14, 29, 4, 1);
    px(c, BOOT, 11, 37, 7, 4); px(c, BOOT2, 11, 37, 7, 1); px(c, BOOT2, 11, 39, 7, 2); px(c, 'rgba(255,255,255,.2)', 12, 37, 3, 1);
    px(c, P.pants, 20, 30, 6, 6); px(c, P.pants2, 20, 32, 6, 2); px(c, P.pants, 21, 29, 4, 1);
    px(c, BOOT, 21, 35, 8, 4); px(c, BOOT2, 21, 35, 8, 1); px(c, BOOT2, 21, 38, 8, 1); px(c, 'rgba(255,255,255,.2)', 22, 35, 3, 1);
    dot(15, 31, 1, 1); dot(24, 31, 1, 1); px(c, P.pants2, 17, 30, 1, 5);
  } else {
    const st = pose === 1 ? [-5, -2, 5, 2][f & 3] : 0, ln = pose === 1 ? [0, 3, 0, 3][f & 3] : 0;
    px(c, P.pants2, 16 - st, 30, 5, 14 - ln); px(c, P.pants, 16 - st, 29, 5, 2); px(c, P.pants2, 16 - st, 35, 5, 2); px(c, P.pants, 16 - st, 29, 5, 1);
    px(c, P.pants2, 16 - st, 32, 1, 3); px(c, P.pants2, 19 - st, 32, 1, 3);
    px(c, BOOT, 15 - st, 44 - ln, 7, 4); px(c, BOOT2, 15 - st, 44 - ln, 7, 1); px(c, BOOT2, 15 - st, 47 - ln, 7, 1); px(c, 'rgba(255,255,255,.2)', 16 - st, 44 - ln, 3, 1);
    px(c, P.pants, 19 + st, 30, 5, 14); px(c, P.pants2, 19 + st, 35, 5, 2); px(c, P.pants, 19 + st, 29, 5, 1);
    px(c, P.pants2, 19 + st, 32, 1, 3); px(c, P.pants2, 22 + st, 32, 1, 3);
    px(c, BOOT, 18 + st, 44, 8, 4); px(c, BOOT2, 18 + st, 44, 8, 1); px(c, BOOT2, 18 + st, 47, 8, 1); px(c, 'rgba(255,255,255,.2)', 19 + st, 44, 3, 1);
  }
  // ===== tronco: colete 2 tons + bolsos + cinto + fivelas + ombreiras =====
  px(c, P.vest2, 11, ty + 2, 4, 9);
  px(c, P.vest, 14, ty, 12, 12); px(c, P.vest3, 14, ty, 12, 2);
  px(c, P.vest2, 14, ty + 9, 12, 3); px(c, P.acc, 14, ty + 9, 12, 1); px(c, P.acc2, 14, ty + 10, 12, 1);
  px(c, '#14100c', 13, ty + 9, 1, 3); px(c, '#14100c', 26, ty + 9, 1, 3);
  // bolsos do peito + fivelas
  px(c, P.vest2, 15, ty + 3, 3, 3); px(c, P.vest2, 21, ty + 3, 3, 3); dot(16, ty + 3, 1, 1); dot(22, ty + 3, 1, 1); GOLDp(c, 16, ty + 2); GOLDp(c, 22, ty + 2);
  // dithering nas áreas planas
  for (const [dx, dy] of [[17, ty + 6], [23, ty + 7], [15, ty + 7], [20, ty + 5]]) dot(dx, dy);
  // cinto com fivelas
  px(c, GLOVES, 14, ty + 12, 12, 2); px(c, '#14100c', 15, ty + 12, 1, 2); px(c, '#14100c', 19, ty + 12, 1, 2); px(c, '#14100c', 24, ty + 12, 1, 2); px(c, GOLD, 20, ty + 12, 2, 2);
  // ombreiras
  px(c, P.vest3, 13, ty, 2, 3); px(c, P.vest3, 25, ty, 2, 3); dot(13, ty, 1, 1); dot(25, ty, 1, 1);
  // ===== pescoço + cabeça =====
  px(c, P.skin2, 18, hy0(P, ty), 4, 2);
  const hy = ty - 9;
  px(c, P.skin, 15, hy, 10, 9);
  px(c, P.skin2, 15, hy + 6, 10, 3); px(c, 'rgba(255,255,255,.25)', 16, hy + 1, 3, 2);
  px(c, 'rgba(0,0,0,.12)', 22, hy + 5, 4, 2);
  // rosto: sobrancelha, olho com brilho, nariz, orelha
  px(c, '#1a1a1a', 21, hy + 2, 3, 1); px(c, '#1a1a1a', 22, hy + 3, 2, 2); px(c, '#fff', 22, hy + 3, 1, 1);
  px(c, P.skin2, 12, hy + 3, 2, 3); dot(13, hy + 4);
  px(c, 'rgba(255,255,255,.3)', 24, hy + 5, 1, 1);
  switch (P.head) {
    case 0: // faixa na cabeça com pontas esvoaçando (herói 1)
      px(c, P.hair, 15, hy - 1, 10, 3); px(c, P.acc, 14, hy + 1, 12, 2); px(c, P.acc2, 14, hy + 2, 12, 1);
      px(c, P.acc, 10, hy + 2, 4, 2); px(c, P.acc2, 9, hy + 4 + (f & 1), 3, 2); px(c, P.acc, 8, hy + 6 + (f & 1), 2, 2);
      px(c, P.skin2, 13, hy + 1, 2, 2); dot(17, hy + 1, 1, 1);
      break;
    case 1: { // cabelo longo balançando + tiara
      px(c, P.hair, 14, hy - 1, 11, 4); px(c, P.hair, 11, hy + 1, 4, 5); px(c, P.hair, 8, hy + 4 + (f & 1), 3, 7);
      px(c, P.hair, 12, hy + 2, 3, 2); px(c, P.hair, 18, hy - 2, 2, 1); px(c, P.hair, 24, hy - 1, 1, 2);
      px(c, P.acc, 20, hy + 2, 5, 2); px(c, P.acc2, 23, hy + 3, 2, 1); dot(16, hy, 1, 1);
      break;
    }
    case 2: // bandana + barba por fazer
      px(c, P.hair, 14, hy - 2, 12, 5); px(c, P.acc, 13, hy + 1, 14, 2); px(c, P.acc2, 25, hy + 2, 3, 3);
      px(c, '#2a1a10', 18, hy + 6, 7, 3); px(c, '#2a1a10', 18, hy + 8, 3, 1);
      px(c, '#0008', 14, hy, 2, 2); dot(17, hy - 1, 2, 1);
      break;
    case 3: // capacete carmesim com estrelão
      px(c, P.hair, 14, hy - 2, 12, 5); px(c, P.hair, 15, hy - 3, 10, 2); px(c, P.acc, 18, hy - 1, 3, 2); px(c, '#111', 20, hy + 3, 5, 2);
      px(c, P.hair, 13, hy + 2, 2, 3); dot(15, hy - 2, 1, 1);
      break;
    case 4: // máscara de gás
      px(c, P.hair, 14, hy - 1, 12, 3); px(c, P.acc, 13, hy - 2, 8, 2); px(c, '#222', 16, hy + 4, 9, 5);
      px(c, '#7a7a88', 18, hy + 6, 2, 2); px(c, '#7a7a88', 22, hy + 6, 2, 2); px(c, '#111', 19, hy + 7, 3, 2);
      px(c, '#a8a8b8', 18, hy + 6, 1, 1); px(c, '#a8a8b8', 22, hy + 6, 1, 1);
      break;
    default: // binoculador tático
      px(c, P.hair, 13, hy - 2, 13, 6); px(c, P.hair, 14, hy - 3, 11, 2); px(c, P.acc, 19, hy + 2, 6, 3); px(c, '#111', 21, hy + 3, 3, 1);
      px(c, P.acc2, 13, hy + 1, 3, 1); dot(16, hy - 2, 1, 1);
  }
  const L = GL[gun], gc = GC[gun], gl = GLC[gun], big = gun === 4 || gun === 8;
  if (aim === 1) {
    px(c, P.skin2, 22, ty - 3, 3, 8); px(c, P.skin, 22, ty - 4, 3, 3); px(c, GLOVES, 20, ty - 1, 5, 3);
    px(c, gc, 20, ty - 3 - L, big ? 5 : 4, L + 2); px(c, gl, 20, ty - 3 - L, 1, L + 2); px(c, '#222', big ? 19 : 20, ty - 2, big ? 7 : 4, 2);
    px(c, '#55555f', 21, ty - 1, 2, 1);
    if (fl) muzzle(c, 22, ty - 8 - L, 1);
  } else if (aim === 2) {
    px(c, P.skin2, 21, ty + 5, 4, 5); px(c, P.skin, 21, ty + 6, 4, 3); px(c, GLOVES, 19, ty + 4, 5, 3);
    px(c, gc, 20, ty + 9, big ? 5 : 4, L); px(c, gl, 20, ty + 9, 1, L);
    if (fl) muzzle(c, 22, ty + 9 + L + 2, 2);
  } else {
    const gy = big ? ty - 1 : ty + 3, gx = big ? 16 : 25;
    // braço com sombra de bíceps + luva
    px(c, P.skin2, 18, ty + 5, 7, 4); px(c, P.skin, 18, ty + 4, 7, 2); px(c, P.skin2, 18, ty + 5, 2, 2); px(c, GLOVES, 21, ty + 4, 4, 3);
    px(c, gc, gx, gy, L + 25 - gx, big ? 5 : 4); px(c, gl, gx, gy, L + 25 - gx, 1); px(c, '#222', gx + 2, gy + 4, 3, 3);
    px(c, gc === GC[4] ? '#6a9058' : gc, gx, gy + (big ? 3 : 3), L + 25 - gx, 1);
    if (gun === 1 || gun === 7) px(c, '#222', gx + 7, gy + 4, 3, 4);
    if (gun === 5) { px(c, '#fff', gx + 4, gy + 1, 6, 2); px(c, '#0ff', gx + 11, gy + 2, 2, 1); }
    if (gun === 3) { px(c, '#ffd23c', gx + L - 2, gy, 2, 4); px(c, '#ff7a1c', gx + 2, gy + 1, 2, 2); }
    if (gun === 4) { px(c, '#222', gx + L - 1, gy - 1, 2, 6); px(c, '#555', gx + 4, gy + 1, 4, 2); }
    if (gun === 8) { px(c, '#3e5a3e', gx + L - 4, gy - 1, 5, 2); }
    if (gun === 0) px(c, '#c98a5e', gx + 3, gy + 4, 3, 2); // empunhadura
    px(c, '#222', gx + L + 25 - gx - 1, gy + 1, 1, 2);
    if (fl) muzzle(c, 26 + L, gy + 1, 0);
  }
}
const hy0 = (_P: Pal, ty: number) => ty + 10;
const GOLD = '#ffd23c';
const GOLDp = (c: Ctx, x: number, y: number) => px(c, GOLD, x, y, 1, 1);

/** flash de cano em estrela (amarelo-branco) */
function muzzle(c: Ctx, x: number, y: number, dir: number) {
  if (dir === 0) { // para a direita
    disc(c, '#ffd23c', x + 2, y + 1, 3); disc(c, '#fff8d0', x + 2, y + 1, 1);
    px(c, '#ffd23c', x + 3, y - 3, 5, 1); px(c, '#ffd23c', x + 3, y + 4, 5, 1); px(c, '#fff', x + 4, y + 1, 4, 1); px(c, '#fff', x + 2, y - 1, 1, 5);
  } else if (dir === 1) { // para cima
    disc(c, '#ffd23c', x + 1, y - 1, 3); disc(c, '#fff8d0', x + 1, y - 1, 1);
    px(c, '#ffd23c', x - 3, y - 4, 1, 3); px(c, '#ffd23c', x + 4, y - 4, 1, 3); px(c, '#fff', x + 1, y - 5, 1, 3);
  } else { // para baixo
    disc(c, '#ffd23c', x + 1, y + 2, 3); disc(c, '#fff8d0', x + 1, y + 2, 1);
    px(c, '#ffd23c', x - 3, y + 2, 1, 2); px(c, '#ffd23c', x + 4, y + 2, 1, 2);
  }
}

export const heroSpr = (hi: number, pose: number, f: number, aim: number, wp: number, fl: number) =>
  sprOutlined(`h${hi}_${pose}_${f}_${aim}_${wp}_${fl}`, 48, 56, (c) => man(c, HEROES[hi], pose, f, aim, wp, fl));
export const foeSpr = (type: number, pose: number, f: number, aim: number, fl: number) =>
  sprOutlined(`f${type}_${pose}_${f}_${aim}_${fl}`, 48, 56, (c) => man(c, FOES[type], pose, f, aim, type === 1 ? 7 : type === 2 ? 8 : 6, fl));
export const gunLen = (g: number) => GL[g];

const whites = new Map<HTMLCanvasElement, HTMLCanvasElement>();
export function white(s: HTMLCanvasElement) {
  let w = whites.get(s);
  if (!w) {
    w = document.createElement('canvas');
    w.width = s.width; w.height = s.height;
    const c = w.getContext('2d')!;
    c.drawImage(s, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = '#fff'; c.fillRect(0, 0, s.width, s.height);
    whites.set(s, w);
  }
  return w;
}
/** paraquedas listrado (itens de suprimento e paraquedistas); x = centro, y = base das cordas */
export function chute(c: Ctx, x: number, y: number) {
  for (let i = 0; i < 5; i++) {
    const d = Math.abs(i - 2) * 3;
    px(c, i & 1 ? '#e8443c' : '#f0f0f0', x - 12 + i * 5, y - 24 + d, 5, 10 - d);
  }
  px(c, '#ddd', x - 11, y - 14, 1, 14); px(c, '#ddd', x + 11, y - 14, 1, 14); px(c, '#ddd', x, y - 14, 1, 12);
}

type VP = [string, string, string];
const HV: VP = ['#3f9a70', '#27604a', '#8fe0b0'], EV: VP = ['#b0242e', '#6e1420', '#e8646e'];
const GLASS = '#9fe0f0', GLASS2 = '#5aa0b8', MET = '#4a4a56', DK = '#1c1c24';
const DMG = '#3a2a20'; // marcas de bala/danos

function tankD(c: Ctx, P: VP, f: number) {
  // lagartas
  px(c, DK, 4, 27, 56, 13); px(c, DK, 1, 30, 62, 7);
  for (let i = 0; i < 5; i++) { disc(c, '#5e5e6a', 9 + i * 11.5, 34, 4); px(c, DK, 8 + i * 11.5, 33, 2, 2); disc(c, '#2a2a32', 9 + i * 11.5, 34, 1); }
  for (let i = 0; i < 8; i++) { const tx = 2 + ((i * 8 + f * 4) % 58); px(c, '#484852', tx, 38, 4, 2); px(c, '#484852', tx, 27, 4, 1); }
  // casco
  px(c, P[0], 5, 17, 54, 11); px(c, P[2], 5, 17, 54, 2); px(c, P[1], 5, 25, 54, 3); px(c, P[1], 52, 19, 7, 6);
  px(c, 'rgba(255,255,255,.2)', 6, 18, 24, 1); px(c, '#0006', 6, 27, 52, 1);
  // torre com chapas soldadas e cicatrizes
  px(c, P[0], 16, 5, 26, 13); px(c, P[2], 16, 5, 26, 2); px(c, P[1], 16, 15, 26, 3); px(c, '#26262e', 22, 2, 10, 4);
  px(c, P[1], 18, 8, 3, 6); px(c, P[1], 30, 8, 3, 6); px(c, DMG, 40, 14, 3, 2); px(c, DMG, 12, 20, 4, 2);
  // canhão com freio de boca segmentado
  px(c, MET, 42, 9, 12, 4); px(c, '#2a2a32', 54, 8, 3, 6); px(c, '#2a2a32', 57, 10, 5, 2); px(c, '#2a2a32', 60, 8, 3, 6);
  px(c, '#ffd23c', 9, 20, 5, 4); px(c, '#0006', 9, 22, 5, 1); px(c, P[1], 30, 8, 8, 5);
  // antena
  px(c, '#111', 21, -2, 1, 6); px(c, '#e8443c', 20, -4, 3, 2);
}
function carD(c: Ctx, P: VP, f: number, foe: boolean) {
  px(c, P[0], 3, 13, 54, 11); px(c, P[2], 3, 13, 54, 2); px(c, P[1], 3, 22, 54, 3);
  px(c, 'rgba(255,255,255,.18)', 5, 15, 20, 1); px(c, '#0006', 4, 22, 52, 1);
  px(c, P[0], 14, 4, 24, 10); px(c, P[2], 14, 4, 24, 2); px(c, GLASS, 28, 6, 8, 6); px(c, GLASS2, 28, 10, 8, 2); px(c, 'rgba(255,255,255,.5)', 30, 6, 2, 2);
  px(c, P[1], 48, 15, 9, 5); px(c, '#ffd23c', 55, 15, 2, 3); px(c, P[1], 5, 15, 8, 4);
  px(c, '#3a3a46', 36, 1, 18, 3); px(c, '#222', 40, 3, 3, 4); px(c, '#222', 51, 2, 2, 4);
  px(c, DMG, 20, 18, 4, 2); px(c, DMG, 42, 17, 3, 2);
  if (foe) { px(c, '#d9a27a', 22, 0, 7, 5); px(c, '#7a1420', 21, 0, 9, 2); px(c, '#333', 23, 3, 5, 1); }
  for (const wx of [13, 45]) { disc(c, DK, wx, 26, 7); disc(c, '#6a6a76', wx, 26, 3); px(c, DK, wx - 1 + (f ? 2 : -2), 25, 2, 2); px(c, '#111', wx - 5, 22 + (f ? 1 : -1), 2, 1); }
}
function mechD(c: Ctx, P: VP, f: number, foe: boolean) {
  const a = f & 1 ? 3 : 0;
  // pernas com joelheiras
  px(c, P[1], 10 - a, 34, 6, 17); px(c, P[2], 10 - a, 38, 6, 2); px(c, '#2a2a32', 7 - a, 50, 13, 6);
  px(c, P[0], 24 + a, 34, 6, 17); px(c, P[2], 24 + a, 38, 6, 2); px(c, '#2a2a32', 21 + a, 50, 13, 6); px(c, P[2], 24 + a, 40, 6, 3);
  px(c, '#3a3a46', 9, 30, 24, 6); px(c, '#55555f', 9, 30, 24, 1);
  // torso blindado com rebites
  px(c, P[0], 6, 8, 28, 23); px(c, P[2], 6, 8, 28, 2); px(c, P[1], 6, 27, 28, 4); px(c, P[1], 2, 10, 6, 12);
  px(c, '#00000033', 6, 25, 28, 2);
  for (const rx of [9, 18, 27]) for (const ry of [11, 19]) px(c, '#00000044', rx, ry, 2, 2);
  // cockpit
  if (foe) { px(c, '#111', 20, 12, 12, 9); px(c, '#ff3c3c', 24, 15, 7, 3); px(c, '#ff8a8a', 26, 16, 3, 1); }
  else { px(c, GLASS, 20, 12, 12, 9); px(c, GLASS2, 20, 18, 12, 3); px(c, 'rgba(255,255,255,.5)', 22, 13, 3, 2); }
  // canhão de plasma
  px(c, MET, 28, 22, 14, 6); px(c, '#2a2a32', 40, 21, 4, 8); px(c, '#3cc8e0', 43, 24, 2, 2);
  // antenas e sensores
  px(c, '#2a2a32', 8, 3, 4, 6); px(c, '#2a2a32', 14, 4, 3, 5); px(c, '#ffd23c', 9, 22, 5, 3); px(c, DMG, 6, 14, 4, 2);
}
function heliD(c: Ctx, P: VP, f: number) {
  if (f & 1) px(c, '#2a2a32', 4, 2, 78, 2); else px(c, '#2a2a32', 28, 2, 30, 2);
  px(c, '#444', 41, 3, 4, 5);
  px(c, P[0], 26, 8, 36, 20); px(c, P[0], 22, 12, 46, 12); px(c, P[2], 26, 8, 36, 2); px(c, P[1], 22, 22, 46, 3);
  px(c, 'rgba(255,255,255,.15)', 26, 9, 20, 1);
  px(c, GLASS, 52, 11, 13, 9); px(c, GLASS2, 52, 17, 13, 3); px(c, 'rgba(255,255,255,.5)', 54, 12, 3, 2);
  px(c, P[0], 4, 13, 22, 5); px(c, P[1], 2, 6, 5, 12); px(c, '#2a2a32', 0, f & 1 ? 3 : 8, 2, 10);
  px(c, '#2a2a32', 28, 33, 34, 2); px(c, '#2a2a32', 32, 28, 2, 5); px(c, '#2a2a32', 56, 28, 2, 5);
  px(c, '#3a3a46', 58, 25, 13, 3); px(c, '#ffd23c', 30, 14, 6, 5); px(c, DMG, 34, 20, 4, 2);
}
function turretD(c: Ctx) {
  px(c, '#3a3a46', 2, 14, 24, 10); px(c, '#55555f', 2, 14, 24, 2); disc(c, EV[0], 14, 13, 8); px(c, EV[2], 9, 6, 8, 2);
  px(c, MET, 14, 9, 14, 4); px(c, '#ff3c3c', 11, 11, 3, 3); px(c, '#0006', 3, 21, 22, 2);
}

export const VSIZE: Record<string, [number, number]> = { tank: [64, 42], car: [60, 34], mech: [44, 56], heli: [84, 40], turret: [28, 24] };
/** sprites de veículos; foe = paleta inimiga. Sprites de tanque têm 42px: antena incluída. */
export function vehSpr(kind: string, f: number, foe: boolean) {
  const [w, h] = VSIZE[kind], P = foe ? EV : HV;
  return sprOutlined(`v2${kind}${f}${foe ? 'e' : 'h'}`, w, h, (c) => {
    c.translate(0, 4); // folga para a antena
    if (kind === 'tank') tankD(c, P, f);
    else if (kind === 'car') carD(c, P, f, foe);
    else if (kind === 'mech') mechD(c, P, f, foe);
    else if (kind === 'heli') heliD(c, P, f);
    else turretD(c);
  });
}
export const vehKey = (kind: string, f: number, foe: boolean) => `v2${kind}${f}${foe ? 'e' : 'h'}`;

const ICOL: Record<string, string> = { H: '#e8443c', S: '#d0822b', F: '#ff7a1c', R: '#4f9a48', E: '#3cc8e0', G: '#5a6a44', L: '#ff5ab0', $: '#ffd23c' };
export function itemSpr(t: string) {
  return sprOutlined('i2' + t, 16, 14, (c) => {
    if (t === '$') { // medalha
      disc(c, '#b8860b', 8, 7, 6); disc(c, '#ffd23c', 8, 7, 5); px(c, '#fff', 5, 4, 2, 2); px(c, '#b8860b', 7, 5, 2, 5);
      return;
    }
    if (t === 'B' || t === 'C' || t === 'K' || t === 'M') {
      // consumíveis de cura
      if (t === 'B') { // bandagem enrolada
        px(c, '#14100c', 1, 3, 14, 9); px(c, '#f0ece0', 2, 4, 12, 7); px(c, '#c8c4b4', 2, 9, 12, 2); px(c, '#fff', 3, 5, 4, 2);
        px(c, '#b04040', 7, 6, 3, 3); px(c, '#b04040', 6, 7, 5, 1); disc(c, '#d8d4c8', 12, 7, 2); disc(c, '#a8a494', 12, 7, 1);
      } else if (t === 'C') { // ração militar (lata verde)
        px(c, '#14100c', 0, 2, 16, 11); px(c, '#4a5a2a', 1, 3, 14, 9); px(c, '#6a7a3a', 1, 3, 14, 2); px(c, '#2a3416', 1, 10, 14, 2);
        px(c, '#ffd23c', 6, 5, 4, 2); px(c, '#8a9a4a', 3, 6, 2, 1); px(c, '#8a9a4a', 11, 6, 2, 1);
      } else { // kit médico (estojo verde com cruz branca)
        px(c, '#14100c', 0, 1, 16, 13); px(c, '#2a6a3a', 1, 2, 14, 11); px(c, '#3a8a4a', 1, 2, 14, 3); px(c, '#1a4a24', 1, 10, 14, 3);
        px(c, '#fff', 6, 4, 4, 7); px(c, '#fff', 4, 5, 8, 5); px(c, '#0f3a1a', 7, 9, 2, 1);
      }
      return;
    }
    px(c, '#111', 0, 1, 16, 13); px(c, ICOL[t], 1, 2, 14, 11); px(c, 'rgba(255,255,255,.35)', 1, 2, 14, 2); px(c, SH, 1, 11, 14, 2);
    if (t === 'G') { disc(c, '#1f2a1a', 8, 8, 3); disc(c, '#4a5a2e', 7, 7, 1); px(c, '#ffd23c', 7, 3, 2, 2); }
    else text(c, t, 6, 5, '#fff', 1);
  });
}
/** valores e nomes dos consumíveis de cura (usados pelo motor e pela UI) */
export const HEAL_ITEMS = [
  { t: 'B', n: 'BANDAGEM', heal: 1, col: '#f0ece0' },
  { t: 'C', n: 'RAÇÃO MILITAR', heal: 2, col: '#6a7a3a' },
  { t: 'K', n: 'KIT MÉDICO', heal: 4, col: '#3a8a4a' },
] as const;
export type HealKey = 'B' | 'C' | 'K';
export const healDef = (t: string) => HEAL_ITEMS.find((h) => h.t === t);

export function propSpr(t: string, theme: number) {
  if (t === 'c') return sprOutlined('pc2' + theme, 22, 22, (c) => {
    const m = theme === 1 || theme === 4;
    px(c, '#111', 0, 0, 22, 22); px(c, m ? '#5a6470' : '#8a5e34', 1, 1, 20, 20); px(c, m ? '#7a8490' : '#b07c48', 1, 1, 20, 2);
    px(c, m ? '#3e4650' : '#5e3e20', 1, 7, 20, 1); px(c, m ? '#3e4650' : '#5e3e20', 1, 14, 20, 1);
    px(c, m ? '#3e4650' : '#5e3e20', 1, 1, 2, 20); px(c, m ? '#3e4650' : '#5e3e20', 19, 1, 2, 20); px(c, '#ffd23c', 9, 9, 4, 4); px(c, '#fff', 10, 10, 1, 1);
  });
  if (t === 'b') return sprOutlined('pb2', 16, 22, (c) => {
    px(c, '#111', 0, 0, 16, 22); px(c, '#c83030', 1, 1, 14, 20); px(c, '#f06a5a', 1, 1, 4, 20); px(c, '#7a1a1a', 12, 1, 3, 20);
    px(c, '#ffd23c', 1, 8, 14, 5); for (let i = 0; i < 4; i++) px(c, '#111', 2 + i * 4, 9, 2, 3);
    px(c, '#7a1a1a', 1, 4, 14, 1); px(c, '#7a1a1a', 1, 17, 14, 1);
  });
  return sprOutlined('ps2' + theme, 34, 18, (c) => {
    const a = theme === 3 ? '#c8a868' : '#a89a70', b = theme === 3 ? '#96784a' : '#7a6e4c';
    for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) {
      const x = i * 11 + (r & 1 ? 0 : 1), y = r * 6;
      px(c, '#2a241a', x, y, 11, 6); px(c, a, x + 1, y + 1, 9, 4); px(c, b, x + 1, y + 4, 9, 1); px(c, '#fff6', x + 2, y + 2, 3, 1);
    }
  });
}
export function boomSpr(r: number, k: number) {
  const cols = [['#fff', '#fff7b0'], ['#ffe066', '#fff'], ['#ff9a2e', '#ffe066'], ['#e8443c', '#ff9a2e'], ['#5a4a4a', '#8a7a7a']][k];
  return spr(`x${r}_${k}`, r * 2 + 2, r * 2 + 2, (c) => {
    disc(c, cols[0], r + 1, r + 1, r);
    if (r > 3) disc(c, cols[1], r + 1 - (r >> 3), r + 1 - (r >> 3), Math.max(1, (r * 0.6) | 0));
  });
}

// ---------- CHEFES (desenhados ao vivo; voltados para a esquerda) ----------
export const BOSS = [
  { name: 'MASTODONTE', w: 150, h: 84, hp: 700 },
  { name: 'CONDOR NEGRO', w: 150, h: 60, hp: 850 },
  { name: 'GOLIAS MK-II', w: 84, h: 124, hp: 1000 },
  { name: 'ESCORPIÃO', w: 170, h: 80, hp: 1150 },
  { name: 'TITÃ - NÚCLEO FINAL', w: 110, h: 214, hp: 1500 },
];
export function bossDraw(c: Ctx, type: number, x: number, y: number, t: number, hit: boolean, rage: boolean) {
  x = Math.round(x); y = Math.round(y);
  const B = hit ? '#fff' : rage ? '#c0303a' : '#8a2a3a', D = hit ? '#ddd' : '#521826', L = hit ? '#fff' : '#d8606a';
  const bl = (t >> 3) & 1;
  if (type === 0) {
    px(c, DK, x + 6, y + 58, 138, 26); px(c, DK, x, y + 64, 150, 14);
    for (let i = 0; i < 7; i++) { disc(c, '#5e5e6a', x + 16 + i * 20, y + 71, 8); disc(c, DK, x + 16 + i * 20, y + 71, 3); disc(c, '#2a2a32', x + 16 + i * 20, y + 71, 1.4); }
    for (let i = 0; i < 18; i++) px(c, '#484852', x + 2 + ((i * 8 + (t >> 1)) % 144), y + 82, 4, 2);
    px(c, B, x + 4, y + 36, 142, 24); px(c, L, x + 4, y + 36, 142, 3); px(c, D, x + 4, y + 54, 142, 6); px(c, D, x + 4, y + 40, 18, 12);
    px(c, 'rgba(255,255,255,.18)', x + 26, y + 38, 40, 2);
    px(c, B, x + 40, y + 8, 84, 30); px(c, L, x + 40, y + 8, 84, 3); px(c, D, x + 40, y + 32, 84, 6); px(c, D, x + 40, y + 20, 84, 1);
    px(c, MET, x - 14, y + 16, 56, 9); px(c, '#2a2a32', x - 18, y + 14, 8, 13); px(c, '#2a2a32', x - 14, y + 16, 1, 9); px(c, MET, x - 4, y + 44, 22, 4);
    px(c, D, x + 86, y, 26, 10); px(c, bl ? '#ff3c3c' : '#7a1a1a', x + 92, y + 3, 6, 4);
    // rosto do chefe (crânio pintado no chassi)
    px(c, '#ffd23c', x + 100, y + 16, 14, 12); px(c, '#111', x + 103, y + 19, 3, 3); px(c, '#111', x + 108, y + 19, 3, 3); px(c, '#111', x + 104, y + 24, 6, 2);
    for (let i = 0; i < 6; i++) px(c, D, x + 30 + i * 20, y + 44, 3, 3);
    px(c, DMG, x + 60, y + 42, 5, 3); px(c, DMG, x + 20, y + 24, 6, 2); px(c, DMG, x + 128, y + 44, 5, 3);
  } else if (type === 1) {
    if (t & 2) px(c, '#2a2a32', x - 12, y, 174, 3); else px(c, '#2a2a32', x + 40, y, 70, 3);
    px(c, '#444', x + 72, y + 3, 6, 7);
    px(c, B, x + 20, y + 10, 92, 34); px(c, B, x + 6, y + 18, 20, 22); px(c, L, x + 20, y + 10, 92, 3); px(c, D, x + 6, y + 38, 106, 6); px(c, D, x + 20, y + 22, 92, 1);
    px(c, GLASS, x + 9, y + 20, 24, 11); px(c, GLASS2, x + 9, y + 28, 24, 3); px(c, 'rgba(255,255,255,.45)', x + 11, y + 21, 4, 2);
    px(c, B, x + 110, y + 18, 40, 10); px(c, D, x + 140, y + 4, 10, 24); px(c, '#2a2a32', x + 147, y + (t & 2 ? 0 : 8), 3, 18);
    px(c, '#3a3a46', x + 44, y + 44, 32, 9); px(c, '#222', x + 38, y + 46, 8, 5); px(c, '#3a3a46', x + 84, y + 44, 20, 8);
    px(c, '#3a3a46', x, y + 38, 18, 4); px(c, '#2a2a32', x + 30, y + 57, 82, 3); px(c, '#2a2a32', x + 40, y + 52, 3, 6); px(c, '#2a2a32', x + 98, y + 52, 3, 6);
    // olhos do chefe na frente
    px(c, '#ffd23c', x + 60, y + 18, 16, 12); px(c, '#111', x + 64, y + 21, 3, 3); px(c, '#111', x + 70, y + 21, 3, 3); px(c, '#111', x + 64, y + 26, 8, 1);
    px(c, bl ? '#ff3c3c' : '#7a1a1a', x + 120, y + 20, 4, 4);
    px(c, DMG, x + 96, y + 14, 5, 3); px(c, DMG, x + 40, y + 30, 4, 3);
  } else if (type === 2) {
    const a = Math.round(Math.sin(t * 0.12) * 3);
    // pernas
    px(c, D, x + 10, y + 76, 20, 36 + a); px(c, '#2a2a32', x + 4, y + 110 + a, 30, 14 - a); px(c, L, x + 10, y + 90, 20, 4);
    px(c, B, x + 54, y + 76, 20, 36 - a); px(c, '#2a2a32', x + 50, y + 110 - a, 30, 14 + a); px(c, L, x + 54, y + 90, 20, 4);
    px(c, '#3a3a46', x + 8, y + 68, 68, 12); px(c, '#55555f', x + 8, y + 68, 68, 2);
    // torso com reator
    px(c, B, x + 2, y + 22, 80, 48); px(c, L, x + 2, y + 22, 80, 4); px(c, D, x + 2, y + 62, 80, 8);
    disc(c, '#521826', x + 42, y + 45, 13); disc(c, bl ? '#ffd23c' : '#ff9a2e', x + 42, y + 45, 10); disc(c, '#fff', x + 42, y + 45, 4); disc(c, '#ff5a3c', x + 42, y + 45, 6);
    // cabeça
    px(c, D, x + 26, y, 32, 24); px(c, L, x + 26, y, 32, 3); px(c, bl ? '#ff3c3c' : '#ff8a6a', x + 28, y + 9, 16, 6); px(c, '#444', x + 50, y - 8, 2, 8);
    px(c, '#ffd23c', x + 30, y + 9, 2, 2); px(c, '#ffd23c', x + 40, y + 9, 2, 2);
    // braços e canhão
    px(c, D, x - 10, y + 28, 16, 38); px(c, MET, x - 16, y + 58, 22, 14); px(c, '#2a2a32', x - 20, y + 60, 6, 10); px(c, '#3cc8e0', x - 14, y + 64, 2, 4); px(c, D, x + 78, y + 28, 14, 36);
    for (const ry of [30, 44, 56]) { px(c, '#00000055', x + 6, y + ry, 3, 2); px(c, '#00000055', x + 70, y + ry, 3, 2); }
  } else if (type === 3) {
    // esteiras 4 bogies
    for (let i = 0; i < 4; i++) { disc(c, DK, x + 34 + i * 36, y + 66, 13); disc(c, '#5e5e6a', x + 34 + i * 36, y + 66, 6); px(c, DK, x + 32 + i * 36 + ((t >> 2) & 3), y + 64, 3, 3); }
    px(c, B, x + 12, y + 30, 150, 30); px(c, L, x + 12, y + 30, 150, 3); px(c, D, x + 12, y + 54, 150, 6);
    // proa angular
    for (let i = 1; i <= 5; i++) px(c, (i + (t >> 2)) & 1 ? '#b0b0bc' : '#787884', x + 12 - i * 6, y + 32 + i * 2, 6, 24 - i * 4);
    // torre baixa
    px(c, B, x + 62, y + 10, 52, 22); px(c, L, x + 62, y + 10, 52, 3); px(c, '#111', x + 66, y + 16, 20, 9); px(c, bl ? '#ff3c3c' : '#7a1a1a', x + 68, y + 18, 10, 4); px(c, D, x + 62, y + 28, 52, 4);
    // canhão rail
    px(c, D, x + 134, y - 12, 12, 44); px(c, MET, x + 114, y - 22, 34, 11); px(c, '#2a2a32', x + 110, y - 24, 6, 15); px(c, '#3cc8e0', x + 112, y - 18, 3, 3);
    // farol + escudo dianteiro
    px(c, '#3a3a46', x + 2, y + 50, 16, 7); px(c, '#ffd23c', x + 122, y + 36, 14, 12); px(c, '#111', x + 125, y + 39, 3, 3); px(c, '#111', x + 130, y + 39, 3, 3);
    for (let i = 0; i < 7; i++) px(c, D, x + 20 + i * 20, y + 40, 3, 3);
    px(c, DMG, x + 36, y + 44, 5, 3); px(c, DMG, x + 96, y + 34, 5, 3);
  } else {
    // TITÃ: parede viva de blindagem
    px(c, hit ? '#ddd' : '#30303c', x, y, 110, 214); px(c, hit ? '#fff' : '#484856', x, y, 6, 214); px(c, DK, x + 100, y, 10, 214); px(c, '#00000055', x, y, 110, 8);
    for (let i = 0; i < 5; i++) { px(c, B, x + 8, y + 6 + i * 42, 90, 34); px(c, L, x + 8, y + 6 + i * 42, 90, 3); px(c, D, x + 8, y + 34 + i * 42, 90, 6); px(c, '#00000033', x + 8, y + 26 + i * 42, 90, 2); }
    disc(c, '#111', x + 50, y + 106, 30); disc(c, rage ? '#ff3c3c' : '#ff9a2e', x + 50, y + 106, 24 + bl); disc(c, '#ffd23c', x + 50, y + 106, 14); disc(c, '#fff', x + 46, y + 102, 5); disc(c, '#ff5a3c', x + 50, y + 106, 20);
    for (const cy of [28, 150, 190]) { px(c, MET, x - 20, y + cy, 30, 10); px(c, '#2a2a32', x - 24, y + cy - 2, 7, 14); px(c, '#3cc8e0', x - 4, y + cy + 4, 3, 2); }
    for (let i = 0; i < 4; i++) px(c, bl === (i & 1) ? '#ff3c3c' : '#7a1a1a', x + 16 + i * 22, y + 62, 5, 5);
    // rosto
    px(c, '#ffd23c', x + 40, y + 12, 22, 16); px(c, '#111', x + 45, y + 16, 4, 4); px(c, '#111', x + 53, y + 16, 4, 4); px(c, '#111', x + 46, y + 23, 10, 2);
    for (let i = 0; i < 4; i++) for (const ry of [12, 170]) px(c, '#00000044', x + 16 + i * 22, y + ry, 4, 3);
  }
}
