import { VH, VW } from "@/game/const";
import { FENCES, PLATS, TREES, levelMeta, type PickupKind, type Plat } from "@/game/level";
import { PAL } from "@/game/palette";
import { drawSheet, sheet } from "@/game/sprites";
import type { Bullet, Enemy, Floater, Game, Part, Player } from "@/game/sim";

function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function circ(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, c: string) {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.6, r), 0, Math.PI * 2);
  ctx.fill();
}

function label(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: "left" | "center" | "right" = "left",
) {
  ctx.save();
  ctx.font = `600 ${size}px Outfit, ui-sans-serif, system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "top";
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawPine(ctx: CanvasRenderingContext2D, x: number, ground: number, h: number, c: string, trunk: string) {
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath();
  ctx.ellipse(x + 2, ground - 1, h * 0.2, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = trunk;
  ctx.fillRect(x - h * 0.03, ground - h * 0.22, h * 0.06, h * 0.22);
  const layers: [number, number, string][] = [
    [0.78, 0.34, c],
    [0.58, 0.26, "#1e4a36"],
    [0.4, 0.18, "#2f6a48"],
  ];
  for (const [cy, rx, color] of layers) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, ground - h * (cy + 0.28));
    ctx.lineTo(x + h * rx, ground - h * (cy - 0.08));
    ctx.lineTo(x - h * rx, ground - h * (cy - 0.08));
    ctx.closePath();
    ctx.fill();
  }
}

function ridge(ctx: CanvasRenderingContext2D, cam: number, speed: number, base: number, amp: number, color: string) {
  ctx.beginPath();
  ctx.moveTo(-30, VH);
  for (let x = -40; x <= VW + 40; x += 16) {
    const w = x + cam * speed;
    const y =
      base -
      Math.sin(w * 0.008) * amp -
      Math.sin(w * 0.021 + 1.4) * amp * 0.45 -
      Math.sin(w * 0.004) * amp * 0.3;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VW + 30, VH);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

const GROUND_Y = 214;

function drawFence(ctx: CanvasRenderingContext2D, x: number, y: number) {
  if (x < -30 || x > VW + 30) return;
  ctx.strokeStyle = "#8a8074";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 26);
  ctx.moveTo(x + 18, y);
  ctx.lineTo(x + 18, y - 22);
  ctx.moveTo(x, y - 8);
  ctx.lineTo(x + 18, y - 10);
  ctx.moveTo(x, y - 16);
  ctx.lineTo(x + 18, y - 18);
  ctx.stroke();
}

function smoothstep(p: number, a: number, b: number) {
  if (p <= a) return 0;
  if (p >= b) return 1;
  const t = (p - a) / (b - a);
  return t * t * (3 - 2 * t);
}

function biomeWeights(cam: number) {
  const p = cam / Math.max(1, levelMeta().width);
  const forest = 1 - smoothstep(p, 0.16, 0.34);
  const ruins = smoothstep(p, 0.14, 0.3) * (1 - smoothstep(p, 0.42, 0.56));
  const rail = smoothstep(p, 0.4, 0.54) * (1 - smoothstep(p, 0.68, 0.82));
  const cave = smoothstep(p, 0.64, 0.8);
  return { forest, ruins, rail, cave };
}

function scrollBand(
  cam: number,
  spacing: number,
  speed: number,
  draw: (sx: number, worldX: number) => void,
) {
  const origin = cam * speed;
  const start = Math.floor(origin / spacing) * spacing - spacing;
  for (let wx = start; wx < origin + VW + spacing * 2; wx += spacing) {
    draw(wx - origin, wx);
  }
}

function drawBush(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.55, h, 0, 0, Math.PI * 2);
  ctx.ellipse(x - w * 0.38, y + h * 0.25, w * 0.36, h * 0.7, 0, 0, Math.PI * 2);
  ctx.ellipse(x + w * 0.4, y + h * 0.2, w * 0.34, h * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawRuin(ctx: CanvasRenderingContext2D, x: number, base: number, seed: number) {
  const h = 36 + hash(seed) * 58;
  const w = 18 + hash(seed + 3) * 28;
  const body = ctx.createLinearGradient(x, base - h, x, base);
  body.addColorStop(0, "#6a645c");
  body.addColorStop(1, "#2a2622");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(x, base);
  ctx.lineTo(x, base - h * 0.72);
  ctx.lineTo(x + w * 0.25, base - h);
  ctx.lineTo(x + w * 0.55, base - h * 0.78);
  ctx.lineTo(x + w, base - h * (0.45 + hash(seed + 1) * 0.4));
  ctx.lineTo(x + w, base);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(20,16,14,0.45)";
  ctx.fillRect(x + 4, base - h * 0.42, 5, 8);
  ctx.fillRect(x + w * 0.45, base - h * 0.28, 4, 7);
}

export function drawWorld(ctx: CanvasRenderingContext2D, g: Game) {
  const cam = g.camX;
  const bio = biomeWeights(cam);

  const sky = ctx.createLinearGradient(0, 0, 0, VH);
  sky.addColorStop(0, "#1a1030");
  sky.addColorStop(0.22, "#3a2a62");
  sky.addColorStop(0.48, "#e36a3a");
  sky.addColorStop(0.7, "#f0b06a");
  sky.addColorStop(0.86, "#7ea06a");
  sky.addColorStop(1, "#1c2a22");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VW, VH);

  if (bio.forest > 0.02) {
    ctx.save();
    ctx.globalAlpha = bio.forest * 0.28;
    const wash = ctx.createLinearGradient(0, 40, 0, 200);
    wash.addColorStop(0, "rgba(40,90,50,0)");
    wash.addColorStop(1, "#1d6a3c");
    ctx.fillStyle = wash;
    ctx.fillRect(0, 40, VW, 170);
    ctx.restore();
  }
  if (bio.cave > 0.02) {
    ctx.save();
    ctx.globalAlpha = bio.cave * 0.78;
    const cave = ctx.createLinearGradient(0, 0, 0, VH);
    cave.addColorStop(0, "#120814");
    cave.addColorStop(0.45, "#2a1030");
    cave.addColorStop(1, "#3a1020");
    ctx.fillStyle = cave;
    ctx.fillRect(0, 0, VW, VH);
    ctx.restore();
  }

  const sunX = 400 - cam * 0.02;
  const sun = ctx.createRadialGradient(sunX, 58, 2, sunX, 58, 70);
  sun.addColorStop(0, "rgba(255,244,210,0.95)");
  sun.addColorStop(0.25, "rgba(255,170,80,0.45)");
  sun.addColorStop(1, "rgba(255,120,60,0)");
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(sunX, 58, 70, 0, Math.PI * 2);
  ctx.fill();
  circ(ctx, sunX, 58, 11, "#fff4d8");

  for (let i = 0; i < 7; i++) {
    const sx = ((i * 150 - cam * 0.05) % (VW + 200) + VW + 200) % (VW + 200) - 90;
    ctx.fillStyle = i % 2 ? "rgba(255,210,170,0.22)" : "rgba(255,236,220,0.16)";
    ctx.beginPath();
    ctx.ellipse(sx, 36 + (i % 3) * 16, 62 + (i % 3) * 10, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(sx + 28, 40 + (i % 3) * 16, 36, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ridge(ctx, cam, 0.06, 148, 26, bio.cave > 0.4 ? "#1a1020" : "#2a2048");
  ridge(ctx, cam, 0.12, 168, 20, bio.cave > 0.4 ? "#241428" : "#3a3058");
  ridge(ctx, cam, 0.2, 188, 14, bio.forest > 0.4 ? "#1a4030" : "#243044");

  ctx.save();
  ctx.globalAlpha = 0.55 * bio.forest + 0.2;
  scrollBand(cam, 34, 0.16, (sx, wx) => {
    if (sx < -40 || sx > VW + 40) return;
    drawPine(ctx, sx, 176, 28 + hash(wx) * 26, "#163428", "#0c1612");
  });
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = Math.max(0.15, bio.forest);
  scrollBand(cam, 46, 0.28, (sx, wx) => {
    if (sx < -50 || sx > VW + 50) return;
    drawPine(ctx, sx, 206, 48 + hash(wx + 2) * 40, "#1c5a38", "#102016");
  });
  scrollBand(cam, 58, 0.36, (sx, wx) => {
    if (sx < -40 || sx > VW + 40) return;
    drawBush(ctx, sx, 198, 16 + hash(wx) * 10, 8 + hash(wx + 5) * 5, hash(wx) > 0.5 ? "#145032" : "#0e3824");
  });
  ctx.restore();

  if (bio.ruins > 0.04) {
    ctx.save();
    ctx.globalAlpha = bio.ruins;
    scrollBand(cam, 78, 0.24, (sx, wx) => {
      if (sx < -70 || sx > VW + 70) return;
      drawRuin(ctx, sx, 208, wx);
    });
    ctx.restore();
  }

  if (bio.rail > 0.04) {
    ctx.save();
    ctx.globalAlpha = bio.rail;
    scrollBand(cam, 120, 0.22, (sx, wx) => {
      if (sx < -80 || sx > VW + 80) return;
      ctx.fillStyle = "#1a222e";
      ctx.fillRect(sx, 168, 70, 40);
      ctx.fillStyle = hash(wx) > 0.5 ? "rgba(255,190,110,0.55)" : "rgba(140,200,255,0.35)";
      ctx.fillRect(sx + 8, 176, 10, 8);
      ctx.fillRect(sx + 24, 176, 10, 8);
      ctx.fillRect(sx + 40, 176, 10, 8);
      ctx.fillStyle = "#0e141c";
      ctx.beginPath();
      ctx.arc(sx + 16, 208, 6, 0, Math.PI * 2);
      ctx.arc(sx + 52, 208, 6, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.strokeStyle = "rgba(180,190,200,0.35)";
    ctx.lineWidth = 1;
    scrollBand(cam, 90, 0.3, (sx) => {
      if (sx < -10 || sx > VW + 10) return;
      ctx.beginPath();
      ctx.moveTo(sx, 150);
      ctx.lineTo(sx, 210);
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(0, 162);
    ctx.lineTo(VW, 168);
    ctx.stroke();
    ctx.restore();
  }

  if (bio.cave > 0.04) {
    ctx.save();
    ctx.globalAlpha = bio.cave;
    const ceil = ctx.createLinearGradient(0, 0, 0, 90);
    ceil.addColorStop(0, "#140810");
    ceil.addColorStop(1, "rgba(20,8,16,0)");
    ctx.fillStyle = ceil;
    ctx.fillRect(0, 0, VW, 96);
    scrollBand(cam, 26, 0.14, (sx, wx) => {
      const h = 16 + hash(wx) * 34;
      ctx.fillStyle = "#1a1018";
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + 8, h);
      ctx.lineTo(sx + 16, 0);
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();
  }

  ctx.save();
  ctx.globalAlpha = 0.35 + bio.forest * 0.65;
  scrollBand(cam, 72, 0.5, (sx, wx) => {
    if (sx < -70 || sx > VW + 70) return;
    drawPine(ctx, sx, 214, 78 + hash(wx + 9) * 46, "#0c3422", "#07140e");
    if (hash(wx + 6) > 0.45) drawBush(ctx, sx + 18, 206, 18, 9, "#0a2818");
  });
  ctx.restore();

  const mist = ctx.createLinearGradient(0, 150, 0, 214);
  mist.addColorStop(0, "rgba(20,16,28,0)");
  mist.addColorStop(1, "rgba(12,16,18,0.28)");
  ctx.fillStyle = mist;
  ctx.fillRect(0, 150, VW, 70);

  for (let i = 0; i < 10; i++) {
    const speed = 10 + hash(i) * 16;
    const sx = ((hash(i + 40) * VW - cam * 0.06 + g.t * speed) % (VW + 30) + VW + 30) % (VW + 30) - 10;
    const y = 30 + hash(i + 9) * 90 + Math.sin(g.t * 0.6 + i) * 5;
    circ(ctx, sx, y, 1.2, "rgba(255,220,180,0.45)");
  }

  drawPits(ctx, cam, g.t);
  for (const tree of TREES) {
    const sx = tree - cam;
    if (sx < -50 || sx > VW + 50) continue;
    drawPine(ctx, sx, GROUND_Y, 58 + hash(tree) * 28, "#1e6a40", "#142214");
    drawBush(ctx, sx + 16, GROUND_Y - 6, 14, 8, "#143c28");
  }
  for (const fx of FENCES) drawFence(ctx, fx - cam, GROUND_Y);
  for (const plat of PLATS) drawPlat(ctx, plat, cam, g.t);
}

export function drawForeground(ctx: CanvasRenderingContext2D, g: Game) {
  const cam = g.camX;
  const floors = PLATS.filter((p) => p.kind === "moss" || p.kind === "steel" || p.kind === "rail");
  ctx.save();
  ctx.lineWidth = 1.4;
  ctx.lineCap = "round";
  for (let sx = -6; sx < VW + 8; sx += 6) {
    const wx = cam + sx;
    let on = false;
    for (const f of floors) {
      if (wx > f.x + 4 && wx < f.x + f.w - 4 && f.y >= GROUND_Y - 2) {
        on = true;
        break;
      }
    }
    if (!on) continue;
    const n = Math.floor(wx / 6);
    const h = 7 + hash(n) * 16;
    const lean = (hash(n + 4) - 0.5) * 8;
    ctx.strokeStyle = hash(n + 2) > 0.45 ? "#12341f" : "#2a6a38";
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(sx, VH - 1);
    ctx.quadraticCurveTo(sx + lean * 0.3, VH - h * 0.55, sx + lean, VH - h);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPits(ctx: CanvasRenderingContext2D, cam: number, t: number) {
  const floors = PLATS.filter((p) => p.kind === "moss" || p.kind === "steel" || p.kind === "rail").sort((a, b) => a.x - b.x);
  for (let i = 0; i < floors.length - 1; i++) {
    const a = floors[i];
    const b = floors[i + 1];
    if (!a || !b) continue;
    const x0 = a.x + a.w;
    const x1 = b.x;
    if (x1 - x0 < 24) continue;
    const sx = x0 - cam;
    const sw = x1 - x0;
    if (sx > VW || sx + sw < 0) continue;
    const pit = ctx.createLinearGradient(0, 210, 0, VH);
    pit.addColorStop(0, "#1a0608");
    pit.addColorStop(0.35, "#ff6a22");
    pit.addColorStop(1, "#3a060c");
    ctx.fillStyle = pit;
    ctx.fillRect(sx, 214, sw, VH - 214);
    ctx.beginPath();
    const crest = 226;
    ctx.moveTo(sx, VH);
    for (let px = 0; px <= sw; px += 6) {
      const wave = Math.sin(t * 2.4 + px * 0.11 + i) * 3 + Math.sin(t * 4 + px * 0.05) * 1.4;
      ctx.lineTo(sx + px, crest + wave);
    }
    ctx.lineTo(sx + sw, VH);
    ctx.closePath();
    const glow = ctx.createLinearGradient(0, 220, 0, 250);
    glow.addColorStop(0, "#ffe1a0");
    glow.addColorStop(0.35, "#ff5a1a");
    glow.addColorStop(1, "rgba(255,60,20,0)");
    ctx.fillStyle = glow;
    ctx.fill();
    const light = ctx.createRadialGradient(sx + sw / 2, 232, 4, sx + sw / 2, 232, sw * 0.7);
    light.addColorStop(0, "rgba(255,170,80,0.45)");
    light.addColorStop(1, "rgba(255,80,20,0)");
    ctx.fillStyle = light;
    ctx.fillRect(sx - 20, 190, sw + 40, 50);
  }
}

function drawPlat(ctx: CanvasRenderingContext2D, p: Plat, cam: number, t: number) {
  const x = p.x - cam;
  if (x > VW || x + p.w < 0) return;
  if (p.kind === "bridge") {
    ctx.strokeStyle = "#c4a27a";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, p.y + 2);
    ctx.quadraticCurveTo(x + p.w / 2, p.y + 14, x + p.w, p.y + 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, p.y + 8);
    ctx.quadraticCurveTo(x + p.w / 2, p.y + 18, x + p.w, p.y + 8);
    ctx.stroke();
    for (let i = 4; i < p.w - 4; i += 9) {
      const sag = Math.sin((i / p.w) * Math.PI) * 4;
      ctx.fillStyle = i % 18 === 4 ? "#d7b48a" : "#8d6844";
      ctx.beginPath();
      ctx.roundRect(x + i, p.y + sag, 6, 4, 1);
      ctx.fill();
    }
    ctx.fillStyle = "#6a5340";
    ctx.fillRect(x, p.y - 2, 3, 18);
    ctx.fillRect(x + p.w - 3, p.y - 2, 3, 18);
    return;
  }
  if (p.kind === "oneway" || p.kind === "ledge") {
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(x + p.w / 2, p.y + 12, p.w * 0.4, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    const slab = ctx.createLinearGradient(x, p.y, x, p.y + 10);
    slab.addColorStop(0, p.kind === "ledge" ? "#f4f7fb" : "#d7f0bf");
    slab.addColorStop(0.45, p.kind === "ledge" ? "#8ea0b8" : "#5d8a48");
    slab.addColorStop(1, p.kind === "ledge" ? "#2c3646" : "#2c4a28");
    ctx.fillStyle = slab;
    ctx.beginPath();
    ctx.roundRect(x, p.y, p.w, p.kind === "ledge" ? 10 : 7, 4);
    ctx.fill();
    ctx.strokeStyle = p.kind === "ledge" ? "rgba(180,230,255,0.55)" : "rgba(255,255,255,0.35)";
    ctx.stroke();
    return;
  }
  if (p.kind === "wall") {
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.fillRect(x + 2, p.y + p.h - 2, p.w, 6);
    const stone = ctx.createLinearGradient(x, p.y, x + p.w, p.y);
    stone.addColorStop(0, "#6d645c");
    stone.addColorStop(0.5, "#3a342e");
    stone.addColorStop(1, "#231e1a");
    ctx.fillStyle = stone;
    ctx.beginPath();
    ctx.roundRect(x, p.y + 6, p.w, p.h - 6, 2);
    ctx.fill();
    ctx.fillStyle = "#c8beb2";
    ctx.beginPath();
    ctx.roundRect(x - 3, p.y, p.w + 6, 8, 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.moveTo(x + p.w * 0.45, p.y + 10);
    ctx.lineTo(x + p.w * 0.6, p.y + p.h - 4);
    ctx.stroke();
    return;
  }
  if (p.kind === "wreck") {
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath();
    ctx.ellipse(x + p.w / 2, p.y + p.h, p.w * 0.4, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createLinearGradient(x, p.y, x, p.y + p.h);
    body.addColorStop(0, "#5c4034");
    body.addColorStop(1, "#241610");
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.roundRect(x, p.y + 6, p.w, p.h - 6, 6);
    ctx.fill();
    ctx.fillStyle = "#1a120e";
    ctx.beginPath();
    ctx.roundRect(x + 8, p.y + 10, 16, 8, 2);
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      const h = 8 + Math.sin(t * 8 + i + p.x) * 4;
      const flame = ctx.createLinearGradient(0, p.y - h, 0, p.y + 4);
      flame.addColorStop(0, "rgba(255,220,120,0)");
      flame.addColorStop(1, i % 2 ? "#ffb020" : "#ff4d3a");
      ctx.fillStyle = flame;
      ctx.fillRect(x + 10 + i * 12, p.y - h, 4, h + 4);
    }
    return;
  }
  const bodyH = Math.min(VH - p.y, 86);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath();
  ctx.ellipse(x + p.w / 2, p.y + 6, p.w * 0.46, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (p.kind === "moss") {
    const dirt = ctx.createLinearGradient(0, p.y, 0, p.y + bodyH);
    dirt.addColorStop(0, "#6a4a32");
    dirt.addColorStop(0.3, "#3a2418");
    dirt.addColorStop(1, "#1a100c");
    ctx.fillStyle = dirt;
    ctx.beginPath();
    ctx.roundRect(x, p.y + 4, p.w, bodyH - 4, 4);
    ctx.fill();
    const turf = ctx.createLinearGradient(0, p.y - 2, 0, p.y + 10);
    turf.addColorStop(0, "#d7f0a8");
    turf.addColorStop(0.45, "#5d9a42");
    turf.addColorStop(1, "#245028");
    ctx.fillStyle = turf;
    ctx.beginPath();
    ctx.roundRect(x - 1, p.y - 2, p.w + 2, 10, 4);
    ctx.fill();
    ctx.strokeStyle = "#1a4020";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 6; i < p.w - 4; i += 7) {
      const h = 4 + hash(p.x + i) * 7;
      ctx.moveTo(x + i, p.y + 1);
      ctx.quadraticCurveTo(x + i + 2, p.y - h * 0.4, x + i + (hash(i) - 0.5) * 4, p.y - h);
    }
    ctx.stroke();
    return;
  }
  const face = ctx.createLinearGradient(0, p.y, 0, p.y + bodyH);
  face.addColorStop(0, p.kind === "rail" ? "#3a4558" : "#4a5568");
  face.addColorStop(0.2, "#232a36");
  face.addColorStop(1, "#10141c");
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.roundRect(x, p.y + 3, p.w, bodyH - 3, 3);
  ctx.fill();
  const lip = ctx.createLinearGradient(0, p.y - 1, 0, p.y + 8);
  lip.addColorStop(0, "#f2f5f8");
  lip.addColorStop(0.4, "#9aa6b8");
  lip.addColorStop(1, "#3c4656");
  ctx.fillStyle = lip;
  ctx.beginPath();
  ctx.roundRect(x, p.y - 1, p.w, 7, 3);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fillRect(x + 6, p.y + 12, p.w - 12, 2);
  if (p.kind === "rail") {
    ctx.fillStyle = "#141820";
    ctx.beginPath();
    ctx.roundRect(x + 6, p.y + 18, p.w - 12, 22, 4);
    ctx.fill();
    for (let i = 12; i < p.w - 16; i += 16) {
      ctx.fillStyle = hash(p.x + i) > 0.45 ? "rgba(255,196,120,0.75)" : "rgba(150,210,255,0.4)";
      ctx.beginPath();
      ctx.roundRect(x + i, p.y + 22, 8, 12, 2);
      ctx.fill();
    }
    for (const wx of [16, p.w / 2, p.w - 20]) {
      circ(ctx, x + wx, p.y + 52, 8, "#0c1016");
      circ(ctx, x + wx, p.y + 52, 3.5, "#d5dde8");
    }
    const ember = 4 + Math.sin(t * 6 + p.x) * 2;
    ctx.fillStyle = "#ff6a22";
    ctx.fillRect(x + p.w - 8, p.y + 8, 3, ember);
  }
}

function drawPlayerBlocks(ctx: CanvasRenderingContext2D, p: Player, muzzle: number) {
  const x = Math.round(p.x);
  const y = Math.round(p.y);
  const f = p.facing;
  const bob = p.grounded && Math.abs(p.vx) > 12 && !p.crouch ? Math.sin(p.runT * 14) : 0;
  const crouch = p.crouch ? 8 : 0;
  const leg = p.grounded && !p.crouch && Math.abs(p.vx) > 12 ? Math.sin(p.runT * 14) * 3 : 0;
  const air = !p.grounded;
  if (air) {
    rect(ctx, x - 6, y - 10 - bob, 4, 5, PAL.oliveD);
    rect(ctx, x + 2, y - 10 - bob, 4, 5, PAL.oliveD);
  } else if (p.crouch) {
    rect(ctx, x - 7, y - 6, 5, 6, PAL.oliveD);
    rect(ctx, x + 2, y - 6, 5, 6, PAL.oliveD);
  } else {
    rect(ctx, x - 6, y - 12 + leg, 4, 12 - leg, PAL.oliveD);
    rect(ctx, x + 2, y - 12 - leg, 4, 12 + leg, PAL.oliveD);
  }
  const bodyTop = y - 24 + crouch - bob;
  rect(ctx, x - 7, bodyTop, 14, 14 - crouch, PAL.olive);
  rect(ctx, x - 6, bodyTop - 8, 12, 8, "#2a3140");
  rect(ctx, x - 5, bodyTop - 6, 8, 2, PAL.cyan);
  const sy = y - (p.crouch ? 14 : 20) - bob;
  const sx = x + f * 3;
  const ang = Math.atan2(p.aimY, p.aimX);
  const kick = muzzle > 0 ? 2 : 0;
  for (let i = 2; i < 13 - kick; i++) {
    rect(ctx, sx + Math.cos(ang) * i, sy + Math.sin(ang) * i, 2, 2, PAL.gun);
  }
}

export function drawPlayer(ctx: CanvasRenderingContext2D, p: Player, muzzle: number, t: number) {
  if (!p.joined || !p.alive) return;
  ctx.save();
  if (p.iframes > 0 && Math.floor(t * 18) % 2 === 0) ctx.globalAlpha = 0.4;
  if (p.slot === 1) ctx.filter = "hue-rotate(190deg) saturate(1.35)";
  const aimUp = p.aimY < -0.45 && !p.crouch;
  const name = p.crouch ? "crouch" : aimUp ? "aimup" : !p.grounded ? "jump" : Math.abs(p.vx) > 12 ? "run" : "idle";
  const hero = sheet(name);
  const frame = !p.grounded ? (p.vy < 0 ? 1 : 2) : Math.floor(p.runT * 12) % 4;
  if (hero) drawSheet(ctx, hero, frame, p.x, p.y, p.crouch ? 38 : 50, p.facing < 0);
  else drawPlayerBlocks(ctx, p, muzzle);
  if (muzzle > 0) {
    const chest = p.crouch ? 16 : aimUp ? 42 : 28;
    const tip = aimUp ? 16 : 22;
    const mx = p.x + p.facing * (p.crouch ? 10 : 8) + p.aimX * tip;
    const my = p.y - chest + p.aimY * tip;
    circ(ctx, mx, my, 4, PAL.amber);
    circ(ctx, mx, my, 2, PAL.white);
  }
  ctx.restore();
}

function drawBoss(ctx: CanvasRenderingContext2D, e: Enemy, t: number, flash: boolean) {
  const x = e.x;
  const y = e.y;
  ctx.save();
  if (flash) ctx.filter = "brightness(2.6)";
  const boss = sheet("boss");
  if (boss) drawSheet(ctx, boss, 0, x, y, 118, e.facing < 0);
  else {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(e.facing, 1);
    ctx.fillStyle = "#4a2060";
    ctx.beginPath();
    ctx.ellipse(0, -54, 48, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2a1038";
    ctx.fillRect(-18, -40, 36, 28);
    const open = 6 + e.mouth * 10;
    ctx.fillStyle = "#1a0810";
    ctx.fillRect(-16, -28, 32, open);
    ctx.fillStyle = PAL.teeth;
    for (let i = -12; i <= 12; i += 6) ctx.fillRect(i, -28, 3, 4);
    ctx.fillStyle = "#6a2878";
    ctx.beginPath();
    ctx.ellipse(-34, -20 + Math.sin(t * 6) * 4, 16, 8, -0.4, 0, Math.PI * 2);
    ctx.ellipse(34, -16, 16, 8, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  const barW = 70;
  const sx = x - barW / 2;
  const sy = y - 108;
  rect(ctx, sx, sy, barW, 4, "#1a1014");
  rect(ctx, sx, sy, barW * Math.max(0, e.hp / e.max), 4, e.hp < e.max * 0.5 ? PAL.amber : PAL.crimson);
}

export function drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, t: number) {
  if (!e.alive) return;
  const flash = e.hurt > 0;
  if (e.kind === "boss") return drawBoss(ctx, e, t, flash);
  const x = Math.round(e.x);
  const y = Math.round(e.y);
  if (e.kind === "grunt") {
    const grunt = sheet("grunt");
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(x - 10, y - 2, 20, 3);
    if (grunt) {
      ctx.save();
      if (flash) ctx.filter = "brightness(3)";
      drawSheet(ctx, grunt, Math.floor(t * 8 + e.id) % 4, x, y, 54, e.facing < 0);
      ctx.restore();
      return;
    }
  }
  ctx.save();
  if (flash) ctx.filter = "brightness(2.2)";
  if (e.kind === "flyer") {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.65, 1.65);
    const wing = Math.sin(t * 18 + e.id) * 3;
    rect(ctx, -8, -3, 16, 7, PAL.steelD);
    rect(ctx, -3, -5, 8, 4, PAL.steel);
    rect(ctx, e.facing > 0 ? 4 : -8, -2, 4, 3, PAL.crimson);
    rect(ctx, -12, -6 + wing, 6, 2, PAL.cyanD);
    rect(ctx, 6, -6 - wing, 6, 2, PAL.cyanD);
    ctx.restore();
  } else if (e.kind === "blob" || e.kind === "sac") {
    const wob = Math.sin(t * 6 + e.id) * 2;
    ctx.fillStyle = e.kind === "sac" ? "#6a2030" : "#5a2870";
    ctx.beginPath();
    ctx.ellipse(x, y - 12 + wob, e.kind === "sac" ? 10 : 14, e.kind === "sac" ? 10 : 12, 0, 0, Math.PI * 2);
    ctx.fill();
    circ(ctx, x - 4, y - 14, 2, PAL.white);
    if (e.kind === "sac") circ(ctx, x, y - 18, 3, PAL.amber);
  } else if (e.kind === "turret") {
    rect(ctx, x - 12, y - 16, 24, 16, "#8a2428");
    rect(ctx, x - 14, y - 6, 28, 6, "#3a1014");
    ctx.save();
    ctx.translate(x, y - 12);
    ctx.rotate(Math.atan2(0, e.facing));
    rect(ctx, 0, -3, 16, 6, "#1a1e24");
    ctx.restore();
  } else {
    rect(ctx, x - 6, y - 28, 12, 22, "#8a3038");
    rect(ctx, x - 5, y - 36, 10, 8, "#2a241c");
  }
  ctx.restore();
}

const PICK_COLOR: Record<PickupKind, string> = {
  spread: "#7ef0ff",
  laser: "#d7e4ff",
  flame: "#ffb020",
  bomb: "#ff5a3a",
  life: "#9ed56a",
};

export function drawPickup(ctx: CanvasRenderingContext2D, x: number, y: number, kind: PickupKind, t: number) {
  const bob = Math.sin(t * 4 + x) * 3;
  ctx.save();
  ctx.translate(x, y + bob);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 16);
  glow.addColorStop(0, PICK_COLOR[kind]);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(8,10,16,0.85)";
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PICK_COLOR[kind];
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const letter = kind === "spread" ? "S" : kind === "laser" ? "L" : kind === "flame" ? "F" : kind === "bomb" ? "B" : "+";
  label(ctx, letter, 0, -6, 11, PICK_COLOR[kind], "center");
  ctx.restore();
}

export function drawBullet(ctx: CanvasRenderingContext2D, b: Bullet) {
  if (b.kind === "flame") {
    circ(ctx, b.x, b.y, b.r, b.life > 0.1 ? PAL.amber : PAL.crimson);
    return;
  }
  if (b.kind === "laser") {
    const ang = Math.atan2(b.vy, b.vx);
    for (let i = 0; i < 16; i++) rect(ctx, b.x - Math.cos(ang) * i, b.y - Math.sin(ang) * i, 2, 2, i < 4 ? PAL.white : "#d7e4ff");
    return;
  }
  if (b.kind === "spread") {
    circ(ctx, b.x, b.y, 3, PAL.cyan);
    return;
  }
  if (b.kind === "bomb") {
    circ(ctx, b.x, b.y, 4, PAL.steelD);
    rect(ctx, b.x - 1, b.y - 6, 2, 3, PAL.amber);
    return;
  }
  if (b.kind === "foe") {
    circ(ctx, b.x, b.y, 3, PAL.crimson);
    rect(ctx, b.x - 1, b.y - 1, 2, 2, PAL.amber);
    return;
  }
  rect(ctx, b.x - 3, b.y - 1, 6, 2, PAL.amber);
  rect(ctx, b.x - 1, b.y - 1, 2, 2, PAL.white);
}

export function drawParts(ctx: CanvasRenderingContext2D, parts: Part[]) {
  for (const p of parts) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    rect(ctx, p.x, p.y, p.s, p.s, p.color);
    ctx.globalAlpha = 1;
  }
}

export function drawFloats(ctx: CanvasRenderingContext2D, floats: Floater[]) {
  for (const f of floats) {
    ctx.globalAlpha = Math.max(0, f.life / f.max);
    label(ctx, f.text, f.x, f.y, 10, PAL.amber, "center");
    ctx.globalAlpha = 1;
  }
}

let light: HTMLCanvasElement | null = null;

export function drawDarkCone(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  ax: number,
  ay: number,
  amount: number,
) {
  if (typeof document === "undefined") return;
  if (!light) {
    light = document.createElement("canvas");
    light.width = VW;
    light.height = VH;
  }
  const l = light.getContext("2d");
  if (!l) return;
  l.setTransform(1, 0, 0, 1, 0, 0);
  l.clearRect(0, 0, VW, VH);
  l.fillStyle = `rgba(0,0,0,${amount})`;
  l.fillRect(0, 0, VW, VH);
  l.globalCompositeOperation = "destination-out";
  l.fillStyle = "#000";
  l.save();
  l.translate(px, py);
  l.rotate(Math.atan2(ay, ax));
  l.beginPath();
  l.moveTo(0, 0);
  l.lineTo(230, -64);
  l.lineTo(230, 64);
  l.closePath();
  l.fill();
  l.beginPath();
  l.arc(0, 0, 28, 0, Math.PI * 2);
  l.fill();
  l.restore();
  l.globalCompositeOperation = "source-over";
  ctx.drawImage(light, 0, 0);
}

export function drawBanner(ctx: CanvasRenderingContext2D, text: string, t: number) {
  if (!text || t <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, t);
  label(ctx, text, VW / 2, 78, 22, "#f4efe4", "center");
  ctx.restore();
}

export function drawHud(ctx: CanvasRenderingContext2D, g: Game) {
  const p = g.player;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(10, 8, VW - 20, g.mate.joined ? 42 : 32, 14);
  ctx.fillStyle = "rgba(8, 12, 22, 0.62)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.stroke();
  for (let i = 0; i < p.maxHealth; i++) {
    circ(ctx, 28 + i * 12, 22, 4, i < p.health ? "#ff4d55" : "rgba(255,255,255,0.18)");
  }
  label(ctx, `x${p.stock}`, 92, 15, 11, PAL.bone);
  const gun = p.weapon === "rifle" ? "RIFLE" : `${p.weapon.toUpperCase()} ${p.ammo}`;
  label(ctx, gun, 130, 15, 11, PAL.cyan);
  label(ctx, `B${p.bombs}`, 230, 15, 11, PAL.amber);
  label(ctx, g.sector, VW / 2, 15, 11, "#f4efe4", "center");
  label(ctx, String(g.score).padStart(6, "0"), VW - 28, 15, 12, PAL.bone, "right");
  if (g.mate.joined) {
    const m = g.mate;
    label(ctx, m.alive ? `P2 x${m.stock} ${m.weapon.toUpperCase()}` : "P2 DOWN", 24, 30, 10, "#9ad0ff");
  }
  ctx.restore();
}

export function drawVignette(ctx: CanvasRenderingContext2D) {
  const v = ctx.createRadialGradient(VW / 2, VH / 2, 80, VW / 2, VH / 2, 280);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.38)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, VW, VH);
}