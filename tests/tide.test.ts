import assert from "node:assert/strict";
import test from "node:test";
import { InputTape, playback } from "../src/index.ts";
import { BOAT_Y, createVoyage, result, ROUTE_LENGTH, type Lane } from "../examples/tide/model.ts";

test("100 procedural routes can be completed with every letter", async () => {
  for (let seed = 0; seed < 100; seed++) {
    const run = await createVoyage(seed);
    for (let i = 0; i < 68 * ROUTE_LENGTH; i++) {
      const next = run.state.gates.find(gate => gate.y < BOAT_Y)!;
      assert.notEqual(next.mail, next.reef);
      run.step([next.mail]);
    }
    assert.deepEqual(result(run.state), {
      phase: "arrived", ticks: 1360, lives: 3, passed: 20, score: 20,
    });
    run.dispose();
  }
});

test("replay reproduces boat and course state at every tick, including loss", async () => {
  const run = await createVoyage(123);
  const tape = new InputTape<Lane>(123);
  const frames = [];
  const snapshot = () => ({ ...result(run.state), x: run.state.x, course: structuredClone(run.state.gates) });
  for (let i = 0; i < 204; i++) {
    const next = run.state.gates.find(gate => gate.y < BOAT_Y)!;
    const commands = next.reef === run.state.lane ? [] : [next.reef];
    tape.record(commands);
    run.step(commands);
    frames.push(snapshot());
  }
  assert.equal(run.state.phase, "sunk");
  run.step([1]);
  assert.deepEqual(snapshot(), frames.at(-1));
  run.dispose();
  const saved = tape.snapshot();
  const copy = await createVoyage(saved.seed);
  let index = 0;
  for (const commands of playback(saved)) {
    copy.step(commands);
    assert.deepEqual({ ...result(copy.state), x: copy.state.x, course: copy.state.gates }, frames[index++]);
  }
  copy.dispose();
});
