import assert from "node:assert/strict";
import { playback } from "../../src/index.ts";
import { createVoyage, result, ROUTE_LENGTH } from "./model.ts";
import { recordRoute } from "./route.ts";

const seed = Number(process.argv[2] ?? 2026);
const { recording, expected } = await recordRoute(seed);
assert.equal(expected.score, ROUTE_LENGTH);

const replay = await createVoyage(recording.seed);
for (const commands of playback(recording)) replay.step(commands);
assert.deepEqual(result(replay.state), expected);
replay.dispose();
console.log({ seed, ...expected, commands: recording.commands.length, replay: "matched" });
