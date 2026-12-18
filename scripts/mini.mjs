import { mkdir, rm, writeFile } from "node:fs/promises";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { build } from "vite";
import { paintTextures } from "../examples/dragon/art.ts";
import { textureNames } from "../examples/dragon/scene.ts";
import { notes } from "../examples/dragon/player.ts";

const targets = {
  wechat: { api: "wx", compileType: "minigame", appid: process.env.WX_APPID || "touristappid" },
  douyin: { api: "tt", compileType: "game", appid: process.env.TT_APPID || "" },
};

// Mono PCM, with an envelope matching the Web Audio cues. No runtime synthesizer.
function wave(frequencies) {
  const rate = 16000;
  const count = Math.ceil(rate * (0.3 + (frequencies.length - 1) * 0.09));
  const out = Buffer.alloc(44 + count * 2);
  out.write("RIFF", 0);
  out.writeUInt32LE(out.length - 8, 4);
  out.write("WAVEfmt ", 8);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(1, 22);
  out.writeUInt32LE(rate, 24);
  out.writeUInt32LE(rate * 2, 28);
  out.writeUInt16LE(2, 32);
  out.writeUInt16LE(16, 34);
  out.write("data", 36);
  out.writeUInt32LE(count * 2, 40);
  for (let i = 0; i < count; i++) {
    let sum = 0;
    frequencies.forEach((hz, j) => {
      const t = i / rate - j * 0.09;
      if (t >= 0 && t < 0.3) sum += Math.sin(2 * Math.PI * hz * t) * Math.min(t / 0.012, 1) * Math.exp(-22 * t);
    });
    out.writeInt16LE(Math.round(sum * 3200), 44 + i * 2);
  }
  return out;
}

async function assets() {
  const files = new Map();
  const load = name => loadImage(`examples/dragon/assets/${name}.webp`);
  const [fish, stone, rock, gate, dragon] = await Promise.all(
    ["koifish", "stone1", "stone3", "dragon_gate", "dragon"].map(load),
  );
  const textures = paintTextures((width, height, draw) => {
    const canvas = createCanvas(width, height);
    draw(canvas.getContext("2d"));
    return canvas;
  }, { fish, stone, rock });
  const sources = { ...textures, gate, dragon };
  for (const key of textureNames) {
    const image = sources[key];
    const divisor = key === "river" ? 4 : ["cascade", "cliffs", "mist"].includes(key) ? 2 : 1;
    const canvas = createCanvas(image.width / divisor, image.height / divisor);
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    files.set(`images/${key}.png`, canvas.toBuffer("image/png"));
  }
  for (const [key, frequencies] of Object.entries(notes)) files.set(`audio/${key}.wav`, wave(frequencies));
  return files;
}

async function bundle(api) {
  const result = await build({
    configFile: false, publicDir: false, logLevel: "error",
    define: { __MINI__: api },
    build: {
      target: "es2018", write: false, modulePreload: false,
      rolldownOptions: {
        input: "examples/dragon/mini-entry.ts",
        output: { format: "iife", entryFileNames: "game.js" },
      },
    },
  });
  const [entry] = result.output;
  if (result.output.length !== 1 || entry.type !== "chunk" || entry.imports.length || entry.dynamicImports.length ||
    entry.moduleIds.some(id => /\/(web|node_modules|examples\/tide)\//.test(id.replaceAll("\\", "/"))) ||
    /\b(document|window|HTMLCanvasElement|WebGLRenderer|XMLHttpRequest)\b|import\.meta/.test(entry.code)) {
    throw new Error(`Unexpected dependencies in ${api} game.js`);
  }
  return entry.code;
}

const names = process.argv.slice(2);
if (!names.length) names.push(...Object.keys(targets));
for (const name of names) {
  if (!Object.hasOwn(targets, name)) throw new Error(`Unknown mini-game target: ${name}`);
}
const common = await assets();
const json = value => JSON.stringify(value, null, 2) + "\n";
for (const name of names) {
  const { api, compileType, appid } = targets[name];
  const folder = `dist/${name}`;
  const files = new Map(common);
  files.set("game.js", await bundle(api));
  files.set("game.json", json({ deviceOrientation: "portrait", showStatusBar: false }));
  files.set("project.config.json", json({
    projectname: `dragon-${name}`, compileType, appid, setting: { es6: false },
  }));
  // Only update generated files. In particular, keep IDE private configuration.
  await Promise.all(["images", "audio"].map(dir => mkdir(`${folder}/${dir}`, { recursive: true })));
  await Promise.all([...files].map(([path, data]) => writeFile(`${folder}/${path}`, data)));
  // Remove only the six obsolete 0.5 build outputs now packed into sheet.png.
  for (const key of ["fish", "rock", "stone", "ripple", "bubble", "petal"]) {
    await rm(`${folder}/images/${key}.png`, { force: true });
  }
  const bytes = [...files.values()].reduce((sum, file) => sum + Buffer.byteLength(file), 0);
  console.log(`${folder}: ${bytes} bytes, game.js ${Buffer.byteLength(files.get("game.js"))} bytes`);
}
