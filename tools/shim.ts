// Shim de DOM para rodar o código de desenho do jogo em Node (geração de assets).
// Não importar de nenhum outro lugar.
import { createCanvas } from 'canvas';

const store: Record<string, string> = {};
Object.assign(globalThis, {
  document: {
    createElement: (tag: string) => {
      if (tag !== 'canvas') throw new Error('elemento não suportado: ' + tag);
      const c = createCanvas(1, 1) as unknown as HTMLCanvasElement & { getBoundingClientRect: () => object };
      c.getBoundingClientRect = () => ({ left: 0, top: 0, width: c.width || 640, height: c.height || 360 });
      (c as unknown as { addEventListener: () => void }).addEventListener = () => {};
      (c as unknown as { removeEventListener: () => void }).removeEventListener = () => {};
      return c;
    },
    addEventListener() {},
    removeEventListener() {},
    hidden: false,
    documentElement: {},
  },
  window: { addEventListener() {}, removeEventListener() {} },
  localStorage: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } },
  navigator: { getGamepads: () => [] },
  Image: undefined, // sem carregamento de imagens no gerador
  requestAnimationFrame: () => 0,
  cancelAnimationFrame: () => {},
});
