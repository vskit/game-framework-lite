import type { Artwork } from "./scene.ts";

type Brush = CanvasRenderingContext2D;
const ink = "#10394c";

function shape(c: Brush, path: string, fill: string, outline = 0) {
  const p = new Path2D(path);
  c.fillStyle = fill;
  c.fill(p);
  if (outline) {
    c.strokeStyle = ink;
    c.lineWidth = outline;
    c.stroke(p);
  }
}

function oval(c: Brush, x: number, y: number, w: number, h: number, color: string) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
  c.fillStyle = color;
  c.fill();
}

function island(c: Brush, x: number, y: number, turn: number) {
  c.save();
  c.translate(x, y);
  c.scale(turn, 1);
  oval(c, 0, 0, 78, 117, "#99f0cb88");
  oval(c, 0, 0, 65, 102, "#e3fff1");
  oval(c, 0, 0, 60, 96, "#f4bf67");
  oval(c, 0, -8, 58, 84, "#ffe6a0");
  oval(c, 4, 3, 39, 63, "#9fc859");
  for (const [px, py] of [[20, -36], [26, 28]] as const) {
    c.save();
    c.translate(px, py);
    for (let i = 0; i < 7; i++) {
      c.rotate(Math.PI * 2 / 7);
      shape(c, "M0 0Q8 -21 32 -9Q20 -10 15 -3L13 -7L11 -2Z", i % 2 ? "#127c60" : "#38ae64");
    }
    oval(c, 0, 0, 5, 5, "#ffe178");
    c.restore();
  }
  c.restore();
}

function sea(c: Brush) {
  c.translate(-200, -320);
  const water = c.createLinearGradient(0, 0, 400, 640);
  water.addColorStop(0, "#25c6b3");
  water.addColorStop(0.56, "#0da8b4");
  water.addColorStop(1, "#147eac");
  c.fillStyle = water;
  c.fillRect(0, 0, 400, 640);
  c.fillStyle = "#ffffff0c";
  c.fillRect(145, 0, 110, 640);
}

function waves(c: Brush) {
  c.translate(-200, -336);
  for (let i = 0; i < 100; i++) {
    const y = (i * 127) % 672;
    const x = (i * 173) % 405 + 3 * Math.sin(i + y / 24);
    oval(c, x, y, 3 + (i % 9), 1.5, i % 3 ? "#d8ffff48" : "#09517822");
  }
  c.setLineDash([7, 17]);
  c.lineWidth = 1.5;
  c.strokeStyle = "#eeffff60";
  c.beginPath();
  for (const x of [145, 255]) {
    c.moveTo(x, 0);
    c.lineTo(x, 672);
  }
  c.stroke();
  c.setLineDash([]);
}

function letter(c: Brush) {
  oval(c, 0, 12, 27, 9, "#03628477");
  c.rotate(-0.12);
  shape(c, "M-22 -15H22V15H-22Z", "#ffc245", 3);
  shape(c, "M-22 -15L0 2L22 -15Z", "#fff3c3", 2);
  oval(c, 0, 2, 5, 5, "#ef5947");
  shape(c, "M25 -29L27 -21L34 -19L27 -17L25 -10L23 -17L16 -19L23 -21Z", "#fff9c5");
}

function reef(c: Brush) {
  oval(c, 0, 10, 33, 16, "#a4f8e4");
  shape(c, "M-28 12L-19 -11L-5 -24L13 -19L28 7L16 19L-12 21Z", "#24475b", 3);
  shape(c, "M-18 -10L-5 -22L11 -17L22 3L2 -5L-11 8Z", "#597783");
  shape(c, "M-7 -12L-1 -12L-1 1L-7 1Z", "#ff8a68");
  oval(c, -4, 7, 3.5, 3.5, "#ff8a68");
}

function boat(c: Brush) {
  oval(c, 4, 9, 26, 41, "#09517d88");
  shape(c, "M0 -47Q34 -18 19 35Q0 43 -19 35Q-34 -18 0 -47Z", "#ff714e", 3);
  shape(c, "M0 -39Q26 -16 15 29H-15Q-26 -16 0 -39Z", "#fff4d4", 2);
  shape(c, "M-15 -9Q0 -22 15 -9L13 13H-13Z", "#63d8e2", 3);
  shape(c, "M-14 1H14V19H-14Z", "#ffb941", 2);
  shape(c, "M-10 30H10V42H-10Z", ink);
}

/** Rasterize each illustration once. GPU adapters upload these individual textures. */
function image(width: number, height: number, draw: (c: Brush) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width * 2;
  canvas.height = height * 2;
  const c = canvas.getContext("2d")!;
  c.setTransform(2, 0, 0, 2, width, height);
  c.lineJoin = "round";
  draw(c);
  return { image: canvas, width, height };
}

export function illustrations(): Artwork {
  return {
    sea: image(400, 640, sea),
    waves: image(400, 672, waves),
    left: image(160, 240, c => island(c, 0, 0, 1)),
    right: image(160, 240, c => island(c, 0, 0, -1)),
    letter: image(80, 80, letter),
    reef: image(72, 64, reef),
    boat: image(72, 112, boat),
    foam: image(12, 22, c => oval(c, 0, 0, 5, 10, "#d5ffff88")),
  };
}
