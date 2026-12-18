import test from "node:test";
import assert from "node:assert/strict";
import { playback } from "../src/index.ts";
import type { artwork } from "../examples/dragon/art.ts";
import { createClimb } from "../examples/dragon/model.ts";
import { demonstration } from "../examples/dragon/replay.ts";
import { createScene } from "../examples/dragon/scene.ts";
import { birthY, defaultLevel } from "../examples/dragon/level.ts";

test("camera, rocks, gate and transformation reuse the same sprite slots", async () => {
  type Art = Awaited<ReturnType<typeof artwork>>;
  const art = {} as Art;
  for (const key of ["river", "cascade", "cliffs", "petal", "mist", "gate", "stone", "rock",
    "fish", "dragon", "ripple", "bubble"] as const) {
    art[key] = { width: 40, height: 40 } as HTMLCanvasElement;
  }
  const scene = createScene(art);
  const slots = scene.stage.sprites.slice();
  const sprite = (key: keyof Art) => slots.find(s => s.image === art[key])!;
  const game = await createClimb(2026);
  scene.sync(game.state, 0);
  assert.equal(sprite("fish").y, 800 - birthY(defaultLevel));
  assert.equal(sprite("stone").y, 700);
  assert.ok(!sprite("dragon").visible);
  for (const [input] of playback(await demonstration(2026))) {
    game.step(input);
    scene.sync(game.state, game.state.tick / 60);
  }
  assert.ok(sprite("gate").visible && sprite("dragon").visible && !sprite("fish").visible);
  assert.equal(slots.length, scene.stage.sprites.length);
  assert.ok(slots.every((s, i) => s === scene.stage.sprites[i] && Number.isFinite(s.rotation)));
  game.dispose();
});
