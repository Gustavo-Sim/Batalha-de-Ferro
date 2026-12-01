// Inimigos e chefes: criação, IA e desenho
import { Ctx, blit, W, H, GY } from './gfx';
import { Snd } from './audio';
import { foeSpr, vehSpr, white, chute, BOSS, bossDraw } from './art';
import { surface, Rect } from './levels';
import type { World, Ent } from './world';

// tipo: [largura, altura, energia, pontos]
const ST: Record<string, [number, number, number, number]> = {
  s: [14, 34, 2, 100],   // soldado comum
  g: [14, 34, 5, 200],   // soldado com metralhadora
  r: [14, 34, 4, 250],   // soldado com lança-foguetes
  p: [14, 34, 2, 150],   // paraquedista (ataca de cima)
  j: [56, 30, 30, 800],  // jipe armado
  t: [64, 40, 70, 1500], // tanque
  m: [36, 54, 45, 1200], // robô de combate
  h: [80, 36, 40, 1500], // helicóptero
  u: [28, 24, 16, 500],  // torre automática
};
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const over = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export function spawnFoe(w: World, s: { x: number; t: string; left: boolean; hi: boolean }) {
  const S = ST[s.t];
  let x = s.left ? w.cam - 30 : s.x, y: number;
  if (s.t === 'p') { x = Math.min(s.x, w.cam + W - 70); y = -44; }
  else if (s.t === 'h') { x = w.cam + W + 20; y = 44 + Math.random() * 30; }
  else y = surface(w.lv, x + S[0] / 2, s.hi) - S[1];
  w.ents.push({ k: s.t, x, y, w: S[0], h: S[1], vx: 0, vy: 0, gr: false, hp: S[2], mhp: S[2], dir: -1, t: (Math.random() * 60) | 0, cd: 50 + Math.random() * 60, st: 0, fl: 0, mf: 0, a: 0, b: 100 + Math.random() * 100, stun: 0, cov: 0, dead: false, score: S[3] });
}

export function makeBoss(w: World, type: number): Ent {
  const B = BOSS[type], hp = Math.round(B.hp * [0.8, 1, 1.2][w.diff]);
  return { k: 'B', x: w.lv.len + 40, y: type === 1 ? 50 : GY - B.h, w: B.w, h: B.h, vx: 0, vy: 0, gr: false, hp, mhp: hp, dir: -1, t: 0, cd: 0, st: -1, fl: 0, mf: 0, a: type, b: 0, stun: 0, cov: 0, dead: false, score: 10000 };
}

function aim(w: World, x: number, y: number, tx: number, ty: number, sp: number, t: string, spread = 0, splash = 0) {
  const a = Math.atan2(ty - y, tx - x) + spread;
  w.shoot(x, y, Math.cos(a) * sp, Math.sin(a) * sp, t, splash ? 2 : 1, 1, 220, 0, splash);
}
/** projétil em arco que cai em (tx,ty) após fr quadros */
function lob(w: World, x: number, y: number, tx: number, ty: number, fr: number, t: string, splash: number, g = 0.1) {
  w.shoot(x, y, (tx - x) / fr, (ty - y) / fr - (g * fr) / 2, t, 2, 1, fr + 90, g, splash);
}

