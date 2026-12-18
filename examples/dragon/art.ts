import { seededRandom } from "../../src/index.ts";
import { HEIGHT, WIDTH } from "./model.ts";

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

export async function artwork() {
  const [fish, gate, dragon, stone, rock] = await Promise.all([
    load(new URL("./assets/koifish.webp", import.meta.url)),
    load(new URL("./assets/dragon_gate.webp", import.meta.url)),
    load(new URL("./assets/dragon.webp", import.meta.url)),
    load(new URL("./assets/stone1.webp", import.meta.url)),
    load(new URL("./assets/stone3.webp", import.meta.url)),
  ]);
  return { fish, gate, dragon, stone, rock, ...paintTextures(paint) };
}

// Web draws these once on startup. The mini-game builder bakes them into PNGs.
export function paintTextures<T>(paint: (width: number, height: number, draw: (ctx: Ink) => void) => T) {
  return {
    river: paint(WIDTH, HEIGHT, river),
    cascade: paint(WIDTH, HEIGHT, cascade),
    cliffs: paint(WIDTH, HEIGHT, cliffs),
    ripple: paint(136, 80, ripple),
    mist: paint(240, 240, ctx => {
      const glow = ctx.createRadialGradient(120, 120, 0, 120, 120, 120);
      glow.addColorStop(0, "#fff8b99a");
      glow.addColorStop(1, "#fff8b900");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 240, 240);
    }),
    bubble: paint(16, 16, ctx => {
      ctx.strokeStyle = "#e1fff8a6";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(8, 8, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#f0fffcd9";
      ctx.fillRect(4, 4, 4, 4);
    }),
    petal: paint(30, 22, ctx => {
      ctx.fillStyle = "#ffb58f";
      ctx.beginPath();
      ctx.moveTo(2, 18);
      ctx.quadraticCurveTo(3, 1, 28, 3);
      ctx.quadraticCurveTo(22, 22, 2, 18);
      ctx.fill();
    }),
  };
}
