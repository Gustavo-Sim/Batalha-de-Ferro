// Gera os atlas PNG a partir do código de desenho do jogo (fonte única de verdade).
// Uso:
//   npx esbuild tools/gen-assets.ts --bundle --platform=node --external:canvas --outfile=/tmp/fa-gen/gen.cjs
//   NODE_PATH=<diretório-com-canvas> node /tmp/fa-gen/gen.cjs
// O que faz:
//   1) Enumera todas as combinações de sprites (heróis, inimigos, explosões, veículos, itens, props)
//      — cada chave registrada no cache de sprites é candidato a entrar no atlas.
//   2) Roda uma partida god-mode das 5 fases para capturar valores dinâmicos restantes.
//   3) Empacota os frames em páginas PNG por categoria (shelf packing) em src/game/atlas-data.ts (embutido).
//   4) Escreve src/game/atlas-map.json (chave -> {p,x,y,w,h}) usado pelo AssetManager.
import './shim';
import { createCanvas } from 'canvas';
import { writeFileSync, mkdirSync } from 'fs';
import { dumpCache } from '../src/game/gfx';
import { heroSpr, foeSpr, vehSpr, itemSpr, propSpr, boomSpr } from '../src/game/art';
import { bgLayers, groundTiles } from '../src/game/bg';
import { Input } from '../src/game/input';
import { World } from '../src/game/world';

// ---------- 1) enumeração combinatória ----------
const AIMS = [0, 1, 2], WPS = [0, 1, 2, 3, 4, 5], POSES = [0, 1, 2, 3], FL = [0, 1];
for (let hi = 0; hi < 3; hi++)
  for (const pose of POSES) {
    const frames = pose === 1 ? [0, 1, 2, 3] : [0];
    for (const f of frames) for (const aim of AIMS) for (const wp of WPS) for (const fl of FL) heroSpr(hi, pose, f, aim, wp, fl);
  }
for (let type = 0; type < 4; type++)
  for (const pose of [0, 1, 2]) {
    const frames = pose === 1 ? [0, 1, 2, 3] : [0];
    for (const f of frames) for (const aim of AIMS) for (const fl of FL) foeSpr(type, pose, f, aim, fl);
  }
for (const r of [2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48, 50, 52])
  for (let k = 0; k <= 4; k++) boomSpr(r, k);
for (const kind of ['tank', 'car', 'mech', 'heli', 'turret']) for (const f of [0, 1]) for (const foe of [0, 1]) vehSpr(kind, f, !!foe);
for (const t of ['H', 'S', 'F', 'R', 'E', 'G', 'B', 'C', 'K', 'M', 'L', '$']) itemSpr(t);
for (let th = 0; th < 5; th++) { propSpr('c', th); propSpr('s', th); bgLayers(th); groundTiles(th); }
propSpr('b', 0);

// ---------- 2) partida god-mode para capturar sprites dinâmicos ----------
const ctx = createCanvas(640, 360).getContext('2d') as unknown as CanvasRenderingContext2D;
const T = Input.touch;
for (let stage = 0; stage < 5; stage++) {
  const w = new World(stage, stage % 3);
  let lastX = 0, stuck = 0;
  for (let f = 0; f < 60 * 240 && !w.done && !w.over; f++) {
    const p = w.p, b = w.boss;
    p.hp = p.mhp; p.sinceHurt = 9999; if (p.veh) p.veh.hp = p.veh.mhp;
    for (const k in T) T[k] = false;
    T.fire = true;
    if (w.bossOn && b) {
      const bx = b.x + b.w / 2, L = w.lv.len - 640;
      if (b.y + b.h < p.y - 10) { T.up = true; if (bx < p.x - 6) T.left = true; else if (bx > p.x + 20) T.right = true; }
      else { if (p.x > L + 180) T.left = true; else T.right = true; }
      if (f % 50 === 0) T.jump = true;
      if (f % 55 === 0) T.gren = true;
    } else if (!w.clearT) {
      T.right = true;
      if (Math.abs(p.x - lastX) < 0.3) stuck++; else stuck = 0;
      lastX = p.x;
      if (stuck > 20) T.jump = f % 30 < 20;
      for (const q of w.lv.pits) if (p.x + 14 > q.x - 16 && p.x < q.x + q.w) T.jump = true;
      if (f % 80 === 0) T.gren = true;
    }
    Input.update(); w.update();
    if (f % 5 === 0) w.draw(ctx as never);
  }
  console.log(`stage ${stage + 1}: sprites no cache = ${dumpCache().size}`);
}
// renderiza os menus (heróis em poses de título/seleção)
for (const [pose, f, aim, wp] of [[1, 0, 0, 1], [1, 2, 0, 5], [0, 0, 0, 1], [2, 0, 1, 0], [3, 0, 0, 1]] as const)
  for (let hi = 0; hi < 3; hi++) heroSpr(hi, pose, f, aim, wp, 0);

