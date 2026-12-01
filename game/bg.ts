// Cenários em pixel art procedural com parallax (camadas ladrilháveis de 640px pré-renderizadas)
import { Ctx, px, spr, disc, rng, W, H } from './gfx';

interface Theme { sky: string[]; far: string; far2: string; mid: string; mid2: string; g: string; g2: string; top: string; top2: string }
export const THEMES: Theme[] = [
  { sky: ['#2a7a8c', '#3e9a9a', '#6ac0a8', '#a8dcb0', '#e8f0b8'], far: '#3f8a7a', far2: '#2f6a6a', mid: '#1f5a44', mid2: '#14403a', g: '#5a3e28', g2: '#3e2a1a', top: '#4aa83a', top2: '#7ad04a' },
  { sky: ['#3a2a5a', '#6a3a6a', '#b0506a', '#e8845a', '#ffc87a'], far: '#5a3458', far2: '#4a2e50', mid: '#3a3040', mid2: '#2a2230', g: '#6a6a74', g2: '#4a4a54', top: '#8a8a94', top2: '#ffd23c' },
  { sky: ['#141428', '#1e1e3c', '#2e2a50', '#4a3660', '#70486a'], far: '#22223e', far2: '#1a1a34', mid: '#322c4a', mid2: '#262040', g: '#3a3a44', g2: '#26262e', top: '#55555f', top2: '#8a8a94' },
  { sky: ['#e8a84a', '#f0c06a', '#f8d88a', '#fce8b0', '#fff4d0'], far: '#d09a5a', far2: '#b87a44', mid: '#8a5630', mid2: '#6e4224', g: '#d8b068', g2: '#b08a48', top: '#f0d088', top2: '#fff0b0' },
  { sky: ['#1a0a10', '#2e1018', '#481820', '#6a2028', '#8a2a2a'], far: '#2a1a22', far2: '#20121a', mid: '#3a2a34', mid2: '#2a1e28', g: '#4a4a56', g2: '#30303a', top: '#6a6a78', top2: '#ff5a3c' },
];

const TAU = Math.PI * 2;
function ridge(c: Ctx, col: string, base: number, amp: number, k1: number, k2: number, ph: number, blocky = 2) {
  for (let x = 0; x < W; x += blocky) {
    const y = base - amp * (0.5 + 0.5 * Math.sin((TAU * x * k1) / W + ph)) - amp * 0.35 * Math.sin((TAU * x * k2) / W + ph * 2);
    px(c, col, x, y, blocky, H - y);
  }
}
/** desenha com repetição horizontal para a camada ladrilhar */
function wrap(x: number, w: number, fn: (x: number) => void) {
  fn(x);
  if (x + w > W) fn(x - W);
}

function sky(c: Ctx, th: number) {
  const T = THEMES[th], r = rng(th * 77 + 5);
  const bands = [0, 70, 130, 180, 225, 320];
  for (let i = 0; i < 5; i++) {
    px(c, T.sky[i], 0, bands[i], W, bands[i + 1] - bands[i]);
    if (i) for (let x = 0; x < W; x += 4) if (r() < 0.5) px(c, T.sky[i], x, bands[i] - 2 - ((r() * 3) | 0) * 2, 4, 4); // dithering
  }
  if (th === 2 || th === 4) for (let i = 0; i < 70; i++) px(c, r() < 0.3 ? '#fff' : '#9a8ab0', r() * W, r() * 150, 1, 1);
  if (th === 2) { disc(c, '#e8e0c0', 500, 60, 22); disc(c, '#c8c0a0', 508, 54, 5); disc(c, '#c8c0a0', 492, 68, 3); }
  if (th === 0 || th === 3) { disc(c, '#fff8d0', 470, 70, 26); disc(c, '#ffffff', 470, 70, 20); }
  if (th === 1) { disc(c, '#ffe0a0', 320, 215, 34); disc(c, '#fff4d0', 320, 215, 26); }
  if (th === 4) { disc(c, '#c0303a', 150, 80, 30); disc(c, '#8a2a2a', 160, 72, 26); }
  const cl = th === 2 || th === 4 ? 'rgba(90,70,90,.5)' : 'rgba(255,255,255,.55)';
  for (let i = 0; i < 6; i++) {
    const x = r() * W, y = 20 + r() * 110, w = 40 + r() * 60;
    px(c, cl, x, y, w, 5); px(c, cl, x + 8, y - 4, w - 24, 4); px(c, cl, x + 14, y + 5, w - 20, 3);
  }
}

