import { GROUND } from "@/game/const";
import type { Check, PickupKind, Plat, PlatKind, Spawn } from "@/game/level";

export type BuiltLevel = {
  seed: number;
  width: number;
  gate: number;
  lockL: number;
  lockR: number;
  plats: Plat[];
  spawns: Spawn[];
  pickups: { x: number; y: number; kind: PickupKind }[];
  checks: Check[];
  trees: number[];
  fences: number[];
};

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ri(rng: () => number, lo: number, hi: number) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

export function buildLevel(seed: number): BuiltLevel {
  const rng = mulberry32(seed);
  const plats: Plat[] = [];
  const spawns: Spawn[] = [];
  const pickups: BuiltLevel["pickups"] = [];
  const checks: Check[] = [];
  const trees: number[] = [];
  const fences: number[] = [];
  let cursor = 0;
  let railUsed = false;
  let open = false;

  const floor = (w: number, kind: PlatKind, y = GROUND) => {
    const plat = { x: cursor, y, w, h: kind === "rail" ? 80 : 90, kind };
    plats.push(plat);
    cursor += w;
    open = false;
    return plat;
  };

  const gap = (w: number) => {
    cursor += w;
    open = true;
  };

  const scatterTrees = (p: Plat) => {
    if (p.kind !== "moss") return;
    const n = ri(rng, 2, 4);
    for (let i = 0; i < n; i++) trees.push(p.x + ri(rng, 24, Math.max(25, p.w - 24)));
  };

  const scatterFences = (p: Plat) => {
    if (p.kind !== "steel" || p.w < 220) return;
    fences.push(p.x + ri(rng, 40, p.w - 80));
  };

  const grunt = (p: Plat, inset = 70) => {
    const x = p.x + ri(rng, inset, Math.max(inset + 1, p.w - inset));
    spawns.push({ kind: "grunt", x, y: p.y, minX: p.x + 24, maxX: p.x + p.w - 24 });
  };

  const furnish = (land: Plat) => {
    if (land.w < 260 || land.kind === "rail") return;
    const base = land.y;
    const lowX = land.x + ri(rng, 28, Math.max(36, Math.floor(land.w * 0.28)));
    plats.push({ x: lowX, y: base - 50, w: ri(rng, 96, 128), h: 8, kind: "oneway" });
    if (land.w > 340) {
      const highX = Math.min(land.x + land.w - 108, lowX + ri(rng, 78, 140));
      const high: Plat = { x: highX, y: base - 96, w: ri(rng, 84, 112), h: 10, kind: "ledge" };
      plats.push(high);
      if (rng() > 0.5) {
        spawns.push({
          kind: "grunt",
          x: high.x + 40,
          y: high.y,
          minX: high.x + 12,
          maxX: high.x + high.w - 12,
        });
      }
    }
    if (land.w > 300 && land.x > 160) {
      const tall = rng() > 0.4;
      const h = tall ? 76 : 42;
      const wx = land.x + ri(rng, Math.floor(land.w * 0.5), Math.max(Math.floor(land.w * 0.55), land.w - 36));
      plats.push({ x: wx, y: base - h, w: 18, h, kind: "wall" });
      if (tall) plats.push({ x: Math.max(land.x + 10, wx - 86), y: base - 48, w: 74, h: 8, kind: "oneway" });
    }
  };

  const opener = floor(540, "moss");
  checks.push({ x: 72, y: GROUND, sector: "BLACKWOOD" });
  grunt(opener, 140);
  grunt(opener, 180);
  scatterTrees(opener);
  furnish(opener);
  const firstStep = plats.find((p) => p.kind === "oneway" && p.x < 500);
  if (firstStep) pickups.push({ x: firstStep.x + firstStep.w / 2, y: firstStep.y - 22, kind: "spread" });
  else pickups.push({ x: opener.x + 280, y: GROUND - 28, kind: "spread" });

  const target = 3000 + ri(rng, 0, 900);
  let chunk = 0;
  while (cursor < target) {
    chunk += 1;
    const roll = rng();
    if (!railUsed && cursor > 2200) {
      railUsed = true;
      if (!open) gap(ri(rng, 56, 72));
      const cars = ri(rng, 3, 4);
      let firstRail: Plat | null = null;
      for (let i = 0; i < cars; i++) {
        const car = floor(ri(rng, 260, 340), "rail", 196);
        if (!firstRail) firstRail = car;
        if (rng() > 0.45) grunt(car, 50);
        else if (i === cars - 1) {
          spawns.push({ kind: "turret", x: car.x + car.w * 0.6, y: car.y });
        }
        if (i % 2 === 0) {
          plats.push({ x: car.x + 30, y: 140, w: Math.min(110, car.w - 50), h: 8, kind: "ledge" });
        }
        if (i < cars - 1) gap(ri(rng, 32, 44));
      }
      if (firstRail) checks.push({ x: firstRail.x + 40, y: firstRail.y, sector: "NIGHT RAIL" });
      spawns.push({
        kind: "flyer",
        x: (firstRail?.x ?? cursor) + 120,
        y: 96,
        baseY: 90 + ri(rng, 0, 16),
      });
      gap(ri(rng, 56, 72));
      const land = floor(ri(rng, 360, 480), "steel");
      scatterFences(land);
      grunt(land);
      furnish(land);
      continue;
    }

    if ((roll < 0.28 || roll < 0.46) && open) {
      const land = floor(ri(rng, 400, 560), "steel");
      scatterFences(land);
      grunt(land);
      furnish(land);
      continue;
    }

    if (roll < 0.28) {
      gap(ri(rng, 68, 92));
      const land = floor(ri(rng, 340, 520), chunk < 3 ? "moss" : "steel");
      scatterTrees(land);
      scatterFences(land);
      grunt(land);
      if (land.w > 420 && rng() > 0.5) grunt(land);
      furnish(land);
    } else if (roll < 0.46) {
      const span = ri(rng, 84, 100);
      plats.push({ x: cursor, y: GROUND - 4, w: span, h: 12, kind: "bridge" });
      gap(span);
      const land = floor(ri(rng, 300, 460), "steel");
      scatterFences(land);
      grunt(land);
      furnish(land);
    } else if (roll < 0.68) {
      const land = floor(ri(rng, 460, 680), chunk < 2 ? "moss" : "steel");
      scatterTrees(land);
      scatterFences(land);
      grunt(land);
      if (rng() > 0.4) grunt(land);
      furnish(land);
      if (chunk === 2) checks.push({ x: land.x + 48, y: land.y, sector: "THE WIRE" });
    } else if (roll < 0.84) {
      const land = floor(ri(rng, 380, 520), "steel");
      scatterFences(land);
      plats.push({ x: land.x + ri(rng, 70, land.w - 140), y: GROUND - 32, w: 58, h: 32, kind: "wreck" });
      grunt(land, 40);
      spawns.push({ kind: "sac", x: land.x + land.w - 80, y: land.y });
      furnish(land);
    } else {
      const land = floor(ri(rng, 420, 600), "moss");
      scatterTrees(land);
      const bx = land.x + ri(rng, 80, land.w - 80);
      spawns.push({ kind: "blob", x: bx, y: land.y, minX: land.x + 20, maxX: land.x + land.w - 20 });
      if (rng() > 0.5) {
        spawns.push({ kind: "flyer", x: land.x + land.w * 0.5, y: 100, baseY: 96 });
      }
      furnish(land);
    }
  }

  if (!checks.some((c) => c.sector === "THE WIRE")) {
    const pad = plats.find((p) => (p.kind === "moss" || p.kind === "steel") && p.x > 640);
    if (pad) checks.push({ x: pad.x + 36, y: pad.y, sector: "THE WIRE" });
  }

  const arenaX = cursor;
  const arena = floor(1280, "steel");
  checks.push({ x: arena.x + 80, y: GROUND, sector: "MAW LINE" });
  const gate = arena.x + 160;
  const lockL = arena.x + 40;
  const lockR = arena.x + arena.w - 40;
  spawns.push({
    kind: "boss",
    x: arena.x + 460,
    y: GROUND,
    minX: arena.x + 220,
    maxX: arena.x + arena.w - 260,
  });
  plats.push({ x: arena.x + 240, y: GROUND - 52, w: 130, h: 10, kind: "ledge" });
  plats.push({ x: arena.x + 460, y: GROUND - 98, w: 110, h: 8, kind: "oneway" });
  plats.push({ x: arena.x + 760, y: GROUND - 46, w: 18, h: 46, kind: "wall" });
  plats.push({ x: arena.x + 860, y: GROUND - 52, w: 120, h: 10, kind: "ledge" });

  const guns: PickupKind[] = ["laser", "bomb", "life", "flame"];
  const pads = plats.filter((p) => (p.kind === "moss" || p.kind === "steel") && p.x > 700 && p.x < arenaX - 80);
  guns.forEach((kind, i) => {
    const pad = pads[Math.min(pads.length - 1, Math.floor(((i + 1) / (guns.length + 1)) * pads.length))] ?? arena;
    pickups.push({ x: pad.x + Math.min(pad.w - 40, 80 + i * 30), y: pad.y - 28, kind });
  });

  checks.sort((a, b) => a.x - b.x);

  return {
    seed,
    width: cursor + 40,
    gate,
    lockL,
    lockR,
    plats,
    spawns,
    pickups,
    checks,
    trees,
    fences,
  };
}