// ---------- 3) empacotamento em páginas por categoria ----------
const pageOf = (key: string) => {
  if (key.startsWith('h') || key.startsWith('f')) return 'characters';
  if (key.startsWith('v2')) return 'vehicles';
  if (key.startsWith('i2')) return 'items';
  if (key.startsWith('x')) return 'effects';
  return 'environment'; // bg*, gt*, gp*, pl*, pc2*, pb2*, ps2*
};

interface Frame { key: string; src: HTMLCanvasElement; w: number; h: number }
const pages = new Map<string, Frame[]>();
for (const [key, src] of dumpCache()) {
  const p = pageOf(key);
  if (!pages.has(p)) pages.set(p, []);
  pages.get(p)!.push({ key, src, w: src.width, h: src.height });
}
const PAGE_ORDER = ['characters', 'environment', 'vehicles', 'items', 'effects'];
const map: Record<string, { p: number; x: number; y: number; w: number; h: number }> = {};
const PAGE_W = 2048;
const stats: string[] = [];
let pageIdx = 0;
const embedded: string[] = [];
for (const name of PAGE_ORDER) {
  const frames = pages.get(name) ?? [];
  frames.sort((a, b) => b.h - a.h || b.w - a.w);
  // tenta alturas crescentes até caber tudo
  let placed = false, outH = 0, canvas: ReturnType<typeof createCanvas> | null = null;
  for (const pageH of [1024, 2048, 4096]) {
    canvas = createCanvas(PAGE_W, pageH);
    let x = 0, y = 0, rowH = 0, ok = true;
    for (const f of frames) {
      if (x + f.w > PAGE_W) { x = 0; y += rowH + 1; rowH = 0; }
      if (y + f.h > pageH) { ok = false; break; }
      x += f.w + 1; rowH = Math.max(rowH, f.h);
    }
    if (ok) {
      // cabe: redesenha registrando posições no mapa
      let x2 = 0, y2 = 0, rowH2 = 0;
      const cc = canvas.getContext('2d');
      for (const f of frames) {
        if (x2 + f.w > PAGE_W) { x2 = 0; y2 += rowH2 + 1; rowH2 = 0; }
        cc.drawImage(f.src as never, Math.round(x2), Math.round(y2));
        map[f.key] = { p: pageIdx, x: Math.round(x2), y: Math.round(y2), w: f.w, h: f.h };
        x2 += f.w + 1; rowH2 = Math.max(rowH2, f.h);
      }
      placed = true; outH = pageH; break;
    }
  }
  if (!placed || !canvas) { console.error('PÁGINA CHEIA:', name); process.exit(1); }
  const png = canvas.toBuffer('image/png');
  embedded.push('data:image/png;base64,' + png.toString('base64'));
  stats.push(`atlas embutido[${pageIdx}] ${name}: ${frames.length} frames, ${outH}px, ${(png.length / 1024).toFixed(0)} KB`);
  pageIdx++;
}

// ---------- 4) mapa para o AssetManager ----------
writeFileSync('src/game/atlas-map.json', JSON.stringify(map));
// atlas embutido como data-URIs: o jogo fica 100% autocontido em um único HTML
const payload = `// Gerado automaticamente por tools/gen-assets.ts — não editar à mão
export const ATLAS_IMAGES = ${JSON.stringify(embedded)};
`;
writeFileSync('src/game/atlas-data.ts', payload);
for (const s of stats) console.log(s);
console.log(`total de frames: ${Object.keys(map).length} | manifest: src/game/atlas-map.json`);