export function updFoe(w: World, e: Ent) {
  if (e.dead) return;
  e.t++;
  if (e.fl > 0) e.fl--;
  if (e.mf > 0) e.mf--;
  // cobertura: saco de areia sumiu? abandona o plano (mesmo atordoado)
  if (e.cov && e.k !== 'B' && !w.props.some((q) => q.t === 's' && Math.abs(q.x + q.w / 2 - e.cov!) < 26)) e.cov = 0;
  if (e.k === 'B') { updBoss(w, e); return; }
  if (e.stun > 0) { // atordoado pelo impacto: continua caindo, mas não age
    e.stun--;
    e.vx = 0;
    e.vy = Math.min(e.vy + 0.32, 7);
    w.move(e);
    return;
  }
  if (e.x < w.cam - 220 || e.y > H + 60) { e.dead = true; return; }
  const pb = w.pbox(), tx = pb.x + pb.w / 2, ty = pb.y + pb.h / 2, cx = e.x + e.w / 2, cy = e.y + e.h / 2;
  const dx = tx - cx, ad = Math.abs(dx), on = cx > w.cam - 10 && cx < w.cam + W + 10, alive = !w.p.dead && !w.done;
  const df = [1.4, 1, 0.72][w.diff], fy = e.y + e.h + 4;
  e.cd--;
  if (alive && e.k !== 'p') e.dir = dx > 0 ? 1 : -1;
  const shotH = () => {
    w.shoot(cx + e.dir * 18, e.y + 9, e.dir * 2.6, clamp(((ty - e.y - 9) / Math.max(ad, 40)) * 2.6, -1.3, 1.3), 'eb', 1, 1);
    e.mf = 6; Snd.play('eshot');
  };
  const touch = () => { if (alive && over(e, pb)) w.hurt(1); };
  switch (e.k) {
    case 's': case 'g': case 'r': {
      const range = e.k === 'r' ? 230 : e.k === 'g' ? 190 : 160;
      e.vx = 0;
      if (e.st > 0) { if (e.t % 8 === 0) { shotH(); e.st--; } }
      else if (e.mf <= 0 && e.gr && alive) {
        if (e.cov) {
          const dcx = e.cov - cx;
          if (Math.abs(dcx) > 10 && w.floor(cx + Math.sign(dcx) * 10, fy)) e.vx = Math.sign(dcx) * 0.9; // corre até a cobertura
        } else if (ad > range) { if (w.floor(cx + e.dir * 12, fy)) e.vx = e.dir * (e.k === 'g' ? 0.7 : 1); }
        else if (ad < 50 && e.k !== 's' && w.floor(cx - e.dir * 12, fy)) e.vx = -e.dir * 0.8;
      }
      if (e.cd <= 0 && on && alive && ad < 340 && Math.abs(ty - cy) < 130) {
        if (e.k === 's') {
          if (ad > 70 && ad < 200 && Math.random() < 0.25) { lob(w, cx, e.y, tx, pb.y + pb.h - 4, 55, 'egr', 28); Snd.play('throw'); e.mf = 8; }
          else shotH();
          e.cd = (90 + Math.random() * 70) * df;
        } else if (e.k === 'g') { e.st = 3; e.cd = 150 * df; }
        else { aim(w, cx + e.dir * 16, e.y + 6, tx, ty, 2.1, 'erk', 0, 26); e.mf = 10; e.cd = 175 * df; Snd.play('rocket'); }
      }
      e.vy = Math.min(e.vy + 0.32, 7); w.move(e);
      break;
    }
    case 'p':
      e.vy = 0.8; e.vx = Math.sin(e.t * 0.05) * 0.7; e.dir = dx > 0 ? 1 : -1;
      if (e.cd <= 0 && alive && on && e.y > 10) { aim(w, cx, e.y + 34, tx, ty, 2.4, 'eb'); e.cd = 85 * df; e.mf = 6; Snd.play('eshot'); }
      w.move(e);
      if (e.gr) { e.k = 's'; e.cd = 40; }
      break;
    case 'j':
      e.vx = ad > 220 ? e.dir * 1.8 : ad < 90 ? -e.dir * 1.2 : 0;
      if (e.vx && !w.floor(cx + Math.sign(e.vx) * 36, fy)) e.vx = 0;
      if (e.st > 0) { if (e.t % 7 === 0) { w.shoot(cx + e.dir * 26, e.y, e.dir * 3, clamp((ty - e.y) / Math.max(ad, 40) * 3, -1, 1.4), 'eb', 1, 1); e.st--; Snd.play('eshot'); } }
      else if (e.cd <= 0 && on && alive) { e.st = 3; e.cd = 120 * df; }
      e.vy = Math.min(e.vy + 0.32, 7); w.move(e); w.crush(e, false); touch();
      break;
    case 't':
      e.vx = ad > 250 ? e.dir * 0.6 : 0;
      if (e.vx && !w.floor(cx + e.dir * 40, fy)) e.vx = 0;
      if (e.cd <= 0 && on && alive) { lob(w, cx + e.dir * 30, e.y + 10, tx, pb.y + pb.h - 4, 60, 'esh', 30); e.cd = 150 * df; e.mf = 8; Snd.play('rocket'); }
      e.vy = Math.min(e.vy + 0.32, 7); w.move(e); w.crush(e, false); touch();
      break;
    case 'm': {
      const air = !e.gr;
      if (e.gr) { e.vx = ad > 140 ? e.dir * 0.9 : 0; if (e.vx && !w.floor(cx + e.dir * 24, fy)) e.vx = 0; }
      if (e.gr && --e.b <= 0 && alive && on && ad < 260) { e.vy = -6.2; e.vx = e.dir * 1.7; e.b = 220 + Math.random() * 120; }
      if (e.cd <= 0 && on && alive) { for (let i = -1; i <= 1; i++) aim(w, cx + e.dir * 20, e.y + 24, tx, ty, 3, 'een', i * 0.22); e.cd = 130 * df; Snd.play('energy'); }
      e.vy = Math.min(e.vy + 0.32, 7); w.move(e); w.crush(e, false); touch();
      if (air && e.gr && on) Snd.play('stomp');
      break;
    }
    case 'h': {
      const gx = tx + Math.sin(e.t * 0.02) * 140 - e.w / 2, gy = 50 + Math.sin(e.t * 0.035) * 22;
      e.vx = (e.vx + clamp((gx - e.x) * 0.002, -0.06, 0.06)) * 0.97; e.x += e.vx; e.y += (gy - e.y) * 0.04;
      if (on && e.t % 8 === 0) Snd.play('heli');
      if (e.cd <= 0 && on && alive) {
        if (ad < 90) { w.shoot(cx, e.y + 34, e.vx * 0.5, 1, 'ebm', 2, 1, 220, 0.1, 30); e.cd = 60 * df; }
        else { aim(w, cx + e.dir * 30, e.y + 28, tx, ty, 2.8, 'eb'); e.cd = 75 * df; Snd.play('eshot'); }
      }
      break;
    }
    default: // torre
      if (e.cd <= 0 && on && alive && ad < 320) { aim(w, cx + e.dir * 12, e.y + 10, tx, ty, 2.8, 'eb'); e.cd = 100 * df; e.mf = 5; Snd.play('eshot'); }
      e.vy = Math.min(e.vy + 0.32, 7); w.move(e);
  }
}

