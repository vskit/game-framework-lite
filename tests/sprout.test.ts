import assert from "node:assert/strict";
import test from "node:test";
import { createClimb, HZ, result, SLOTS } from "../examples/sprout/model.ts";
import { createSession, demonstration } from "../examples/sprout/session.ts";
import { createScene } from "../examples/sprout/scene.ts";

test("100 seeded climbs remain reachable with ordinary left/right commands", () => {
  for (let seed = 0; seed < 100; seed++) {
    const { expected, tape } = demonstration(seed);
    assert.equal(expected.stars, 24);
    const replay = createSession(seed, tape);
    replay.steer(-1);
    for (let i = 0; i < 4000 && !replay.done(); i++) replay.frame(1 / 144);
    assert.deepEqual(result(replay.state), expected);
    assert.equal(replay.state.islands.length, SLOTS);
  }
});

test("upward passes do not collide; edge landings launch but do not award a star", () => {
  const run = createClimb(2026);
  for (let i = 0; i < 48; i++) run.step(i === 0 ? [1] : i === 12 ? [0] : []);
  assert.equal(run.state.landed, 0);
  run.step([]);
  assert.equal(run.state.landed, 1);
  assert.equal(run.state.y, 92);
  assert.ok(run.state.vy > 0);
  assert.equal(run.state.stars, 0);
  assert.equal(run.state.islands[0]!.id, 1);
});

test("horizontal wrap and loss freeze; a paused run replays identically at 30 Hz", () => {
  const live = createSession(13);
  live.steer(-1);
  for (let i = 0; i < 41; i++) live.frame(1 / HZ);
  assert.equal(live.state.x, 395);
  live.pause(true);
  live.frame(10);
  assert.equal(live.state.tick, 41);
  live.pause(false);
  for (let i = 0; i < 60; i++) live.frame(1 / HZ);
  assert.equal(live.state.over, true);
  assert.equal(live.recording().ticks, 75);
  assert.equal(live.recording().commands.length, 2);
  const copy = createSession(13, live.recording());
  for (let i = 0; i < 60; i++) copy.frame(1 / 30);
  assert.deepEqual(copy.state, live.state);
});

test("scrolling and recycling islands reuse the same sprites and leave the simulation untouched", () => {
  const image = () => ({} as HTMLCanvasElement);
  const art = { sky: image(), sprout: image(), island: image(), star: image() };
  const scene = createScene(art);
  const slots = scene.stage.sprites.slice();
  const replay = createSession(2026, demonstration(2026).tape);
  scene.sync(replay.state, 0);
  assert.equal(replay.state.tick, 0);
  while (!replay.done()) {
    replay.frame(1 / 30);
    const before = result(replay.state);
    scene.sync(replay.state);
    assert.deepEqual(result(replay.state), before);
    assert.ok(slots.some(s => s.visible && s.image === art.island));
    assert.ok(slots.some(s => s.visible && s.image === art.sprout));
    assert.ok(slots.every((s, i) => scene.stage.sprites[i] === s));
  }
  assert.equal(scene.stage.sprites.length, slots.length);
  assert.ok(replay.state.camera > 2000);
});
