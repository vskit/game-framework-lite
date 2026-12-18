import assert from "node:assert/strict";
import test from "node:test";
import { result } from "../examples/tide/model.ts";
import { createPilot } from "../examples/tide/pilot.ts";

test("a paused live session replays independently at another display rate", async () => {
  const player = await createPilot(2026);
  player.frame(5);
  assert.equal(player.state.tick, 0);
  player.steer(0);
  player.frame(1 / 30);
  player.toggle();
  player.frame(3);
  assert.equal(player.state.tick, 2);
  player.toggle();
  player.steer(2);
  for (let i = 0; i < 700; i++) player.frame(1 / 30);
  assert.notEqual(player.state.phase, "sailing");
  const recording = player.recording();
  assert.equal(recording.ticks, player.state.tick);
  assert.equal(recording.commands.length, 2);
  const replay = await createPilot(recording.seed, recording);
  replay.steer(1);
  for (let i = 0; i < 3360; i++) replay.frame(1 / 144);
  assert.deepEqual(result(replay.state), result(player.state));
  assert.equal(replay.state.x, player.state.x);
  replay.dispose();
  player.dispose();
});
