import test from "node:test";
import assert from "node:assert/strict";
import raw from "../examples/dragon/practice.json" with { type: "json" };
import { parseLevel, birthY, gateY } from "../examples/dragon/level.ts";
import { createClimb } from "../examples/dragon/model.ts";
import { demonstration } from "../examples/dragon/replay.ts";
import { session } from "../examples/dragon/session.ts";

test("level importer rejects typos, impossible respawns and overlapping stones", () => {
  for (const bad of [{ typo: 1 }, { gap: 555.5 }, { gateOffset: 240 }, { rows: [] },
    { rows: [false] }, { rows: [[0, 1, 2]] }, { rows: [[-370, 0, 200]] }, { rows: Array(25).fill(null) }]) {
    assert.throws(() => parseLevel({ ...raw, ...bad }));
  }
  assert.throws(() => parseLevel({ ...raw, rows: [[-200, 0, "x"]] }), /rows\[0\]\[2\]/);
});

test("authored rows do not perturb later procedural rows and the custom gate is reachable", async () => {
  const level = parseLevel(raw);
  const generated = await createClimb(2026, parseLevel({ ...raw, rows: [null, null, null] }));
  const run = await session(2026, await demonstration(2026, level), level);
  assert.equal(run.state.fish.y, birthY(level));
  assert.equal(run.state.stones.size, 9);
  assert.equal(run.state.stones.get(1)!.data.x, -270);
  for (let i = 4; i <= 6; i++) {
    assert.deepEqual(run.state.stones.get(i)!.data, generated.state.stones.get(i)!.data);
  }
  for (let i = 0; i < 1000 && !run.finished; i++) run.step();
  assert.equal(run.state.phase, "won");
  assert.equal(run.state.passed, 3);
  assert.ok(run.state.fish.y >= gateY(level));
  generated.dispose();
  run.dispose();
});
