import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { bindVisibility, isMuted, stopMusic, toggleMute, unlock } from "@/game/audio";
import { VH, VW } from "@/game/const";
import { bindKeys, requestPause, setInjected, setTouch, snapshot } from "@/game/input";
import { render } from "@/game/render";
import { loadSprites } from "@/game/sprites";
import { createGame, restart, startRun, step, type Game, type Phase } from "@/game/sim";

type Hud = { phase: Phase; score: number; best: number; seed: number };

export function Threatline() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const simRef = useRef<Game | null>(null);
  const [hud, setHud] = useState<Hud>({ phase: "title", score: 0, best: 0, seed: 0 });
  const [muted, setMuted] = useState(false);
  const phaseRef = useRef<Phase>("title");

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    if (!canvas || !frame) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const g = createGame();
    simRef.current = g;
    loadSprites();
    window.__tl = () => simRef.current;
    setHud({ phase: g.phase, score: g.score, best: g.best, seed: g.seed });

    window.__controlsTest = {
      getYaw: () => 0,
      getSpeed: () => Math.abs(simRef.current?.player.vx ?? 0),
      getX: () => simRef.current?.player.x ?? 0,
      getVx: () => simRef.current?.player.vx ?? 0,
      getFacing: () => simRef.current?.player.facing ?? 1,
      setKeys: (codes: string[]) => {
        setInjected(codes);
        const game = simRef.current;
        if (game && game.phase === "title" && codes.some((c) => c === "KeyA" || c === "KeyD" || c === "ArrowLeft" || c === "ArrowRight")) {
          unlock();
          startRun(game);
          phaseRef.current = "play";
          setHud({ phase: "play", score: game.score, best: game.best, seed: game.seed });
        }
      },
    };

    const fit = () => {
      const rect = frame.getBoundingClientRect();
      const scale = Math.min(rect.width / VW, rect.height / VH);
      canvas.style.width = `${Math.max(1, Math.floor(VW * scale))}px`;
      canvas.style.height = `${Math.max(1, Math.floor(VH * scale))}px`;
    };
    fit();
    const obs = new ResizeObserver(fit);
    obs.observe(frame);

    const unkeys = bindKeys();
    const unvis = bindVisibility();
    let last = performance.now();
    let acc = 0;
    let raf = 0;
    let dead = false;
    const STEP = 1 / 60;

    const frameLoop = (now: number) => {
      if (dead) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      acc += dt;
      let guard = 0;
      while (acc >= STEP && guard++ < 5) {
        step(g, snapshot(), STEP);
        acc -= STEP;
      }
      render(ctx, g);
      if (g.phase !== phaseRef.current) {
        phaseRef.current = g.phase;
        setHud({ phase: g.phase, score: g.score, best: g.best, seed: g.seed });
        setMuted(isMuted());
      }
      raf = requestAnimationFrame(frameLoop);
    };
    render(ctx, g);
    raf = requestAnimationFrame(frameLoop);

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      obs.disconnect();
      unkeys();
      unvis();
      stopMusic();
      delete window.__controlsTest;
      delete window.__tl;
    };
  }, []);

  const begin = () => {
    const g = simRef.current;
    if (!g) return;
    unlock();
    setMuted(isMuted());
    if (g.phase === "title") startRun(g);
    else restart(g);
    phaseRef.current = "play";
    setHud({ phase: "play", score: 0, best: g.best, seed: g.seed });
    shellRef.current?.focus();
  };

  const onPause = () => {
    const g = simRef.current;
    if (!g) return;
    if (g.phase === "play") g.phase = "pause";
    else if (g.phase === "pause") g.phase = "play";
    phaseRef.current = g.phase;
    setHud({ phase: g.phase, score: g.score, best: g.best, seed: g.seed });
    shellRef.current?.focus();
  };

  const onMute = () => {
    unlock();
    setMuted(toggleMute());
  };

  return (
    <div
      ref={shellRef}
      tabIndex={-1}
      className="flex h-dvh touch-none flex-col bg-bg text-fg outline-none select-none"
    >
      <div ref={frameRef} className="relative flex min-h-0 flex-1 items-start justify-center sm:items-center">
        <canvas
          ref={canvasRef}
          width={VW * 2}
          height={VH * 2}
          className="image-pixel rounded-2xl shadow-[0_24px_80px_rgba(0,0,0,0.45)] ring-1 ring-white/10"
          aria-label="THREATLINE playfield"
        />
        <button
          type="button"
          className="absolute top-5 right-5 z-20 flex size-11 items-center justify-center rounded-full border border-white/15 bg-black/40 text-fg shadow-lg backdrop-blur-md"
          aria-label={muted ? "Unmute" : "Mute"}
          aria-pressed={muted}
          onClick={onMute}
        >
          {muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
        </button>

        {hud.phase === "title" && (
          <div className="absolute inset-0 z-10 flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-3xl border border-white/10 bg-white/8 px-6 py-6 shadow-2xl shadow-black/40 backdrop-blur-xl">
              <p className="font-mono text-[11px] font-semibold tracking-[0.28em] text-cyan">ALIEN FRONT</p>
              <h1 className="mt-2 font-display text-4xl leading-none text-fg sm:text-5xl">THREATLINE</h1>
              <p className="mt-3 font-mono text-sm leading-relaxed text-muted">
                The route is rolled when you start. Lava gaps, a plank bridge, then the rail.
              </p>
              <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-xs text-muted">
                <li>A D move</li>
                <li>Arrows P2</li>
                <li>W up aim</li>
                <li>P2 up jump</li>
                <li>Space jump</li>
                <li>Enter P2 fire</li>
                <li>J fire / Q gun</li>
                <li>0 switch P2 gun</li>
              </ul>
              <div className="mt-4 flex gap-6 font-mono text-xs">
                <p className="text-moss">Best {String(hud.best).padStart(6, "0")}</p>
                <p className="text-muted">Route {String(hud.seed).padStart(6, "0")}</p>
              </div>
              <button
                type="button"
                className="tl-pulse mt-5 w-full rounded-2xl bg-gradient-to-r from-rose-500 to-orange-400 px-4 py-3 font-display text-lg text-white shadow-lg shadow-rose-500/30"
                onClick={begin}
              >
                Start Mission
              </button>
            </div>
          </div>
        )}

        {hud.phase === "pause" && (
          <Overlay
            kicker="HOLD"
            title="PAUSED"
            body="The line waits."
            score={hud.score}
            best={hud.best}
            primary="Resume"
            onPrimary={onPause}
          />
        )}
        {hud.phase === "over" && (
          <Overlay
            kicker="KIA"
            title="LINE BROKEN"
            body="The nest keeps the ground you gave up."
            score={hud.score}
            best={hud.best}
            primary="Try again"
            onPrimary={begin}
          />
        )}
        {hud.phase === "win" && (
          <Overlay
            kicker="CLEAR"
            title="SECTOR CLEAR"
            body="The maw is shut. The forest is still hungry."
            score={hud.score}
            best={hud.best}
            primary="Run it back"
            onPrimary={begin}
          />
        )}
      </div>

      <div className="flex items-end justify-between gap-3 border-t border-white/10 bg-black/35 px-3 pt-3 pb-4 backdrop-blur-md lg:hidden">
        <div className="grid grid-cols-3 gap-1">
          <span />
          <Pad code="KeyW" label="Aim up">
            <ChevronUp className="size-6" />
          </Pad>
          <span />
          <Pad code="KeyA" label="Move left">
            <ChevronLeft className="size-6" />
          </Pad>
          <Pad code="KeyS" label="Crouch">
            <ChevronDown className="size-6" />
          </Pad>
          <Pad code="KeyD" label="Move right">
            <ChevronRight className="size-6" />
          </Pad>
        </div>
        <div className="grid grid-cols-2 gap-1">
          <Pad code="KeyL" label="Bomb">
            BOMB
          </Pad>
          <button
            type="button"
            className="h-14 rounded-2xl border border-white/10 bg-white/5 font-mono text-xs text-muted backdrop-blur"
            onClick={() => requestPause()}
          >
            PAUSE
          </button>
          <Pad code="Space" label="Jump">
            JUMP
          </Pad>
          <Pad code="KeyJ" label="Fire" hot>
            FIRE
          </Pad>
        </div>
      </div>
    </div>
  );
}

