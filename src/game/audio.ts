let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let sfxBus: GainNode | null = null;
let musicBus: GainNode | null = null;
let muted = false;
let musicStarted = false;
let musicToken = 0;
let bossMode = false;

function ensure() {
  if (ctx) return;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  ctx = new AC({ latencyHint: "interactive" });
  master = ctx.createGain();
  sfxBus = ctx.createGain();
  musicBus = ctx.createGain();
  master.gain.value = 0.9;
  sfxBus.gain.value = 0.55;
  musicBus.gain.value = 0.16;
  sfxBus.connect(master);
  musicBus.connect(master);
  master.connect(ctx.destination);
}

export function unlock() {
  ensure();
  if (!ctx || !master) return;
  if (ctx.state === "suspended") void ctx.resume();
  master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.02);
  if (!musicStarted) {
    musicStarted = true;
    startMusic();
  }
}

export function toggleMute() {
  muted = !muted;
  if (ctx && master) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.02);
  return muted;
}

export function isMuted() {
  return muted;
}

export function setBossMusic(on: boolean) {
  bossMode = on;
}

export function stopMusic() {
  musicToken++;
  musicStarted = false;
}

function tone(freq: number, dur: number, gain: number, type: OscillatorType, bus: "sfx" | "music", slide = 0) {
  if (!ctx || !sfxBus || !musicBus || gain <= 0) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(bus === "music" ? musicBus : sfxBus);
  o.start(t);
  o.stop(t + dur + 0.02);
  o.onended = () => {
    o.disconnect();
    g.disconnect();
  };
}

function noise(dur: number, gain: number, freq = 900) {
  if (!ctx || !sfxBus) return;
  const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(filter);
  filter.connect(g);
  g.connect(sfxBus);
  src.start();
  src.onended = () => {
    src.disconnect();
    filter.disconnect();
    g.disconnect();
  };
}

function startMusic() {
  if (!ctx) return;
  const my = ++musicToken;
  const step = 60 / 104 / 2;
  const calm = [55, 0, 55, 65.41, 0, 55, 49, 0, 55, 0, 43.65, 49, 0, 55, 65.41, 0];
  const hot = [55, 55, 82.4, 0, 73.4, 55, 49, 73.4];
  let next = ctx.currentTime + 0.05;
  let i = 0;
  const sched = () => {
    if (my !== musicToken || !ctx) return;
    const notes = bossMode ? hot : calm;
    const spd = bossMode ? step * 0.72 : step;
    while (next < ctx.currentTime + 0.28) {
      const n = notes[i % notes.length];
      if (n) tone(n, spd * 0.85, bossMode ? 0.09 : 0.07, "triangle", "music");
      if (i % 2 === 1) tone(1800, 0.03, 0.015, "square", "music");
      i++;
      next += spd;
    }
    window.setTimeout(sched, 70);
  };
  sched();
}

const jitter = () => 0.94 + Math.random() * 0.12;

export function sfxJump() {
  tone(210, 0.09, 0.08, "square", "sfx", 140);
}

export function sfxShoot(kind: "rifle" | "spread" | "laser" | "flame") {
  if (kind === "rifle") {
    noise(0.045, 0.12, 1800);
    tone(320 * jitter(), 0.05, 0.05, "square", "sfx");
  } else if (kind === "spread") {
    tone(180 * jitter(), 0.09, 0.07, "sine", "sfx", -80);
  } else if (kind === "laser") {
    tone(880 * jitter(), 0.07, 0.05, "sawtooth", "sfx", 200);
  } else {
    noise(0.04, 0.04, 600);
  }
}

export function sfxHurt() {
  tone(110, 0.14, 0.1, "sawtooth", "sfx", -60);
}

export function sfxExplode() {
  noise(0.28, 0.22, 420);
  tone(70, 0.2, 0.1, "triangle", "sfx", -30);
}

export function sfxPickup() {
  tone(523, 0.07, 0.05, "square", "sfx");
  tone(659, 0.08, 0.05, "square", "sfx");
  tone(784, 0.1, 0.05, "square", "sfx");
}

export function sfxAlarm() {
  tone(146, 0.28, 0.08, "sawtooth", "sfx");
  tone(155, 0.32, 0.06, "square", "sfx");
}

export function bindVisibility() {
  const onVis = () => {
    if (document.visibilityState === "visible" && ctx?.state === "suspended") void ctx.resume();
  };
  document.addEventListener("visibilitychange", onVis);
  return () => document.removeEventListener("visibilitychange", onVis);
}
