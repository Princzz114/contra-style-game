import { sfxAlarm, sfxExplode, sfxHurt, sfxJump, sfxPickup, sfxShoot, setBossMusic, toggleMute } from "@/game/audio";
import { GROUND, JUMP, RUN, VH, VW } from "@/game/const";
import type { Input, Pad } from "@/game/input";
import { AMMO, CHECKS, PICKUPS, PLATS, SCORE, SPAWNS, levelMeta, loadLevel, type PickupKind, type Spawn } from "@/game/level";
import { PAL } from "@/game/palette";

export type Phase = "title" | "play" | "pause" | "over" | "win";
export type Weapon = "rifle" | "spread" | "laser" | "flame";

export type Bullet = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  r: number;
  dmg: number;
  friendly: boolean;
  kind: Weapon | "foe" | "bomb";
  pierce: number;
  grav: number;
  hit: number[];
};

export type Enemy = {
  id: number;
  kind: Spawn["kind"];
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  max: number;
  w: number;
  h: number;
  facing: number;
  alive: boolean;
  active: boolean;
  cool: number;
  hurt: number;
  minX: number;
  maxX: number;
  baseY: number;
  dir: number;
  mouth: number;
};

export type Part = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  s: number;
  grav: number;
};

export type Floater = { x: number; y: number; text: string; life: number; max: number };

export type Player = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  grounded: boolean;
  onOneway: boolean;
  coyote: number;
  jumpBuf: number;
  rising: boolean;
  drop: number;
  crouch: boolean;
  aimX: number;
  aimY: number;
  health: number;
  maxHealth: number;
  alive: boolean;
  iframes: number;
  runT: number;
  slot: 0 | 1;
  joined: boolean;
  stock: number;
  respawnIn: number;
  weapon: Weapon;
  ammo: number;
  ammoMax: number;
  mag: { spread: number; laser: number; flame: number };
  bombs: number;
  bombCool: number;
  fireCool: number;
  muzzle: number;
};

export type Game = {
  phase: Phase;
  t: number;
  camX: number;
  shake: number;
  hitstop: number;
  flash: number;
  player: Player;
  mate: Player;
  bullets: Bullet[];
  enemies: Enemy[];
  pickups: { x: number; y: number; kind: PickupKind; taken: boolean }[];
  parts: Part[];
  floats: Floater[];
  score: number;
  best: number;
  weapon: Weapon;
  ammo: number;
  ammoMax: number;
  bombs: number;
  bombCool: number;
  fireCool: number;
  muzzle: number;
  seed: number;
  checkpoint: number;
  checkpointY: number;
  checkI: number;
  sector: string;
  banner: string;
  bannerT: number;
  locked: boolean;
  winIn: number;
  nextLife: number;
};

const SAVE_KEY = "threatline-v1";

function loadBest() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return 0;
    const n = Number((JSON.parse(raw) as { best?: number }).best);
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

function saveBest(n: number) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 1, best: n }));
  } catch {
    /* ignore quota */
  }
}

let eid = 1;

function hpOf(kind: Spawn["kind"]) {
  if (kind === "grunt") return 2;
  if (kind === "flyer") return 2;
  if (kind === "blob") return 4;
  if (kind === "turret") return 8;
  if (kind === "sac") return 1;
  return 72;
}

function sizeOf(kind: Spawn["kind"]) {
  if (kind === "grunt") return { w: 22, h: 48 };
  if (kind === "flyer") return { w: 34, h: 22 };
  if (kind === "blob") return { w: 32, h: 28 };
  if (kind === "turret") return { w: 30, h: 28 };
  if (kind === "sac") return { w: 22, h: 22 };
  return { w: 150, h: 108 };
}

function makeEnemy(s: Spawn): Enemy {
  const sz = sizeOf(s.kind);
  return {
    id: eid++,
    kind: s.kind,
    x: s.x,
    y: s.y,
    vx: 0,
    vy: 0,
    hp: hpOf(s.kind),
    max: hpOf(s.kind),
    w: sz.w,
    h: sz.h,
    facing: -1,
    alive: true,
    active: false,
    cool: 0.4 + Math.random() * 1.2,
    hurt: 0,
    minX: s.minX ?? s.x - 40,
    maxX: s.maxX ?? s.x + 40,
    baseY: s.baseY ?? s.y,
    dir: s.x > 400 ? -1 : 1,
    mouth: 0,
  };
}

