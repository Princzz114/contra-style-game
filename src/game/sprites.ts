export type Sheet = {
  img: HTMLImageElement;
  cols: number;
  rows: number;
  foot: number;
  body: number;
};

const SPECS = {
  idle: { src: "/sprites/hero-idle.png?v=smooth", cols: 1, rows: 1, foot: 243, body: 230 },
  run: { src: "/sprites/hero-run.png?v=smooth", cols: 2, rows: 2, foot: 178, body: 163 },
  jump: { src: "/sprites/hero-jump.png?v=smooth", cols: 2, rows: 2, foot: 178, body: 163 },
  crouch: { src: "/sprites/hero-crouch.png?v=smooth", cols: 1, rows: 1, foot: 243, body: 230 },
  aimup: { src: "/sprites/hero-aimup.png?v=smooth", cols: 1, rows: 1, foot: 243, body: 230 },
  grunt: { src: "/sprites/grunt-run.png?v=smooth", cols: 2, rows: 2, foot: 178, body: 163 },
  boss: { src: "/sprites/boss.png?v=smooth", cols: 1, rows: 1, foot: 260, body: 201 },
} as const;

export type SheetName = keyof typeof SPECS;

const cache: Partial<Record<SheetName, Sheet>> = {};
const loadedSrc: Partial<Record<SheetName, string>> = {};

export function loadSprites() {
  if (typeof Image === "undefined") return;
  (Object.keys(SPECS) as SheetName[]).forEach((key) => {
    const spec = SPECS[key];
    if (loadedSrc[key] === spec.src && cache[key]) return;
    loadedSrc[key] = spec.src;
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      cache[key] = { img, cols: spec.cols, rows: spec.rows, foot: spec.foot, body: spec.body };
    };
    img.src = spec.src;
  });
}

export function sheet(name: SheetName) {
  return cache[name];
}

export function drawSheet(
  ctx: CanvasRenderingContext2D,
  s: Sheet,
  frame: number,
  worldX: number,
  footY: number,
  targetBody: number,
  flip: boolean,
) {
  const sw = s.img.width / s.cols;
  const sh = s.img.height / s.rows;
  const col = frame % s.cols;
  const row = Math.floor(frame / s.cols) % s.rows;
  const scale = targetBody / s.body;
  const dw = sw * scale;
  const dh = sh * scale;
  const top = footY - s.foot * scale;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (flip) {
    ctx.translate(worldX, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(s.img, col * sw, row * sh, sw, sh, -dw / 2, top, dw, dh);
  } else {
    ctx.drawImage(s.img, col * sw, row * sh, sw, sh, worldX - dw / 2, top, dw, dh);
  }
  ctx.restore();
}
