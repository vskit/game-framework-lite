import { InputTape } from "../../src/index.ts";
import { BOAT_Y, createVoyage, result, type Lane } from "./model.ts";

/** Same deterministic steering policy for the CLI and all browser runs. */
export async function recordRoute(seed: number) {
  const run = await createVoyage(seed);
  const tape = new InputTape<Lane>(seed);
  try {
    while (run.state.phase === "sailing" && run.state.tick < 3000) {
      const next = run.state.gates.find(gate => gate.y < BOAT_Y);
      const commands = next && next.mail !== run.state.lane ? [next.mail] : [];
      tape.record(commands);
      run.step(commands);
    }
    if (run.state.phase !== "arrived") throw new Error("Reference route failed");
    return { recording: tape.snapshot(), expected: result(run.state) };
  } finally {
    run.dispose();
  }
}
