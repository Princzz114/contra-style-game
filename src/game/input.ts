export type Pad = {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  fire: boolean;
  bomb: boolean;
  jumpEdge: boolean;
  bombEdge: boolean;
  weaponEdge: boolean;
};

export type Input = {
  p1: Pad;
  p2: Pad;
  pauseEdge: boolean;
  startEdge: boolean;
  muteEdge: boolean;
};

const real = new Set<string>();
const touch = new Set<string>();
const injected = new Set<string>();

let prev = {
  p1Jump: false,
  p1Bomb: false,
  p1Gun: false,
  p2Jump: false,
  p2Bomb: false,
  p2Gun: false,
  pause: false,
  start: false,
  mute: false,
};
let pulsePause = false;

function has(code: string) {
  return real.has(code) || touch.has(code) || injected.has(code);
}

function pad(keys: {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  fire: boolean;
  bomb: boolean;
  gun: boolean;
  prevJump: boolean;
  prevBomb: boolean;
  prevGun: boolean;
}): Pad {
  return {
    left: keys.left,
    right: keys.right,
    up: keys.up,
    down: keys.down,
    jump: keys.jump,
    fire: keys.fire,
    bomb: keys.bomb,
    jumpEdge: keys.jump && !keys.prevJump,
    bombEdge: keys.bomb && !keys.prevBomb,
    weaponEdge: keys.gun && !keys.prevGun,
  };
}

export function snapshot(): Input {
  const p1Jump = has("Space") || has("KeyK");
  const p1Bomb = has("KeyL") || has("ShiftLeft") || has("KeyF");
  const p1Gun = has("KeyQ");
  const p2Jump = has("ArrowUp") || has("Numpad8");
  const p2Bomb = has("Numpad1");
  const p2Gun = has("Numpad0") || has("Digit0");
  const pause = has("Escape") || has("KeyP");
  const start = has("Enter") || has("NumpadEnter");
  const mute = has("KeyM");
  const input: Input = {
    p1: pad({
      left: has("KeyA"),
      right: has("KeyD"),
      up: has("KeyW"),
      down: has("KeyS"),
      jump: p1Jump,
      fire: has("KeyJ") || has("KeyZ") || has("ControlLeft"),
      bomb: p1Bomb,
      gun: p1Gun,
      prevJump: prev.p1Jump,
      prevBomb: prev.p1Bomb,
      prevGun: prev.p1Gun,
    }),
    p2: pad({
      left: has("ArrowLeft"),
      right: has("ArrowRight"),
      up: has("Numpad9"),
      down: has("ArrowDown"),
      jump: p2Jump,
      fire: has("Enter") || has("NumpadEnter") || has("Numpad2"),
      bomb: p2Bomb,
      gun: p2Gun,
      prevJump: prev.p2Jump,
      prevBomb: prev.p2Bomb,
      prevGun: prev.p2Gun,
    }),
    pauseEdge: (pause && !prev.pause) || pulsePause,
    startEdge: start && !prev.start,
    muteEdge: mute && !prev.mute,
  };
  pulsePause = false;
  prev = {
    p1Jump,
    p1Bomb,
    p1Gun,
    p2Jump,
    p2Bomb,
    p2Gun,
    pause,
    start,
    mute,
  };
  return input;
}

export function setTouch(code: string, on: boolean) {
  if (on) touch.add(code);
  else touch.delete(code);
}

export function setInjected(codes: string[]) {
  injected.clear();
  for (const c of codes) injected.add(c);
}

export function requestPause() {
  pulsePause = true;
}

export function bindKeys() {
  const block = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"]);
  const down = (e: KeyboardEvent) => {
    if (e.repeat) return;
    const el = e.target instanceof HTMLElement ? e.target.closest("button, a, input") : null;
    if (el && (e.code === "Enter" || e.code === "Space")) return;
    if (block.has(e.code)) e.preventDefault();
    real.add(e.code);
  };
  const up = (e: KeyboardEvent) => {
    real.delete(e.code);
  };
  const blur = () => real.clear();
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("blur", blur);
  return () => {
    window.removeEventListener("keydown", down);
    window.removeEventListener("keyup", up);
    window.removeEventListener("blur", blur);
    real.clear();
  };
}
