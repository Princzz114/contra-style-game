import {
  drawBanner,
  drawBullet,
  drawDarkCone,
  drawEnemy,
  drawFloats,
  drawHud,
  drawParts,
  drawPickup,
  drawPlayer,
  drawVignette,
  drawWorld,
  drawForeground,
} from "@/game/art";
import { VH, VW } from "@/game/const";
import { loadSprites } from "@/game/sprites";
import type { Game } from "@/game/sim";

const reduce =
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const SCALE = 2;

export function render(ctx: CanvasRenderingContext2D, g: Game) {
  loadSprites();
  const mag = reduce ? 0 : g.shake;
  const sx = (Math.random() - 0.5) * mag;
  const sy = (Math.random() - 0.5) * mag;
  const cam = g.camX;

  if (ctx.canvas.width !== VW * SCALE || ctx.canvas.height !== VH * SCALE) {
    ctx.canvas.width = VW * SCALE;
    ctx.canvas.height = VH * SCALE;
  }
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.clearRect(0, 0, VW, VH);

  ctx.save();
  ctx.translate(sx, sy);
  drawWorld(ctx, g);
  ctx.save();
  ctx.translate(-cam, 0);
  for (const pk of g.pickups) {
    if (!pk.taken) drawPickup(ctx, pk.x, pk.y, pk.kind, g.t);
  }
  for (const e of g.enemies) drawEnemy(ctx, e, g.t);
  drawPlayer(ctx, g.player, g.player.muzzle, g.t);
  if (g.mate.joined) drawPlayer(ctx, g.mate, g.mate.muzzle, g.t);
  for (const b of g.bullets) drawBullet(ctx, b);
  drawParts(ctx, g.parts);
  drawFloats(ctx, g.floats);
  ctx.restore();
  drawForeground(ctx, g);
  ctx.restore();

  if (g.banner === "THREAT DETECTED" && g.bannerT > 1.15) {
    const px = g.player.x - cam + sx;
    const py = g.player.y - 18 + sy;
    drawDarkCone(ctx, px, py, g.player.aimX || 1, g.player.aimY, 0.78);
  }

  drawVignette(ctx);
  if (g.flash > 0) {
    ctx.fillStyle = `rgba(255,40,48,${Math.min(0.45, g.flash)})`;
    ctx.fillRect(0, 0, VW, VH);
  }
  if (g.phase !== "title") {
    drawBanner(ctx, g.banner, g.bannerT);
    drawHud(ctx, g);
    if (g.t < 4.2 && g.player.x < 220) {
      drawHint(ctx);
    }
  }
}

function drawHint(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "rgba(7,8,12,0.55)";
  ctx.fillRect(VW / 2 - 228, VH - 28, 456, 16);
  ctx.font = "600 10px Outfit, ui-sans-serif, system-ui, sans-serif";
  ctx.fillStyle = "#e7e2d6";
  ctx.textAlign = "center";
  ctx.fillText("P1 A D  W AIM  SPACE JUMP  J FIRE  Q GUN    P2 ARROWS  ENTER FIRE  0 GUN", VW / 2, VH - 17);
  ctx.textAlign = "left";
}

export { VH, VW };