function makePlayer(x: number, y: number, slot: 0 | 1): Player {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    onOneway: false,
    coyote: 0.11,
    jumpBuf: 0,
    rising: false,
    drop: 0,
    crouch: false,
    aimX: 1,
    aimY: 0,
    health: 5,
    maxHealth: 5,
    alive: slot === 0,
    iframes: slot === 0 ? 1.3 : 0,
    runT: 0,
    slot,
    joined: slot === 0,
    stock: 3,
    respawnIn: 0,
    weapon: "rifle",
    ammo: 0,
    ammoMax: 0,
    mag: { spread: 36, laser: 28, flame: 48 },
    bombs: slot === 0 ? 3 : 2,
    bombCool: 0,
    fireCool: 0,
    muzzle: 0,
  };
}

export function createGame(): Game {
  const seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
  loadLevel(seed);
  return {
    phase: "title",
    t: 0,
    camX: 80,
    shake: 0,
    hitstop: 0,
    flash: 0,
    player: makePlayer(72, GROUND, 0),
    mate: makePlayer(112, GROUND, 1),
    bullets: [],
    enemies: SPAWNS.map(makeEnemy),
    pickups: PICKUPS.map((p) => ({ ...p, taken: false })),
    parts: [],
    floats: [],
    score: 0,
    best: loadBest(),
    weapon: "rifle",
    ammo: 0,
    ammoMax: 0,
    bombs: 3,
    bombCool: 0,
    fireCool: 0,
    muzzle: 0,
    seed,
    checkpoint: 72,
    checkpointY: GROUND,
    checkI: 0,
    sector: "BLACKWOOD",
    banner: "",
    bannerT: 0,
    locked: false,
    winIn: 0,
    nextLife: 10000,
  };
}

export function startRun(g: Game) {
  g.phase = "play";
  g.banner = "BLACKWOOD";
  g.bannerT = 1.7;
  g.sector = "BLACKWOOD";
  g.player.iframes = 1.3;
  setBossMusic(false);
}

export function restart(g: Game) {
  const best = Math.max(g.best, g.score);
  saveBest(best);
  const fresh = createGame();
  fresh.best = best;
  Object.assign(g, fresh);
  startRun(g);
}

function noteScore(g: Game, add: number, x: number, y: number) {
  g.score += add;
  if (g.score >= g.nextLife) {
    g.player.stock = Math.min(6, g.player.stock + 1);
    if (g.mate.joined) g.mate.stock = Math.min(6, g.mate.stock + 1);
    g.nextLife += 10000;
    g.floats.push({ x, y: y - 16, text: "1UP", life: 0.9, max: 0.9 });
  }
  if (g.score > g.best) {
    g.best = g.score;
    saveBest(g.best);
  }
  g.floats.push({ x, y, text: String(add), life: 0.7, max: 0.7 });
}

export function burst(g: Game, x: number, y: number, n: number, color: string, speed = 90) {
  for (let i = 0; i < n; i++) {
    if (g.parts.length > 110) g.parts.shift();
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random());
    g.parts.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 30,
      life: 0.28 + Math.random() * 0.28,
      max: 0.5,
      color,
      s: 1 + Math.floor(Math.random() * 3),
      grav: 220,
    });
  }
}

function pbox(p: Player) {
  const h = p.crouch ? 30 : 50;
  const w = 18;
  return { x: p.x - w / 2, y: p.y - h, w, h };
}

function ebox(e: Enemy) {
  if (e.kind === "flyer") return { x: e.x - e.w / 2, y: e.y - e.h / 2, w: e.w, h: e.h };
  return { x: e.x - e.w / 2, y: e.y - e.h, w: e.w, h: e.h };
}

