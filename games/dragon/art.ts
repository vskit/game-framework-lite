import { AssetManager, seededRandom, type Scope } from "../../src/index.ts";
import { HEIGHT, WIDTH } from "./model.ts";
import { frames, poses, sheet } from "./sheet.ts";

type Ink = CanvasRenderingContext2D;

function paint(width: number, height: number, draw: (ctx: Ink) => void) {
  const image = document.createElement("canvas");
  image.width = width;
  image.height = height;
  draw(image.getContext("2d")!);
  return image;
}

async function load(url: URL) {
  const image = new Image();
  image.src = url.href;
  await image.decode();
  return paint(image.naturalWidth, image.naturalHeight, ctx => ctx.drawImage(image, 0, 0));
}

function river(ctx: Ink) {
  const depth = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  depth.addColorStop(0, "#134952");
  depth.addColorStop(0.23, "#3ba9a8");
  depth.addColorStop(0.51, "#167e88");
  depth.addColorStop(0.85, "#0b515f");
  depth.addColorStop(1, "#082e3d");
  ctx.fillStyle = depth;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const light = ctx.createLinearGradient(0, 0, WIDTH, 0);
  light.addColorStop(0, "#022d3ae0");
  light.addColorStop(0.25, "#a6e9d81a");
  light.addColorStop(0.55, "#b9fbe244");
  light.addColorStop(0.8, "#a6e9d811");
  light.addColorStop(1, "#012c36cc");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const random = seededRandom(444);
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = i % 3 ? "#eeffed0a" : "#0034460d";
    ctx.fillRect(random() * WIDTH, 0, 1 + random() ** 3 * 52, HEIGHT);
  }
}

function cascade(ctx: Ink) {
  const random = seededRandom(822);
  for (let i = 0; i < 340; i++) {
    const x = random() * WIDTH;
    const y = random() * HEIGHT;
    const length = 25 + random() ** 2 * 440;
    ctx.strokeStyle = i % 5 === 0 ? "#ddfff935" : "#dcfff419";
    ctx.lineWidth = 1 + random() ** 4 * 9;
    for (const start of [y, y - HEIGHT]) {
      ctx.beginPath();
      ctx.moveTo(x, start);
      ctx.bezierCurveTo(x - 10, start + length * 0.4, x + 14, start + length * 0.6, x, start + length);
      ctx.stroke();
    }
  }
}

function cliffs(ctx: Ink) {
  const random = seededRandom(77);
  for (let side = 0; side < 2; side++) {
    ctx.save();
    if (side) { ctx.translate(WIDTH, 0); ctx.scale(-1, 1); }
    for (let i = 0; i < 18; i++) {
      const y = i * 90;
      const tip = 8 + random() * 37;
      for (const top of [y, y - HEIGHT]) {
        ctx.save();
        ctx.translate(0, top);
        ctx.fillStyle = "#91dedb79";
        ctx.beginPath();
        ctx.ellipse(0, 66, tip + 13, 93, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = i % 2 ? "#133d42" : "#1e4b4a";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(tip, 28);
        ctx.lineTo(tip * 0.6, 110);
        ctx.lineTo(0, 145);
        ctx.fill();
        ctx.fillStyle = "#517665";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(tip, 28);
        ctx.lineTo(0, 54);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }
}

function ripple(ctx: Ink) {
  ctx.strokeStyle = "#e3fff0af";
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(68, 43, 36 + i * 12, 16 + i * 7, 0, Math.PI * (1 + i * 0.1), 2 * Math.PI);
    ctx.stroke();
  }
  ctx.fillStyle = "#edffefac";
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.arc(23 + (i * 37) % 92, 44 + (i * 19) % 35, 2 + i % 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function release(image: HTMLCanvasElement) {
  image.width = image.height = 0;
}

export async function artwork(scope: Scope, progress?: (n: number, total: number) => void) {
  const urls = {
    fish: new URL("./assets/koifish.webp", import.meta.url),
    gate: new URL("./assets/dragon_gate.webp", import.meta.url),
    dragon: new URL("./assets/dragon.webp", import.meta.url),
    stone: new URL("./assets/stone1.webp", import.meta.url),
    rock: new URL("./assets/stone3.webp", import.meta.url),
  };
  const inputs = new AssetManager(load, release);
  const assets = await inputs.acquireGroup(scope, Object.values(urls), progress);
  const get = (name: keyof typeof urls) => assets.get(urls[name])!;
  const textures = paintTextures(paint, { fish: get("fish"), stone: get("stone"), rock: get("rock") });
  scope.defer(() => Object.values(textures).forEach(release));
  return { gate: get("gate"), dragon: get("dragon"), ...textures };
}

// Web draws these once on startup. The mini-game builder bakes them into PNGs.
export function paintTextures<T>(paint: (width: number, height: number, draw: (ctx: Ink) => void) => T,
  source: { fish: HTMLCanvasElement; stone: CanvasImageSource; rock: CanvasImageSource }) {
  return {
    river: paint(WIDTH, HEIGHT, river),
    cascade: paint(WIDTH, HEIGHT, cascade),
    cliffs: paint(WIDTH, HEIGHT, cliffs),
    mist: paint(240, 240, ctx => {
      const glow = ctx.createRadialGradient(120, 120, 0, 120, 120, 120);
      glow.addColorStop(0, "#fff8b99a");
      glow.addColorStop(1, "#fff8b900");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 240, 240);
    }),
    sheet: paint(sheet.width, sheet.height, ctx => {
      // Bend the tail in strips without shifting the head or the collision center.
      poses.forEach((pose, i) => {
        for (let y = 0; y < source.fish.height; y++) {
          const bend = Math.round((i - 2) * 3.5 * Math.max(0, (y - 48) / 64) ** 2);
          ctx.drawImage(source.fish, 0, y, source.fish.width, 1, pose.x + 8 + bend, pose.y + y, 48, 1);
        }
      });
      for (const key of ["stone", "rock"] as const) {
        const r = frames[key];
        ctx.drawImage(source[key], r.x, r.y, r.width, r.height);
      }
      ctx.save();
      ctx.translate(frames.ripple.x, frames.ripple.y);
      ripple(ctx);
      ctx.restore();
      ctx.save();
      ctx.translate(frames.bubble.x, frames.bubble.y);
      ctx.strokeStyle = "#e1fff8a6";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(8, 8, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#f0fffcd9";
      ctx.fillRect(4, 4, 4, 4);
      ctx.restore();
      ctx.save();
      ctx.translate(frames.petal.x, frames.petal.y);
      ctx.fillStyle = "#ffb58f";
      ctx.beginPath();
      ctx.moveTo(2, 18);
      ctx.quadraticCurveTo(3, 1, 28, 3);
      ctx.quadraticCurveTo(22, 22, 2, 18);
      ctx.fill();
      ctx.restore();
      ctx.translate(frames.glint.x + 10, frames.glint.y + 10);
      ctx.fillStyle = "#ffe796";
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        ctx.lineTo(0, -10);
        ctx.quadraticCurveTo(1, -1, 10, 0);
        ctx.rotate(Math.PI / 2);
      }
      ctx.fill();
    }),
  };
}