function updBoss(w: World, e: Ent) {
  const L = w.lv.len - W, pb = w.pbox(), tx = pb.x + pb.w / 2, ty = pb.y + pb.h / 2, alive = !w.p.dead;
  const T = e.a, rage = e.hp < e.mhp * 0.45, q = rage ? 0.7 : 1, t = e.t;
  const home = L + W - e.w - (T === 4 ? 0 : 24);
  if (e.st >= 90) { // sequência de destruição
    if (t % 6 === 0) w.boom(e.x + Math.random() * e.w, e.y + Math.random() * e.h, 16 + Math.random() * 18, 0, 0);
    if (T === 1) e.y = Math.min(GY - e.h, e.y + 0.9); else e.y += 0.12;
    if (t > 190) {
      for (let i = 0; i < 4; i++) w.boom(e.x + (e.w * (i + 0.5)) / 4, e.y + e.h / 2 + (i & 1 ? 20 : -20), 50, 0, 0, true);
      e.dead = true; w.bossKilled();
    }
    return;
  }
  if (e.st === -1) { e.x -= 1.7; if (e.x <= home) { e.x = home; e.st = 0; e.t = 0; } return; }
  if (alive && over(e, pb)) w.hurt(1);
  const next = (n: number) => { e.st = (e.st + 1) % n; e.t = 0; e.b = 0; };
  const at = (...f: number[]) => f.some((v) => t === Math.round(v * q));
  const charge = (n: number) => {
    if (t === 1) Snd.play('charge');
    if (t < 45) e.x = home + (t & 2 ? 2 : -2);
    else if (e.b === 0) { e.x -= 4.6; if (e.x <= L + 190) { e.b = 1; w.shake = 8; Snd.play('stomp'); } }
    else { e.x += 2; if (e.x >= home) { e.x = home; next(n); } }
  };
  if (T === 0) {
    if (e.st === 0) {
      if (at(30, 70, 110)) { lob(w, e.x - 16, e.y + 20, tx, GY - 4, 55, 'esh', 34); if (rage) lob(w, e.x - 16, e.y + 20, tx - 80, GY - 4, 65, 'esh', 34); e.mf = 8; Snd.play('rocket'); }
      if (t > 150 * q) next(3);
    } else if (e.st === 1) {
      if (t > 25 * q && t < 115 * q && t % 6 === 0) { w.shoot(e.x - 4, GY - 27, -3.6, 0, 'eb', 1, 1); Snd.play('eshot'); }
      if (t > 140 * q) next(3);
    } else charge(3);
  } else if (T === 1) {
    if (w.t % 8 === 0) Snd.play('heli');
    const hov = () => { e.x += (home - 30 + Math.sin(w.t * 0.02) * 50 - e.x) * 0.05; e.y += (48 + Math.sin(w.t * 0.05) * 12 - e.y) * 0.05; };
    if (e.st === 0) {
      hov();
      if (t > 30 * q && t < 105 * q && t % 8 === 0) { aim(w, e.x + 4, e.y + 40, tx, ty, 3.2, 'eb', (Math.random() - 0.5) * 0.12); Snd.play('eshot'); }
      if (t > 135 * q) next(3);
    } else if (e.st === 1) {
      if (e.b === 0) {
        e.x -= 3.2; e.y += (36 - e.y) * 0.05;
        if (t % (rage ? 11 : 15) === 0) w.shoot(e.x + 70, e.y + 56, -0.5, 1, 'ebm', 2, 1, 220, 0.1, 30);
        if (e.x <= L + 10) e.b = 1;
      } else { e.x += 2.6; if (e.x >= home - 30) next(3); }
    } else {
      hov();
      if (at(30, 55, 80) || (rage && at(105, 125))) { aim(w, e.x + 50, e.y + 50, tx, ty, 2.6, 'erk', 0, 26); Snd.play('rocket'); }
      if (t > 145 * q) next(3);
    }
  } else if (T === 2) {
    e.vy += 0.3; e.y += e.vy;
    const land = e.y >= GY - e.h;
    if (land) {
      if (e.vy > 3) { w.shoot(e.x, GY - 2, -3.2, 0, 'wv', 1, 1, 220); w.shoot(e.x + e.w, GY - 2, 3.2, 0, 'wv', 1, 1, 220); w.shake = 12; Snd.play('stomp'); }
      e.y = GY - e.h; e.vy = 0;
    } else e.x = clamp(e.x + e.vx, L + 60, home);
    if (e.st === 0) {
      if (t < 80 * q && land) e.x = clamp(e.x + Math.sign(tx - e.x - 42) * 0.6, L + 200, home);
      if (at(80)) { e.vy = -7.6; e.vx = clamp((tx - e.x - 42) / 50, -3.5, 3.5); Snd.play('charge'); }
      if (t > 150 * q && land) next(3);
    } else if (e.st === 1) {
      const t0 = Math.round(30 * q);
      if (t === 1) { e.cd = Math.atan2(ty - e.y - 65, tx - e.x + 18); Snd.play('charge'); }
      if (t > t0 && t <= t0 + 50 && t % 5 === 0) { const a = e.cd + ((t - t0) / 50 - 0.5) * 0.6; w.shoot(e.x - 18, e.y + 65, Math.cos(a) * 4, Math.sin(a) * 4, 'een', 1, 1); Snd.play('energy'); }
      if (t > 120 * q) next(3);
    } else {
      if (at(30, 50, 70, 90)) { lob(w, e.x + 40, e.y, tx + (Math.random() - 0.5) * 140, GY - 4, 70, 'esh', 32); Snd.play('rocket'); }
      if (t > 135 * q) next(3);
    }
  } else if (T === 3) {
    if (e.st === 0) {
      if (t > 30 * q && t < 125 * q && t % 3 === 0) { w.shoot(e.x + 2, e.y + 54, -3.2 - Math.random(), (Math.random() - 0.5) * 0.9, 'efl', 1, 1, 52); if (t % 9 === 0) Snd.play('flame'); }
      if (t > 145 * q) next(4);
    } else if (e.st === 1) {
      if (t > 20 && t < 140 * q && t % Math.round(22 * q) === 0) { lob(w, e.x + 116, e.y - 22, L + 30 + Math.random() * 400, GY - 4, 80, 'esh', 32, 0.08); Snd.play('rocket'); }
      if (t > 155 * q) next(4);
    } else if (e.st === 2) charge(4);
    else {
      if (w.ents.length < 6 && (at(20, 50) || (rage && at(80)))) spawnFoe(w, { x: e.x - 20, t: rage ? 'g' : 's', left: false, hi: false });
      if (t > 110 * q) next(4);
    }
  } else {
    if (e.st === 0) {
      if (at(30, 70, 110)) { for (let i = -2; i <= 2; i++) aim(w, e.x - 22, e.y + 33, tx, ty, 2.7, 'eb', i * 0.2); Snd.play('eshot'); }
      if (t > 140 * q) next(4);
    } else if (e.st === 1) {
      if (at(30, 75, 120)) { w.shoot(e.x - 20, GY - 2, -3.3, 0, 'wv', 1, 1, 230); Snd.play('stomp'); }
      if (t > 150 * q) next(4);
    } else if (e.st === 2) {
      const iv = Math.round(14 * q);
      if (t === 1) e.cd = 2 + ((Math.random() * 6) | 0);
      if (t > 20 && t < 150 * q && t % iv === 0) { const n = (t / iv) | 0, bx = L + W - 150 - (n - 1) * 52; if (bx > L && n !== e.cd) w.shoot(bx, -10, 0, 1.5, 'ebm', 2, 1, 320, 0.05, 30); }
      if (t > 170 * q) next(4);
    } else {
      const t0 = Math.round(40 * q);
      if (t === 1) Snd.play('charge');
      if (t > t0 && t < t0 + 64 && t % 8 === 0) { aim(w, e.x - 22, e.y + 155, tx, ty, 4, 'een'); Snd.play('energy'); }
      if (rage && t === 20 && w.ents.length < 5) for (let i = 0; i < 2; i++) spawnFoe(w, { x: L + 100 + Math.random() * 250, t: 'p', left: false, hi: false });
      if (t > 140 * q) next(4);
    }
  }
}

