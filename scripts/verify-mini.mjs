import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { device } from "../tests/mini-device.ts";
import { demonstration } from "../examples/dragon/replay.ts";
import { ROWS } from "../examples/dragon/model.ts";
import { notes } from "../examples/dragon/player.ts";
import { textureNames } from "../examples/dragon/scene.ts";
import { poses, sheet } from "../examples/dragon/sheet.ts";

// Run the exact bundled entry in a fresh JS realm with one platform namespace.
// Canvas and PNG decoding are real; API events and the display clock are driven here.
const tape = await demonstration(2026);
const screens = process.argv.includes("--screens");
if (screens) await mkdir(".tools/screens", { recursive: true });
async function check(name, apiName, compileType) {
  const path = file => `dist/${name}/${file}`;
  const read = file => readFile(path(file), "utf8");
  assert.equal(JSON.parse(await read("project.config.json")).compileType, compileType);
  assert.equal(JSON.parse(await read("game.json")).deviceOrientation, "portrait");
  const d = device();
  d.info.pixelRatio = 1;
  if (apiName === "wx") {
    d.api.getWindowInfo = () => d.info;
    d.api.getMenuButtonBoundingClientRect = () => ({ bottom: 40 });
    d.api.getSystemInfoSync = () => { throw new Error("Unexpected legacy call"); };
  }
  const tap = (x, y) => {
    const p = apiName === "wx" ? { clientX: x, clientY: y } : { screenX: x, screenY: y };
    d.events.touch({ touches: [p], changedTouches: [p] });
  };
  const canvas = createCanvas(400, 844);
  const ctx = canvas.getContext("2d");
  const fillText = ctx.fillText.bind(ctx);
  ctx.fillText = (text, x, y) => { d.labels.push(text); fillText(text, x, y); };
  const draw = ctx.drawImage.bind(ctx);
  const seen = new Set();
  ctx.drawImage = (texture, ...args) => {
    if (args.length === 8) {
      assert.equal(texture.width, sheet.width);
      assert.equal(texture.height, sheet.height);
      if (poses.some(p => p.x === args[0] && p.y === args[1])) seen.add(args[0]);
    }
    draw(texture.bitmap, ...args);
  };
  let screensCreated = 0;
  d.api.createCanvas = () => { screensCreated++; return canvas; };
  const images = [];
  d.api.createImage = () => ({
    set src(value) {
      assert.equal(screensCreated, 1);
      images.push(loadImage(path(value)).then(image => {
        this.bitmap = image;
        this.width = image.width;
        this.height = image.height;
        this.onload();
      }));
    },
  });
  runInNewContext(await read("game.js"), {
    [apiName]: d.api, requestAnimationFrame: d.clock.request, cancelAnimationFrame: d.clock.cancel,
  }, { filename: path("game.js"), timeout: 5000 });
  const flush = () => new Promise(resolve => setImmediate(resolve));
  // AssetManager schedules loaders in a microtask. Wait until they register
  // the decodes before taking Promise.all's snapshot of the pending images.
  await Promise.resolve();
  assert.equal(images.length, textureNames.length);
  await Promise.all(images);
  await flush();
  let ms = 0;
  const frame = (dt = 1000 / 60) => d.frame(ms += dt);
  frame();
  assert.ok(d.labels.includes("示范"), d.labels.join(","));
  const first = canvas.toBuffer("image/png");
  if (screens) await writeFile(`.tools/screens/${name}-ready.png`, first);
  for (let i = 0; i < 16; i++) frame();

  tap(65, 510);
  frame();
  assert.ok(d.effects.includes("audio/jump.wav"));
  d.events.hide();
  assert.equal(d.frames.size, 0);
  d.events.show();
  frame(20_000);
  assert.ok(d.labels.includes("已暂停"));
  tap(120, 695);
  for (let i = 0; i < 20; i++) frame(125);
  assert.ok(d.labels.includes("原关复活"));
  tap(120, 695);
  frame();
  assert.ok(d.labels.includes("示范"));
  tap(255, 76);
  frame();
  assert.ok(d.labels.includes("声音关"));
  assert.equal(d.store.size, 1);
  const saved = [...d.store.values()][0];
  tap(342, 76);
  await flush();
  for (let i = 0; i < Math.ceil(tape.ticks / 6); i++) frame(100);
  assert.ok(d.labels.includes("回放 · 跃门化龙"), d.labels.join(","));
  assert.ok(d.labels.includes(`越过 ${ROWS} 道 · 跳跃 ${tape.commands.length} 次 · 复活 0 次`));
  assert.equal([...d.store.values()][0], saved);
  assert.equal(screensCreated, 1);
  assert.equal(seen.size, poses.length, "Not all swimming frames were rendered");
  const end = canvas.toBuffer("image/png");
  if (screens) await writeFile(`.tools/screens/${name}-won.png`, end);
  for (const cue of Object.keys(notes)) {
    const audio = await readFile(path(`audio/${cue}.wav`));
    assert.equal(audio.toString("ascii", 0, 4), "RIFF");
    assert.equal(audio.readUInt32LE(40), audio.length - 44);
  }
  console.log(`${name}: ${images.length} PNG, touch / suspend / revive / save / demo OK`);
  return { first, end };
}

const wechat = await check("wechat", "wx", "minigame");
const douyin = await check("douyin", "tt", "game");
assert.ok(wechat.first.equals(douyin.first) && wechat.end.equals(douyin.end), "Platform render mismatch");
console.log("Native host simulation: ready and victory frames match");
