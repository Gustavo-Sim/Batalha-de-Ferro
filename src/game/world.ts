// Motor da fase: física AABB, jogador, armas, projéteis, veículos, itens, câmera, partículas e HUD
// Estrutura de um jogador; para um futuro cooperativo, o ponto de extensão é `Input.touch` por jogador + `Input.for(i)`.
import { Ctx, px, text, blit, disc, W, H, GY } from './gfx';
import { Input } from './input';
import { Snd } from './audio';
import { Save } from './save';
import { HEROES, heroSpr, foeSpr, gunLen, vehSpr, itemSpr, propSpr, boomSpr, white, chute, BOSS, HEAL_ITEMS, HealKey } from './art';
import { bgLayers, groundTiles, THEMES } from './bg';
import { Level, makeLevel, Rect, surface } from './levels';
import { spawnFoe, updFoe, drawFoe, makeBoss } from './foes';

export interface Box extends Rect { vx: number; vy: number; gr: boolean; onPlat?: boolean; wall?: boolean }
export interface Ent extends Box { k: string; hp: number; mhp: number; dir: number; t: number; cd: number; st: number; fl: number; mf: number; a: number; b: number; stun: number; cov: number; dead: boolean; score: number }
export interface Veh extends Box { t: string; hp: number; mhp: number; dir: number; cd: number; cd2: number; fl: number; an: number; rec: number }
interface Prop extends Rect { t: string; hp: number; item: string; fl: number }
interface Item extends Rect { t: string; vy: number; fix: boolean; chute: boolean; life: number }
interface Bul { x: number; y: number; vx: number; vy: number; t: string; dmg: number; own: number; life: number; grav: number; splash: number; pierce: boolean; warm: number; done: Ent[] | null }
interface Part { x: number; y: number; vx: number; vy: number; life: number; max: number; k: number; col: string; r: number; s?: HTMLCanvasElement; flip?: boolean }
export interface Player extends Box {
  ch: number; dir: number; hp: number; mhp: number; inv: number; dead: number; wp: number; ammoBy: number[]; gren: number;
  cd: number; gcd: number; mf: number; aim: number; crouch: boolean; runT: number; an: number; veh: Veh | null; drop: number; safeX: number;
  /** consumíveis de cura carregados */
  invH: { B: number; C: number; K: number };
  /** quadros desde o último dano recebido (controla a regeneração) */
  sinceHurt: number; regenAcc: number; healFx: number;
}

