import { summary, ROWS } from "./model.ts";
import { demonstration } from "./replay.ts";
import { session } from "./session.ts";

const seed = Number(process.argv[2] ?? 2026);
const tape = await demonstration(seed);
const run = await session(seed, tape);
for (let i = 0; i < tape.ticks; i++) run.step();
const result = summary(run.state);
run.dispose();
if (result.phase !== "won" || result.passed !== ROWS || result.tick !== tape.ticks) {
  throw new Error("Replay mismatch");
}
console.log({ seed, ...result });
