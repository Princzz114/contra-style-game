import { GROUND } from "@/game/const";
import { buildLevel } from "@/game/gen";

export type PlatKind = "moss" | "steel" | "rail" | "oneway" | "wreck" | "bridge" | "ledge" | "wall";

export type Plat = {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PlatKind;
};

export type PickupKind = "spread" | "laser" | "flame" | "bomb" | "life";

export type Spawn = {
  kind: "grunt" | "flyer" | "blob" | "turret" | "sac" | "boss";
  x: number;
  y: number;
  minX?: number;
  maxX?: number;
  baseY?: number;
};

export type Check = { x: number; y: number; sector: string };

export type LevelMeta = {
  seed: number;
  width: number;
  gate: number;
  lockL: number;
  lockR: number;
};

export const PLATS: Plat[] = [];
export const SPAWNS: Spawn[] = [];
export const PICKUPS: { x: number; y: number; kind: PickupKind }[] = [];
export const CHECKS: Check[] = [{ x: 72, y: GROUND, sector: "BLACKWOOD" }];
export const TREES: number[] = [];
export const FENCES: number[] = [];

let meta: LevelMeta = { seed: 1, width: 6000, gate: 4900, lockL: 4740, lockR: 5940 };

export function levelMeta() {
  return meta;
}

export function loadLevel(seed: number) {
  const built = buildLevel(seed);
  PLATS.splice(0, PLATS.length, ...built.plats);
  SPAWNS.splice(0, SPAWNS.length, ...built.spawns);
  PICKUPS.splice(0, PICKUPS.length, ...built.pickups);
  CHECKS.splice(0, CHECKS.length, ...built.checks);
  TREES.splice(0, TREES.length, ...built.trees);
  FENCES.splice(0, FENCES.length, ...built.fences);
  meta = {
    seed: built.seed,
    width: built.width,
    gate: built.gate,
    lockL: built.lockL,
    lockR: built.lockR,
  };
  return meta;
}

export const AMMO: Record<"spread" | "laser" | "flame", number> = {
  spread: 42,
  laser: 30,
  flame: 70,
};

export const SCORE: Record<Spawn["kind"], number> = {
  grunt: 200,
  flyer: 300,
  blob: 400,
  turret: 800,
  sac: 100,
  boss: 8000,
};
