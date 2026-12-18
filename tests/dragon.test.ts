import test from "node:test";
import assert from "node:assert/strict";
import { playback } from "../src/index.ts";
import { createClimb, hazard, summary } from "../examples/dragon/model.ts";
import { birthY, gateY, STONES } from "../examples/dragon/level.ts";
import { demonstration } from "../examples/dragon/replay.ts";
import { classic } from "./classic.ts";

const BIRTH = birthY(classic), GAP = classic.gap, GATE = gateY(classic), ROWS = classic.rows.length;

test("dragon: no drift before input, impulses reset, falling ends a run", async () => {
  const game = await createClimb(1, classic);
  const { state } = game;
  assert.equal(state.stones.size, ROWS * STONES);
  assert.equal(game.step(), false);
  assert.equal(game.step("revive"), false);
  assert.equal(state.tick, 0);
  game.step("left");
  const speed = state.fish.vy;
  game.step("right");
  assert.equal(state.fish.vy, speed);
  assert.equal(state.fish.x, 0);
  // Give the fish enough horizontal room to hit the bottom before the bank.
  state.fish.x = -200;
  for (let i = 0; i < 150; i++) game.step();
  assert.equal(state.reason, "fall");
  assert.equal(game.step("left"), false);
  assert.equal(game.step("revive"), true);
  assert.equal(state.fish.y, BIRTH);
  assert.equal(state.phase, "ready");
  game.dispose();
  assert.equal(state.stones.size, 0);
});

test("dragon: rock, bank, gate and checkpoint collisions", async () => {
  const game = await createClimb(4, classic);
  const { state } = game;
  const stone = state.stones.get(1)!.data;
  const hit = (x: number, y: number) => hazard({ x, y, vx: 0, vy: 0 }, state.stones, 0, classic);
  assert.equal(hit(stone.x + 30, stone.y), "stone");
  assert.equal(hit(390, 0), "bank");
  assert.equal(hit(-260, GATE), "miss");
  for (const [tap] of playback(await demonstration(4, classic))) {
    game.step(tap);
    if (state.passed) break;
  }
  assert.equal(state.passed, 1);
  for (let i = 0; i < 180; i++) game.step();
  assert.equal(game.step("revive"), true);
  assert.equal(state.camera.center.y, GAP);
  assert.equal(state.fish.y, BIRTH + GAP);
  assert.equal(state.revives, 1);
  game.dispose();
});

test("dragon: 100 seeded courses are beatable with real inputs and reproduce exactly", async () => {
  for (let seed = 0; seed < 100; seed++) {
    const tape = await demonstration(seed, classic);
    const game = await createClimb(seed, classic);
    const copy = await createClimb(seed, classic);
    for (const [tap] of playback(tape)) {
      const cameraY = game.state.camera.center.y;
      assert.ok(game.step(tap));
      assert.ok(game.state.camera.center.y >= cameraY);
      copy.step(tap);
    }
    assert.deepEqual(summary(copy.state), summary(game.state));
    assert.equal(game.state.phase, "won");
    assert.equal(game.state.passed, ROWS);
    assert.equal(game.step("revive"), false);
    game.dispose();
    copy.dispose();
  }
});
