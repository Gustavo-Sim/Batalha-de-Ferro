// Áudio 100% sintetizado (WebAudio): efeitos + música original em sequenciador de 16 avos
import { Save } from './save';

let ac: AudioContext | null = null;
let mg: GainNode, sg: GainNode, nb: AudioBuffer;
let track = -1, step = 0, nextT = 0;
const last: Record<string, number> = {};

// notas: 0-9,a-o = semitons acima da tônica; '.' = pausa
const LEAD = [
  'c.cfh.f.e.c.a.c.8.8cf.c.e.a.e...', // marcha heroica
  'c..c.fhf.c..a.c.f..f.hjh.f..e.c.',
  '7.a.c.a.7.a.c.f.e.c.a.c.a.8.7...',
  'c.f.h.j.h.f.c.a.8.c.f.h.e.c.a.7.',
  'cdc.9.cdc.9.fgf.c.fgf.c.hih.e.c.', // chefe: tenso
  'c...h...f...e.c.a...e...c.a.c...', // menu
];
const BASS = [
  '0.0.0.0.0.0.7.7.8.8.8.8.a.a.7.7.',
  '0.0c0.0c3.3f3.3f5.5h5.5h7.7j7.7j',
  '0.0.3.3.5.5.3.3.8.8.7.7.5.5.7.7.',
  '0001000100010001888988897778a.a.',
  '0...0...8...8...5...5...7...7...',
];
const DRUM = [
  'k.h.s.h.k.k.s.h.k.h.s.h.k.k.s.s.',
  'k.h.s.hkk.h.s.h.k.h.s.hkk.s.s.ss',
  'k.khs.h.k.khs.h.k.khs.h.kkkks.s.',
  'k...h...s...h...k...h...s...h.h.',
];
// faixa: [bpm, tônica(Hz), lead, bass, drum]
const TRACKS = [
  [100, 110, 5, 4, 3],   // 0 menu
  [138, 110, 0, 0, 0],   // 1 selva
  [144, 98, 1, 1, 0],    // 2 base
  [132, 123.5, 2, 2, 1], // 3 cidade
  [140, 103.8, 3, 0, 1], // 4 deserto
  [150, 92.5, 1, 3, 2],  // 5 fortaleza
  [164, 87.3, 4, 3, 2],  // 6 chefe
];

function noteVal(ch: string) {
  if (ch === '.') return -1;
  const n = ch.charCodeAt(0);
  return n >= 97 ? n - 87 : n - 48;
}

function tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, out: GainNode, t0 = 0) {
  if (!ac) return;
  const t = t0 || ac.currentTime;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(20, f0), t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(out);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur: number, vol: number, freq: number, out: GainNode, t0 = 0, f1 = 0) {
  if (!ac) return;
  const t = t0 || ac.currentTime;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = nb;
  f.type = 'lowpass';
  f.frequency.setValueAtTime(freq, t);
  if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(out);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}

