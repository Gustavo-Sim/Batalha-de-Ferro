// Dados das 5 fases em um formato compacto (DSL) + construtor
import { GY, H } from './gfx';

export interface Rect { x: number; y: number; w: number; h: number }
export interface Level {
  name: string; sub: string; theme: number; len: number; boss: number; music: number;
  solids: Rect[]; plats: Rect[]; pits: Rect[];
  props: { t: string; x: number; y: number; item: string }[];
  spawns: { x: number; t: string; left: boolean; hi: boolean }[];
  items: { t: string; x: number; y: number }[];
  vehs: { t: string; x: number }[];
}
interface Raw {
  name: string; sub: string; theme: number; len: number;
  pits: number[];   // pares x,largura
  blocks: number[]; // trios x,largura,altura (sobre o chão)
  plats: number[];  // trios x,y,largura (atravessáveis por baixo)
  props: string;    // "<x><c|b|s>[:item][^]"  c=caixa b=barril explosivo s=sacos de areia
  spawns: string;   // "<x><tipo>[^][<]"  s soldado, g metralhador, r foguete, p paraquedista, j jipe, t tanque, m robô, h helicóptero, u torre
  items: string;    // "x,y,T" itens flutuantes/escondidos
  vehs: string;     // "x,tipo"
}

/*
  Itens: H metralhadora, S espingarda, F lança-chamas, R lança-foguetes, E plasma,
         G granadas, B bandagem, C ração, K kit médico, L vida extra, $ medalha
*/
const RAW: Raw[] = [
  {
    name: 'SELVA ESMERALDA', sub: 'INFILTRE-SE PELA MATA FECHADA', theme: 0, len: 4200,
    pits: [900, 44, 1900, 44, 2950, 44],
    blocks: [600, 64, 28, 1500, 96, 28, 1596, 64, 56, 2500, 80, 28, 3300, 60, 28],
    plats: [700, 248, 96, 1100, 248, 128, 1260, 192, 96, 2050, 248, 128, 2700, 248, 96, 2830, 192, 96, 3050, 248, 110],
    props: '430c:H 620b 740c:$^ 1140c:G^ 1300c:$^ 1420s 1540b 1620c:S 2100c:K^ 2380s 2530b 2550b 2870c:L^ 3090c:H^ 3320c:G 3480c:F',
    spawns: '420s 520s 640s 780p 860s 1000s 1060g 1150s^ 1240p 1320s^ 1400s 1460s 1560g 1700s< 1750p 1800p 1850s 2000s 2100g^ 2200j 2350s 2400s 2450p 2600s 2650g 2760s^ 2880r^ 2900p 3000s 3100s 3150s< 3250g 3350p 3400s 3450s',
    items: '1305,150,$ 2875,150,$ 1920,230,$',
    vehs: '2240,car',
  },
  {
    name: 'BASE CARMESIM', sub: 'DESTRUA O ARSENAL INIMIGO', theme: 1, len: 4400,
    pits: [],
    blocks: [500, 96, 28, 1000, 120, 56, 1700, 64, 28, 2300, 140, 56, 3000, 96, 28, 3400, 64, 56],
    plats: [620, 248, 100, 1150, 192, 110, 1300, 248, 100, 1900, 248, 128, 2060, 192, 100, 2500, 192, 100, 2700, 248, 120, 3150, 248, 100],
    props: '380s 540b 660c:H^ 900b 1040c:G 1190c:$^ 1340c:S^ 1620b 1640b 1950c:K^ 2100c:L^ 2260s 2360c:R 2540c:$^ 2760c:G^ 2980b 3190c:E^ 3380b 3600c:H 3640c:K',
    spawns: '400s 480s 560g 700u 800s 860r 950s 1070u 1100g 1200s 1250p 1400j 1500s< 1600s 1660g 1800t 1960r^ 2000s 2100p 2150p 2250s 2370u 2400g 2520s^ 2600h 2760r^ 2800s 2900j 3000g 3100s 3150s< 3250t 3420u 3500r 3550g 3600s 3650p',
    items: '1200,150,$ 2110,150,$ 2550,150,L',
    vehs: '1480,tank',
  },
  {
    name: 'CIDADE EM CHAMAS', sub: 'LIBERTE AS RUAS OCUPADAS', theme: 2, len: 4600,
    pits: [1200, 44, 2600, 44, 3500, 44],
    blocks: [450, 80, 28, 800, 100, 56, 1500, 64, 28, 2100, 120, 56, 2220, 80, 84, 3000, 90, 28],
    plats: [560, 248, 100, 920, 192, 120, 1300, 248, 120, 1450, 192, 90, 1800, 248, 140, 2400, 192, 100, 2750, 248, 120, 2900, 192, 100, 3200, 248, 110, 3650, 248, 120],
    props: '400b 590c:H^ 840c:G 960c:$^ 1100s 1340c:S^ 1480c:$^ 1540b 1560b 1850c:K^ 2000s 2140c:F 2250c:L 2440c:R^ 2790c:G^ 2940c:$^ 3030b 3240c:E^ 3420s 3690c:K^ 3800c:H',
    spawns: '400s 460g 600r^ 700s 760p 900g 1000m 1100s< 1330r^ 1400s 1480g^ 1550h 1700s 1750s 1900j 2000r 2150g 2300m 2450r^ 2500p 2550p 2700s 2800g^ 2950r^ 3000h 3100m 3200s< 3300g 3400j 3680r^ 3700m 3750s 3800g 3850p',
    items: '980,150,$ 1495,150,$ 2260,170,$ 2950,150,L',
    vehs: '1680,mech',
  },
  {
    name: 'DESERTO ESCALDANTE', sub: 'ATRAVESSE AS REFINARIAS', theme: 3, len: 4800,
    pits: [1100, 44, 2400, 44, 3300, 44, 3900, 44],
    blocks: [700, 100, 28, 1400, 80, 56, 1480, 80, 28, 2000, 120, 28, 2800, 100, 56, 3500, 80, 28],
    plats: [850, 248, 110, 1250, 248, 100, 1650, 248, 128, 1800, 192, 100, 2500, 248, 120, 2950, 192, 100, 3100, 248, 100, 3600, 248, 128, 3760, 192, 90],
    props: '420c:H 680b 740c:$ 900c:G^ 1040s 1290c:S^ 1440c:K 1690c:R^ 1850c:$^ 1960b 2040b 2300s 2540c:E^ 2840c:L 3000c:$^ 3140c:G^ 3240b 3540c:F 3650c:K^ 3800c:R^ 4040c:H',
    spawns: '380s 440s 520j 650g 750t 900r^ 950p 1000p 1200s 1290g^ 1350h 1440u 1550s 1650r 1700g^ 1900t 2050m 2150s< 2200j 2300p 2540r^ 2600h 2700g 2750s 2850u 2990r^ 3000t 3150m 3250s 3400j 3450h 3550g 3650r^ 3700m 3800t 3850p 3960g 4000s',
    items: '1850,150,$ 3000,150,$ 3800,150,$ 2420,225,$',
    vehs: '600,tank 2680,car',
  },
  {
    name: 'FORTALEZA TITÃ', sub: 'A BATALHA FINAL', theme: 4, len: 5000,
    pits: [1300, 44, 2300, 44, 3300, 44],
    blocks: [600, 96, 56, 1000, 80, 28, 1600, 120, 56, 1720, 80, 84, 2500, 96, 28, 3000, 120, 56, 3600, 80, 28, 3900, 96, 56],
    plats: [720, 192, 110, 880, 248, 100, 1150, 248, 110, 1400, 248, 100, 1850, 192, 100, 2000, 248, 128, 2150, 192, 90, 2700, 248, 128, 2850, 192, 100, 3150, 192, 100, 3400, 248, 128, 3700, 192, 110, 4050, 248, 100],
    props: '400c:H 560b 760c:G^ 920c:$^ 1040c:K 1190c:S^ 1440c:E^ 1560b 1640c:$ 1760c:L 1900c:R^ 2050c:G^ 2200c:$^ 2460b 2540c:K 2750c:F^ 2900c:H^ 3040c:G 3200c:$^ 3450c:E^ 3580b 3750c:R^ 3940c:K 4100c:L^ 4240c:E',
    spawns: '350g 420s 500u 640u 700r^ 760m 850s 900g^ 1000p 1050p 1180r^ 1250t 1420g^ 1450h 1550s< 1640u 1750u 1800m 1900r^ 2000g 2100j 2200h 2400t 2450p 2500m 2600s< 2750r^ 2800g 2900r^ 3050u 3100m 3200h 3350t 3450r^ 3500g 3550p 3650m 3750r^ 3800j 3940u 4000t 4080g^ 4100m 4150h 4200g 4250s',
    items: '775,150,$ 1900,150,$ 2195,150,$ 3755,150,L',
    vehs: '480,mech 2620,tank',
  },
];