function far(c: Ctx, th: number) {
  const T = THEMES[th], r = rng(th * 31 + 9);
  if (th === 0) {
    ridge(c, T.far, 210, 70, 2, 5, 1); ridge(c, T.far2, 250, 50, 3, 7, 2.5);
    for (let i = 0; i < 26; i++) { const x = r() * W, y = 215 + r() * 40; wrap(x, 16, (X) => { disc(c, T.far2, X + 8, y, 9); px(c, '#245a5a', X + 7, y, 2, 40); }); }
  } else if (th === 1) {
    ridge(c, T.far, 240, 50, 2, 3, 0.5);
    for (let i = 0; i < 5; i++) {
      const x = i * 128 + r() * 50, h = 60 + r() * 50;
      wrap(x, 30, (X) => { px(c, T.far2, X + 12, 260 - h, 4, h); px(c, T.far2, X, 260 - h, 28, 3); disc(c, T.far2, X + 14, 258 - h, 7); px(c, '#ff5a3c', X + 13, 250 - h, 2, 2); });
    }
    ridge(c, T.far2, 275, 22, 4, 9, 1.2);
  } else if (th === 2) {
    for (let pass = 0; pass < 2; pass++) {
      let x = 0;
      while (x < W) {
        const w = 26 + ((r() * 5) | 0) * 8, h = 60 + r() * (pass ? 80 : 140), col = pass ? T.far : T.far2;
        px(c, col, x, 290 - h, w - 2, h + 70);
        for (let wy = 296 - h; wy < 290; wy += 9) for (let wx = x + 4; wx < x + w - 7; wx += 7) if (r() < 0.22) px(c, r() < 0.8 ? '#ffd23c' : '#ff8a3c', wx, wy, 3, 4);
        if (r() < 0.4) px(c, col, x + w / 2, 280 - h, 2, 12);
        x += w;
      }
    }
  } else if (th === 3) {
    ridge(c, T.far, 235, 30, 1, 3, 0.4, 4);
    for (let i = 0; i < 4; i++) { const x = i * 160 + r() * 60, w = 60 + r() * 50, h = 50 + r() * 40; wrap(x, w, (X) => { px(c, T.far2, X, 262 - h, w, h); px(c, T.far, X, 262 - h, w, 4); px(c, T.far2, X - 8, 262 - h / 2, w + 16, h / 2); px(c, '#a06a3a', X + 6, 270 - h, 4, h - 14); }); }
    ridge(c, '#e0b870', 285, 24, 2, 5, 2, 4);
  } else {
    for (let i = 0; i < 8; i++) {
      const x = i * 80 + r() * 20, h = 110 + r() * 110;
      px(c, T.far, x, 300 - h, 50, h + 60); px(c, T.far2, x + 40, 300 - h, 10, h + 60); px(c, '#3a2430', x, 300 - h, 50, 3);
      for (let y = 310 - h; y < 290; y += 22) px(c, r() < 0.5 ? '#ff3c3c' : '#5a1a1a', x + 8 + ((r() * 4) | 0) * 8, y, 3, 3);
    }
    for (let i = 0; i < 3; i++) { const x = 60 + i * 210; disc(c, T.far2, x, 150, 40); disc(c, T.far, x, 150, 30); disc(c, T.far2, x, 150, 10); }
  }
}

