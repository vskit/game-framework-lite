import assert from "node:assert/strict";
import test from "node:test";
import { parseReplay, replayCursor } from "../src/index.ts";
import { openRecording, recording, snapshot } from "../examples/dragon/debug.ts";
import { demonstration } from "../examples/dragon/replay.ts";
import { session } from "../examples/dragon/session.ts";
import { classic } from "./classic.ts";

test("cursor includes empty and simultaneous ticks and releases both worlds on rewind and disposal", async () => {
  let disposed = 0;
  const tape = parseReplay({ seed: 42, ticks: 3, commands: [
    { tick: 1, input: "a" }, { tick: 1, input: "b" },
  ] }, String);
  const cursor = await replayCursor(tape, async () => {
    const state: string[] = [];
    return { state, advance(inputs) { state.push(inputs.join("")); }, dispose() { disposed++; } };
  });
  assert.deepEqual(await cursor.seek(3), ["", "ab", ""]);
  await assert.rejects(cursor.step(), RangeError);
  assert.deepEqual(await cursor.seek(1), [""]);
  assert.deepEqual(await cursor.step(), ["", "ab"]);
  cursor.dispose();
  cursor.dispose();
  assert.equal(disposed, 2);
  await assert.rejects(cursor.seek(0), /disposed/);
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