function build(r: Raw, idx: number): Level {
  const solids: Rect[] = [], pits: Rect[] = [];
  let x = -400;
  for (let i = 0; i < r.pits.length; i += 2) {
    solids.push({ x, y: GY, w: r.pits[i] - x, h: H - GY + 60 });
    pits.push({ x: r.pits[i], y: GY, w: r.pits[i + 1], h: H - GY });
    x = r.pits[i] + r.pits[i + 1];
  }
  solids.push({ x, y: GY, w: r.len + 400 - x, h: H - GY + 60 });
  for (let i = 0; i < r.blocks.length; i += 3) solids.push({ x: r.blocks[i], y: GY - r.blocks[i + 2], w: r.blocks[i + 1], h: r.blocks[i + 2] });
  const plats: Rect[] = [];
  for (let i = 0; i < r.plats.length; i += 3) plats.push({ x: r.plats[i], y: r.plats[i + 1], w: r.plats[i + 2], h: 8 });
  const lv: Level = { name: r.name, sub: r.sub, theme: r.theme, len: r.len, boss: idx, music: idx + 1, solids, plats, pits, props: [], spawns: [], items: [], vehs: [] };
  const re = /^(\d+)(.)(?::(.))?([\^<]*)$/;
  for (const tok of r.props.split(' ')) {
    const m = re.exec(tok);
    if (!m) continue;
    const px = +m[1], hh = m[2] === 'c' ? 22 : m[2] === 'b' ? 22 : 18;
    lv.props.push({ t: m[2], x: px, y: surface(lv, px + 10, m[4].includes('^')) - hh, item: m[3] || '' });
  }
  for (const tok of r.spawns.split(' ')) {
    const m = re.exec(tok);
    if (m) lv.spawns.push({ x: +m[1], t: m[2], left: m[4].includes('<'), hi: m[4].includes('^') });
  }
  lv.spawns.sort((a, b) => a.x - b.x);
  for (const tok of r.items.split(' ')) { const p = tok.split(','); if (p.length === 3) lv.items.push({ x: +p[0], y: +p[1], t: p[2] }); }
  for (const tok of r.vehs.split(' ')) { const p = tok.split(','); if (p.length === 2) lv.vehs.push({ x: +p[0], t: p[1] }); }
  return lv;
}

/** y da superfície mais alta em x (hi inclui plataformas) */
export function surface(lv: Level, x: number, hi: boolean) {
  let y = GY;
  let found = false;
  for (const s of lv.solids) if (x >= s.x && x < s.x + s.w) { if (!found || s.y < y) y = s.y; found = true; }
  if (hi) for (const p of lv.plats) if (x >= p.x && x < p.x + p.w && p.y < y) y = p.y;
  return y;
}

export const STAGE_COUNT = RAW.length;
export const STAGE_NAMES = RAW.map((r) => r.name);
export const makeLevel = (i: number) => build(RAW[i], i);