function mid(c: Ctx, th: number) {
  const T = THEMES[th], r = rng(th * 53 + 3);
  if (th === 0) {
    for (let i = 0; i < 9; i++) {
      const x = i * 71 + r() * 30, h = 120 + r() * 70;
      wrap(x, 60, (X) => {
        px(c, T.mid2, X + 26, 310 - h, 8, h); px(c, '#0e2a26', X + 31, 310 - h, 3, h);
        disc(c, T.mid2, X + 30, 300 - h, 30); disc(c, T.mid, X + 18, 292 - h, 18); disc(c, T.mid, X + 44, 298 - h, 16); disc(c, '#2a7a50', X + 26, 284 - h, 9);
        px(c, T.mid, X + 10, 310 - h, 2, 30 + r() * 30); px(c, T.mid, X + 50, 312 - h, 2, 20 + r() * 40);
      });
    }
    ridge(c, T.mid2, 300, 22, 8, 13, 0.7);
    for (let i = 0; i < 40; i++) { const x = r() * W; px(c, '#2a7a50', x, 284 + r() * 12, 2, 6); px(c, r() < 0.2 ? '#ff5ab0' : '#2a7a50', x + 1, 282 + r() * 10, 2, 2); }
  } else if (th === 1) {
    for (let i = 0; i < 3; i++) {
      const x = i * 213 + r() * 40;
      wrap(x, 120, (X) => {
        disc(c, T.mid, X + 60, 268, 46); px(c, T.mid, X + 14, 268, 92, 44); px(c, T.mid2, X + 30, 276, 60, 36); px(c, '#4a4050', X + 14, 266, 92, 3);
        for (let k = 0; k < 4; k++) px(c, '#ffd23c', X + 34 + k * 14, 280, 6, 3);
        px(c, T.mid2, X + 130, 200, 4, 112); px(c, T.mid, X + 120, 196, 24, 16); px(c, '#ffd23c', X + 124, 201, 6, 5); px(c, T.mid2, X + 116, 194, 32, 3);
      });
    }
    for (let x = 0; x < W; x += 16) { px(c, T.mid2, x, 286, 2, 26); px(c, T.mid2, x, 290, 16, 1); px(c, T.mid2, x, 298, 16, 1); }
  } else if (th === 2) {
    let x = 0;
    while (x < W) {
      const w = 60 + ((r() * 4) | 0) * 16, h = 90 + r() * 110, gap = r() < 0.4 ? 30 : 6;
      px(c, T.mid, x, 312 - h, w, h); px(c, T.mid2, x + w - 8, 312 - h, 8, h);
      for (let k = 0; k < w; k += 8) { const nh = (r() * 26) | 0; c.clearRect(x + k, 312 - h, 8, nh); if (r() < 0.3) px(c, '#5a4a40', x + k + 3, 312 - h + nh - 10, 2, 10); }
      for (let wy = 350 - h; wy < 300; wy += 16) for (let wx = x + 6; wx < x + w - 14; wx += 12) px(c, r() < 0.1 ? '#ff8a3c' : '#16122a', wx, wy, 6, 9);
      x += w + gap;
    }
    for (let i = 0; i < 4; i++) { const lx = 40 + i * 160; px(c, '#16122a', lx, 250, 3, 62); px(c, '#16122a', lx, 250, 14, 3); px(c, '#ffe9a0', lx + 10, 253, 5, 3); }
  } else if (th === 3) {
    for (let i = 0; i < 5; i++) {
      const x = i * 128 + r() * 50, h = 50 + r() * 60;
      wrap(x, 40, (X) => { for (let k = 0; k < 4; k++) { px(c, T.mid, X + k * 4, 312 - h + k * (h / 5), 40 - k * 8 + 8, h); } px(c, T.mid2, X + 26, 312 - h, 8, h); px(c, '#a86e3e', X + 2, 312 - h, 30, 3); });
    }
    for (let i = 0; i < 2; i++) {
      const x = 90 + i * 320;
      px(c, '#3a2e2a', x, 262, 4, 50); px(c, '#3a2e2a', x + 30, 262, 4, 50); px(c, '#3a2e2a', x - 12, 258, 60, 5); px(c, '#3a2e2a', x - 18, 258, 10, 18); px(c, '#3a2e2a', x + 4, 280, 26, 2);
    }
    px(c, '#5a4a44', 0, 300, W, 5); for (let x = 0; x < W; x += 40) px(c, '#3a2e2a', x, 298, 5, 14);
    for (let i = 0; i < 7; i++) { const x = r() * W; px(c, '#4a8a4a', x, 286, 4, 26); px(c, '#4a8a4a', x - 5, 292, 5, 3); px(c, '#4a8a4a', x - 5, 288, 3, 5); px(c, '#4a8a4a', x + 4, 296, 5, 3); px(c, '#4a8a4a', x + 7, 291, 3, 6); }
  } else {
    for (let i = 0; i < 4; i++) {
      const x = i * 160;
      px(c, T.mid, x + 20, 0, 26, 312); px(c, T.mid2, x + 40, 0, 6, 312); px(c, '#4a3a44', x + 20, 0, 3, 312);
      px(c, T.mid, x + 12, 0, 42, 14); px(c, T.mid, x + 12, 290, 42, 22);
      px(c, '#ff3c3c', x + 30, 60, 6, 6); px(c, '#7a1a1a', x + 30, 160, 6, 6);
      for (let y = 30; y < 280; y += 50) px(c, T.mid2, x + 20, y, 26, 3);
      px(c, '#55444e', x + 100, 0, 2, 70 + r() * 80);
    }
    px(c, T.mid2, 0, 96, W, 10); px(c, '#4a3a44', 0, 96, W, 2); px(c, T.mid2, 0, 230, W, 7); px(c, '#4a3a44', 0, 230, W, 2);
    for (let x = 10; x < W; x += 40) px(c, '#20161e', x, 98, 4, 6);
  }
}

