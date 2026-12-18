import test from "node:test";
import assert from "node:assert/strict";
import { FixedStep } from "../src/index.ts";
import { summary } from "../examples/dragon/model.ts";
import { demonstration } from "../examples/dragon/replay.ts";
import { session } from "../examples/dragon/session.ts";
import { classic } from "./classic.ts";

test("replay includes revival but excludes waiting, pauses and stray live taps", async () => {
  const live = await session(2026, undefined, classic);
  live.input("right");
  live.step();
  live.pause(true);
  live.input("left");
  live.step();
  assert.equal(live.state.tick, 1);
  live.pause(false);
  for (let i = 0; i < 120; i++) live.step();
  assert.equal(live.state.phase, "lost");
  live.input("revive");
  live.step();
  assert.equal(live.state.phase, "ready");
  live.step();
  live.input("left");
  for (let i = 0; i < 120; i++) live.step();
  const tape = live.tape();
  assert.deepEqual(tape.commands.map(c => c.input), ["right", "revive", "left"]);
  const copy = await session(1, tape, classic);
  for (let i = 0; i < tape.ticks; i++) {
    copy.input("right");
    copy.step();
  }
  assert.ok(copy.finished);
  assert.deepEqual(summary(live.state), summary(copy.state));
  live.dispose();
  copy.dispose();
});

test("classic demonstration reaches the gate in 371 ticks with 27 jumps", async () => {
  const tape = await demonstration(2026, classic);
  const run = await session(2026, tape, classic);
  for (let i = 0; i < 400; i++) run.step();
  assert.equal(run.state.tick, 371);
  assert.equal(run.state.jumps, 27);
  assert.equal(run.state.phase, "won");
  run.dispose();
});

test("dragon: 30, 60 and 144 Hz hosts and four-tick benchmark agree at the gate", async () => {
  const tape = await demonstration(2026);
  const benchmark = await session(2026, tape);
  for (let frame = 0; frame < Math.ceil(tape.ticks / 4); frame++) {
    for (let i = 0; i < 4; i++) benchmark.step();
  }
  const expected = summary(benchmark.state);
  benchmark.dispose();
  for (const rate of [30, 60, 144]) {
    const run = await session(2026, tape);
    const clock = new FixedStep();
    for (let frame = 0; frame < (tape.ticks / 60 + 1) * rate; frame++) clock.advance(1 / rate, run.step);
    assert.deepEqual(summary(run.state), expected);
    run.dispose();
  }
});
