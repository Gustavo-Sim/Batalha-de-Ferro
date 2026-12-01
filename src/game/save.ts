// Progresso e configurações persistidos em LocalStorage
const KEY = 'furia-de-ferro-v1';

export interface SaveData {
  unlocked: number; hi: number; best: number[]; char: number;
  music: number; sfx: number; mute: boolean; lowfx: boolean; diff: number; fps: boolean;
  /** regeneração automática: ligar, tempo de espera (s) e velocidade */
  regenOn: boolean; regenDelay: number; regenSpeed: number;
  deadzone: number;
  /** botões de toque: tamanho (0=pequeno 1=normal 2=grande) e mão dominante (1=direita 0=esquerda) */
  tsize: number; thand: number;
  /** tremor de câmera: 0=desligado 1=normal 2=forte */
  quake: number;
  /** filtro CRT retrô (scanlines + vinheta) */
  crt: boolean;
  /** modo TV: caixa de área segura contra overscan */
  tv: boolean;
  /** entrar em tela cheia no primeiro toque/botão */
  autofull: boolean;
  pad: { jump: number; fire: number; gren: number; swap: number; act: number; run: number; heal: number };
}

const defaults = (): SaveData => ({
  unlocked: 1, hi: 0, best: [0, 0, 0, 0, 0], char: 0,
  music: 6, sfx: 8, mute: false, lowfx: false, diff: 1, fps: false,
  regenOn: true, regenDelay: 3, regenSpeed: 1,
  deadzone: 1,
  tsize: 1, thand: 1, quake: 1, crt: true, tv: false, autofull: true,
  // Mapeamento estilo GameStick Lite (Xbox): A=pular B+RB+RT=atirar X=granada Y=trocar LB=ação RB co-esfera R1...
  pad: { jump: 0, fire: 1, gren: 2, swap: 3, act: 4, run: 5, heal: 6 },
});

export const Save = {
  d: defaults(),
  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const o = JSON.parse(raw);
        this.d = { ...defaults(), ...o, pad: { ...defaults().pad, ...(o.pad || {}) } };
      }
    } catch { /* armazenamento indisponível */ }
  },
  store() {
    try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch { /* ignora */ }
    try { window.dispatchEvent(new CustomEvent('ff-settings')); } catch { /* sem window (testes) */ }
  },
  reset() {
    const keep = this.d;
    this.d = { ...defaults(), ...{ music: keep.music, sfx: keep.sfx, mute: keep.mute, lowfx: keep.lowfx, diff: keep.diff, fps: keep.fps, regenOn: keep.regenOn, regenDelay: keep.regenDelay, regenSpeed: keep.regenSpeed, deadzone: keep.deadzone, tsize: keep.tsize, thand: keep.thand, quake: keep.quake, crt: keep.crt, tv: keep.tv, autofull: keep.autofull, pad: keep.pad }, unlocked: 1, hi: 0, best: [0, 0, 0, 0, 0] };
    this.store();
  },
};