function Overlay({
  kicker,
  title,
  body,
  score,
  best,
  primary,
  onPrimary,
}: {
  kicker: string;
  title: string;
  body: string;
  score: number;
  best: number;
  primary: string;
  onPrimary: () => void;
}) {
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#070814]/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-white/8 px-6 py-6 shadow-2xl backdrop-blur-xl">
        <p className="font-mono text-[11px] font-semibold tracking-[0.28em] text-crimson">{kicker}</p>
        <h2 className="mt-2 font-display text-3xl leading-none text-fg">{title}</h2>
        <p className="mt-3 font-mono text-sm text-muted">{body}</p>
        <p className="mt-4 font-mono text-sm text-fg">Score {String(score).padStart(6, "0")}</p>
        <p className="font-mono text-xs text-moss">Best {String(best).padStart(6, "0")}</p>
        <button
          type="button"
          className="mt-5 w-full rounded-2xl bg-gradient-to-r from-cyan-300 to-sky-400 px-4 py-3 font-display text-lg text-[#071018]"
          onClick={onPrimary}
        >
          {primary}
        </button>
      </div>
    </div>
  );
}

function Pad({
  code,
  label,
  hot,
  children,
}: {
  code: string;
  label: string;
  hot?: boolean;
  children: ReactNode;
}) {
  const press = (on: boolean, e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setTouch(code, on);
    if (on) e.currentTarget.setPointerCapture(e.pointerId);
  };
  return (
    <button
      type="button"
      aria-label={label}
      className={
        "flex h-14 min-w-14 items-center justify-center rounded-2xl border px-2 font-mono text-xs shadow-lg backdrop-blur " +
        (hot ? "border-cyan/40 bg-cyan/15 text-cyan" : "border-white/10 bg-white/8 text-fg")
      }
      onPointerDown={(e) => press(true, e)}
      onPointerUp={(e) => press(false, e)}
      onPointerCancel={(e) => press(false, e)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  );
}

declare global {
  interface Window {
    __controlsTest?: {
      getYaw: () => number;
      getSpeed: () => number;
      getX: () => number;
      getVx: () => number;
      getFacing: () => number;
      setKeys?: (codes: string[]) => void;
    };
  __tl?: () => Game | null;
  }
}