export function drawFoe(c: Ctx, w: World, e: Ent, cam: number) {
  const x = e.x - cam;
  let s: HTMLCanvasElement, ox = 0, oy = 0;
  switch (e.k) {
    case 'B':
      bossDraw(c, e.a, x + (e.st >= 90 ? Math.sin(e.t * 2) * 3 : 0), e.y, w.t, e.fl > 0 || (e.st >= 90 && (e.t & 7) === 0), e.hp < e.mhp * 0.45);
      return;
    case 'j': s = vehSpr('car', e.vx ? (e.t >> 2) & 1 : 0, true); ox = -2; oy = -4; break;
    case 't': s = vehSpr('tank', e.vx ? (e.t >> 2) & 1 : 0, true); break;
    case 'm': s = vehSpr('mech', e.vx && e.gr ? (e.t >> 3) & 1 : 0, true); ox = -4; oy = -2; break;
    case 'h': s = vehSpr('heli', (e.t >> 1) & 1, true); ox = -2; oy = -2; break;
    case 'u': s = vehSpr('turret', 0, true); break;
    default: {
      const pose = !e.gr ? 2 : e.vx ? 1 : 0;
      s = foeSpr('sgrp'.indexOf(e.k), pose, pose === 1 ? (e.t >> 3) & 3 : 0, e.k === 'p' ? 2 : 0, e.mf > 0 ? 1 : 0);
      if (e.k === 'p') chute(c, x + 7, e.y - 2);
      ox = 7 - (e.dir > 0 ? 20 : 28); oy = e.h - s.height;
    }
  }
  blit(c, e.fl > 0 ? white(s) : s, x + ox, e.y + oy, e.dir < 0);
}
