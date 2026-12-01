// Núcleo gráfico: resolução interna, fonte bitmap 3x5, cache de sprites (spritesheet gerado em runtime)
export const W = 640, H = 360, GY = 304;
export type Ctx = CanvasRenderingContext2D;

export const px = (c: Ctx, col: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), w, h);
};

export function disc(c: Ctx, col: string, cx: number, cy: number, r: number) {
  c.fillStyle = col;
  cx = Math.round(cx); cy = Math.round(cy);
  for (let y = -r; y <= r; y++) {
    const hw = Math.round(Math.sqrt(r * r - y * y));
    if (hw > 0) c.fillRect(cx - hw, cy + y, hw * 2, 1);
  }
}

const cache = new Map<string, HTMLCanvasElement>();
/** tudo que foi renderizado (usado pelo gerador de assets em tools/) */
export function dumpCache() { return cache; }

const outlineCache = new Map<string, HTMLCanvasElement>();

/** desenha uma cópia com contorno de 1px ao redor de toda a arte opaca (estilo de sprite clássico) */
function outlined(s: HTMLCanvasElement) {
  const o = document.createElement('canvas');
  o.width = s.width + 2; o.height = s.height + 2;
  const c = o.getContext('2d')!;
  const dark = document.createElement('canvas');
  dark.width = s.width; dark.height = s.height;
  const d = dark.getContext('2d')!;
  d.drawImage(s, 0, 0);
  d.globalCompositeOperation = 'source-in';
  d.fillStyle = '#14100c'; d.fillRect(0, 0, s.width, s.height);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) c.drawImage(dark, 1 + dx, 1 + dy);
  c.drawImage(s, 1, 1);
  return o;
}
/** envolve spr() com contorno automático quando o prefixo do sprite pede */
export function sprOutlined(key: string, w: number, h: number, draw: (c: Ctx) => void) {
  let s = outlineCache.get(key);
  if (s) return s;
  const f = atlas?.map[key];
  if (f) {
    // o atlas já contém a arte com contorno (mesma fonte)
    s = spr(key, f.w, f.h, () => {});
  } else {
    s = outlined(spr(key, w, h, draw));
  }
  outlineCache.set(key, s);
  return s;
}

// ---------- Assets externos: atlas PNG gerados a partir da fonte ----------
export interface AtlasFrame { p: number; x: number; y: number; w: number; h: number }
export type AtlasMap = Record<string, AtlasFrame>;
let atlas: { imgs: HTMLImageElement[]; map: AtlasMap } | null = null;
let atlasLoading: Promise<boolean> | null = null;
export const atlasReady = () => !!atlas;

/**
 * Instala o atlas de sprites gerado (public/assets/generated/*.png).
 * Se algum arquivo falhar, o jogo continua funcionando com a arte procedural.
 */
export function setAtlas(images: string[], map: AtlasMap): Promise<boolean> {
  if (atlasLoading) return atlasLoading;
  atlasLoading = Promise.all(
    images.map(
      (src) =>
        new Promise<HTMLImageElement>((res, rej) => {
          const im = new Image();
          im.onload = () => res(im);
          im.onerror = () => rej(new Error('atlas: falha ao carregar ' + src));
          im.src = src;
        })
    )
  ).then(
    (imgs) => {
      atlas = { imgs, map };
      cache.clear();
      return true;
    },
    (e) => {
      console.warn('[assets]', e?.message || e, '— usando arte procedural');
      return false;
    }
  );
  return atlasLoading;
}
export function spr(key: string, w: number, h: number, draw: (c: Ctx) => void) {
  let s = cache.get(key);
  if (s) return s;
  const f = atlas?.map[key];
  if (f && f.w === w && f.h === h && atlas) {
    const a = atlas;
    s = document.createElement('canvas');
    s.width = w; s.height = h;
    s.getContext('2d')!.drawImage(a.imgs[f.p], f.x, f.y, f.w, f.h, 0, 0, w, h);
  } else {
    s = document.createElement('canvas');
    s.width = w; s.height = h;
    draw(s.getContext('2d')!);
  }
  cache.set(key, s);
  return s;
}
export function blit(c: Ctx, s: HTMLCanvasElement, x: number, y: number, flip = false) {
  x = Math.round(x); y = Math.round(y);
  if (flip) {
    c.save(); c.translate(x + s.width, y); c.scale(-1, 1); c.drawImage(s, 0, 0); c.restore();
  } else c.drawImage(s, x, y);
}

