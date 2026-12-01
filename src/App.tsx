import { useEffect, useRef, useState } from "react";
import type { PointerEvent as RPointerEvent } from "react";
import { start, ui } from "./game/main";
import { Input, type Act } from "./game/input";
import { Snd } from "./game/audio";
import { Assets } from "./game/assets";
import { Save } from "./game/save";

type TouchSettings = { ts: number; hand: number };
const readTouch = (): TouchSettings => ({ ts: Save.d.tsize, hand: Save.d.thand });

/** Botão virtual: mantém a ação pressionada enquanto o dedo estiver sobre ele */
function TouchBtn({ act, label, className }: { act: Act; label: string; className: string }) {
  const set = (v: boolean) => (e: RPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (v) {
      Snd.unlock();
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignora */ }
    }
    Input.touch[act] = v;
  };
  return (
    <button
      type="button"
      aria-label={label}
      className={`tbtn ${className}`}
      onPointerDown={set(true)}
      onPointerUp={set(false)}
      onPointerCancel={set(false)}
      onLostPointerCapture={set(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label}
    </button>
  );
}

/** Direcional virtual de 8 direções */
function DPad() {
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - r.left - r.width / 2) / (r.width / 2);
    const dy = (e.clientY - r.top - r.height / 2) / (r.height / 2);
    const T = Input.touch;
    T.left = dx < -0.28; T.right = dx > 0.28; T.up = dy < -0.45; T.down = dy > 0.45;
  };
  const clear = () => { const T = Input.touch; T.left = T.right = T.up = T.down = false; };
  return (
    <div
      className="dpad"
      role="group"
      aria-label="Direcional"
      onPointerDown={(e) => { e.preventDefault(); Snd.unlock(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignora */ } move(e); }}
      onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e); }}
      onPointerUp={clear}
      onPointerCancel={clear}
      onLostPointerCapture={clear}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="dpad-arm dpad-h" />
      <span className="dpad-arm dpad-v" />
      <span className="dpad-dot" />
    </div>
  );
}

export default function App() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [touch, setTouch] = useState(false);
  const [screen, setScreen] = useState("title");
  const [ts, setTs] = useState(readTouch);
  const [tv, setTv] = useState(() => Save.d.tv);

  useEffect(() => {
    if (!ref.current) return;
    Assets.load(); // carrega o atlas em paralelo; sprites trocam sozinhos quando pronto
    const stop = start(ref.current);
    ui.onChange = setScreen;
    setScreen(ui.screen);
    const coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (coarse) setTouch(true);
    const onTouch = () => { setTouch(true); Input.usedTouch = true; };
    window.addEventListener("touchstart", onTouch, { passive: true });
    // teclado ou controle físico em uso: esconde os controles virtuais
    const onKey = () => { if (!Input.usedTouch) setTouch(false); };
    window.addEventListener("keydown", onKey);
    const onSettings = () => { setTs(readTouch()); setTv(Save.d.tv); };
    window.addEventListener("ff-settings", onSettings);
    const noMenu = (e: Event) => e.preventDefault();
    window.addEventListener("contextmenu", noMenu);
    // instalação offline (PWA); o jogo inteiro já é um único arquivo HTML
    if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register("./sw.js").catch(() => { /* ambiente sem suporte */ });
    }
    return () => {
      stop();
      ui.onChange = null;
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("ff-settings", onSettings);
      window.removeEventListener("contextmenu", noMenu);
    };
  }, []);

  const playing = screen === "play";
  return (
    <main className="stage">
      <div className={tv ? "screen-wrap tv-mode" : "screen-wrap"}>
        <canvas ref={ref} width={640} height={360} className="screen" aria-label="Fúria de Ferro - jogo de ação" />
        {Save.d.crt && <div className="crt-overlay" aria-hidden="true" />}
      </div>
      {touch && playing && (
        <div className={`touch-ui${ts.ts === 0 ? " ts-small" : ts.ts === 2 ? " ts-big" : ""}${ts.hand === 0 ? " lefty" : ""}`}>
          <DPad />
          <TouchBtn act="start" label="II" className="t-pause" />
          <TouchBtn act="fire" label="TIRO" className="t-fire" />
          <TouchBtn act="jump" label="PULO" className="t-jump" />
          <TouchBtn act="gren" label="GRAN" className="t-gren" />
          <TouchBtn act="act" label="AÇÃO" className="t-act" />
          <TouchBtn act="heal" label="CURA" className="t-heal" />
          <TouchBtn act="inventory" label="INV" className="t-inv" />
        </div>
      )}
      <div className="rotate-hint">
        <div className="rotate-icon" />
        <p>Gire o aparelho para a horizontal</p>
      </div>
    </main>
  );
}
