import assert from "node:assert/strict";
import test from "node:test";
import { player, viewOf } from "../examples/dragon/player.ts";
import { session } from "../examples/dragon/session.ts";
import { demonstration } from "../examples/dragon/replay.ts";
import { ROWS } from "../examples/dragon/model.ts";
import { playback } from "../src/index.ts";

test("player services share live scores and sound preferences but ignore demo runs", async () => {
  const sounds: string[] = [];
  const audio = { play: (cue: string) => sounds.push(cue), unlock() {}, dispose() {} };
  let raw: string | null = null;
  const store = { getItem: () => raw, setItem: (_: string, data: string) => { raw = data; } };
  const user = player(store, audio);
  const tape = await demonstration(2026);
  const demo = await session(2026, tape);
  for (let i = 0; i < tape.ticks; i++) user.step(demo);
  assert.equal(viewOf(demo), "replayEnd");
  assert.equal(raw, null);
  assert.deepEqual(sounds, []);
  demo.dispose();
  const run = await session(2026);
  for (const [input] of playback(tape)) {
    if (input) run.input(input);
    user.step(run);
  }
  assert.equal(viewOf(run), "won");
  assert.equal(sounds.at(-1), "won");
  user.toggleSound();
  assert.deepEqual(player(store, audio).profile, { best: ROWS, sound: false });
  run.dispose();
});
