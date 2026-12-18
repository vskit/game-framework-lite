import assert from "node:assert/strict";
import { result } from "./model.ts";
import { createSession, demonstration } from "./session.ts";

const seed = Number(process.argv[2] ?? 2026);
const { tape, expected } = demonstration(seed);
const replay = createSession(seed, tape);
while (!replay.done()) replay.frame(1 / 30);
assert.deepEqual(result(replay.state), expected);
console.log({ seed, ...expected, commands: tape.commands.length, replay: "matched" });