export function bgLayers(th: number) {
  return [
    spr('bgS' + th, W, H, (c) => sky(c, th)),
    spr('bgF' + th, W, H, (c) => far(c, th)),
    spr('bgM' + th, W, H, (c) => mid(c, th)),
  ];
}

/** tile 32x32 do terreno (preenchimento) e faixa de topo 32x10 */
export function groundTiles(th: number) {
  const T = THEMES[th];
  const fill = spr('gt' + th, 32, 32, (c) => {
    const r = rng(th * 13 + 1);
    px(c, T.g, 0, 0, 32, 32);
    if (th === 1 || th === 4) { px(c, T.g2, 0, 0, 32, 1); px(c, T.g2, 0, 16, 32, 1); px(c, T.g2, 0, 0, 1, 16); px(c, T.g2, 16, 16, 1, 16); for (const [x, y] of [[3, 3], [28, 3], [12, 19], [20, 19]]) px(c, T.g2, x, y, 2, 2); }
    else if (th === 2) { for (let y = 0; y < 32; y += 8) { px(c, T.g2, 0, y, 32, 1); for (let x = y & 8 ? 0 : 8; x < 32; x += 16) px(c, T.g2, x, y, 1, 8); } }
    else for (let i = 0; i < 26; i++) px(c, r() < 0.6 ? T.g2 : T.top, r() * 30, r() * 30, 1 + ((r() * 3) | 0), 1 + ((r() * 2) | 0));
  });
  const top = spr('gp' + th, 32, 10, (c) => {
    const r = rng(th * 17 + 2);
    px(c, T.top, 0, 0, 32, 6); px(c, 'rgba(0,0,0,.25)', 0, 6, 32, 2);
    if (th === 0) for (let x = 0; x < 32; x += 2) { px(c, T.top2, x, 0, 1, 1 + ((r() * 3) | 0)); px(c, T.top, x + 1, 6, 1, (r() * 4) | 0); }
    else if (th === 1 || th === 4) { for (let x = 0; x < 32; x += 8) px(c, T.top2, x, 2, 4, 2); px(c, '#111', 0, 5, 32, 1); }
    else if (th === 2) { px(c, T.top2, 0, 0, 32, 1); px(c, '#26262e', 14, 3, 1, 3); }
    else for (let x = 0; x < 32; x += 3) px(c, T.top2, x, r() * 3, 2, 1);
  });
  const plat = spr('pl' + th, 32, 10, (c) => {
    if (th === 0 || th === 3) { px(c, '#3e2a1a', 0, 0, 32, 8); px(c, '#9a6a3a', 0, 0, 32, 5); px(c, '#c08a4e', 0, 0, 32, 1); px(c, '#3e2a1a', 15, 0, 1, 6); px(c, '#3e2a1a', 31, 0, 1, 6); px(c, '#5e3e20', 4, 8, 3, 2); px(c, '#5e3e20', 24, 8, 3, 2); }
    else if (th === 2) { px(c, '#26262e', 0, 0, 32, 9); px(c, '#6a6a76', 0, 0, 32, 5); px(c, '#9a9aa6', 0, 0, 32, 1); px(c, '#8a4a2a', 6, 6, 2, 3); px(c, '#8a4a2a', 22, 6, 2, 4); }
    else { px(c, '#1c1c24', 0, 0, 32, 8); px(c, '#7a7a88', 0, 0, 32, 3); px(c, '#b0b0bc', 0, 0, 32, 1); for (let x = 2; x < 32; x += 6) px(c, '#4a4a56', x, 4, 3, 3); px(c, th === 4 ? '#ff5a3c' : '#ffd23c', 0, 3, 32, 1); }
  });
  return { fill, top, plat };
}
