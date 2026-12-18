import assert from "node:assert/strict";
import { InputTape, playback } from "../../src/index.ts";
import { BOAT_Y, createVoyage, result, ROUTE_LENGTH, type Lane } from "./model.ts";

const seed = Number(process.argv[2] ?? 2026);
const run = await createVoyage(seed);
const tape = new InputTape<Lane>(seed);

while (run.state.phase === "sailing" && run.state.tick < 3000) {
  const next = run.state.gates.find(gate => gate.y < BOAT_Y);
  const commands = next && next.mail !== run.state.lane ? [next.mail] : [];
  tape.record(commands);
  run.step(commands);
}
const expected = result(run.state);
run.dispose();
assert.equal(expected.score, ROUTE_LENGTH);

const recording = tape.snapshot();
const replay = await createVoyage(recording.seed);
for (const commands of playback(recording)) replay.step(commands);
assert.deepEqual(result(replay.state), expected);
replay.dispose();
console.log({ seed, ...expected, commands: recording.commands.length, replay: "matched" });
