// Entrada unificada: teclado + Gamepad API (botões configuráveis) + toque
import { Save } from './save';

export type Act = 'left' | 'right' | 'up' | 'down' | 'jump' | 'fire' | 'gren' | 'act' | 'run' | 'start' | 'back' | 'heal' | 'swap' | 'inventory';
const ACTS: Act[] = ['left', 'right', 'up', 'down', 'jump', 'fire', 'gren', 'act', 'run', 'start', 'back', 'heal', 'swap', 'inventory'];

const KEYS: Record<string, Act> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down', Space: 'jump', KeyJ: 'fire', KeyK: 'gren', KeyL: 'act',
  KeyZ: 'fire', KeyX: 'jump', KeyC: 'gren', KeyV: 'act',
  ShiftLeft: 'run', ShiftRight: 'run', Enter: 'start', KeyP: 'start', Escape: 'back', Backspace: 'back',
  KeyQ: 'heal', KeyE: 'swap', KeyI: 'inventory',
};

export const DEADZONES = [0.25, 0.45, 0.62];

const kb: Partial<Record<Act, boolean>> = {};
const cur: Partial<Record<Act, boolean>> = {};
const prev: Partial<Record<Act, boolean>> = {};
let padPrev: boolean[] = [];
let padNew = -1;

export const Input = {
  touch: {} as Partial<Record<Act, boolean>>,
  padName: '',
  padToast: 0,
  padToastMsg: '',
  usedTouch: false,
  ready: false,
  init() {
    if (this.ready) return;
    this.ready = true;
    window.addEventListener('keydown', (e) => {
      const a = KEYS[e.code];
      if (a) { kb[a] = true; e.preventDefault(); }
    });
    window.addEventListener('keyup', (e) => {
      const a = KEYS[e.code];
      if (a) { kb[a] = false; e.preventDefault(); }
    });
    window.addEventListener('blur', () => { for (const a of ACTS) { kb[a] = false; this.touch[a] = false; } });
    window.addEventListener('gamepadconnected', (e) => {
      const g = (e as GamepadEvent).gamepad;
      this.padName = g.id.slice(0, 30);
      this.padToast = 300;
      this.padToastMsg = 'CONTROLE CONECTADO: ' + g.id.slice(0, 26);
    });
    window.addEventListener('gamepaddisconnected', () => {
      this.padName = '';
      this.padToast = 300;
      this.padToastMsg = 'CONTROLE DESCONECTADO — RECONECTE PELO USB OU BLUETOOTH DO APARELHO';
    });
  },
  update() {
    for (const a of ACTS) { prev[a] = cur[a]; cur[a] = !!kb[a] || !!this.touch[a]; }
    padNew = -1;
    let pads: (Gamepad | null)[] = [];
    try { pads = navigator.getGamepads ? Array.from(navigator.getGamepads()) : []; } catch { /* sem suporte */ }
    const gp = pads.find((p) => p && p.connected) || null;
    if (gp) {
      if (!this.padName) this.padName = gp.id.slice(0, 30);
      const b = (i: number) => !!gp.buttons[i] && gp.buttons[i].pressed;
      const dz = DEADZONES[Math.min(2, Math.max(0, Save.d.deadzone))];
      const ax = (i: number) => gp.axes[i] || 0;
      const m = Save.d.pad;
      // direcional: D-pad ou analógico esquerdo, com deadzone configurável
      if (b(14) || ax(0) < -dz || ax(6) < -dz) cur.left = true;
      if (b(15) || ax(0) > dz || ax(6) > dz) cur.right = true;
      if (b(12) || ax(1) < -0.55 || ax(7) < -dz) cur.up = true;
      if (b(13) || ax(1) > 0.55 || ax(7) > dz) cur.down = true;
      // botões configuráveis + atalhos fixos estilo GameStick Lite: RB(5)/RT(7) atiram, LB(4) age, LT(6) cura, Select(8) inventário
      if (b(m.jump)) cur.jump = true;
      if (b(m.fire) || b(5) || b(7)) cur.fire = true;
      if (b(m.gren)) cur.gren = true;
      if (b(m.act) || b(4)) cur.act = true;
      if (b(m.run)) cur.run = true;
      if (b(m.heal) || b(6)) cur.heal = true;
      if (b(m.swap)) cur.swap = true;
      if (b(8)) cur.inventory = true;
      if (b(9)) cur.start = true;
      if (b(8)) cur.back = true;
      const now = gp.buttons.map((x) => x.pressed);
      for (let i = 0; i < now.length; i++) if (now[i] && !padPrev[i] && padNew < 0) padNew = i;
      padPrev = now;
    } else padPrev = [];
    if (this.padToast > 0) this.padToast--;
  },
  down: (a: Act) => !!cur[a],
  hit: (a: Act) => !!cur[a] && !prev[a],
  /** índice do botão do controle recém-pressionado (para reconfigurar) */
  newPadButton: () => padNew,
  ok() { return this.hit('start') || this.hit('jump') || this.hit('fire'); },
  cancel() { return this.hit('back') || this.hit('gren'); },
};
