import { InputTape, playback, type Replay } from "../../src/index.ts";
import { createClimb, type Command } from "./model.ts";
import { defaultLevel } from "./level.ts";

/** UI time (including every pause and wait for a tap) is absent from the tape. */
export async function session(seed: number, replay?: Replay<Command>, level = defaultLevel) {
  const game = await createClimb(replay?.seed ?? seed, level);
  const recording = new InputTape<Command>(seed);
  const reader = replay && playback(replay);
  const { state } = game;
  let pending: Command | undefined;
  let paused = false;
  let closed = false;
  const finished = () => replay ? state.tick >= replay.ticks : state.phase === "lost" || state.phase === "won";
  return {
    state,
    seed: replay?.seed ?? seed,
    replaying: !!reader,
    get finished() { return finished(); },
    get paused() { return paused; },
    pause(value: boolean) {
      if (closed || finished() || (!reader && state.phase === "ready")) return;
      paused = value;
      pending = undefined;
    },
    input(command: Command) {
      if (closed || reader || paused || state.phase === "won") return;
      if ((command === "revive") === (state.phase === "lost")) pending = command;
    },
    step() {
      if (closed || paused || (finished() && pending !== "revive")) return;
      const input = reader ? reader.next().value?.[0] : pending;
      pending = undefined;
      if (game.step(input) && !reader) recording.record(input ? [input] : []);
    },
    tape: () => replay ?? recording.snapshot(),
    dispose() { closed = true; game.dispose(); },
  };
}
