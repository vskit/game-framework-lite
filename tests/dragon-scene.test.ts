import test from "node:test";
import assert from "node:assert/strict";
import { playback } from "../src/index.ts";
import { createClimb } from "../examples/dragon/model.ts";
import { demonstration } from "../examples/dragon/replay.ts";
import { createScene, textureNames, type Artwork } from "../examples/dragon/scene.ts";
import { frames, poses } from "../examples/dragon/sheet.ts";
import { birthY, defaultLevel } from "../examples/dragon/level.ts";
import { openRecording, recording } from "../examples/dragon/debug.ts";
import { classic } from "./classic.ts";

test("rewinding from victory reproduces fish pose, foam and every visible passing spark", async () => {
  const art = {} as Artwork<{ width: number; height: number }>;
  for (const name of textureNames) art[name] = { width: 40, height: 40 };
  const scene = createScene(art, classic.rows.length);
  const tape = await demonstration(2026, classic);
  const cursor = await openRecording(recording(classic, tape));
  const render = (seconds: number) => {
    scene.sync(cursor.state, seconds);
    return structuredClone(scene.stage.sprites.filter(s => s.visible));
  };
  await cursor.request({ op: "seek", tick: 35 });
  const before = render(0.5);
  assert.ok(scene.stage.sprites.some(s => s.region === frames.glint && s.visible && s.opacity! < 1));
  await cursor.request({ op: "seek", tick: tape.ticks });
  render(12);
  await cursor.request({ op: "seek", tick: 35 });
  assert.deepEqual(render(99), before);
  cursor.dispose();
});

test("camera, rocks, gate and transformation reuse the same sprite slots", async () => {
  type Art = Artwork<{ width: number; height: number }>;
  const art = {} as Art;
  for (const key of textureNames) art[key] = { width: 40, height: 40 };
  const scene = createScene(art);
  const slots = scene.stage.sprites.slice();
  const sprite = (key: keyof Art) => slots.find(s => s.image === art[key])!;
  const game = await createClimb(2026);
  scene.sync(game.state, 0);
  const fish = slots.find(s => s.region && poses.includes(s.region))!;
  assert.equal(fish.y, 800 - birthY(defaultLevel));
  assert.equal(slots.find(s => s.region === frames.stone)!.y, 700);
  assert.equal(new Set(slots.map(s => s.image)).size, 7);
  assert.ok(!sprite("dragon").visible);
  let flashes = 0;
  for (const [input] of playback(await demonstration(2026))) {
    game.step(input);
    scene.sync(game.state, game.state.tick / 60);
    if (game.state.lastClear?.tick === game.state.tick) {
      assert.ok(slots.some(s => s.visible && s.region === frames.glint));
      flashes++;
    }
  }
  assert.equal(flashes, defaultLevel.rows.length);
  assert.ok(sprite("gate").visible && sprite("dragon").visible && !fish.visible);
  assert.equal(slots.length, scene.stage.sprites.length);
  assert.ok(slots.every((s, i) => s === scene.stage.sprites[i] && Number.isFinite(s.rotation)));
  game.dispose();
});