export const Snd = {
  /** deve ser chamado em um gesto do usuário (tecla/toque/botão) */
  unlock() {
    try {
      if (!ac) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        ac = new AC();
        mg = ac.createGain(); sg = ac.createGain();
        mg.connect(ac.destination); sg.connect(ac.destination);
        nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = nb.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        this.applyVol();
        nextT = ac.currentTime + 0.05;
      }
      if (ac.state === 'suspended') ac.resume();
    } catch { /* sem áudio */ }
  },
  applyVol() {
    if (!ac) return;
    const s = Save.d;
    mg.gain.value = s.mute ? 0 : (s.music / 10) * 0.5;
    sg.gain.value = s.mute ? 0 : (s.sfx / 10) * 0.8;
  },
  music(n: number) {
    if (n === track) return;
    track = n; step = 0;
    if (ac) nextT = ac.currentTime + 0.08;
  },
  /** agenda as próximas notas; chamar a cada quadro */
  tick() {
    if (!ac || track < 0 || ac.state !== 'running') return;
    const T = TRACKS[track];
    const sl = 60 / T[0] / 4;
    if (nextT < ac.currentTime - 0.3) nextT = ac.currentTime + 0.05;
    while (nextT < ac.currentTime + 0.14) {
      const i = step % 32, root = T[1];
      const l = noteVal(LEAD[T[2]][i]), b = noteVal(BASS[T[3]][i]), d = DRUM[T[4]][i];
      if (l >= 0) {
        const f = root * 2 * Math.pow(2, l / 12);
        tone('square', f, f, sl * 1.7, 0.09, mg, nextT);
        if ((step >> 5) & 1) tone('square', f * 1.5, f * 1.5, sl * 1.2, 0.035, mg, nextT);
      }
      if (b >= 0) { const f = (root / 2) * Math.pow(2, b / 12); tone('triangle', f, f, sl * 1.5, 0.3, mg, nextT); }
      if (d === 'k') tone('sine', 150, 40, 0.12, 0.5, mg, nextT);
      else if (d === 's') noise(0.1, 0.22, 5000, mg, nextT);
      else if (d === 'h') noise(0.03, 0.08, 9000, mg, nextT);
      nextT += sl; step++;
    }
  },
  play(n: string) {
    if (!ac || Save.d.mute) return;
    const now = ac.currentTime;
    if (last[n] && now - last[n] < 0.045) return; // evita empilhar o mesmo som
    last[n] = now;
    const o = sg;
    switch (n) {
      case 'pistol': tone('square', 720, 180, 0.09, 0.22, o); noise(0.05, 0.2, 4000, o); break;
      case 'mg': tone('sawtooth', 520, 140, 0.06, 0.18, o); noise(0.04, 0.2, 5000, o); break;
      case 'shotgun': noise(0.22, 0.6, 2600, o, 0, 300); tone('square', 200, 50, 0.16, 0.3, o); break;
      case 'flame': noise(0.12, 0.16, 1400, o, 0, 500); break;
      case 'rocket': noise(0.3, 0.35, 900, o, 0, 3200); tone('sawtooth', 160, 480, 0.25, 0.14, o); break;
      case 'energy': tone('sawtooth', 1500, 260, 0.16, 0.2, o); tone('square', 760, 1300, 0.08, 0.1, o); break;
      case 'throw': tone('sine', 300, 620, 0.12, 0.16, o); break;
      case 'eshot': tone('square', 380, 150, 0.08, 0.1, o); break;
      case 'boom': noise(0.45, 0.8, 1300, o, 0, 90); tone('sine', 120, 28, 0.4, 0.7, o); break;
      case 'bigboom': noise(0.9, 1, 1800, o, 0, 60); tone('sine', 90, 20, 0.8, 0.9, o); tone('square', 60, 25, 0.5, 0.25, o); break;
      case 'hit': tone('square', 240, 110, 0.05, 0.14, o); break;
      case 'clang': tone('square', 900, 500, 0.04, 0.1, o); tone('triangle', 1700, 1200, 0.05, 0.1, o); break;
      case 'edie': tone('sawtooth', 520, 130, 0.2, 0.16, o); tone('square', 330, 90, 0.22, 0.08, o, now + 0.03); break;
      case 'hurt': tone('square', 330, 70, 0.3, 0.3, o); noise(0.15, 0.3, 1200, o); break;
      case 'jump': tone('square', 260, 540, 0.1, 0.1, o); break;
      case 'pickup': tone('square', 660, 660, 0.06, 0.16, o); tone('square', 990, 990, 0.1, 0.16, o, now + 0.06); break;
      case 'heal': tone('triangle', 520, 780, 0.12, 0.22, o); tone('triangle', 880, 1175, 0.18, 0.22, o, now + 0.09); break;
      case 'swap': tone('square', 300, 300, 0.05, 0.12, o); tone('square', 450, 450, 0.06, 0.12, o, now + 0.05); break;
      case 'weapon': [523, 659, 784, 1047].forEach((f, i) => tone('square', f, f, 0.08, 0.16, o, now + i * 0.06)); break;
      case 'life': [784, 988, 1175, 1568].forEach((f, i) => tone('triangle', f, f, 0.14, 0.3, o, now + i * 0.09)); break;
      case 'engine': tone('sawtooth', 55, 75, 0.14, 0.12, o); break;
      case 'mount': tone('square', 140, 300, 0.16, 0.2, o); noise(0.1, 0.2, 800, o); break;
      case 'stomp': tone('sine', 95, 30, 0.22, 0.6, o); noise(0.1, 0.3, 500, o); break;
      case 'heli': noise(0.06, 0.12, 600, o); break;
      case 'roar': tone('sawtooth', 110, 45, 0.9, 0.4, o); tone('square', 73, 38, 1, 0.3, o); noise(0.8, 0.3, 500, o); break;
      case 'alarm': tone('square', 620, 620, 0.16, 0.18, o); tone('square', 470, 470, 0.16, 0.18, o, now + 0.18); break;
      case 'charge': tone('sawtooth', 200, 1400, 0.5, 0.12, o); break;
      case 'move': tone('square', 520, 520, 0.04, 0.12, o); break;
      case 'select': tone('square', 660, 660, 0.06, 0.16, o); tone('square', 1320, 1320, 0.12, 0.16, o, now + 0.06); break;
      case 'back': tone('square', 420, 240, 0.1, 0.14, o); break;
      case 'clear': [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone('square', f, f, 0.16, 0.2, o, now + i * 0.12)); break;
      case 'over': [392, 330, 262, 196, 131].forEach((f, i) => tone('triangle', f, f, 0.3, 0.35, o, now + i * 0.22)); break;
    }
  },
};