export const WP = [
  { n: 'PISTOLA', ammo: 0, cd: 10, dmg: 2, sp: 8, t: 'b', cnt: 1, spr: 0, life: 70, snd: 'pistol' },
  { n: 'METRALHADORA', ammo: 200, cd: 5, dmg: 2, sp: 9, t: 'b', cnt: 1, spr: 0.05, life: 70, snd: 'mg' },
  { n: 'ESPINGARDA', ammo: 30, cd: 30, dmg: 3, sp: 8, t: 'pe', cnt: 6, spr: 0.2, life: 15, snd: 'shotgun' },
  { n: 'LANÇA-CHAMAS', ammo: 200, cd: 3, dmg: 1.5, sp: 4.2, t: 'fl', cnt: 1, spr: 0.12, life: 26, snd: 'flame' },
  { n: 'LANÇA-FOGUETES', ammo: 25, cd: 32, dmg: 14, sp: 6, t: 'rk', cnt: 1, spr: 0, life: 90, snd: 'rocket' },
  { n: 'CANHÃO DE PLASMA', ammo: 60, cd: 11, dmg: 6, sp: 10, t: 'en', cnt: 1, spr: 0, life: 60, snd: 'energy' },
];
const WKEY = 'PHSFRE';
const VS: Record<string, { hp: number; sp: number; jp: number; name: string }> = {
  tank: { hp: 26, sp: 1.6, jp: 6.7, name: 'TANQUE JAGUAR' },
  car: { hp: 18, sp: 2.9, jp: 6.5, name: 'BLINDADO LINCE' },
  mech: { hp: 22, sp: 1.8, jp: 7.6, name: 'ROBÔ COLOSSO' },
};
const GRAV = 0.32;
/** velocidade de regeneração em HP por segundo, por índice de configuração */
const REGEN_RATE = [0.7, 1.3, 2.2];
/** multiplicador do tremor de câmera por índice de configuração */
const QUAKE = [0, 1, 1.9];
// Tabelas de loot configuráveis: [item, peso em %]. 'WEAP' = arma aleatória entre H,S,F,R,E.
const DROP_HUMAN: [string, number][] = [['B', 14], ['C', 7], ['K', 6], ['G', 4], ['$', 4]];
const DROP_VEHICLE: [string, number][] = [['B', 10], ['C', 9], ['K', 13], ['G', 6], ['WEAP', 5], ['$', 5]];
const DROP_HEAVY: [string, number][] = [['B', 12], ['C', 11], ['K', 19], ['G', 8], ['WEAP', 8], ['$', 7]];
const WEAPONS = ['H', 'S', 'F', 'R', 'E'];
const rollDrop = (table: [string, number][]) => {
  let r = Math.random() * 100;
  for (const [k, w] of table) { if (r < w) return k === 'WEAP' ? WEAPONS[(Math.random() * WEAPONS.length) | 0] : k; r -= w; }
  return '';
};
export const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export class World {
  lv: Level; stage: number;
  cam = 0; camMin = 0; shake = 0; t = 0; hitStop = 0;
  private quaked(v: number) { return Math.round(v * (QUAKE[Save.d.quake] ?? 1)); }
  p: Player; ents: Ent[] = []; bul: Bul[] = []; parts: Part[] = [];
  props: Prop[] = []; items: Item[] = []; vehs: Veh[] = []; col: Rect[] = [];
  si = 0; boss: Ent | null = null; bossOn = false; bossDone = false; warn = 0;
  score: number; lives: number; done = false; over = false; clearT = 0; intro = 170; idle = 0;
  diff = Save.d.diff; low = Save.d.lowfx; msg = ''; msgT = 0;
  private layers: HTMLCanvasElement[]; private tiles: ReturnType<typeof groundTiles>; private pat: CanvasPattern | null = null;

  constructor(stage: number, ch: number, score = 0, lives = -1) {
    this.stage = stage; this.lv = makeLevel(stage);
    this.layers = bgLayers(this.lv.theme); this.tiles = groundTiles(this.lv.theme);
    this.score = score;
    this.lives = lives >= 0 ? lives : [5, 3, 2][this.diff];
    const hero = HEROES[ch], mhp = [4, 3, 2][this.diff] + hero.hp;
    this.p = {
      x: 60, y: GY - 34, w: 14, h: 34, vx: 0, vy: 0, gr: false, ch, dir: 1, hp: mhp, mhp, inv: 90, dead: 0, wp: 0,
      ammoBy: [0, 0, 0, 0, 0, 0], gren: hero.gr, cd: 0, gcd: 0, mf: 0, aim: 0, crouch: false, runT: 0, an: 0, veh: null, drop: 0, safeX: 60,
      invH: { B: 2, C: 1, K: 1 }, sinceHurt: 9999, regenAcc: 0, healFx: 0,
    };
    for (const q of this.lv.props) this.props.push({ t: q.t, x: q.x, y: q.y, w: q.t === 'c' ? 22 : q.t === 'b' ? 16 : 34, h: q.t === 's' ? 18 : 22, hp: q.t === 's' ? 24 : 4, item: q.item, fl: 0 });
    for (const q of this.lv.items) this.items.push({ t: q.t, x: q.x, y: q.y, w: 16, h: 14, vy: 0, fix: true, chute: false, life: 99999 });
    for (const q of this.lv.vehs) {
      const s = vehSpr(q.t, 0, false), S = VS[q.t];
      this.vehs.push({ t: q.t, x: q.x, y: surface(this.lv, q.x + 20, false) - s.height, w: s.width, h: s.height, vx: 0, vy: 0, gr: false, hp: S.hp, mhp: S.hp, dir: 1, cd: 0, cd2: 0, fl: 0, an: 0, rec: 0 });
    }
    this.rebuild();
    Snd.music(this.lv.music);
  }
  rebuild() { this.col = (this.lv.solids as Rect[]).concat(this.props); }

  // ---------- física ----------
  move(e: Box, drop = false) {
    e.wall = false;
    e.x += e.vx;
    for (const s of this.col) if (hit(e, s)) { if (e.vx > 0) e.x = s.x - e.w; else if (e.vx < 0) e.x = s.x + s.w; e.wall = true; }
    const ob = e.y + e.h;
    e.y += e.vy; e.gr = false; e.onPlat = false;
    for (const s of this.col) if (hit(e, s)) { if (e.vy >= 0) { e.y = s.y - e.h; e.gr = true; } else e.y = s.y + s.h; e.vy = 0; }
    if (e.vy >= 0 && !drop) for (const q of this.lv.plats) if (e.x + e.w > q.x && e.x < q.x + q.w && ob <= q.y + 0.5 && e.y + e.h >= q.y) { e.y = q.y - e.h; e.vy = 0; e.gr = true; e.onPlat = true; }
  }
  /** existe chão em (x,y)? usado pela IA para não cair em buracos */
  floor(x: number, y: number) {
    for (const s of this.col) if (x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h) return true;
    for (const q of this.lv.plats) if (x >= q.x && x < q.x + q.w && Math.abs(q.y - y) < 8) return true;
    return false;
  }

  // ---------- efeitos ----------
  fx(x: number, y: number, n: number, col: string, sp = 2.5) {
    if (this.low) n = Math.ceil(n / 3);
    if (this.parts.length > (this.low ? 70 : 240)) return;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = Math.random() * sp + 0.5; this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 14 + Math.random() * 14, max: 28, k: 0, col, r: 2 }); }
  }
  /** flash de cano: estrela + fumaça curta na boca da arma/canhão */
  muzzleFx(x: number, y: number, dir: number) {
    if (this.low) return;
    this.parts.push({ x, y, vx: dir * 0.5, vy: -0.2, life: 5, max: 5, k: 2, col: '#ffd23c', r: 4 });
    this.parts.push({ x: x - dir * 2, y, vx: -dir * 0.4, vy: -0.6, life: 16, max: 16, k: 2, col: '#8a8a8a', r: 4 });
  }
  popup(x: number, y: number, s: string) { this.msg = s; this.msgT = 90; this.fx(x, y, 4, '#ffd23c'); }
  /** explosão com dano em área. own: 0 = do jogador (fere inimigos), 1 = inimiga (fere jogador) */
  boom(x: number, y: number, r: number, dmg: number, own: number, big = false) {
    this.parts.push({ x, y, vx: 0, vy: 0, life: big ? 30 : 20, max: big ? 30 : 20, k: 1, col: '', r });
    this.fx(x, y, big ? 14 : 7, '#ffb03c', 4); this.fx(x, y, 4, '#5a4a4a', 2);
    Snd.play(big ? 'bigboom' : 'boom');
    if (big && !this.low) this.hitStop = Math.max(this.hitStop, 5);
    if (!this.low && Save.d.quake > 0) this.shake = Math.max(this.shake, this.quaked(big ? 12 : 5));
    if (dmg <= 0) return;
    const R: Rect = { x: x - r, y: y - r, w: r * 2, h: r * 2 };
    if (own === 0) {
      for (const e of this.ents) if (!e.dead && hit(R, e)) this.hurtEnt(e, dmg);
      for (const q of this.props.slice()) if (hit(R, q)) this.hurtProp(q, dmg);
    } else if (hit(R, this.pbox())) this.hurt(2);
  }
  corpse(e: Ent, s: HTMLCanvasElement) {
    this.parts.push({ x: e.x + e.w / 2 - 24, y: e.y + e.h - 56, vx: -e.dir * (1 + Math.random()), vy: -3.5, life: 40, max: 40, k: 3, col: '', r: 0, s, flip: e.dir < 0 });
  }

  // ---------- dano ao jogador + cura ----------
  pbox(): Rect { return this.p.veh || this.p; }
  hurt(dmg: number) {
    const p = this.p;
    if (p.dead || this.done || this.clearT) return;
    if (p.veh) { p.veh.hp -= dmg; p.veh.fl = 5; Snd.play('clang'); this.fx(pbox_(p), p.y + 14, 3, '#ffc86a', 1.5); return; }
    if (p.inv > 0) return;
    p.hp -= 1; p.inv = 100; p.sinceHurt = 0; p.regenAcc = 0; Snd.play('hurt'); this.fx(p.x + 7, p.y + 14, 8, '#ff5a3c');
    if (!this.low && Save.d.quake > 0) this.shake = Math.max(this.shake, this.quaked(6));
    if (p.hp <= 0) this.kill();
  }
  kill() {
    const p = this.p;
    if (p.dead) return;
    p.hp = 0; p.dead = 90; p.vy = -5; p.veh = null; Snd.play('hurt');
  }
  /** total de itens de cura carregados */
  healCount() { return this.p.invH.B + this.p.invH.C + this.p.invH.K; }
  /** cura rápida: usa o item mais barato disponível (ou o especificado). Retorna true se curou. */
  useHeal(kind?: HealKey) {
    const p = this.p;
    if (p.dead || this.done) return false;
    if (p.hp >= p.mhp) { this.msg = 'VIDA JÁ ESTÁ CHEIA'; this.msgT = 70; Snd.play('back'); return false; }
    let key: HealKey | '' = '';
    if (kind) { if (p.invH[kind] > 0) key = kind; }
    else if (p.invH.B > 0) key = 'B'; else if (p.invH.C > 0) key = 'C'; else if (p.invH.K > 0) key = 'K';
    if (!key) { this.msg = 'SEM ITENS DE CURA'; this.msgT = 90; Snd.play('back'); return false; }
    const def = HEAL_ITEMS.find((h) => h.t === key)!;
    p.invH[key]--;
    const before = p.hp;
    p.hp = Math.min(p.mhp, p.hp + def.heal);
    p.healFx = 50; p.sinceHurt = Math.max(p.sinceHurt, Save.d.regenDelay * 60); // comer/beber também vale para a espera
    this.fx(p.x + 7, p.y + 12, 7, '#7af07a', 2);
    this.msg = '+' + (p.hp - before) + ' VIDA — ' + def.n; this.msgT = 80;
    Snd.play('heal');
    return true;
  }
  /** troca para a próxima arma carregada (ou a pistola) */
  swapWeapon() {
    const p = this.p;
    const avail = [0];
    for (let i = 1; i < WP.length; i++) if (p.ammoBy[i] > 0) avail.push(i);
    const cur = avail.indexOf(p.wp);
    const next = avail[(cur + 1) % avail.length];
    if (next === p.wp) { this.msg = 'NENHUMA OUTRA ARMA DISPONÍVEL'; this.msgT = 70; Snd.play('back'); return; }
    p.wp = next; p.mf = 0; p.cd = 15; // pequeno tempo de troca
    this.msg = WP[next].n; this.msgT = 70; Snd.play('swap');
  }
  hurtEnt(e: Ent, dmg: number) {
    if (e.dead || (e.k === 'B' && e.st >= 90)) return;
    // soldados atrás de cobertura sofrem metade do dano
    if (e.cov && e.w < 20 && Math.abs(e.x + e.w / 2 - e.cov) < 14) { dmg = Math.max(1, Math.ceil(dmg / 2)); this.fx(e.x + e.w / 2, e.y + 12, 2, '#c8b080', 1.5); }
    // reação ao impacto: chance de buscar cobertura atrás de um saco de areia
    if (e.w < 20 && e.hp > 0 && !e.cov && Math.random() < 0.35) {
      let best: Prop | null = null, bd = 280;
      for (const q of this.props) {
        if (q.t !== 's' || q.hp <= 0) continue;
        const d = Math.abs(q.x + q.w / 2 - (e.x + e.w / 2));
        if (d < bd) { bd = d; best = q; }
      }
      if (best) e.cov = best.x + best.w / 2;
    }
    e.hp -= dmg; e.fl = e.k === 'B' ? 2 : 3;
    if (e.hp > 0) {
      if (e.w < 20) e.stun = Math.max(e.stun, 10); // reação ao impacto: soldados se atordoam
      Snd.play(e.k === 's' || e.k === 'g' || e.k === 'r' || e.k === 'p' ? 'hit' : 'clang');
      return;
    }
    this.score += e.score;
    if (e.k === 'B') { e.st = 90; e.t = 0; e.hp = 0; Snd.play('roar'); for (let i = 0; i < 3; i++) this.drop(e.x + e.w / 2 - 24 + i * 16, e.y, 'K'); this.drop(e.x + e.w / 2 + 24, e.y + 10, WEAPONS[(Math.random() * WEAPONS.length) | 0]); return; }
    e.dead = true;
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2, human = e.w < 20;
    if (human) { Snd.play('edie'); this.fx(cx, cy, 6, '#ff5a3c'); this.corpse(e, foeSpr(Math.max(0, 'sgrp'.indexOf(e.k)), 2, 0, 0, 0)); }
    else this.boom(cx, cy, Math.max(20, e.w / 2), 0, 0, e.w > 50);
    // drops de cura mais frequentes, com variação por tipo de inimigo
    const table = human ? DROP_HUMAN : (e.k === 't' || e.k === 'h' || e.k === 'u') ? DROP_HEAVY : DROP_VEHICLE;
    const d = rollDrop(table);
    if (d) this.drop(cx - 8, e.y, d);
  }
  hurtProp(q: Prop, dmg: number) {
    q.hp -= dmg; q.fl = 3;
    if (q.hp > 0) return;
    const i = this.props.indexOf(q);
    if (i < 0) return;
    this.props.splice(i, 1); this.rebuild();
    const cx = q.x + q.w / 2, cy = q.y + q.h / 2;
    this.fx(cx, cy, 8, q.t === 'c' ? '#b07c48' : q.t === 's' ? '#c8b080' : '#ff7a3c');
    if (q.t === 'b') this.boom(cx, cy, 46, 30, 0);
    else Snd.play('hit');
    if (q.item) this.drop(cx - 8, q.y, q.item);
    this.score += 50;
  }
  drop(x: number, y: number, t: string, chute = false) {
    this.items.push({ t, x, y, w: 16, h: 14, vy: chute ? 0.7 : -3, fix: false, chute, life: 900 });
  }
  shoot(x: number, y: number, vx: number, vy: number, t: string, dmg: number, own: number, life = 130, grav = 0, splash = 0, pierce = false) {
    if (this.bul.length < 150) this.bul.push({ x, y, vx, vy, t, dmg, own, life, grav, splash, pierce, warm: own === 0 ? 2 : 0, done: pierce ? [] : null });
  }

  // ---------- jogador ----------
  private updPlayer() {
    const p = this.p, I = Input, hero = HEROES[p.ch];
    if (p.inv > 0) p.inv--;
    if (p.cd > 0) p.cd--;
    if (p.gcd > 0) p.gcd--;
    if (p.mf > 0) p.mf--;
    if (p.healFx > 0) p.healFx--;
    if (p.dead > 0) {
      p.vy += GRAV; p.y += p.vy; p.x -= p.dir * 0.6;
      if (--p.dead === 0) this.respawn();
      return;
    }
    // regeneração automática: só após `regenDelay` segundos sem tomar dano
    if (Save.d.regenOn && !this.done && p.hp < p.mhp && p.hp > 0) {
      if (p.sinceHurt < 9999) p.sinceHurt++;
      if (p.sinceHurt >= Save.d.regenDelay * 60) {
        p.regenAcc += (REGEN_RATE[Save.d.regenSpeed] ?? 1.3) / 60;
        if (p.regenAcc >= 1) {
          p.regenAcc -= 1; p.hp++;
          this.fx(p.x + 7, p.y + 10, 3, '#7af07a', 1.4);
          if (p.hp % 2 === 0) Snd.play('heal');
        }
      }
    } else if (p.hp >= p.mhp && p.regenAcc !== 0) p.regenAcc = 0;
    if (this.done) { p.vx = 0; p.vy += GRAV; this.move(p); return; }
    if (p.veh) { this.drive(p.veh); return; }
    const lr = (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0);
    const cr = p.gr && I.down('down');
    if (cr !== p.crouch) { const nh = cr ? 22 : 34; p.y += p.h - nh; p.h = nh; p.crouch = cr; }
    p.runT = lr ? p.runT + 1 : 0;
    const run = I.down('run') || p.runT > 26;
    p.vx = lr * (cr ? 0.8 : run ? 2.5 : 1.5) * hero.sp;
    if (lr) p.dir = lr;
    if (p.drop > 0) p.drop--;
    if (I.hit('jump') && p.gr) {
      if (cr && p.onPlat) { p.drop = 10; p.y += 2; }
      else { p.vy = -6.8 * hero.jp; Snd.play('jump'); }
    }
    if (!I.down('jump') && p.vy < -2.4) p.vy = -2.4;
    p.vy = Math.min(p.vy + GRAV, 7);
    this.move(p, p.drop > 0);
    p.x = Math.max(this.cam + 2, Math.min(this.cam + W - p.w - 2, p.x));
    if (p.gr && !p.onPlat && this.t % 20 === 0) p.safeX = p.x;
    if (p.y > H + 30) { this.kill(); p.dead = 50; return; }
    p.an += Math.abs(p.vx);
    p.aim = I.down('up') ? 1 : !p.gr && I.down('down') ? 2 : 0;
    if (I.down('fire') && p.cd <= 0) this.fire();
    if (I.hit('gren') && p.gren > 0 && p.gcd <= 0) {
      p.gren--; p.gcd = 22; Snd.play('throw');
      this.shoot(p.x + 7 + p.dir * 6, p.y + 6, p.dir * (3 + Math.abs(p.vx) * 0.5), p.aim === 1 ? -6 : -4.2, 'gr', 25, 0, 140, 0.22, 44);
    }
    if (I.hit('heal')) this.useHeal();
    if (I.hit('swap')) this.swapWeapon();
    if (I.hit('act')) for (const v of this.vehs) if (v.hp > 0 && hit({ x: p.x - 12, y: p.y - 8, w: p.w + 24, h: p.h + 16 }, v)) {
      p.veh = v; if (p.crouch) { p.crouch = false; p.h = 34; }
      Snd.play('mount'); this.msg = VS[v.t].name + ' — K: ESPECIAL'; this.msgT = 110; break;
    }
  }
  private fire() {
    const p = this.p, w = WP[p.wp], L = gunLen(p.wp), cx = p.x + 7, ft = p.y + p.h;
    let ox: number, oy: number, a: number;
    if (p.aim === 1) { ox = cx + p.dir; oy = ft - 34 - L - (p.crouch ? -9 : 0); a = -Math.PI / 2; }
    else if (p.aim === 2) { ox = cx + p.dir * 2; oy = ft - 10; a = Math.PI / 2; }
    else { ox = cx + p.dir * (6 + L); oy = ft - (p.crouch ? 16 : 25); a = p.dir > 0 ? 0 : Math.PI; }
    for (let i = 0; i < w.cnt; i++) {
      const q = a + (Math.random() - 0.5) * 2 * w.spr, sp = w.sp * (w.cnt > 1 ? 0.8 + Math.random() * 0.4 : 1);
      this.shoot(ox, oy, Math.cos(q) * sp + (w.t === 'fl' ? p.vx * 0.5 : 0), Math.sin(q) * sp, w.t, w.dmg, 0, w.life, 0, w.t === 'rk' ? 36 : 0, w.t === 'fl' || w.t === 'en');
    }
    p.cd = w.cd; p.mf = 4; Snd.play(w.snd);
    this.muzzleFx(ox, oy, p.aim === 1 ? p.dir : p.aim === 2 ? p.dir : p.dir);
    if (p.wp && --p.ammoBy[p.wp] <= 0) { p.ammoBy[p.wp] = 0; p.wp = 0; this.msg = 'MUNIÇÃO ESGOTADA'; this.msgT = 70; }
  }
  /** posição da boca do canhão do veículo, seguindo a inclinação quando mirado para cima */
  private muzzleOf(v: Veh, up: boolean) {
    const my = v.t === 'tank' ? 9 : v.t === 'car' ? -2 : 25;
    if (up) return { x: v.x + v.w / 2 + v.dir * 11, y: v.y - 4 };
    return { x: v.dir > 0 ? v.x + v.w + 1 : v.x - 1, y: v.y + my };
  }
  private drive(v: Veh) {
    const p = this.p, I = Input, S = VS[v.t];
    const lr = (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0);
    v.vx = lr * S.sp; if (lr) { v.dir = lr; v.an++; if (this.t % 9 === 0) Snd.play('engine'); }
    if (I.hit('jump') && v.gr) { v.vy = -S.jp; Snd.play('jump'); }
    const wasAir = !v.gr;
    v.vy = Math.min(v.vy + GRAV, 7);
    this.move(v);
    if (wasAir && v.gr && v.t === 'mech') Snd.play('stomp');
    v.x = Math.max(this.cam + 2, Math.min(this.cam + W - v.w - 2, v.x));
    if (v.cd > 0) v.cd--;
    if (v.cd2 > 0) v.cd2--;
    if (v.rec > 0) v.rec--;
    const up = I.down('up'), a = up ? (v.dir > 0 ? -1.05 : -2.09) : v.dir > 0 ? 0 : Math.PI;
    const m = this.muzzleOf(v, up);
    // tiro principal: saida alinhada com a boca do canhão + recuo + flash
    if (I.down('fire') && v.cd <= 0) {
      if (v.t === 'mech') { v.cd = 10; this.shoot(m.x, m.y, Math.cos(a) * 10, Math.sin(a) * 10, 'en', 4, 0, 60, 0, 0, true); Snd.play('energy'); v.rec = 3; }
      else { v.cd = 6; const q = a + (Math.random() - 0.5) * 0.08; this.shoot(m.x, m.y, Math.cos(q) * 9, Math.sin(q) * 9, 'b', 2, 0, 70); Snd.play('mg'); v.rec = 2; }
      this.muzzleFx(m.x, m.y, v.dir);
    }
    // tiro especial (granada): canhão do tanque dispara projétil real com dano em área
    if (I.hit('gren') && v.cd2 <= 0) {
      Snd.play('rocket');
      if (v.t === 'tank') { v.cd2 = 80; this.shoot(m.x, m.y, v.dir * 5.2, up ? -5.5 : -1.2, 'sh', 30, 0, 160, 0.12, 48); this.muzzleFx(m.x, m.y, v.dir); v.rec = 9; if (!this.low && Save.d.quake > 0) this.shake = Math.max(this.shake, this.quaked(3)); }
      else if (v.t === 'car') { v.cd2 = 60; this.shoot(m.x, m.y, Math.cos(a) * 6.2, Math.sin(a) * 6.2, 'rk', 12, 0, 90, 0, 38); this.muzzleFx(m.x, m.y, v.dir); v.rec = 7; }
      else { v.cd2 = 80; for (let i = -1; i <= 1; i++) this.shoot(m.x, m.y, Math.cos(a + i * 0.25) * 6.2, Math.sin(a + i * 0.25) * 6.2, 'rk', 8, 0, 90, 0, 36); this.muzzleFx(m.x, m.y, v.dir); v.rec = 8; }
    }
    this.crush(v, true);
    p.x = v.x + v.w / 2 - 7; p.y = v.y + v.h - p.h; p.dir = v.dir; p.vx = 0;
    const eject = () => { p.veh = null; p.y = v.y - p.h; p.vy = -5.5; p.inv = Math.max(p.inv, 60); };
    if (v.y > H + 30) { eject(); v.hp = 0; this.kill(); p.dead = 50; }
    else if (v.hp <= 0) { eject(); p.inv = 150; this.boom(v.x + v.w / 2, v.y + v.h / 2, 40, 0, 0, true); this.msg = 'VEÍCULO DESTRUÍDO'; this.msgT = 90; }
    else if (I.hit('act')) { eject(); Snd.play('mount'); }
  }
  /** veículos esmagam caixas e (se do jogador) soldados */
  crush(v: Box, mine: boolean) {
    const R = { x: v.x - 3, y: v.y, w: v.w + 6, h: v.h - 2 };
    for (const q of this.props.slice()) if (hit(R, q)) this.hurtProp(q, 99);
    if (mine) for (const e of this.ents) if (!e.dead && e.w < 20 && e.k !== 'B' && hit(v, e)) this.hurtEnt(e, 99);
  }
  private respawn() {
    const p = this.p, hero = HEROES[p.ch];
    if (--this.lives < 0) { this.over = true; this.lives = 0; return; }
    let x = Math.max(this.cam + 30, Math.min(this.cam + W - 60, p.safeX));
    for (const q of this.lv.pits) if (x + 14 > q.x && x < q.x + q.w) x = q.x - 30;
    Object.assign(p, { x, y: -20, h: 34, vx: 0, vy: 0, hp: p.mhp, inv: 200, wp: 0, ammoBy: [0, 0, 0, 0, 0, 0], gren: Math.max(p.gren, hero.gr), crouch: false, dead: 0, sinceHurt: 9999, regenAcc: 0 });
  }
  give(t: string, x: number, y: number) {
    const p = this.p, i = WKEY.indexOf(t), heal = HEAL_ITEMS.find((h) => h.t === t);
    if (i > 0) { p.ammoBy[i] = (p.wp === i ? p.ammoBy[i] : 0) + WP[i].ammo; p.wp = i; this.popup(x, y, WP[i].n + '!'); Snd.play('weapon'); }
    else if (t === 'G') { p.gren = Math.min(30, p.gren + 10); this.popup(x, y, '+10 GRANADAS'); Snd.play('pickup'); }
    else if (heal) { p.invH[heal.t as HealKey]++; this.popup(x, y, heal.n + '!'); Snd.play('pickup'); }
    else if (t === 'L') { this.lives++; this.popup(x, y, 'VIDA EXTRA!'); Snd.play('life'); }
    else { this.score += 1000; this.popup(x, y, 'MEDALHA +1000'); Snd.play('pickup'); }
    this.score += 100;
  }

  // ---------- atualização ----------
  update() {
    if (this.hitStop > 0) { this.hitStop--; return; }
    this.t++;
    if (this.intro > 0) this.intro--;
    if (this.msgT > 0) this.msgT--;
    if (this.warn > 0 && --this.warn % 30 === 29) Snd.play('alarm');
    const p = this.p, max = this.lv.len - W;
    this.updPlayer();
    const want = this.bossOn ? max : Math.max(this.camMin, Math.min(max, p.x + 7 - W * 0.4));
    const oc = this.cam;
    this.cam += (want - this.cam) * 0.12;
    if (Math.abs(want - this.cam) < 0.3) this.cam = want;
    this.camMin = Math.max(this.camMin, this.cam - 140);
    this.idle = Math.abs(this.cam - oc) < 0.05 ? this.idle + 1 : 0;
    if (!this.bossOn && !this.bossDone && this.cam >= max - 3) {
      for (const e of this.ents) this.hurtEnt(e, 999); // reforços restantes são varridos na chegada do chefe
      const bs = makeBoss(this, this.lv.boss);
      this.bossOn = true; this.warn = 150; this.boss = bs; this.ents.push(bs);
      Snd.music(6); Snd.play('roar');
    }
    const sp = this.lv.spawns;
    while (this.si < sp.length && sp[this.si].x <= this.cam + W + 30 && this.ents.length < 16) spawnFoe(this, sp[this.si++]);
    // suprimentos de cura caem do céu com paraquedas durante as lutas de chefe
    if (this.bossOn && this.t % 720 === 0) this.drop(max + 60 + Math.random() * 300, -16, 'KBC'[(Math.random() * 3) | 0], true);
    for (const e of this.ents) updFoe(this, e);
    if (this.ents.some((e) => e.dead)) this.ents = this.ents.filter((e) => !e.dead);
    for (const v of this.vehs) {
      if (v.fl > 0) v.fl--;
      if (v.rec > 0) v.rec--;
      if (v !== p.veh) { v.vx = 0; v.vy = Math.min(v.vy + GRAV, 7); this.move(v); }
    }
    if (this.vehs.some((v) => v.hp <= 0)) this.vehs = this.vehs.filter((v) => v.hp > 0);
    this.updBullets();
    const pb = this.pbox();
    for (const it of this.items) {
      if (!it.fix) {
        it.vy = Math.min(it.vy + (it.chute ? 0 : 0.25), it.chute ? 0.7 : 6);
        it.y += it.vy;
        const sy = surface(this.lv, it.x + 8, it.vy > 0 && it.y + 14 < 260);
        if (it.y + it.h >= sy && it.vy > 0 && !this.lv.pits.some((q) => it.x + 8 > q.x && it.x + 8 < q.x + q.w)) { it.y = sy - it.h; it.vy = 0; it.chute = false; }
        it.life--;
      }
      if (!p.dead && hit(it, pb)) { it.life = 0; this.give(it.t, it.x + 8, it.y); }
      if (it.y > H + 20) it.life = 0;
    }
    if (this.items.some((i) => i.life <= 0)) this.items = this.items.filter((i) => i.life > 0);
    for (const q of this.props) if (q.fl > 0) q.fl--;
    for (const q of this.parts) { q.x += q.vx; q.y += q.vy; if (q.k === 0 || q.k === 3) q.vy += 0.2; q.life--; }
    if ((this.parts.length && this.parts[0].life <= 0) || this.t % 8 === 0) this.parts = this.parts.filter((q) => q.life > 0);
    if (this.shake > 0) this.shake--;
    if (this.clearT > 0 && ++this.clearT > 200) this.done = true;
  }
  bossKilled() {
    this.bossOn = false; this.bossDone = true; this.boss = null; this.clearT = 1;
    this.score += 5000 + this.lives * 1000;
    for (const e of this.ents) if (e.k !== 'B') this.hurtEnt(e, 999);
    this.bul.length = 0;
    Snd.music(-1); Snd.play('clear');
  }

  private updBullets() {
    const pb = this.pbox(), L = this.cam - 50, R = this.cam + W + 50;
    for (const b of this.bul) {
      b.x += b.vx; b.y += b.vy; b.vy += b.grav; b.life--;
      if (b.warm > 0) b.warm--;
      if (b.x < L || b.x > R || b.y < -80 || b.y > H + 30) { b.life = -1; continue; }
      if ((b.t === 'rk' || b.t === 'erk') && !this.low && this.t % 3 === 0) this.parts.push({ x: b.x, y: b.y, vx: 0, vy: -0.2, life: 12, max: 12, k: 2, col: '#9a9aa6', r: 3 });
      let end = b.life <= 0;
      // colisão com sólidos/destrutíveis (projéteis recém-disparados ignoram por 2 quadros)
      if (b.t !== 'wv' && b.warm <= 0) for (const s of this.col) if (b.x >= s.x && b.x < s.x + s.w && b.y >= s.y && b.y < s.y + s.h) {
        end = true;
        if (b.own === 0 && (s as Prop).hp !== undefined) this.hurtProp(s as Prop, b.dmg);
        break;
      }
      if (b.grav && b.vy > 0 && !end) for (const q of this.lv.plats) if (b.x >= q.x && b.x < q.x + q.w && b.y >= q.y && b.y - b.vy < q.y) end = true;
      if (!end && b.own === 0) {
        for (const e of this.ents) {
          if (e.dead || b.x < e.x - 3 || b.x > e.x + e.w + 3 || b.y < e.y - 3 || b.y > e.y + e.h + 3) continue;
          if (b.done) { if (b.done.includes(e)) continue; b.done.push(e); }
          this.hurtEnt(e, b.dmg);
          if (b.t !== 'fl') this.fx(b.x, b.y, 2, '#fff7b0');
          if (!b.pierce) { end = true; break; }
        }
      } else if (!end && b.own === 1 && !this.p.dead && b.x > pb.x - 2 && b.x < pb.x + pb.w + 2 && b.y > pb.y - 1 && b.y < pb.y + pb.h + 1) {
        end = true;
        if (!b.splash) this.hurt(b.dmg);
      }
      if (end) {
        b.life = -1;
        if (b.splash) this.boom(b.x, b.y, b.splash, b.dmg, b.own);
        else if (b.t !== 'fl' && b.t !== 'wv') this.fx(b.x, b.y, 3, b.own ? '#ff8a5a' : b.t === 'en' ? '#3cc8e0' : '#ffe9a0', 1.5);
      }
    }
    this.bul = this.bul.filter((b) => b.life > 0);
  }

  // ---------- desenho ----------
  draw(c: Ctx) {
    const sh = this.shake > 0 ? ((Math.random() * this.shake) | 0) - (this.shake >> 1) : 0;
    const cam = Math.round(this.cam) + sh, T = THEMES[this.lv.theme], th = this.lv.theme, t = this.t;
    c.drawImage(this.layers[0], 0, 0);
    for (let i = 1; i < 3; i++) { const o = Math.round(cam * (i === 1 ? 0.2 : 0.5)) % W; c.drawImage(this.layers[i], -o, 0); if (o) c.drawImage(this.layers[i], W - o, 0); }
    c.save(); c.translate(0, sh >> 1);
    // buracos (água / lava / areia movediça)
    const hz = th === 0 ? ['#2a8ac0', '#7ad0f0'] : th === 3 ? ['#b08a48', '#e0c080'] : th === 4 ? ['#e8443c', '#ffd23c'] : ['#16162a', '#3a3a5a'];
    for (const q of this.lv.pits) if (q.x + q.w > cam && q.x < cam + W) {
      px(c, '#0a0a12', q.x - cam, GY, q.w, H - GY); px(c, hz[0], q.x - cam, GY + 30, q.w, 30);
      for (let x = 0; x < q.w; x += 8) px(c, hz[1], q.x - cam + x + ((t >> 3) & 3), GY + 30 + ((x >> 3) & 1), 4, 1);
    }
    // terreno
    if (!this.pat) this.pat = c.createPattern(this.tiles.fill, 'repeat');
    c.save(); c.translate(-cam, 0); c.fillStyle = this.pat || T.g;
    for (const s of this.lv.solids) if (s.x + s.w > cam && s.x < cam + W) c.fillRect(s.x, s.y, s.w, Math.min(s.h, H - s.y));
    c.restore();
    for (const s of this.lv.solids) if (s.x + s.w > cam && s.x < cam + W) {
      const x0 = Math.max(s.x, cam - 32 + ((s.x - cam) % 32)), x1 = Math.min(s.x + s.w, cam + W);
      for (let x = x0; x < x1; x += 32) { const w = Math.min(32, s.x + s.w - x); c.drawImage(this.tiles.top, 0, 0, w, 10, x - cam, s.y, w, 10); }
      if (s.y < GY) { px(c, 'rgba(0,0,0,.3)', s.x - cam, s.y + 6, 2, s.h - 6); px(c, 'rgba(0,0,0,.3)', s.x + s.w - 2 - cam, s.y + 6, 2, s.h - 6); }
    }
    for (const q of this.lv.plats) if (q.x + q.w > cam && q.x < cam + W) {
      for (let x = 0; x < q.w; x += 32) { const w = Math.min(32, q.w - x); c.drawImage(this.tiles.plat, 0, 0, w, 10, q.x + x - cam, q.y, w, 10); }
      px(c, 'rgba(0,0,0,.35)', q.x + 6 - cam, q.y + 10, 2, 8); px(c, 'rgba(0,0,0,.35)', q.x + q.w - 8 - cam, q.y + 10, 2, 8);
    }
    for (const q of this.props) if (q.x + q.w > cam && q.x < cam + W) { const s = propSpr(q.t, th); blit(c, q.fl ? white(s) : s, q.x - cam, q.y); }
    for (const it of this.items) {
      if (it.life < 150 && t & 4) continue;
      const y = it.y + (it.fix ? Math.sin(t * 0.08 + it.x) * 3 : 0);
      if (it.chute) chute(c, it.x + 8 - cam, y);
      blit(c, itemSpr(it.t), it.x - cam, y);
      if (it.fix && (t >> 3) % 6 === 0) px(c, '#fff', it.x + 12 - cam, y - 2, 2, 2);
    }
    const p = this.p;
    for (const v of this.vehs) {
      const s = vehSpr(v.t, (v.an >> 2) & 1, false);
      blit(c, v.fl ? white(s) : s, v.x - v.dir * v.rec - cam, v.y, v.dir < 0);
      if (v !== p.veh && !p.dead && Math.abs(v.x + v.w / 2 - p.x) < 60 && t & 16) {
        text(c, (Input.usedTouch || Input.padName ? 'AÇÃO' : 'L') + ': ENTRAR', v.x + v.w / 2 - cam, v.y - 18, '#ffd23c', 2, 1, '#000');
      }
      if (v === p.veh) { const hy = v.t === 'mech' ? 16 : v.t === 'car' ? 9 : 5; px(c, HEROES[p.ch].skin, v.x + v.w / 2 - 3 + v.dir * (v.t === 'mech' ? 6 : 0) - cam, v.y + hy, 6, 5); px(c, HEROES[p.ch].acc, v.x + v.w / 2 - 4 + v.dir * (v.t === 'mech' ? 6 : 0) - cam, v.y + hy - 1, 8, 2); }
    }
    for (const e of this.ents) if (e.x + e.w > cam - 40 && e.x < cam + W + 40) drawFoe(c, this, e, cam);
    if (!p.veh && !(p.inv > 0 && !p.dead && t & 2) && !this.over) {
      const pose = p.dead ? 2 : !p.gr ? 2 : p.crouch ? 3 : p.vx ? 1 : 0;
      let s = heroSpr(p.ch, pose, pose === 1 ? (p.an / 7) & 3 : 0, p.dead ? 0 : p.aim, p.wp, p.mf > 0 && !p.dead ? 1 : 0);
      if ((p.dead && t & 4) || (p.sinceHurt < 9 && p.hp > 0 && (t & 2))) s = white(s);
      blit(c, s, p.x + 7 - (p.dir > 0 ? 20 : 28) - cam, p.y + p.h - s.height, p.dir < 0);
      if (p.healFx > 0) { const a = p.healFx / 50; px(c, '#7af07a', Math.round(p.x + 6 - cam), Math.round(p.y + 12 - (1 - a) * 14), 3, 1); px(c, '#7af07a', Math.round(p.x + 7 - cam), Math.round(p.y + 11 - (1 - a) * 14), 1, 3); }
    }
    for (const b of this.bul) {
      const x = b.x - cam, y = b.y;
      switch (b.t) {
        case 'b': if (Math.abs(b.vy) > Math.abs(b.vx)) px(c, '#fff7b0', x - 1, y - 3, 2, 7); else px(c, '#fff7b0', x - 4, y - 1, 8, 2); break;
        case 'pe': px(c, '#ffe066', x - 1, y - 1, 3, 3); break;
        case 'fl': case 'efl': { const a = Math.max(0, Math.min(3, 3 - (b.life >> 3))); blit(c, boomSpr(3 + a * 2, 1 + a), x - 4 - a * 2, y - 4 - a * 2); break; }
        case 'rk': case 'erk': px(c, b.own ? '#e8443c' : '#e0e0e0', x - 5, y - 2, 10, 4); px(c, '#ffd23c', x - (b.vx > 0 ? 8 : -5), y - 1, 3, 2); break;
        case 'en': px(c, '#3cc8e0', x - 7, y - 2, 14, 5); px(c, '#fff', x - 5, y - 1, 10, 2); break;
        case 'een': disc(c, '#ff5ab0', x, y, 4); px(c, '#fff', x - 1, y - 1, 3, 3); break;
        case 'gr': disc(c, '#2a3a22', x, y, 3); px(c, '#ffd23c', x - 1, y - 4, 2, 2); break;
        case 'sh': disc(c, '#ffd23c', x, y, 5); px(c, '#fff', x - 1, y - 2, 2, 3); break;
        case 'wv': px(c, '#ffd23c', x - 5, y - 16 + ((t >> 1) & 3), 10, 18); px(c, '#fff', x - 2, y - 10, 4, 12); break;
        case 'eb': disc(c, '#ff5a3c', x, y, 3); px(c, '#fff', x - 1, y - 1, 2, 2); break;
        default: disc(c, '#26262e', x, y, 4); px(c, t & 4 ? '#ff3c3c' : '#ffd23c', x - 1, y - 1, 2, 2);
      }
    }
    for (const q of this.parts) {
      const x = q.x - cam, f = 1 - q.life / q.max;
      if (q.k === 0) px(c, q.col, x, q.y, q.life > 8 ? 2 : 1, q.life > 8 ? 2 : 1);
      else if (q.k === 1) { const r = Math.max(2, (((f < 0.4 ? 0.5 + f * 1.25 : 1 - (f - 0.4) * 1.15) * q.r) >> 2) << 2); blit(c, boomSpr(r, Math.min(4, (f * 5) | 0)), x - r - 1, q.y - r - 1); }
      else if (q.k === 2) disc(c, q.col, x, q.y, Math.max(1, (q.r * (1 - f)) | 0));
      else if (q.s && (q.life > 14 || t & 2)) blit(c, q.life > 34 ? white(q.s) : q.s, x, q.y, q.flip);
    }
    c.restore();
    this.hud(c);
  }

  private hud(c: Ctx) {
    const p = this.p, t = this.t, hero = HEROES[p.ch];
    px(c, 'rgba(0,0,0,.45)', 0, 0, W, 30);
    px(c, hero.vest, 6, 5, 20, 20); px(c, hero.skin, 10, 8, 12, 10); px(c, hero.hair, 10, 6, 12, 4); px(c, hero.acc, 9, 9, 14, 2); px(c, '#111', 17, 13, 2, 2);
    text(c, 'X' + this.lives, 30, 6, '#fff', 2, 0, '#000');
    for (let i = 0; i < p.mhp; i++) {
      const hx = 30 + i * 10, col = i < p.hp ? '#ff4a5a' : '#4a2a30';
      px(c, col, hx, 19, 3, 2); px(c, col, hx + 4, 19, 3, 2); px(c, col, hx, 21, 7, 2); px(c, col, hx + 1, 23, 5, 1); px(c, col, hx + 2, 24, 3, 1);
    }
    // indicador de regeneração: cruz verde piscando ao lado dos corações
    if (Save.d.regenOn && p.hp < p.mhp && p.sinceHurt >= Save.d.regenDelay * 60 && t & 16) { px(c, '#7af07a', 82, 20, 2, 7); px(c, '#7af07a', 79, 22, 8, 2); }
    if (p.veh) {
      const v = p.veh;
      text(c, VS[v.t].name, 90, 6, '#8fe0b0', 1, 0, '#000');
      px(c, '#000', 89, 14, 82, 8); px(c, v.hp < v.mhp * 0.3 && t & 8 ? '#fff' : '#3fd07a', 90, 15, Math.max(0, (80 * v.hp) / v.mhp), 6);
      text(c, v.cd2 > 0 ? 'ESPECIAL RECARREGANDO...' : 'GRANADA: TIRO ESPECIAL', 90, 24, v.cd2 > 0 ? '#888' : '#ffd23c', 1);
    } else {
      text(c, WP[p.wp].n, 90, 6, '#ffd23c', 1, 0, '#000');
      const am = p.ammoBy[p.wp];
      text(c, p.wp ? String(am) : 'INFINITA', 90, 14, p.wp && am < 15 && t & 8 ? '#ff4a5a' : '#fff', 2, 0, '#000');
      let hasOther = false;
      for (let i = 1; i < WP.length; i++) if (p.ammoBy[i] > 0) { hasOther = true; break; }
      if (hasOther && t & 32) text(c, 'E: TROCAR', 90, 25, '#9a9aa6', 1);
    }
    disc(c, '#3a5a2a', 192, 16, 5); px(c, '#ffd23c', 191, 9, 2, 3);
    text(c, 'X' + p.gren, 201, 11, '#fff', 2, 0, '#000');
    // inventário rápido de cura no HUD (bandagem, kit médico e ração)
    blit(c, itemSpr('B'), 240, 8); text(c, 'X' + p.invH.B, 256, 11, '#fff', 2, 0, '#000');
    blit(c, itemSpr('K'), 292, 8); text(c, 'X' + p.invH.K, 308, 11, '#fff', 2, 0, '#000');
    blit(c, itemSpr('C'), 344, 8); text(c, 'X' + p.invH.C, 360, 11, '#fff', 2, 0, '#000');
    text(c, 'PONTOS', 458, 4, '#ff8a5a', 1, 1);
    text(c, String(this.score).padStart(7, '0'), 458, 12, '#fff', 2, 1, '#000');
    text(c, 'RECORDE', W - 6, 4, '#ff8a5a', 1, 2);
    text(c, String(Math.max(Save.d.hi, this.score)).padStart(7, '0'), W - 6, 12, '#ffd23c', 2, 2, '#000');
    const b = this.boss;
    if (b && this.bossOn) {
      const bw = 320, x = (W - bw) / 2, r = Math.max(0, b.hp / b.mhp);
      text(c, BOSS[b.a].name, W / 2, 34, '#fff', 2, 1, '#000');
      px(c, '#000', x - 2, 48, bw + 4, 10); px(c, '#4a1a20', x, 50, bw, 6);
      px(c, r < 0.45 ? (t & 8 ? '#ff4a5a' : '#ffd23c') : '#ff4a5a', x, 50, bw * r, 6); px(c, 'rgba(255,255,255,.4)', x, 50, bw * r, 1);
    }
    if (this.warn > 0 && t & 8) { px(c, 'rgba(200,20,30,.35)', 0, 120, W, 44); text(c, '! PERIGO !  CHEFE SE APROXIMA', W / 2, 132, '#fff', 4, 1, '#7a0010'); }
    if (this.intro > 0) {
      const a = Math.min(1, this.intro / 20), y = 120 - (1 - a) * 40;
      px(c, 'rgba(0,0,0,.55)', 0, y - 12, W, 76);
      text(c, 'FASE ' + (this.stage + 1), W / 2, y, '#ffd23c', 3, 1, '#000');
      text(c, this.lv.name, W / 2, y + 22, '#fff', 4, 1, '#a02030');
      text(c, this.lv.sub, W / 2, y + 50, '#9fe0f0', 2, 1, '#000');
    } else if (this.msgT > 0) text(c, this.msg, W / 2, 76 - Math.min(10, 90 - this.msgT), '#ffd23c', 2, 1, '#000');
    if (this.idle > 240 && !this.bossOn && !this.clearT && !p.dead && t & 16) text(c, 'AVANCE >>', W - 16, 150, '#ffd23c', 3, 2, '#000');
    if (this.clearT > 30) { text(c, 'MISSÃO CUMPRIDA!', W / 2, 130, t & 8 ? '#fff' : '#ffd23c', 5, 1, '#a02030'); }
    if (Input.padToast > 0) text(c, Input.padToastMsg, W / 2, H - 14, '#8fe0b0', 1, 1, '#000');
  }
}
const pbox_ = (p: Player) => p.veh ? (p.veh.x + p.veh.w / 2) : p.x + 7;
