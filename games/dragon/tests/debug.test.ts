import assert from "node:assert/strict";
import test from "node:test";
import { openRecording, recording, snapshot } from "../debug.ts";
import { demonstration } from "../replay.ts";
import { session } from "../session.ts";
import stone from "../stone-73.replay.json" with { type: "json" };
import { classic } from "./classic.ts";

test("committed CLI recording hits a stone on frame 73, never on frame 72", async () => {
  const debug = await openRecording(stone);
  const before = await debug.request({ op: "seek", tick: 72 });
  assert.equal(before.phase, "flying");
  const hit = await debug.request({ op: "step" });
  assert.equal(hit.phase, "lost");
  assert.equal(hit.reason, "stone");
  assert.equal(hit.passed, 1);
  assert.equal(hit.tick, 73);
  assert.equal(hit.x.toFixed(4), "54.6960");
  assert.equal(hit.y.toFixed(4), "673.1672");
  debug.dispose();
});

test("invalid files are rejected before use, including legal-looking inputs after a loss", async () => {
  const base = { seed: 0, ticks: 2, commands: [{ tick: 0, input: "left" as const }] };
  const file = recording(classic, base);
  await assert.rejects(openRecording({ ...file, format: "dragon/0" }), /dragon\/1/);
  for (const invalid of [
    { seed: 3.3 }, { ticks: 100001 }, { commands: [{ tick: 2, input: "left" }] },
    { commands: [{ tick: 0, input: "cheat" }] }, { commands: [...base.commands, ...base.commands] },
    { commands: [{ tick: 1, input: "left" }, ...base.commands] }, { commands: [] }, { ticks: 500 },
  ]) await assert.rejects(openRecording({ ...file, tape: { ...base, ...invalid } }));
});

test("JSON import, seek, step and rewind reproduce the same detached snapshot", async () => {
  const tape = await demonstration(2026, classic);
  const debug = await openRecording(JSON.parse(JSON.stringify(recording(classic, tape))));
  const live = await session(2026, tape, classic);
  for (let i = 0; i < 120; i++) live.step();
  const at = await debug.request({ op: "seek", tick: 120 });
  assert.deepEqual(at, snapshot(live.state));
  at.fish.x = 999;
  at.stones[0]!.x = 999;
  assert.deepEqual(await debug.request({ op: "inspect" }), snapshot(live.state));
  const end = await debug.request({ op: "seek", tick: tape.ticks });
  assert.equal(end.phase, "won");
  await debug.request({ op: "seek", tick: 119 });
  assert.deepEqual(await debug.request({ op: "step" }), snapshot(live.state));
  debug.dispose();
  live.dispose();
});