function overlap(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function surfacesNow() {
  return [...PLATS].sort((a, b) => a.y - b.y);
}

function crew(g: Game) {
  return [g.player, g.mate].filter((p) => p.joined);
}

function living(g: Game) {
  return crew(g).filter((p) => p.alive);
}

function nearest(g: Game, x: number, y: number) {
  let best: Player | null = null;
  let bestD = 1e9;
  for (const p of living(g)) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function killPlayer(g: Game, p: Player) {
  if (!p.alive) return;
  p.alive = false;
  p.vx = 0;
  p.vy = 0;
  burst(g, p.x, p.y - 16, 16, PAL.amber, 120);
  sfxExplode();
  g.shake = Math.max(g.shake, 6);
  p.stock -= 1;
  if (p.stock > 0) {
    p.respawnIn = 1.05;
    return;
  }
  p.respawnIn = 0;
  const other = p.slot === 0 ? g.mate : g.player;
  const otherStill = other.joined && (other.alive || other.stock > 0);
  if (!otherStill) {
    g.phase = "over";
    saveBest(g.best);
    setBossMusic(false);
  }
}

function hurt(g: Game, p: Player, dmg: number) {
  if (!p.alive || p.iframes > 0 || g.phase !== "play") return;
  p.health -= dmg;
  p.iframes = 1.05;
  g.shake = Math.max(g.shake, 4);
  g.flash = Math.max(g.flash, 0.28);
  sfxHurt();
  if (p.health <= 0) killPlayer(g, p);
}

function explode(g: Game, x: number, y: number, r: number, dmg: number, harmPlayer: boolean) {
  burst(g, x, y, 18, PAL.amber, 140);
  burst(g, x, y, 8, PAL.cyan, 70);
  sfxExplode();
  g.shake = Math.max(g.shake, 5);
  for (const e of g.enemies) {
    if (!e.alive) continue;
    const box = ebox(e);
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    if (Math.hypot(cx - x, cy - y) <= r + 8) damageEnemy(g, e, dmg);
  }
  if (harmPlayer) {
    for (const p of living(g)) {
      if (Math.hypot(p.x - x, p.y - 16 - y) < r) hurt(g, p, 1);
    }
  }
}

function damageEnemy(g: Game, e: Enemy, dmg: number) {
  if (!e.alive || dmg <= 0) return;
  e.hp -= dmg;
  e.hurt = 0.09;
  if (e.hp > 0) return;
  e.alive = false;
  noteScore(g, SCORE[e.kind], e.x, e.y - e.h);
  burst(g, e.x, e.y - e.h / 2, e.kind === "boss" ? 28 : 12, e.kind === "boss" ? PAL.flesh : PAL.crimson, 130);
  sfxExplode();
  g.hitstop = e.kind === "boss" ? 0.16 : 0.03;
  g.shake = Math.max(g.shake, e.kind === "boss" ? 10 : 3);
  if (e.kind === "sac") explode(g, e.x, e.y - 8, 42, 4, true);
  if (e.kind === "boss") {
    g.locked = false;
    g.banner = "SECTOR CLEAR";
    g.bannerT = 2.4;
    g.winIn = 2.1;
    g.flash = 0.45;
    setBossMusic(false);
  }
}

function spawnBullet(g: Game, b: Omit<Bullet, "hit"> & { hit?: number[] }) {
  if (g.bullets.length > 70) g.bullets.shift();
  g.bullets.push({ hit: [], ...b });
}

function muzzleOf(p: Player) {
  const len = Math.hypot(p.aimX, p.aimY) || 1;
  const nx = p.aimX / len;
  const ny = p.aimY / len;
  const aimUp = ny < -0.45 && !p.crouch;
  const chest = p.crouch ? 16 : aimUp ? 42 : 28;
  const sx = p.x + p.facing * (p.crouch ? 10 : 8);
  const sy = p.y - chest;
  const reach = aimUp ? 16 : 22;
  return { x: sx + nx * reach, y: sy + ny * reach, nx, ny };
}

function fire(g: Game, p: Player) {
  if (!p.alive) return;
  const { x, y, nx, ny } = muzzleOf(p);
  const base = Math.atan2(ny, nx);
  const kind = p.weapon;
  p.muzzle = 0.05;
  sfxShoot(kind);
  if (kind === "rifle") {
    spawnBullet(g, {
      x, y, vx: Math.cos(base) * 380, vy: Math.sin(base) * 380,
      life: 0.55, r: 2, dmg: 1, friendly: true, kind, pierce: 1, grav: 0,
    });
  } else if (kind === "spread") {
    for (const off of [-0.32, 0, 0.32]) {
      const a = base + off;
      spawnBullet(g, {
        x, y, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300,
        life: 0.48, r: 6, dmg: 1, friendly: true, kind, pierce: 1, grav: 0,
      });
    }
  } else if (kind === "laser") {
    spawnBullet(g, {
      x, y, vx: Math.cos(base) * 520, vy: Math.sin(base) * 520,
      life: 0.42, r: 2, dmg: 3, friendly: true, kind, pierce: 5, grav: 0,
    });
  } else {
    for (let i = 0; i < 3; i++) {
      const a = base + (Math.random() - 0.5) * 0.55;
      spawnBullet(g, {
        x, y, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200,
        life: 0.2, r: 5, dmg: 1, friendly: true, kind, pierce: 1, grav: 0,
      });
    }
  }
}

function foeShot(g: Game, x: number, y: number, vx: number, vy: number) {
  spawnBullet(g, {
    x, y, vx, vy, life: 2.4, r: 3, dmg: 1, friendly: false, kind: "foe", pierce: 1, grav: 0,
  });
}

function aimAt(x: number, y: number, tx: number, ty: number, speed: number) {
  const a = Math.atan2(ty - y, tx - x);
  return { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed };
}

function updateAim(p: Player, input: Pad) {
  let ax = 0;
  let ay = 0;
  if (input.up && !input.down) ay = -1;
  if (input.down && !input.up && !p.grounded) ay = 1;
  p.crouch = Boolean(input.down && !input.up && p.grounded && p.alive);
  if (p.crouch) {
    ax = p.facing;
    ay = 0;
    if (input.left) p.facing = -1;
    if (input.right) p.facing = 1;
    ax = p.facing;
  } else if (ay === 0) {
    ax = p.facing;
  } else if (input.left || input.right) {
    ax = p.facing;
  }
  const m = Math.hypot(ax, ay) || 1;
  p.aimX = ax / m;
  p.aimY = ay / m;
}

function movePlayer(g: Game, p: Player, input: Pad, dt: number) {
  if (!p.alive) return;
  updateAim(p, input);

  if (input.jumpEdge && p.grounded && input.down && p.onOneway) {
    p.drop = 0.22;
    p.jumpBuf = 0;
    p.grounded = false;
    p.vy = 60;
  } else if (input.jumpEdge) {
    p.jumpBuf = 0.13;
  }

  let move = 0;
  if (input.left) move -= 1;
  if (input.right) move += 1;
  if (p.crouch) move = 0;
  const accel = p.grounded ? 2600 : 1700;
  if (move !== 0) {
    p.vx += move * accel * dt;
    p.facing = move > 0 ? 1 : -1;
  } else {
    const fric = p.grounded ? 2400 : 420;
    if (p.vx > 0) p.vx = Math.max(0, p.vx - fric * dt);
    else p.vx = Math.min(0, p.vx + fric * dt);
  }
  if (p.vx > RUN) p.vx = RUN;
  if (p.vx < -RUN) p.vx = -RUN;
  if (p.crouch) p.vx = 0;

  if (p.rising && !input.jump && p.vy < 0) {
    p.vy *= 0.46;
    p.rising = false;
  }
  if (!p.grounded) {
    const gforce = Math.abs(p.vy) < 42 ? 400 : p.vy < 0 ? 900 : 1580;
    p.vy = Math.min(520, p.vy + gforce * dt);
  }

  p.x += p.vx * dt;
  const box = pbox(p);
  for (const s of PLATS) {
    if (s.kind !== "wreck" && s.kind !== "wall") continue;
    if (box.y + box.h <= s.y + 3) continue;
    if (box.y >= s.y + s.h) continue;
    const b = pbox(p);
    if (b.x + b.w <= s.x || b.x >= s.x + s.w) continue;
    if (p.x < s.x + s.w / 2) p.x = s.x - b.w / 2;
    else p.x = s.x + s.w + b.w / 2;
    p.vx = 0;
  }
  if (p.x < 16) p.x = 16;
  if (p.x > levelMeta().width - 16) p.x = levelMeta().width - 16;
  if (g.locked) {
    if (p.x < levelMeta().lockL) p.x = levelMeta().lockL;
    if (p.x > levelMeta().lockR) p.x = levelMeta().lockR;
  }

  const prevBottom = p.y;
  p.y += p.vy * dt;
  const wasGround = p.grounded;
  p.grounded = false;
  p.onOneway = false;
  for (const s of surfacesNow()) {
    if (p.drop > 0 && s.kind === "oneway") continue;
    if (s.kind === "wall") continue;
    const b = pbox(p);
    const foot = b.y + b.h;
    if (b.x + b.w <= s.x + 3 || b.x >= s.x + s.w - 3) continue;
    const fallRoom = Math.max(16, Math.abs(p.vy) * dt + 6);
    if (p.vy >= -1 && prevBottom <= s.y + 1 && foot >= s.y && foot - s.y <= fallRoom + 8) {
      const landedHard = !wasGround && prevBottom < s.y - 2 && p.vy > 80;
      p.y = s.y;
      p.vy = 0;
      p.grounded = true;
      p.rising = false;
      p.onOneway = s.kind === "oneway";
      if (landedHard) burst(g, p.x, p.y, 5, PAL.soil, 40);
      break;
    }
  }

  if (p.grounded) p.coyote = 0.11;
  else p.coyote = Math.max(0, p.coyote - dt);
  p.jumpBuf = Math.max(0, p.jumpBuf - dt);
  p.drop = Math.max(0, p.drop - dt);

  if (p.jumpBuf > 0 && (p.grounded || p.coyote > 0) && !p.crouch && p.drop <= 0) {
    p.vy = JUMP;
    p.grounded = false;
    p.onOneway = false;
    p.coyote = 0;
    p.jumpBuf = 0;
    p.rising = true;
    sfxJump();
    burst(g, p.x, p.y, 4, PAL.bone, 30);
  }

  if (p.grounded && Math.abs(p.vx) > 20 && !p.crouch) p.runT += dt;
  if (p.y > GROUND + 12 && inLava(p.x)) {
    p.vy = -240;
    hurt(g, p, 1);
  }
  if (p.y > 360) killPlayer(g, p);
}

const GUNS: Weapon[] = ["rifle", "spread", "laser", "flame"];

function stashGun(p: Player) {
  if (p.weapon !== "rifle") p.mag[p.weapon] = Math.max(0, p.ammo);
}

function equipGun(p: Player, w: Weapon) {
  p.weapon = w;
  if (w === "rifle") {
    p.ammo = 0;
    p.ammoMax = 0;
    return;
  }
  p.ammo = p.mag[w];
  p.ammoMax = Math.max(AMMO[w], p.ammo);
}

function cycleWeapon(p: Player) {
  const start = GUNS.indexOf(p.weapon);
  stashGun(p);
  for (let n = 1; n <= GUNS.length; n++) {
    const w = GUNS[(start + n) % GUNS.length] ?? "rifle";
    if (w === "rifle" || p.mag[w] > 0) {
      equipGun(p, w);
      return;
    }
  }
}

function tryFire(g: Game, p: Player, input: Pad, dt: number) {
  p.fireCool = Math.max(0, p.fireCool - dt);
  p.bombCool = Math.max(0, p.bombCool - dt);
  p.muzzle = Math.max(0, p.muzzle - dt);
  if (!p.alive) return;
  if (input.weaponEdge) cycleWeapon(p);
  if (input.fire && p.fireCool <= 0) {
    const rate = p.weapon === "rifle" ? 0.12 : p.weapon === "spread" ? 0.18 : p.weapon === "laser" ? 0.14 : 0.045;
    p.fireCool = rate;
    fire(g, p);
    if (p.weapon !== "rifle") {
      p.ammo -= 1;
      p.mag[p.weapon] = p.ammo;
      if (p.ammo <= 0) equipGun(p, "rifle");
    }
  }
  if (input.bombEdge && p.bombs > 0 && p.bombCool <= 0) {
    p.bombs -= 1;
    p.bombCool = 0.35;
    const { x, y } = muzzleOf(p);
    spawnBullet(g, {
      x,
      y,
      vx: p.facing * 110,
      vy: -200,
      life: 1.15,
      r: 3,
      dmg: 0,
      friendly: true,
      kind: "bomb",
      pierce: 1,
      grav: 560,
    });
    sfxShoot("rifle");
  }
}

function inLava(x: number) {
  for (const s of PLATS) {
    if (s.kind === "oneway" || s.kind === "ledge" || s.kind === "wall" || s.kind === "bridge") continue;
    if (s.y < GROUND - 10) continue;
    if (x > s.x + 6 && x < s.x + s.w - 6) return false;
  }
  return true;
}

function bulletHitsPlat(b: Bullet) {
  for (const s of PLATS) {
    if (s.kind === "oneway" || s.kind === "ledge") continue;
    const depth = s.kind === "wall" ? s.h : Math.min(s.h, 48);
    if (b.x > s.x && b.x < s.x + s.w && b.y > s.y && b.y < s.y + depth) return s;
  }
  return null;
}

function updateBullets(g: Game, dt: number) {
  for (const b of g.bullets) {
    b.life -= dt;
    if (b.kind === "bomb") {
      b.vy += b.grav * dt;
      const prev = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      let boom = b.life <= 0;
      if (b.vy > 0) {
        for (const s of surfacesNow()) {
          if (s.kind === "oneway" || s.kind === "wall") continue;
          if (b.x > s.x && b.x < s.x + s.w && prev <= s.y && b.y >= s.y) {
            boom = true;
            b.y = s.y;
            break;
          }
        }
      }
      if (boom) {
        b.life = 0;
        explode(g, b.x, b.y, 48, 5, false);
      }
      continue;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y < -20 || b.y > 360 || b.x < g.camX - 80 || b.x > g.camX + VW + 80) b.life = 0;
    if (b.life <= 0) continue;
    const plat = bulletHitsPlat(b);
    if (plat) {
      b.life = 0;
      burst(g, b.x, b.y, 3, PAL.bone, 40);
      continue;
    }
    if (b.friendly) {
      for (const e of g.enemies) {
        if (!e.alive || b.hit.includes(e.id)) continue;
        const box = ebox(e);
        if (b.x < box.x - b.r || b.x > box.x + box.w + b.r || b.y < box.y - b.r || b.y > box.y + box.h + b.r) continue;
        b.hit.push(e.id);
        damageEnemy(g, e, b.dmg);
        if (b.kind === "laser") {
          b.pierce -= 1;
          if (b.pierce <= 0) b.life = 0;
        } else if (b.kind !== "flame") {
          b.life = 0;
        }
        if (b.life <= 0) break;
      }
    } else {
      for (const p of living(g)) {
        const box = pbox(p);
        if (b.x > box.x - 2 && b.x < box.x + box.w + 2 && b.y > box.y - 2 && b.y < box.y + box.h + 2) {
          b.life = 0;
          hurt(g, p, 1);
          break;
        }
      }
    }
  }
  g.bullets = g.bullets.filter((b) => b.life > 0);
}

function updateEnemies(g: Game, dt: number) {
  for (const e of g.enemies) {
    if (!e.alive) continue;
    e.hurt = Math.max(0, e.hurt - dt);
    const p = nearest(g, e.x, e.y) ?? g.player;
    if (e.kind !== "boss" && !e.active && e.x < g.camX + VW + 36) e.active = true;
    if (e.kind === "boss") {
      e.facing = p.x < e.x ? -1 : 1;
      const targetMouth = e.cool < 0.35 ? 1 : 0;
      e.mouth += (targetMouth - e.mouth) * Math.min(1, dt * 8);
      if (!g.locked) continue;
      e.active = true;
      const phase2 = e.hp < e.max * 0.5;
      const spd = phase2 ? 70 : 38;
      e.x += e.dir * spd * dt;
      if (e.x < e.minX) {
        e.x = e.minX;
        e.dir = 1;
      }
      if (e.x > e.maxX) {
        e.x = e.maxX;
        e.dir = -1;
      }
      e.cool -= dt;
      if (e.cool <= 0) {
        e.cool = phase2 ? 0.85 : 1.35;
        const mouthX = e.x + e.facing * 62;
        const mouthY = e.y - 64;
        const aim = aimAt(mouthX, mouthY, p.x, p.y - 16, phase2 ? 155 : 120);
        const base = Math.atan2(aim.vy, aim.vx);
        const offs = phase2 ? [-0.4, -0.18, 0, 0.18, 0.4] : [-0.22, 0, 0.22];
        for (const off of offs) {
          const a = base + off;
          foeShot(g, mouthX, mouthY, Math.cos(a) * (phase2 ? 155 : 120), Math.sin(a) * (phase2 ? 155 : 120));
        }
      }
    } else if (!e.active) {
      continue;
    } else if (e.kind === "grunt") {
      e.facing = e.dir;
      e.x += e.dir * 36 * dt;
      if (e.x < e.minX || e.x > e.maxX) e.dir *= -1;
      for (const s of PLATS) {
        if (s.kind !== "wall" && s.kind !== "wreck") continue;
        if (e.y < s.y + 4 || e.y > s.y + s.h + 4) continue;
        if (e.x > s.x - 6 && e.x < s.x + s.w + 6) {
          e.dir *= -1;
          e.x = e.dir > 0 ? s.x + s.w + 8 : s.x - 8;
        }
      }
      e.cool -= dt;
      if (e.cool <= 0 && p.alive && Math.abs(p.y - e.y) < 48 && Math.abs(p.x - e.x) < 220) {
        const toward = p.x < e.x ? -1 : 1;
        if (toward === e.facing) {
          e.cool = 1.55;
          foeShot(g, e.x + e.facing * 18, e.y - 28, e.facing * 130, 0);
        } else e.cool = 0.3;
      }
    } else if (e.kind === "flyer") {
      e.x += Math.sign(p.x - e.x) * 28 * dt;
      e.y = e.baseY + Math.sin(g.t * 3 + e.id) * 12;
      e.facing = p.x < e.x ? -1 : 1;
      e.cool -= dt;
      if (e.cool <= 0 && p.alive && Math.abs(p.x - e.x) < 240) {
        e.cool = 1.7;
        const s = aimAt(e.x, e.y, p.x, p.y - 12, 115);
        foeShot(g, e.x, e.y + 4, s.vx, s.vy);
      }
    } else if (e.kind === "blob") {
      const prev = e.y;
      e.vy = Math.min(420, e.vy + 1500 * dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      let grounded = false;
      for (const s of surfacesNow()) {
        if (s.kind === "oneway" || s.kind === "wreck" || s.kind === "wall") continue;
        if (e.x < s.x + 6 || e.x > s.x + s.w - 6) continue;
        if (e.vy > 0 && prev <= s.y && e.y >= s.y) {
          e.y = s.y;
          e.vy = 0;
          e.vx *= 0.2;
          grounded = true;
          break;
        }
      }
      if (e.x < e.minX) {
        e.x = e.minX;
        e.vx = Math.abs(e.vx);
      }
      if (e.x > e.maxX) {
        e.x = e.maxX;
        e.vx = -Math.abs(e.vx);
      }
      e.cool -= dt;
      if (grounded && e.cool <= 0 && p.alive) {
        e.cool = 0.85;
        e.vy = -240;
        e.vx = Math.sign(p.x - e.x) * 90 || 70;
        e.facing = e.vx < 0 ? -1 : 1;
      }
      if (e.y > 360) e.alive = false;
    } else if (e.kind === "turret") {
      e.facing = p.x < e.x ? -1 : 1;
      e.cool -= dt;
      if (e.cool <= 0 && p.alive && Math.abs(p.x - e.x) < 260) {
        e.cool = 1.25;
        const s = aimAt(e.x + e.facing * 10, e.y - 12, p.x, p.y - 14, 145);
        foeShot(g, e.x + e.facing * 12, e.y - 12, s.vx, s.vy);
      }
    }
    if (e.alive) {
      for (const body of living(g)) {
        if (overlap(pbox(body), ebox(e))) hurt(g, body, 1);
      }
    }
  }
}

function updatePickups(g: Game) {
  for (const p of living(g)) {
    for (const pk of g.pickups) {
      if (pk.taken) continue;
      if (Math.hypot(pk.x - p.x, pk.y - (p.y - 16)) > 22) continue;
      pk.taken = true;
      sfxPickup();
      burst(g, pk.x, pk.y, 8, PAL.cyan, 50);
      if (pk.kind === "life") {
        if (p.health < p.maxHealth) p.health = Math.min(p.maxHealth, p.health + 2);
        else p.stock = Math.min(6, p.stock + 1);
        g.floats.push({ x: pk.x, y: pk.y - 10, text: "LIFE", life: 0.7, max: 0.7 });
      } else if (pk.kind === "bomb") {
        p.bombs = Math.min(6, p.bombs + 2);
        g.floats.push({ x: pk.x, y: pk.y - 10, text: "BOMB", life: 0.7, max: 0.7 });
      } else {
        p.mag[pk.kind] = Math.min(99, p.mag[pk.kind] + AMMO[pk.kind]);
        equipGun(p, pk.kind);
        g.floats.push({ x: pk.x, y: pk.y - 10, text: pk.kind.toUpperCase(), life: 0.7, max: 0.7 });
      }
    }
  }
}

function updateChecks(g: Game) {
  for (const p of living(g)) {
    if (!p.grounded) continue;
    for (let i = g.checkI + 1; i < CHECKS.length; i++) {
      const c = CHECKS[i];
      if (!c) continue;
      if (p.x >= c.x) {
        g.checkI = i;
        g.checkpoint = c.x;
        g.checkpointY = c.y;
        g.sector = c.sector;
        if (g.banner !== "THREAT DETECTED") {
          g.banner = c.sector;
          g.bannerT = 1.5;
        }
        for (const body of living(g)) body.health = Math.min(body.maxHealth, body.health + 1);
      }
    }
  }
}

function engage(g: Game) {
  if (g.locked) return;
  const boss = g.enemies.find((e) => e.kind === "boss" && e.alive);
  if (!boss) return;
  if (!living(g).some((p) => p.x >= levelMeta().gate)) return;
  g.locked = true;
  g.banner = "THREAT DETECTED";
  g.bannerT = 2.5;
  g.shake = 8;
  g.flash = 0.4;
  boss.active = true;
  setBossMusic(true);
  sfxAlarm();
}

function updateCamera(g: Game, dt: number) {
  const folks = living(g);
  const anchor = folks.length ? folks.reduce((sum, p) => sum + p.x, 0) / folks.length : g.checkpoint;
  const look = (folks[0]?.facing ?? 1) * 28;
  let target = anchor - VW / 2 + look;
  target = Math.max(0, Math.min(levelMeta().width - VW, target));
  const follow = 1 - Math.pow(0.0015, dt);
  g.camX += (target - g.camX) * (g.phase === "title" ? 0 : follow);
  if (g.phase === "title") g.camX = 180 + Math.sin(g.t * 0.18) * 220;
}

function ambient(g: Game, dt: number) {
  g.bannerT = Math.max(0, g.bannerT - dt);
  g.shake = Math.max(0, g.shake - dt * 16);
  g.flash = Math.max(0, g.flash - dt);
  for (const part of g.parts) {
    part.life -= dt;
    part.vy += part.grav * dt;
    part.x += part.vx * dt;
    part.y += part.vy * dt;
  }
  g.parts = g.parts.filter((part) => part.life > 0);
  for (const f of g.floats) {
    f.life -= dt;
    f.y -= 18 * dt;
  }
  g.floats = g.floats.filter((f) => f.life > 0);
}

function revive(p: Player, x: number, y: number) {
  p.x = x;
  p.y = y;
  p.vx = 0;
  p.vy = 0;
  p.alive = true;
  p.health = p.maxHealth;
  p.iframes = 1.5;
  p.grounded = true;
  p.crouch = false;
  p.respawnIn = 0;
  p.rising = false;
}

function wantsJoin(pad: Pad) {
  return pad.left || pad.right || pad.jump || pad.fire || pad.down || pad.weaponEdge || pad.bomb;
}

function tryJoin(g: Game, pad: Pad) {
  const m = g.mate;
  if (m.joined || !wantsJoin(pad)) return;
  m.joined = true;
  m.alive = true;
  m.x = Math.min(levelMeta().width - 24, Math.max(20, g.player.x + 36));
  m.y = g.player.alive ? g.player.y : g.checkpointY;
  m.iframes = 1.5;
  m.health = m.maxHealth;
  g.banner = "SECOND GUN";
  g.bannerT = 1.5;
}

function mirrorHud(g: Game) {
  const p = g.player;
  g.weapon = p.weapon;
  g.ammo = p.ammo;
  g.ammoMax = p.ammoMax;
  g.bombs = p.bombs;
  g.muzzle = p.muzzle;
}

export function step(g: Game, input: Input, dt: number) {
  const pauseEdge = input.pauseEdge;
  const startEdge = input.startEdge;
  const muteEdge = input.muteEdge;
  input.pauseEdge = false;
  input.startEdge = false;
  input.muteEdge = false;
  const p1 = input.p1;
  const p2 = input.p2;

  if (muteEdge) toggleMute();
  if (pauseEdge && (g.phase === "play" || g.phase === "pause")) {
    g.phase = g.phase === "play" ? "pause" : "play";
  }
  if (g.phase === "pause") return;
  if (g.phase === "over" || g.phase === "win") {
    if (startEdge) restart(g);
    return;
  }
  g.t += dt;
  if (g.phase === "title") {
    g.camX = 8 + Math.sin(g.t * 0.22) * 36;
    if (startEdge) startRun(g);
    return;
  }

  if (g.hitstop > 0) {
    g.hitstop -= dt;
    mirrorHud(g);
    return;
  }

  tryJoin(g, p2);
  for (const p of crew(g)) {
    p.iframes = Math.max(0, p.iframes - dt);
    if (!p.alive) {
      if (p.respawnIn > 0) {
        p.respawnIn -= dt;
        if (p.respawnIn <= 0) revive(p, g.checkpoint, g.checkpointY);
      }
      continue;
    }
    const pad = p.slot === 0 ? p1 : p2;
    movePlayer(g, p, pad, dt);
    tryFire(g, p, pad, dt);
  }
  updatePickups(g);
  updateChecks(g);
  engage(g);
  updateBullets(g, dt);
  updateEnemies(g, dt);
  updateCamera(g, dt);
  ambient(g, dt);
  mirrorHud(g);

  if (g.winIn > 0) {
    g.winIn -= dt;
    if (g.winIn <= 0) {
      g.phase = "win";
      saveBest(g.best);
    }
  }
}

export { VH, VW };