export function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Fonte bitmap 3x5: cada glifo = 5 linhas, cada dígito = 3 bits (4 esq, 2 meio, 1 dir)
const G: Record<string, string> = {
  A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227',
  J: '11152', K: '55655', L: '44447', M: '57755', N: '65555', O: '25552', P: '65644', Q: '25563', R: '65655',
  S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222', Z: '71247',
  '0': '75557', '1': '26227', '2': '61247', '3': '61216', '4': '55711', '5': '74616', '6': '34757',
  '7': '71222', '8': '75757', '9': '75716', '.': '00002', ',': '00024', '!': '22202', '?': '61202',
  ':': '02020', '-': '00700', '+': '02720', '/': '11244', '%': '51245', '(': '24442', ')': '21112',
  '<': '12421', '>': '42124', "'": '22000', '*': '05250', '=': '07070', '#': '57575', '_': '00007',
  '[': '64446', ']': '31113', '"': '55000',
};
// acentos (marcas combinantes após NFD): lista de pixels [x,y]
const ACC: Record<string, number[]> = {
  '\u0301': [1, -2, 2, -3], '\u0300': [1, -2, 0, -3], '\u0302': [0, -2, 1, -3, 2, -2],
  '\u0303': [0, -2, 1, -3, 2, -2], '\u0327': [1, 5],
};

const norm = new Map<string, string>();
function prep(s: string) {
  let n = norm.get(s);
  if (n === undefined) {
    n = s.toUpperCase().normalize('NFD');
    if (norm.size > 600) norm.clear();
    norm.set(s, n);
  }
  return n;
}

export function textW(s: string, sc = 2) {
  const n = prep(s);
  let k = 0;
  for (let i = 0; i < n.length; i++) if (!ACC[n[i]]) k++;
  return Math.max(0, k * 4 * sc - sc);
}

/** align: 0 esquerda, 1 centro, 2 direita */
export function text(c: Ctx, s: string, x: number, y: number, col = '#fff', sc = 2, align = 0, shadow = '') {
  const n = prep(s);
  x = Math.round(x); y = Math.round(y);
  if (align) x -= align === 1 ? Math.round(textW(s, sc) / 2) : textW(s, sc);
  if (shadow) text(c, s, x + sc, y + sc, shadow, sc);
  c.fillStyle = col;
  let cx = x;
  for (let i = 0; i < n.length; i++) {
    const ch = n[i];
    const a = ACC[ch];
    if (a) {
      for (let j = 0; j < a.length; j += 2) c.fillRect(cx - 4 * sc + a[j] * sc, y + a[j + 1] * sc, sc, sc);
      continue;
    }
    const g = G[ch];
    if (g) {
      for (let r = 0; r < 5; r++) {
        const b = g.charCodeAt(r) - 48;
        if (b === 7) c.fillRect(cx, y + r * sc, 3 * sc, sc);
        else {
          if (b & 4) c.fillRect(cx, y + r * sc, sc, sc);
          if (b & 2) c.fillRect(cx + sc, y + r * sc, sc, sc);
          if (b & 1) c.fillRect(cx + 2 * sc, y + r * sc, sc, sc);
        }
      }
    }
    cx += 4 * sc;
  }
}

/** Painel estilo fliperama */
export function panel(c: Ctx, x: number, y: number, w: number, h: number, col = '#12121f', border = '#ffd23c') {
  px(c, '#000', x - 2, y - 2, w + 4, h + 4);
  px(c, border, x - 1, y - 1, w + 2, h + 2);
  px(c, col, x + 1, y + 1, w - 2, h - 2);
}
